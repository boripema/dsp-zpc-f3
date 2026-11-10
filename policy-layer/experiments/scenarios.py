"""Run the policy layer on a real Paprika and write what happened to results/.

Each scenario states what it expects before it runs and records pass or fail. A failed
expectation stays in the report: it does not stop the run and is not smoothed over.

Run: python3 experiments/scenarios.py  (needs the stack from ../stack, see ../README.md)
"""

import json
import sys
import time
from pathlib import Path

from harness import BASE, Lab, Script, load_candidates, now, run

from policy_layer import console
from policy_layer.registry import PolicyError, publish
from policy_layer.trace import build_record, outcome, render, running_on_old_policy

RESULTS = BASE / "results"
CHANGES = BASE / "experiments" / "changes"
# Outcomes of the 29 Sep prototype, from prototype/results.md: (score, decision).
PROTOTYPE = {"c01": (90, "invite"), "c02": (6, "reject"), "c03": (58, "invite"), "c04": (None, "reject"),
             "c05": (62, "invite"), "c06": (62, "invite"), "c07": (40, "reject"), "c08": (None, "reject")}


class Report:
    def __init__(self):
        self.lines = []
        self.passed = self.failed = 0

    def section(self, title, intro):
        self.lines += ["", f"## {title}", "", intro, ""]
        print(f"\n== {title}", flush=True)

    def expect(self, label, ok, detail=""):
        self.passed += bool(ok)
        self.failed += not ok
        mark = "PASS" if ok else "FAIL"
        self.lines.append(f"- **{mark}** {label}{': ' + str(detail) if detail != '' else ''}")
        print(f"  {mark} {label} {detail}", flush=True)

    def table(self, header, rows):
        self.lines += ["", "| " + " | ".join(header) + " |", "|" + "---|" * len(header)]
        self.lines += ["| " + " | ".join(str(c) for c in row) + " |" for row in rows]
        self.lines.append("")


def publish_change(lab, name):
    doc = json.loads((CHANGES / f"{name}.json").read_text(encoding="utf8"))
    doc["effective_from"] = now().isoformat()
    return publish(lab.policy_dir, doc)


def records(lab, proc, instances):
    registry = lab.registry()
    return {c["candidate_id"]: build_record(lab.client, registry, proc, i, lab.agent_names)
            for i, c in instances.items()}


def versions_at(record, step, policy_id):
    return [r["version"] for s in record["steps"] if s["step"] == step for r in s["policies"] if r["id"] == policy_id]


def save_case(record, name):
    path = RESULTS / "cases" / f"{name}.md"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(render(record), encoding="utf8")


def baseline(report, lab, proc):
    report.section("1. Baseline: policies as files, same outcomes as before",
                   "Eight synthetic candidates on version 1 of all policies. Expected: the outcomes of the "
                   "29 Sep prototype, now with every rule outside the code and a policy record at every step.")
    class Contest(Script):
        contests = frozenset({"c04"})
    instances, status = run(lab, proc, load_candidates(), Contest())
    recs = records(lab, proc, instances)
    report.expect("all 8 cases completed", sorted(status.values()) == ["completed"] * 8, sorted(set(status.values())))
    same = {c: (r["case"].get("score"), r["case"].get("decision")) for c, r in recs.items()}
    report.expect("same scores and decisions as the prototype", same == PROTOTYPE)
    report.expect("no problems in any case record", not any(r["problems"] for r in recs.values()),
                  [p for r in recs.values() for p in r["problems"]] or "")
    report.table(["Cand.", "Score", "Decision", "Sign-off", "Outcome", "Steps with a policy record"],
                 [[c, r["case"].get("score", "-"), r["case"].get("decision"), r["case"].get("signoff_mode"),
                   outcome(r["case"]), sum(1 for s in r["steps"] if s["policies"])] for c, r in sorted(recs.items())])
    save_case(recs["c04"], "c04-baseline-contested")
    return instances, recs


