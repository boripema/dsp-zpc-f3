"""Rebuild a case from Paprika's stored history and check it against the policy registry.

This answers the second half of the success criterion: which policy was applied, and where is
that policy kept. It uses only what Paprika stored and what the registry holds, so a
reviewer does not depend on the runner or on anyone's memory.
"""

from datetime import datetime

from .registry import PolicyError
from .steps import NEEDS

HUMAN_STEPS = {"t_review", "t_signoff", "t_humanreview"}


def _element(transition):
    return transition["meta"]["bpmn"]["id"]


def last_case(history):
    """The newest case file in the history. A final timer token carries no data, so skip those."""
    for marking in reversed(history):
        for entry in marking["marking"]:
            for tok in entry["tokens"]:
                data = tok.get("data") or {}
                if data.get("policy_trail"):
                    return data
    return {}


def steps_run(history, transitions):
    """The work steps in the order Paprika recorded them."""
    steps = []
    for marking in history:
        transition = transitions.get(marking.get("transition_id"))
        if transition and (transition["kind"] in ("task", "decision") or _element(transition) in HUMAN_STEPS):
            steps.append((_element(transition), transition["name"], transition["id"]))
    return steps


def check_case(case, ran, registry):
    """Compare the policy trail with Paprika's history and with the registry."""
    problems, warnings = [], []
    trail = case.get("policy_trail") or []
    if [s[0] for s in ran] != [e["step"] for e in trail]:
        problems.append("the policy trail does not match the steps Paprika recorded")
    snapshots = {s["id"]: s for s in [*case.get("past_snapshots", []), case["policy_snapshot"]]}
    for entry in trail:
        snapshot = snapshots.get(entry["snapshot"])
        if snapshot is None:
            problems.append(f"{entry['step']}: unknown snapshot {entry['snapshot']}")
            continue
        try:
            bound = registry.bind(entry["step"], snapshot)
        except PolicyError as e:
            problems.append(f"{entry['step']}: {e}")
            continue
        expected = sorted((p.ref for p in bound.values()), key=lambda r: r["id"])
        if entry["policies"] != expected:
            problems.append(f"{entry['step']}: recorded policies differ from the snapshot")
        missing = NEEDS.get(entry["step"], set()) - {r["id"] for r in entry["policies"]}
        if missing:
            problems.append(f"{entry['step']}: ran without {sorted(missing)}")
    if "sent_at" in case:
        if not case.get("signed_off_by"):
            problems.append("a letter was sent without a named sign-off")
        logged = set(case.get("failed_criteria") or [])
        logged |= {f"{k}: {v} points" for k, v in (case.get("score_breakdown") or {}).items()}
        if not set(case.get("letter_reasons") or []) <= logged:
            problems.append("the letter gives a reason that is not in the log")
        sent = datetime.fromisoformat(case["sent_at"])
        used = {ref["id"]: ref["version"] for ref in case["policy_snapshot"]["policies"]}
        try:
            for policy in registry.superseded(case["policy_snapshot"], sent):
                old = used[policy.id]
                why = ("the policy lets a running case finish on the version it started with" if policy.in_flight == "keep"
                       else f"running cases follow in_flight = {policy.in_flight}")
                warnings.append(f"decided under an older version: {policy.id} v{old} was used, although "
                                f"v{policy.version} has been in effect since {policy.effective_from.date()}; "
                                f"this case keeps v{old} because {why}")
        except PolicyError as e:
            problems.append(str(e))
    return problems, warnings


def build_record(client, registry, process, instance_id, agent_names):
    history = client.history(process["id"], instance_id)
    case = last_case(history)
    if not case:
        return {"instance": instance_id, "case": {}, "steps": [], "policies": [], "warnings": [],
                "problems": ["no case file with a policy record in the history"]}
    ran = steps_run(history, process["transitions"])
    agents = {s.get("transition_id"): agent_names.get(s.get("agent_id"), "agent")
              for s in client.schedulings(process["id"], instance_id)}
    return assemble(instance_id, case, ran, registry, agents)


