"""Write the data the sign-off interface shows, from an offline replay of the policy layer.

The eight synthetic candidates run through the real runner, console and record code, without Paprika,
the same way as experiments/offline_case.py. c02 is decided: its letter left under rejection
communication v2 while v3 was published. The other seven wait for a recruiter. Nothing is typed in by
hand: every score, route, version and date comes from the policy layer. Names are sealed by the
non-bias policy and are not exported.

Two things are added and marked as such in the output: a ninth CV (c09) written so that screening
misses skills, and two copies of the c02 record that were changed after the decision, to show what
the checks catch.

Run: python3 experiments/export_snapshot.py   (writes ../signoff-ui/src/snapshot.json)
"""

import json
import shutil
import sys
import tempfile
from datetime import timedelta
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE))
sys.path.insert(0, str(BASE / "experiments"))

import offline_case as oc  # noqa: E402
from policy_layer import console, steps  # noqa: E402
from policy_layer.__main__ import process_steps  # noqa: E402
from policy_layer.registry import PolicyRegistry  # noqa: E402
from policy_layer.runner import Runner, load_step_map  # noqa: E402
from policy_layer.trace import outcome  # noqa: E402

OUT = BASE.parent / "signoff-ui" / "src" / "snapshot.json"
PEOPLE = [f"c0{i}" for i in range(1, 10)]
# Not one of the eight candidates of the Paprika run: a ninth synthetic CV, only in this export, written so
# that screening misses skills. Screening counts a skill only when its name is on the policy's list, so
# "SQL Server" does not count as "sql". The score and route below are what the policy layer makes of this CV.
ADDED = {"c09": {"candidate_id": "c09", "name": "Noor Visser", "note": "added for the review task: skills worded outside the list",
                 "cv": {"work_permit": True, "education_level": "hbo", "languages": ["Dutch", "English"],
                        "skills": ["SQL Server", "Power BI dashboards", "Excel"], "years_experience": 2, "domain": "retail"}}}
ADDED_NOTE = ("Not one of the eight candidates of the PAPRIKA run. A ninth synthetic CV, added for the review task and "
              "written so that screening misses skills. The score and route are what the policy layer makes of this CV.")
# Records that were changed after the decision, to show what the checks catch. The same changes as in tests/test_record.py.
TAMPERED = [
    ("c02-signer-removed", "The signer's name was removed from the stored case after the decision.",
     lambda c: c.pop("signed_off_by")),
    ("c02-reason-changed", "A reason was put in the letter that screening never logged.",
     lambda c: c.update(letter_reasons=["no relevant degree"])),
]
PERSON_STEPS = {"t_review", "t_signoff", "t_humanreview"}
SYSTEM_STEPS = {"t_notify", "t_rebase"}
NAME = "[name, sealed from reviewers]"


def cite(policy):
    return {"id": policy.id, "version": policy.version, "title": policy.title, "section": policy.source["section"]}


def score_rows(case, scoring):
    """Per criterion: the points, what screening read from the CV and the rule, as in the case record."""
    if case.get("score") is None:
        return []
    s, ev = scoring.rules, case["evidence"]
    w, cap, found, years = s["weights"], s["experience_cap_years"], ev["skills_found"], ev["years_experience"]
    read = {
        "skills": f"{len(found)} of {len(s['skills'])} listed skills: {', '.join(found) or 'none'}",
        "experience": f"{years} year{'s' * (years != 1)}" if years is not None else "not found in the CV",
        "domain": ev["domain"] or "not found in the CV",
    }
    rule = {
        "skills": f"up to {100 * w['skills']:g} points, by share of: {', '.join(s['skills'])}",
        "experience": f"up to {100 * w['experience']:g} points, full at {cap} years",
        "domain": f"{100 * w['domain']:g} points if one of: {', '.join(s['domains'])}",
    }
    cv = case["cv"]
    fields = {"skills": ("skills", "skills_found"), "experience": ("years_experience", "years_experience"), "domain": ("domain", "domain")}
    counted = {"skills": found, "experience": years, "domain": ev["domain"] if ev["domain"] in s["domains"] else None}
    not_counted = {"skills": [x for x in cv.get("skills", []) if x.lower() not in found], "experience": [],
                   "domain": [ev["domain"]] if ev["domain"] and ev["domain"] not in s["domains"] else []}
    return [{"criterion": k, "points": v, "max_points": 100 * w[k], "read": read[k], "rule": rule[k],
             "cv_field": fields[k][0], "evidence_field": fields[k][1], "cv_value": cv.get(fields[k][0]),
             "counted": counted[k], "not_counted": not_counted[k],
             "evidence_missing": k == "experience" and years is None}
            for k, v in case["score_breakdown"].items()]