def change_reaches_next_run(report, lab, proc, old_instances):
    report.section("2. A policy change reaches every step it applies to in the next run",
                   "Three new versions are published while the process stays loaded: non-bias v2 (reviewers no "
                   "longer see the name), knock-out criteria v2 (mbo allowed) and rejection communication v2 "
                   "(28 days). The same process version then handles the same eight candidates.")
    process_before = lab.client.call("GET", f"/processes/{proc['id']}")
    for name in ("non-bias.v2", "knockout-criteria.v2", "rejection-communication.v2"):
        publish_change(lab, name)
    class Contest(Script):
        contests = frozenset({"c04"})
    instances, status = run(lab, proc, load_candidates(), Contest())
    recs = records(lab, proc, instances)
    process_after = lab.client.call("GET", f"/processes/{proc['id']}")
    report.expect("all 8 cases completed", sorted(status.values()) == ["completed"] * 8, sorted(set(status.values())))
    report.expect("no new process version was needed", process_before == process_after)
    report.expect("no problems in any case record", not any(r["problems"] for r in recs.values()),
                  [p for r in recs.values() for p in r["problems"]] or "")
    registry = lab.registry()
    changed = {"non-bias": 2, "knockout-criteria": 2, "rejection-communication": 2}
    rows, reached = [], True
    for pid, version in changed.items():
        for step in registry.versions[pid][version].applies_to:
            seen = [v for r in recs.values() for v in versions_at(r, step, pid)]
            ok = bool(seen) and set(seen) == {version}
            reached &= ok
            rows.append([pid, step, len(seen), sorted(set(seen)), "yes" if ok else "NO"])
    report.table(["Policy", "Step", "Times run", "Versions used", "All on new version"], rows)
    report.expect("every step of every changed policy ran on the new version", reached)
    others = {v for r in recs.values() for s in r["steps"] for ref in s["policies"]
              if ref["id"] not in changed for v in [ref["version"]]}
    report.expect("unchanged policies stayed on version 1", others == {1}, sorted(others))
    c08 = recs["c08"]["case"]
    report.expect("c08 (mbo) now passes the knock-out and is scored", c08.get("knockout_pass") is True and "score" in c08,
                  f"score {c08.get('score')}, decision {c08.get('decision')}")
    letters = [r["case"]["letter"] for r in recs.values() if "letter" in r["case"]]
    report.expect("every letter states the new 28 days", letters and all("28 days" in t for t in letters), f"{len(letters)} letters")
    shown = {s["name_shown"] for r in recs.values() for s in r["steps"] if s["step"] in ("t_review", "t_signoff", "t_humanreview")}
    report.expect("no reviewer saw a name", shown == {False}, sorted(shown))
    old = records(lab, proc, old_instances)
    report.expect("earlier cases still trace to version 1", all(
        not r["problems"] and {v for s in r["steps"] for ref in s["policies"] for v in [ref["version"]]} == {1}
        for r in old.values()))
    save_case(recs["c04"], "c04-after-change-contested")
    save_case(recs["c02"], "c02-after-change")


def change_while_running_keep(report, lab, proc):
    report.section("3. A change during a run, in_flight = keep",
                   "A case waits at sign-off when rejection communication v3 (21 days) is published. A running "
                   "case keeps its policy set, so one candidate is judged by one set of rules. The risk "
                   "from Deliverable 1 is that nobody can tell, so the layer must report it.")
    cand = next(c for c in load_candidates() if c["candidate_id"] == "c02")
    state = {"published": False, "report": []}
    class Wait(Script):
        pause_at_signoff = staticmethod(lambda case: not state["published"])
    def tick(instances, status):
        if state["published"]:
            return
        marks = [lab.waiting(proc, i) for i in instances]
        if all("t_signoff" in m for m in marks):
            publish_change(lab, "rejection-communication.v3")
            state["report"] = running_on_old_policy(lab.client, lab.registry(), proc, instances, now())
            state["published"] = True
    instances, status = run(lab, proc, [cand], Wait(), on_tick=tick)
    rec = next(iter(records(lab, proc, instances).values()))
    report.expect("the case completed", list(status.values()) == ["completed"], list(status.values()))
    report.expect("the open case was reported as behind", any("rejection-communication v3" in r["newer"] for r in state["report"]),
                  state["report"])
    report.expect("the letter kept the version the case started on", "28 days" in rec["case"].get("letter", ""))
    report.expect("the case record warns that a newer version was in effect", any("rejection-communication" in w for w in rec["warnings"]),
                  rec["warnings"])
    next_run, _ = run(lab, proc, [cand], Script())
    nxt = next(iter(records(lab, proc, next_run).values()))
    report.expect("the next run uses v3", "21 days" in nxt["case"].get("letter", ""))
    save_case(rec, "c02-kept-older-version")


