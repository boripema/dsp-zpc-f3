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
        try:
            for policy in registry.superseded(case["policy_snapshot"], sent):
                warnings.append(f"decided under an older version: {policy.id} v{policy.version} was already in effect")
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
                         "effective_from": policy.effective_from.isoformat(), "steps": steps})
    return sorted(rows, key=lambda r: (r["id"], r["version"]))


def outcome(case):
    if "review_outcome" in case:
        return f"rejected, contested, {case['review_outcome']} by {case.get('contest_reviewed_by')}"
    if "sent_at" in case:
        return "rejected, letter sent"
    return {"invite": "invited to interview", "reject": "rejected, letter not sent"}.get(case.get("decision"), "open")


def render(record):
    """A one-page case record in plain Markdown, written for a reviewer."""
    case = record["case"]
    lines = [f"# Case record: {case.get('candidate_id', 'unknown')}", "",
             f"**Outcome:** {outcome(case)}",
             f"**Decided by:** {case.get('signed_off_by', 'nobody')}",
             f"**Policy set:** {case.get('policy_snapshot', {}).get('id', 'none')}", ""]
    if case.get("letter_reasons"):
        lines += ["**Reasons given to the candidate:** " + "; ".join(case["letter_reasons"]), ""]
    lines += ["## Which policies applied, and where they are kept", "",
              "| Policy | Version | Owner | Kept in | Section | File | Steps |", "|---|---|---|---|---|---|---|"]
    for p in record["policies"]:
        lines.append(f"| {p['title']} | v{p['version']} | {p['owner']} | {p['document']} | {p['section']} | "
                     f"`{p['file']}` | {', '.join(p['steps'])} |")
    lines += ["", "## What happened, step by step", "", "| # | Step | Done by | Route | Policies |", "|---|---|---|---|---|"]
    for i, s in enumerate(record["steps"], 1):
        refs = ", ".join(f"{r['id']} v{r['version']}" for r in s["policies"]) or "none"
        lines.append(f"| {i} | {s['name']} | {s['by']} | {s['route'] or ''} | {refs} |")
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