def assemble(instance_id, case, ran, registry, agents):
    """The record from a case file and the steps that ran. `ran` comes from Paprika's history, or from
    the trail itself in an offline replay, where the history check then proves nothing."""
    problems, warnings = check_case(case, ran, registry)
    steps = []
    for (element, name, transition_id), entry in zip(ran, case.get("policy_trail") or []):
        actor = entry.get("actor") or agents.get(transition_id, "agent")
        steps.append({"step": element, "name": name, "by": actor, "at": entry["at"], "route": entry.get("route"),
                      "policies": entry["policies"], "name_shown": entry.get("name_shown")})
    return {"instance": instance_id, "case": case, "steps": steps, "policies": applied_policies(case, registry),
            "problems": problems, "warnings": warnings}


def applied_policies(case, registry):
    """Every policy version the case actually ran under, with where it is kept."""
    seen, rows = set(), []
    for entry in case.get("policy_trail") or []:
        for ref in entry["policies"]:
            key = (ref["id"], ref["version"])
            if key in seen:
                continue
            seen.add(key)
            policy = registry.load_ref(ref)
            steps = sorted({e["step"] for e in case["policy_trail"]
                            if any((r["id"], r["version"]) == key for r in e["policies"])})
            rows.append({"id": policy.id, "version": policy.version, "title": policy.title, "owner": policy.owner,
                         "document": policy.source["document"], "section": policy.source["section"],
                         "file": f"policies/{policy.id}/v{policy.version}.json", "digest": policy.digest,
                         "effective_from": policy.effective_from.isoformat(), "steps": steps, "rules": policy.rules})
    return sorted(rows, key=lambda r: (r["id"], r["version"]))


def outcome(case):
    if "review_outcome" in case:
        return f"rejected, contested, {case['review_outcome']} by {case.get('contest_reviewed_by')}"
    if "sent_at" in case:
        return "rejected, letter sent"
    return {"invite": "invited to interview", "reject": "rejected, letter not sent"}.get(case.get("decision"), "open")


def applied_at(record, step, policy_id):
    """The policy version a step last ran under, with its rules, or None if the step did not run."""
    for s in reversed(record["steps"]):
        if s["step"] != step:
            continue
        for ref in s["policies"]:
            if ref["id"] == policy_id:
                return next(p for p in record["policies"] if (p["id"], p["version"]) == (ref["id"], ref["version"]))
    return None


def _day(stamp):
    return datetime.fromisoformat(stamp).strftime("%d %b %Y, %H:%M UTC")


def _cite(p):
    return f"{p['id']} v{p['version']}, section {p['section']}"


def score_lines(record):
    """The score next to the invite threshold, and what screening read from the CV for each criterion."""
    case = record["case"]
    band, scoring = applied_at(record, "g_band", "escalation-rules"), applied_at(record, "t_score", "scoring-criteria")
    if case.get("score") is None or not band or not scoring:
        return []
    b, s, ev = band["rules"], scoring["rules"], case.get("evidence") or {}
    cap, w = s["experience_cap_years"], s["weights"]
    found = ev.get("skills_found") or []
    years = ev.get("years_experience")
    read = {
        "skills": f"{len(found)} of {len(s['skills'])} listed skills: {', '.join(found) or 'none'}",
        "experience": f"{years} year{'s' * (years != 1)}" if years is not None else "not found in the CV",
        "domain": ev.get("domain") or "not found in the CV",
    }
    rule = {
        "skills": f"up to {100 * w['skills']:g} points, by share of: {', '.join(s['skills'])}",
        "experience": f"up to {100 * w['experience']:g} points, full at {cap} years",
        "domain": f"{100 * w['domain']:g} points if one of: {', '.join(s['domains'])}",
    }
    lines = ["## Score and threshold", "",
             f"**Score:** {case['score']} of 100. Invite at {b['pass_score']} or more, reject below {b['fail_score']}, "
             f"a recruiter reviews in between ({_cite(band)}).", "",
             f"| Criterion | Points | What screening read from the CV | Rule ({_cite(scoring)}) |", "|---|---|---|---|"]
    for k, points in (case.get("score_breakdown") or {}).items():
        lines.append(f"| {k} | {points} | {read.get(k, '')} | {rule.get(k, '')} |")
    return [*lines, ""]


