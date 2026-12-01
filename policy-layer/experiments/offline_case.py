"""Replay the c02 "kept older version" story without Paprika, through the real runner and console.

The same step code, policy files and record code run as in results/scenarios.md, section 3, but the
steps are called directly instead of by Paprika. So this shows what the record says, not that
Paprika ran it: the check of the trail against Paprika's history is trivially satisfied here.
Use it to test the record and as a fallback in the demo; use scenarios.py for the real run.

Run: python3 experiments/offline_case.py   (prints the record; --save writes results/cases/c02-offline-replay.md)
"""

import json
import shutil
import sys
import tempfile
from datetime import UTC, datetime, timedelta
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE))

from policy_layer import console  # noqa: E402
from policy_layer.__main__ import process_steps  # noqa: E402
from policy_layer.registry import PolicyRegistry, publish  # noqa: E402
from policy_layer.runner import Runner, load_step_map  # noqa: E402
from policy_layer.trace import assemble, render  # noqa: E402

CONFIG = BASE / "process" / "slice.config.json"
CHANGES = BASE / "experiments" / "changes"
START = datetime(2026, 11, 5, 9, 0, tzinfo=UTC)
AGENTS = {"t_parse": "Screening agent", "t_knock": "Screening agent", "g_knock": "Screening agent", "t_score": "Screening agent",
          "g_band": "Screening agent", "g_invite": "Case router", "g_gate": "Case router", "t_reject": "Communication agent",
          "t_sendrej": "Communication agent"}


def candidate(cid="c02"):
    people = json.loads((BASE.parent / "prototype" / "candidates.json").read_text(encoding="utf8"))
    return next(c for c in people if c["candidate_id"] == cid)


def publish_change(root, name, at):
    doc = json.loads((CHANGES / f"{name}.json").read_text(encoding="utf8"))
    doc["effective_from"] = at.isoformat()
    return publish(root, doc)


def replay(root):
    """c02 runs under the v2 policies; rejection communication v3 (21 days) is published while it waits for sign-off."""
    clock = {"now": START - timedelta(hours=1)}
    for name in ("non-bias.v2", "knockout-criteria.v2", "rejection-communication.v2"):
        publish_change(root, name, clock["now"])
    clock["now"] = START
    runner = Runner(root, CONFIG, clock=lambda: clock["now"])
    capability = {step: cap for cap, step in load_step_map(CONFIG).items()}

    def tick():
        clock["now"] += timedelta(minutes=2)

    def task(step, case):
        tick()
        req = {"task": {"capabilities": [capability[step]]}, "input_tokens": [{"tokens": [{"data": case}]}],
               "output_places": [{"id": "next", "name": "next"}]}
        return runner.execute(req)["data"][0]["tokens"][0]["data"]

    def decide(step, case, branches):
        tick()
        req = {"decision": {"capabilities": [capability[step]]}, "input_tokens": [{"tokens": [{"data": case}]}],
               "output_places": [{"id": b, "name": b} for b in branches]}
        entry = runner.decide(req)["data"][0]
        return entry["place_id"], entry["tokens"][0]["data"]

    case = task("t_parse", candidate())
    case = task("t_knock", case)
    branch, case = decide("g_knock", case, ["knockout_pass", "knockout_fail"])
    assert branch == "knockout_pass", branch
    case = task("t_score", case)
    branch, case = decide("g_band", case, ["clear_case", "escalate"])
    assert branch == "clear_case", branch
    clock["now"] += timedelta(minutes=10)
    publish_change(root, "rejection-communication.v3", clock["now"])
    tick()
    case = console.sign_off(case, "recruiter:A. Jansen", case["proposal"], "batch", PolicyRegistry(root), clock["now"])
    branch, case = decide("g_invite", case, ["invite", "reject"])
    case = task("t_reject", case)
    branch, case = decide("g_gate", case, ["release", "hold", "rescreen"])
    assert branch == "release", branch
    return task("t_sendrej", case)


def record(root, case):
    names = process_steps()
    ran = [(e["step"], names[e["step"]], "offline") for e in case["policy_trail"]]
    agents = {"offline": None}
    rec = assemble("offline replay", case, ran, PolicyRegistry(root), agents)
    for s in rec["steps"]:
        s["by"] = s["by"] if s["by"] not in (None, "agent") else AGENTS.get(s["step"], "agent")
    return rec


def main():
    tmp = Path(tempfile.mkdtemp())
    try:
        root = tmp / "policies"
        shutil.copytree(BASE / "policies", root)
        rec = record(root, replay(root))
        text = render(rec).replace("# Case record: c02", "# Case record: c02 (offline replay, no Paprika)", 1)
    finally:
        shutil.rmtree(tmp)
    if "--save" in sys.argv:
        (BASE / "results" / "cases" / "c02-offline-replay.md").write_text(text, encoding="utf8")
    print(text)


if __name__ == "__main__":
    main()