def knockout_rows(case, ko):
    """Per knock-out rule: what it requires, what screening read and whether it passed, as in steps.knockout."""
    ev, r, edu = case["evidence"], ko.rules, case["evidence"]["education"]
    permit = ev["work_permit"]
    rows = [
        {"rule": "work_permit_required", "requires": "an EU work permit" if r["work_permit_required"] else "no work permit needed",
         "cv_field": "work_permit", "evidence_field": "work_permit",
         "read": "yes" if permit is True else "no" if permit is False else "not found in the CV",
         "passed": not r["work_permit_required"] or permit is True},
        {"rule": "min_education", "requires": f"education at {r['min_education']} level or higher",
         "cv_field": "education_level", "evidence_field": "education", "read": edu or "not found in the CV",
         "passed": steps.EDU_RANK.get(edu or "", 0) >= steps.EDU_RANK[r["min_education"]]},
        {"rule": "languages_any", "requires": "one of: " + ", ".join(r["languages_any"]),
         "cv_field": "languages", "evidence_field": "languages", "read": ", ".join(ev["languages"]) or "none",
         "passed": bool(set(ev["languages"]) & set(r["languages_any"]))},
    ]
    assert all(x["passed"] for x in rows) == case["knockout_pass"], case["candidate_id"]
    return rows


def route_of(case, band):
    """Why the case is where it is, with the same rule as steps.route_band and steps.route_knockout."""
    if not case["knockout_pass"]:
        return {"kind": "clear", "reason": "failed a knock-out criterion: " + "; ".join(case["failed_criteria"])}
    b, total = band.rules, case["score"]
    if b["escalate_on_missing_data"] and case["confidence"] == "low":
        return {"kind": "escalated", "reason": "evidence is missing: " + ", ".join(case["missing_fields"])}
    if total >= b["pass_score"] or total < b["fail_score"]:
        return {"kind": "clear", "reason": f"score {total:g} is outside the review band"}
    return {"kind": "escalated", "reason": f"score {total:g} is in the review band"}


def rule_changes(old, new):
    keys = sorted(set(old) | set(new))
    return [{"rule": k, "from": old.get(k), "to": new.get(k)} for k in keys if old.get(k) != new.get(k)]


def all_policies(root, in_effect):
    out = []
    for folder in sorted(p for p in root.iterdir() if p.is_dir()):
        versions = sorted((json.loads(f.read_text(encoding="utf8")) for f in folder.glob("v*.json")), key=lambda d: d["version"])
        for prev, doc in zip([None, *versions], versions):
            out.append({
                "id": doc["id"], "version": doc["version"], "title": doc["title"], "summary": doc["summary"],
                "owner": doc["owner"], "document": doc["source"]["document"], "section": doc["source"]["section"],
                "effective_from": doc["effective_from"], "in_flight": doc["in_flight"], "change_note": doc["change_note"],
                "applies_to": doc["applies_to"], "rules": doc["rules"], "file": f"policies/{doc['id']}/v{doc['version']}.json",
                "in_effect": in_effect.get(doc["id"]) == doc["version"],
                "changed_from_previous": rule_changes(prev["rules"], doc["rules"]) if prev else [],
            })
    return out


