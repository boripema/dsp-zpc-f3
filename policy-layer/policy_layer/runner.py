"""External agent runner: binds policies to each step at the moment the step runs.

Serves Paprika's agent-runner API (POST /execute, POST /decide). The policy directory is read on
every request, so a published version needs no restart and no new process version. If a
step cannot get the policies it needs, the runner refuses and the case does not move on.

Run: python3 -m policy_layer.runner  (POLICY_DIR, RUNNER_PORT and NOTIFY_LOG are optional)
"""

import json
import os
import uuid
from dataclasses import dataclass, field
from datetime import UTC, datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from .registry import PolicyError, PolicyRegistry
from .steps import DECISIONS, NEEDS, RULE_KEYS, SEES_IDENTITY, TASKS

BASE = Path(__file__).resolve().parent.parent
FIRST_STEP = "t_parse"


def utcnow():
    return datetime.now(UTC)


def load_step_map(config_path):
    """Capability -> BPMN element id. Paprika sends its own task ids, so capabilities identify a step."""
    config = json.loads(Path(config_path).read_text(encoding="utf8"))
    return {item["capabilities"][0]: item["associations"][0] for key in ("tasks", "decisions") for item in config[key]}


def trail_entry(step, snapshot, bound, at, **extra):
    refs = sorted((p.ref for p in bound.values()), key=lambda r: r["id"])
    return {"step": step, "at": at.isoformat(), "snapshot": snapshot["id"], "policies": refs, **extra}


def rules_for(step, bound):
    """The rule values a step may use. Fails closed if a required policy or rule is absent."""
    missing = NEEDS.get(step, set()) - bound.keys()
    if missing:
        raise PolicyError(f"{step}: no policy bound for {sorted(missing)}")
    for pid, policy in bound.items():
        absent = RULE_KEYS.get(pid, set()) - policy.rules.keys()
        if absent:
            raise PolicyError(f"{pid} v{policy.version}: missing rules {sorted(absent)}")
    return {pid: policy.rules for pid, policy in bound.items()}


@dataclass
class Context:
    """What a step may know besides its rules."""
    now: datetime
    registry: PolicyRegistry
    superseded: list = field(default_factory=list)
    notify_log: Path = None

    def notify(self, candidate_id, reason):
        notice = {"at": self.now.isoformat(), "to": "recruiter queue", "candidate_id": candidate_id, "reason": reason}
        if self.notify_log:
            with open(self.notify_log, "a", encoding="utf8") as f:
                f.write(json.dumps(notice) + "\n")
        return notice


class Runner:
    def __init__(self, policy_dir, config_path, notify_log=None, clock=utcnow):
        self.policy_dir = Path(policy_dir)
        self.step_map = load_step_map(config_path)
        self.notify_log = notify_log
        self.clock = clock

    def _prepare(self, element_id, req):
        """Load the case, fix its snapshot if it is new, and bind the policies for this step."""
        case = {}
        for entry in req.get("input_tokens", []):
            for tok in entry.get("tokens", []):
                case.update(tok.get("data") or {})
        now = self.clock()
        registry = PolicyRegistry(self.policy_dir)
        if "policy_snapshot" not in case:
            if element_id != FIRST_STEP:
                raise PolicyError(f"{element_id}: case has no policy snapshot")
            case = {**case, "policy_snapshot": registry.snapshot(now), "policy_trail": []}
        snapshot = case["policy_snapshot"]
        bound = registry.bind(element_id, snapshot)
        rules = rules_for(element_id, bound)
        ctx = Context(now, registry, registry.superseded(snapshot, now), self.notify_log)
        return case, snapshot, bound, rules, ctx

    @staticmethod
    def _visible(case, element_id):
        if element_id in SEES_IDENTITY:
            return case
        return {k: v for k, v in case.items() if k != "sealed"}

    @staticmethod
    def _finish(out, case, element_id, snapshot, bound, ctx, **extra):
        if "sealed" in case and "sealed" not in out:
            out = {**out, "sealed": case["sealed"]}
        entry = trail_entry(element_id, snapshot, bound, ctx.now, **extra)
        return {**out, "policy_trail": [*case["policy_trail"], entry]}

    @staticmethod
    def _token(data, now):
        stamp = now.isoformat()
        return {"id": str(uuid.uuid4()), "created_at": stamp, "updated_at": stamp, "data": data}

    @staticmethod
    def _note(note, bound):
        applied = ", ".join(f"{p.id} v{p.version} ({p.digest[7:19]})" for p in bound.values())
        return f"{note} Policies applied: {applied or 'none'}."

    def execute(self, req):
        element_id = self.step_map[req["task"]["capabilities"][0]]
        case, snapshot, bound, rules, ctx = self._prepare(element_id, req)
        out, note = TASKS[element_id](self._visible(case, element_id), rules, ctx)
        out = self._finish(out, case, element_id, snapshot, bound, ctx)
        token = self._token(out, ctx.now)
        return {"data": [{"place_id": req["output_places"][0]["id"], "tokens": [token]}],
                "messages": [{"role": "assistant", "content": self._note(note, bound)}]}

    def decide(self, req):
        element_id = self.step_map[req["decision"]["capabilities"][0]]
        case, snapshot, bound, rules, ctx = self._prepare(element_id, req)
        branch, out, why = DECISIONS[element_id](self._visible(case, element_id), rules, ctx)
        out = self._finish(out, case, element_id, snapshot, bound, ctx, route=branch)
        place = next(p for p in req["output_places"] if p["name"] == branch)
        token = self._token(out, ctx.now)
        return {"data": [{"place_id": place["id"], "tokens": [token]}],
                "messages": [{"role": "assistant", "content": self._note(f"Route '{branch}': {why}.", bound)}]}


def make_handler(runner):
    class Handler(BaseHTTPRequestHandler):
        def do_POST(self):
            req = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            try:
                if self.path == "/execute":
                    body, status = runner.execute(req), 200
                elif self.path == "/decide":
                    body, status = runner.decide(req), 200
                else:
                    body, status = {"code": "NOT_FOUND", "message": self.path}, 404
            except PolicyError as e:
                print(f"REFUSED {self.path}: {e}", flush=True)
                body, status = {"code": "POLICY_ERROR", "message": str(e)}, 500
            except (KeyError, TypeError, ValueError) as e:
                print(f"FAILED {self.path}: {e!r}", flush=True)
                body, status = {"code": "RUNNER_ERROR", "message": repr(e)}, 500
            raw = json.dumps(body).encode()
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)

        def log_message(self, *args):
            pass

    return Handler


def serve(policy_dir, config_path, port, notify_log=None):
    runner = Runner(policy_dir, config_path, notify_log)
    return ThreadingHTTPServer(("0.0.0.0", port), make_handler(runner))


if __name__ == "__main__":
    server = serve(os.environ.get("POLICY_DIR", BASE / "policies"), BASE / "process" / "slice.config.json",
                   int(os.environ.get("RUNNER_PORT", "8092")), os.environ.get("NOTIFY_LOG"))
    print(f"Runner on :{server.server_port}", flush=True)
    server.serve_forever()