def change_while_running_recheck(report, lab, proc):
    report.section("4. A change during a run, in_flight = recheck",
                   "c04 has no work permit and is signed off as rejected. Before the letter leaves, knock-out "
                   "criteria v3 drops that requirement and must reach running cases. Expected: the gate "
                   "stops the letter, the case moves to the new policies, screening restarts and the recruiter is told.")
    cand = next(c for c in load_candidates() if c["candidate_id"] == "c04")
    state = {"published": False}
    class Hold(Script):
        def signoff_decision(self, case):
            if not state["published"]:
                publish_change(lab, "knockout-criteria.v3")
                state["published"] = True
            return super().signoff_decision(case)
    before = len(lab.notifications())
    instances, status = run(lab, proc, [cand], Hold())
    rec = next(iter(records(lab, proc, instances).values()))
    case = rec["case"]
    report.expect("the case completed", list(status.values()) == ["completed"], list(status.values()))
    report.expect("no problems in the case record", not rec["problems"], rec["problems"] or "")
    report.expect("the old rejection was replaced and kept on file", [e.get("decision") for e in case.get("superseded_decisions", [])] == ["reject"],
                  case.get("superseded_decisions"))
    report.expect("the case was re-screened under v3", versions_at(rec, "t_knock", "knockout-criteria") == [2, 3],
                  versions_at(rec, "t_knock", "knockout-criteria"))
    report.expect("no letter left before the re-screen", "sent_at" not in case or case.get("knockout_pass") is True,
                  f"final decision {case.get('decision')}, score {case.get('score')}")
    report.expect("the recruiter was told", len(lab.notifications()) > before, lab.notifications()[before:])
    save_case(rec, "c04-rescreened-after-change")


def blocked_rejection(report):
    report.section("5. Set-up S1: an agent rejects without sign-off",
                   "In the 29 Sep prototype this deadlocked: the guard held the letter back, nobody was told and "
                   "the candidate heard nothing. Expected now: the gate stops the case, the recruiter is told, "
                   "the case returns to sign-off, and the letter leaves only after a person has signed.")
    lab = Lab()
    try:
        proc = lab.load("S1")
        cands = [c for c in load_candidates() if c["candidate_id"] in ("c04", "c08")]
        instances, status = run(lab, proc, cands, Script())
        recs = records(lab, proc, instances)
        report.expect("no case deadlocked; both completed", sorted(status.values()) == ["completed"] * 2, sorted(status.values()))
        report.expect("no problems in the case records", not any(r["problems"] for r in recs.values()),
                      [p for r in recs.values() for p in r["problems"]] or "")
        order_ok = True
        for rec in recs.values():
            steps = [s["step"] for s in rec["steps"]]
            order_ok &= steps.index("t_notify") < steps.index("t_signoff") < steps.index("t_sendrej")
            order_ok &= steps.count("t_sendrej") == 1
        report.expect("each case: told recruiter, then sign-off, then one letter", order_ok)
        report.expect("the recruiter got one notice per case", len(lab.notifications()) == 2,
                      [n["reason"] for n in lab.notifications()])
        report.expect("every letter names the signer", all(
            "recruiter:A. Jansen" in r["case"].get("letter", "") for r in recs.values()))
        report.table(["Cand.", "Path"], [[c, " > ".join(s["step"] for s in r["steps"])] for c, r in sorted(recs.items())])
        save_case(recs["c04"], "c04-s1-held-then-signed")
    finally:
        lab.close()