def render(record):
    """A one-page case record in plain Markdown, written for a reviewer."""
    case = record["case"]
    signed = [s for s in record["steps"] if s["step"] == "t_signoff"]
    decided = case.get("signed_off_by", "nobody") + (f" on {_day(signed[-1]['at'])}" if signed and case.get("signed_off_by") else "")
    lines = [f"# Case record: {case.get('candidate_id', 'unknown')}", "",
             f"**Outcome:** {outcome(case)}",
             f"**Decided by:** {decided}",
             f"**Policy set:** {case.get('policy_snapshot', {}).get('id', 'none')}", ""]
    if case.get("letter_reasons"):
        lines += ["**Reasons given to the candidate:** " + "; ".join(case["letter_reasons"]), ""]
    letter = applied_at(record, "t_sendrej", "rejection-communication")
    if case.get("objection_until") and letter:
        lines += [f"**Objection:** {letter['rules']['objection_days']} days, until {_day(case['objection_until'])} "
                  f"({_cite(letter)}).", ""]
    lines += score_lines(record)
    lines += ["## Which policies applied, and where they are kept", "",
              "| Policy | Version | Owner | Kept in | Section | File | Steps |", "|---|---|---|---|---|---|---|"]
    for p in record["policies"]:
        lines.append(f"| {p['title']} | v{p['version']} | {p['owner']} | {p['document']} | {p['section']} | "
                     f"`{p['file']}` | {', '.join(p['steps'])} |")
    lines += ["", "## What happened, step by step", "", "| # | Step | Done by | When | Route | Policies |",
              "|---|---|---|---|---|---|"]
    for i, s in enumerate(record["steps"], 1):
        refs = ", ".join(f"{r['id']} v{r['version']}" for r in s["policies"]) or "none"
        lines.append(f"| {i} | {s['name']} | {s['by']} | {_day(s['at'])} | {s['route'] or ''} | {refs} |")
    earlier = case.get("superseded_decisions") or []
    if earlier:
        lines += ["", "## Earlier decisions on this case", ""]
        lines += [f"- {e.get('decision')} by {e.get('signed_off_by')}, under {e['snapshot']}, replaced after a policy change"
                  for e in earlier]
    if case.get("notices"):
        lines += ["", "## Notices to the recruiter", ""]
        lines += [f"- {n['at']}: {n['reason']}" for n in case["notices"]]
    lines += ["", "## Checks", ""]
    lines += [f"- PROBLEM: {p}" for p in record["problems"]]
    lines += [f"- Warning: {w}" for w in record["warnings"]]
    if not record["problems"] and not record["warnings"]:
        lines.append("- The trail matches Paprika's history, and every policy matches its published version.")
    return "\n".join(lines) + "\n"


def running_on_old_policy(client, registry, process, instance_ids, at):
    """Open cases whose policy set has a newer version in effect. Shows who a change has not reached."""
    report = []
    for instance_id in instance_ids:
        if client.instance(process["id"], instance_id)["status"] != "running":
            continue
        for entry in client.marking(process["id"], instance_id):
            for tok in entry["tokens"]:
                snapshot = (tok.get("data") or {}).get("policy_snapshot")
                if snapshot:
                    newer = registry.superseded(snapshot, at)
                    if newer:
                        report.append({"instance": instance_id, "candidate_id": tok["data"]["candidate_id"],
                                       "newer": [f"{p.id} v{p.version}" for p in newer]})
    return report