def export():
    tmp = Path(tempfile.mkdtemp())
    try:
        root = tmp / "policies"
        shutil.copytree(BASE / "policies", root)
        clock = {"now": oc.START - timedelta(hours=1)}
        for name in ("non-bias.v2", "knockout-criteria.v2", "rejection-communication.v2"):
            oc.publish_change(root, name, clock["now"])
        clock["now"] = oc.START
        runner = Runner(root, oc.CONFIG, clock=lambda: clock["now"])
        capability = {step: cap for cap, step in load_step_map(oc.CONFIG).items()}

        def tick(minutes=2):
            clock["now"] += timedelta(minutes=minutes)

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

        waiting = {}
        for cid in PEOPLE:  # screening, in order of arrival
            tick(3)
            case = task("t_knock", task("t_parse", ADDED.get(cid) or oc.candidate(cid)))
            branch, case = decide("g_knock", case, ["knockout_pass", "knockout_fail"])
            if branch == "knockout_pass":
                _, case = decide("g_band", task("t_score", case), ["clear_case", "escalate"])
            waiting[cid] = case

        tick(10)  # a new version is published while the cases wait for sign-off
        oc.publish_change(root, "rejection-communication.v3", clock["now"])

        tick()
        case = waiting.pop("c02")
        case = console.sign_off(case, "recruiter:A. Jansen", case["proposal"], "individual", PolicyRegistry(root), clock["now"])
        _, case = decide("g_invite", case, ["invite", "reject"])
        case = task("t_reject", case)
        branch, case = decide("g_gate", case, ["release", "hold", "rescreen"])
        assert branch == "release", branch
        decided = {"c02": task("t_sendrej", case)}
        tick(25)

        registry = PolicyRegistry(root)
        now_set = {p["id"]: p["version"] for p in registry.snapshot(clock["now"])["policies"]}
        policies = all_policies(root, now_set)
        by_key = {(p["id"], p["version"]): p for p in policies}
        names = process_steps()

        def view(cid, case, status):
            rec = oc.record(root, case)
            snap = case["policy_snapshot"]
            bound = {s: registry.bind(s, snap) for s in ("g_band", "t_score", "t_reject", "t_signoff")}
            band, scoring = bound["g_band"]["escalation-rules"], bound["t_score"]["scoring-criteria"]
            letter_policy = bound["t_reject"]["rejection-communication"]
            newer = [{"id": r["id"], "applied": r["version"], "in_effect": now_set[r["id"]],
                      "effective_from": by_key[(r["id"], now_set[r["id"]])]["effective_from"],
                      "in_flight": by_key[(r["id"], now_set[r["id"]])]["in_flight"],
                      "change_note": by_key[(r["id"], now_set[r["id"]])]["change_note"],
                      "changes": rule_changes(by_key[(r["id"], r["version"])]["rules"], by_key[(r["id"], now_set[r["id"]])]["rules"])}
                     for r in snap["policies"] if now_set[r["id"]] != r["version"]]
            out = {
                "id": cid, "status": status, "arrived_at": case["policy_trail"][0]["at"], "last_step_at": case["policy_trail"][-1]["at"],
                "name_hidden": not bound["t_signoff"]["non-bias"].rules["reviewer_sees_name"], "sealed_fields": sorted(case["sealed"]),
                "non_bias": cite(bound["t_signoff"]["non-bias"]),
                "cv": case["cv"], "evidence": case["evidence"], "missing_fields": case["missing_fields"],
                "added_for_test": cid in ADDED, "source_note": ADDED_NOTE if cid in ADDED else None,
                "knockout": {"passed": case["knockout_pass"], "failed_criteria": case["failed_criteria"],
                             "rows": knockout_rows(case, registry.bind("t_knock", snap)["knockout-criteria"]),
                             "rules": registry.bind("t_knock", snap)["knockout-criteria"].rules,
                             "policy": cite(registry.bind("t_knock", snap)["knockout-criteria"])},
                "score": case.get("score"), "confidence": case.get("confidence"),
                "score_rows": score_rows(case, scoring), "scoring_policy": cite(scoring),
                "band": {"invite_at": band.rules["pass_score"], "reject_below": band.rules["fail_score"], "policy": cite(band)},
                "proposal": case["proposal"], "route": route_of(case, band),
                "policy_set": {"id": snap["id"], "taken_at": snap["taken_at"],
                               "policies": [{"id": r["id"], "version": r["version"]} for r in snap["policies"]]},
                "newer_versions": newer,
                "objection": {"days": letter_policy.rules["objection_days"], "policy": cite(letter_policy)},
                "steps": [{"step": s["step"], "name": s["name"], "by": s["by"], "at": s["at"], "route": s["route"],
                           "policies": [{"id": r["id"], "version": r["version"]} for r in s["policies"]],
                           "name_shown": s["name_shown"]} for s in rec["steps"]],
                "checks": {"problems": rec["problems"], "warnings": rec["warnings"]},
            }
            # The letter the candidate gets if the case is rejected, drafted by the layer with the rule of the applied
            # version. The slice ends at the invitation, so there is no letter for an invite.
            unsigned = {k: v for k, v in case.items() if k != "signed_off_by"}
            draft, _ = steps.draft_rejection({**unsigned, "sealed": {"name": NAME}}, {"rejection-communication": letter_policy.rules}, None)
            out["letter_preview"] = {"text": draft["letter"], "reasons": draft["letter_reasons"],
                                     "slots": {"name": NAME, "signer": "[awaiting sign-off]"}}
            if status == "decided":
                signed = [s for s in rec["steps"] if s["step"] == "t_signoff"][-1]
                out["decision"] = {
                    "outcome": outcome(case), "decision": case["decision"], "signed_off_by": case.get("signed_off_by"),
                    "signed_at": signed["at"], "mode": case["signoff_mode"], "reasons": case.get("letter_reasons", []),
                    "letter": case["letter"].replace(case["sealed"]["name"], NAME) if case.get("letter") else None,
                    "letter_slots": {"name": NAME},
                    "sent_at": case.get("sent_at"), "objection_until": case.get("objection_until"),
                }
            return out

        def tampered(key, what, change):
            case = json.loads(json.dumps(decided["c02"]))
            change(case)
            return {**view("c02", case, "decided"), "id": key, "tampered": {"based_on": "c02", "what_was_changed": what}}

        cases = [view(cid, case, "waiting") for cid, case in waiting.items()] + [view(cid, case, "decided") for cid, case in decided.items()]
        return {
            "meta": {
                "source": "Offline replay of the F3 policy layer: the real runner, console and record code, without Paprika.",
                "synthetic": "All candidates, policies and decisions are synthetic.",
                "vacancy": "Data analyst", "recruiter": "recruiter:A. Jansen", "now": clock["now"].isoformat(),
                "generated_by": "policy-layer/experiments/export_snapshot.py",
                "added_cases": sorted(ADDED), "added_note": ADDED_NOTE,
            },
            "tampered_records": [tampered(*t) for t in TAMPERED],
            "steps": [{"id": k, "name": v, "kind": "decision" if k.startswith("g_") else "person" if k in PERSON_STEPS
                       else "system" if k in SYSTEM_STEPS else "agent",
                       "policies": sorted(p["id"] for p in policies if p["in_effect"] and k in p["applies_to"])} for k, v in names.items()],
            "policies": policies,
            "cases": sorted(cases, key=lambda c: c["arrived_at"]),
        }
    finally:
        shutil.rmtree(tmp)


if __name__ == "__main__":
    data = export()
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, indent=1, ensure_ascii=False) + "\n", encoding="utf8")
    waiting = [c for c in data["cases"] if c["status"] == "waiting"]
    print(f"{OUT.relative_to(BASE.parent)}: {len(data['cases'])} cases ({len(waiting)} waiting), {len(data['policies'])} policy versions, {len(data['steps'])} steps")