def fail_closed(report):
    report.section("6. What happens when something is wrong",
                   "The layer must stop, and show that it stopped, when a rule cannot be trusted or a person "
                   "is not identified. Expected: no case moves on silently and no letter leaves.")
    lab = Lab()
    try:
        proc = lab.load()
        cand = next(c for c in load_candidates() if c["candidate_id"] == "c02")

        # A published file is edited in place, without a new version.
        path = lab.policy_dir / "knockout-criteria" / "v1.json"
        original = path.read_text(encoding="utf8")
        path.write_text(original.replace('"min_education": "hbo"', '"min_education": "wo"'), encoding="utf8")
        instance = lab.client.start(proc["id"])
        while "ev_app" not in lab.waiting(proc, instance):
            time.sleep(0.2)
        lab.client.send_event(lab.environments["applicant-tracking"], "application", instance, cand)
        incidents, started = [], time.time()
        while not incidents and time.time() - started < 8:
            incidents = lab.client.incidents(proc["id"], instance)
            time.sleep(0.3)
        state = lab.client.instance(proc["id"], instance)["status"]
        report.expect("an edited policy file stops the case with an incident", len(incidents) == 1 and state == "running",
                      incidents[0]["last_error"][:170] if incidents else "no incident")
        report.expect("the incident names the policy problem", bool(incidents) and "changed after publication" in incidents[0]["last_error"])
        path.write_text(original, encoding="utf8")
        stopped = build_record(lab.client, lab.registry(), proc, instance, lab.agent_names)
        report.expect("no letter left", "sent_at" not in stopped["case"], [s["step"] for s in stopped["steps"]] or "stopped at the first step")

        # A sign-off event from someone who is not a named recruiter.
        before = len(lab.notifications())
        instance = lab.client.start(proc["id"])
        sent = {"app": False, "bad": False, "good": False}
        started = time.time()
        while time.time() - started < 40:
            if lab.client.instance(proc["id"], instance)["status"] != "running":
                break
            waiting = lab.waiting(proc, instance)
            if "ev_app" in waiting and not sent["app"]:
                lab.client.send_event(lab.environments["applicant-tracking"], "application", instance, cand)
                sent["app"] = True
            if "t_signoff" in waiting:
                case = waiting["t_signoff"]
                if not sent["bad"]:
                    # Bypasses the console on purpose: the event claims a decision with a blank signer.
                    forged = {**case, "decision": "reject", "signed_off_by": "someone", "signoff_mode": "forged"}
                    forged["policy_trail"] = [*case["policy_trail"], {**case["policy_trail"][-1], "step": "t_signoff", "actor": "someone", "policies": []}]
                    lab.client.send_event(lab.environments["recruiter-console"], "recruiter-signoff", instance, forged)
                    sent["bad"] = True
                elif len(lab.notifications()) > before and not sent["good"]:
                    data = console.sign_off(case, "recruiter:A. Jansen", "reject", "individual", lab.registry(), now())
                    lab.client.send_event(lab.environments["recruiter-console"], "recruiter-signoff", instance, data)
                    sent["good"] = True
            time.sleep(0.4)
        rec = build_record(lab.client, lab.registry(), proc, instance, lab.agent_names)
        steps = [s["step"] for s in rec["steps"]]
        report.expect("a sign-off without a recruiter identity is held at the gate", "t_notify" in steps, " > ".join(steps))
        report.expect("the letter only left after a named recruiter signed", rec["case"].get("signed_off_by") == "recruiter:A. Jansen" and steps.count("t_sendrej") == 1,
                      rec["case"].get("signed_off_by"))
        report.expect("the forged record shows up as a problem in the case record", any("recorded policies differ" in p for p in rec["problems"]), rec["problems"])
        save_case(rec, "c02-forged-signoff-held")

        # Someone reviews their own rejection.
        try:
            case = {**rec["case"]}
            console.contest_decision(case, "reviewer:A. Jansen", "upheld", "", lab.registry(), now())
            report.expect("the signer cannot review their own rejection", False)
        except PolicyError as e:
            report.expect("the signer cannot review their own rejection", True, str(e))
    finally:
        lab.close()


def timing(report, lab, proc, instances):
    report.section("7. Time to rebuild a case record",
                   "How long the system takes to build one case record from Paprika's history. This measures the "
                   "machine only. Whether a person can trace a decision in two minutes still needs the "
                   "test with people planned for the prototyping phase.")
    registry, times = lab.registry(), []
    for instance in instances:
        started = time.perf_counter()
        render(build_record(lab.client, registry, proc, instance, lab.agent_names))
        times.append((time.perf_counter() - started) * 1000)
    times.sort()
    report.lines.append(f"Median {times[len(times) // 2]:.0f} ms, slowest {times[-1]:.0f} ms, over {len(times)} cases.")
    report.lines.append("")
    print(f"  median {times[len(times) // 2]:.0f} ms", flush=True)


def main():
    report = Report()
    lab = Lab()
    try:
        proc = lab.load()
        instances, _ = baseline(report, lab, proc)
        change_reaches_next_run(report, lab, proc, instances)
        change_while_running_keep(report, lab, proc)
        change_while_running_recheck(report, lab, proc)
        timing(report, lab, proc, instances)
    finally:
        lab.close()
    blocked_rejection(report)
    fail_closed(report)
    head = ["# Policy layer: scenario results", "",
            f"Run on {time.strftime('%Y-%m-%d %H:%M')} against Paprika v0.13.2 (local stack). All candidates and policies "
            "are synthetic, and the recruiter, reviewer and candidate are scripted, so this shows what the "
            "system does and says nothing about how people behave.", "",
            f"**{report.passed} expectations passed, {report.failed} failed.**"]
    RESULTS.mkdir(exist_ok=True)
    (RESULTS / "scenarios.md").write_text("\n".join(head + report.lines) + "\n", encoding="utf8")
    print(f"\n{report.passed} passed, {report.failed} failed", flush=True)
    return 1 if report.failed else 0


if __name__ == "__main__":
    sys.exit(main())
