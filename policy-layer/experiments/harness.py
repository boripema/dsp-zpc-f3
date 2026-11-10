"""Drive the slice on a real Paprika: plays the outside world and the scripted people.

The people here follow a script. They stand in for a recruiter, a reviewer and a candidate so
the process can run end to end. Nothing in this file says how real recruiters behave.
"""

import json
import shutil
import sys
import tempfile
import threading
import time
from datetime import UTC, datetime
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE))

from policy_layer import console  # noqa: E402
from policy_layer.paprika import Paprika  # noqa: E402
from policy_layer.registry import PolicyRegistry  # noqa: E402
from policy_layer.runner import serve  # noqa: E402

RECRUITER = "recruiter:A. Jansen"
REVIEWER = "reviewer:B. de Boer"
RUNNER_PORT = 8092
RUNNER_HOST = f"http://host.docker.internal:{RUNNER_PORT}"
CONFIG = BASE / "process" / "slice.config.json"
AGENTS = {
    "Screening agent": ["cv-parsing", "knockout-check", "scoring", "knockout-routing", "escalation-routing"],
    "Communication agent": ["rejection-drafting", "candidate-mail"],
    "Case router": ["case-routing", "release-gate", "recruiter-notification", "policy-rebase"],
}
ENVIRONMENTS = ["applicant-tracking", "recruiter-console", "candidate-portal"]


def now():
    return datetime.now(UTC)


def load_candidates():
    return json.loads((BASE.parent / "prototype" / "candidates.json").read_text(encoding="utf8"))


def bpmn_text(variant=None):
    text = (BASE / "process" / "slice.bpmn").read_text(encoding="utf8")
    if variant == "S1":
        # Set-up S1 from Deliverable 1: a failed knock-out goes straight to the letter, skipping D7.
        text = text.replace('sourceRef="g_knock" targetRef="t_signoff"', 'sourceRef="g_knock" targetRef="t_reject"')
        text = text.replace('name="Hiring slice with policy layer"', 'name="Hiring slice, set-up S1"')
    return text


class Lab:
    """A clean Paprika, a private copy of the policies and a running policy runner."""

    def __init__(self):
        self.tmp = Path(tempfile.mkdtemp(prefix="policy-lab-"))
        self.policy_dir = self.tmp / "policies"
        shutil.copytree(BASE / "policies", self.policy_dir)
        self.notify_log = self.tmp / "notifications.jsonl"
        self.client = Paprika()
        self.server = serve(self.policy_dir, CONFIG, RUNNER_PORT, self.notify_log)
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.client.reset()
        self.environments = self.client.ensure_environments(ENVIRONMENTS)
        self.agent_names = {self.client.register_agent(n, c, RUNNER_HOST): n for n, c in AGENTS.items()}

    def close(self):
        self.server.shutdown()
        self.server.server_close()
        shutil.rmtree(self.tmp, ignore_errors=True)

    def registry(self):
        return PolicyRegistry(self.policy_dir)

    def notifications(self):
        if not self.notify_log.exists():
            return []
        return [json.loads(line) for line in self.notify_log.read_text(encoding="utf8").splitlines()]

    def load(self, variant=None):
        return self.client.load_process(bpmn_text(variant).encode(), CONFIG.read_bytes())

    def waiting(self, proc, instance):
        """BPMN id of each event transition with a token on its input -> the token data."""
        marking = {e["place_id"]: e["tokens"] for e in self.client.marking(proc["id"], instance)}
        out = {}
        for t in proc["transitions"].values():
            if t["kind"] == "event" and t["inputs"] and all(marking.get(p) for p in t["inputs"]):
                out[t["meta"]["bpmn"]["id"]] = marking[t["inputs"][0]][0]["data"] or {}
        return out


class Script:
    """What the scripted people do. Override per scenario."""

    contests = frozenset()    # candidates who ask for a review after the letter
    pause_at_signoff = None   # a callable that returns True while sign-off must wait

    def review_decision(self, case):
        # A stand-in rule for the demo, the same as in the 29 Sep prototype.
        return "invite" if case.get("score", 0) >= 55 else "reject"

    def signoff_decision(self, case):
        return case.get("review_decision") or case.get("proposal")


def act(lab, proc, instance, cand, script, sent):
    env, reg, at = lab.environments, lab.registry(), now()
    for step, case in lab.waiting(proc, instance).items():
        # A repeated step (after a hold or a re-screen) has a longer trail, so it is a new action.
        key = (instance, step, len(case.get("policy_trail") or []))
        if key in sent:
            continue
        if step == "ev_app":
            lab.client.send_event(env["applicant-tracking"], "application", instance, cand)
        elif step == "t_review":
            data = console.review(case, RECRUITER, script.review_decision(case), "Reviewed individually.", reg, at)
            lab.client.send_event(env["recruiter-console"], "recruiter-review", instance, data)
        elif step == "t_signoff":
            if script.pause_at_signoff and script.pause_at_signoff(case):
                continue
            mode = "individual" if "review_decision" in case else "batch"
            data = console.sign_off(case, RECRUITER, script.signoff_decision(case), mode, reg, at)
            lab.client.send_event(env["recruiter-console"], "recruiter-signoff", instance, data)
        elif step == "ev_contest" and cand["candidate_id"] in script.contests:
            data = {**case, "contest_reason": "I will have a work permit through my partner's visa."}
            lab.client.send_event(env["candidate-portal"], "contest", instance, data)
        elif step == "t_humanreview":
            data = console.contest_decision(case, REVIEWER, "upheld", "Requirement applies at the start date.", reg, at)
            lab.client.send_event(env["recruiter-console"], "reviewer-decision", instance, data)
        else:
            continue
        sent.add(key)


def run(lab, proc, candidates, script=None, timeout=90, on_tick=None):
    """Start one case per candidate and drive them until they end or the timeout passes."""
    script = script or Script()
    instances = {lab.client.start(proc["id"]): c for c in candidates}
    sent, status, started = set(), {}, time.time()
    while time.time() - started < timeout:
        for instance, cand in instances.items():
            if instance in status:
                continue
            state = lab.client.instance(proc["id"], instance)["status"]
            if state != "running":
                status[instance] = state
            else:
                act(lab, proc, instance, cand, script, sent)
        if on_tick:
            on_tick(instances, status)
        if len(status) == len(instances):
            break
        time.sleep(0.5)
    return instances, status
