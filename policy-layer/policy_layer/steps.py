"""The work each agent step does. Every rule comes in through `rules`; nothing is hard-coded here.

Steps are keyed by their BPMN element id, the same ids policies use in applies_to. A step
gets `rules` (policy id -> rule values) for exactly the policies bound to it, so it cannot
use a rule its policy does not cover. Screening is rule-based, as in Deliverable 1.
"""

import json
import os
import urllib.request
from datetime import timedelta

from .registry import PolicyError

OLLAMA = os.environ.get("OLLAMA_URL", "http://localhost:11434")

EDU_RANK = {"mbo": 1, "hbo": 2, "wo": 3}  # Dutch education levels, a fact and not a policy

# Which policies a step cannot run without.
NEEDS = {
    "t_parse": {"scoring-criteria", "non-bias"},
    "t_knock": {"knockout-criteria"},
    "t_score": {"scoring-criteria"},
    "g_band": {"escalation-rules"},
    "t_review": {"non-bias"},
    "t_signoff": {"non-bias", "human-sign-off"},
    "t_reject": {"rejection-communication"},
    "g_gate": {"human-sign-off"},
    "t_sendrej": {"rejection-communication"},
    "t_humanreview": {"non-bias", "human-sign-off"},
}

# Rule values each policy must define, in every version.
RULE_KEYS = {
    "knockout-criteria": {"work_permit_required", "min_education", "languages_any"},
    "scoring-criteria": {"skills", "weights", "experience_cap_years", "domains"},
    "escalation-rules": {"pass_score", "fail_score", "escalate_on_missing_data"},
    "non-bias": {"blind_fields", "reviewer_sees_name"},
    "human-sign-off": {"signer_prefix", "reviewer_must_differ_from_signer"},
    "rejection-communication": {"objection_days", "max_reasons"},
}

# Only these steps may see what non-bias seals away; the runner removes it for all others.
SEES_IDENTITY = {"t_parse", "t_reject"}


def parse(case, rules, ctx):
    scoring, blind = rules["scoring-criteria"], rules["non-bias"]["blind_fields"]
    cv = case["cv"]
    wanted = set(scoring["skills"])
    evidence = {
        "work_permit": cv.get("work_permit"),
        "education": cv.get("education_level"),
        "languages": cv.get("languages", []),
        "skills_found": sorted({s.lower() for s in cv.get("skills", [])} & wanted),
        "years_experience": cv.get("years_experience"),
        "domain": cv.get("domain"),
    }
    missing = [k for k, v in evidence.items() if v is None]
    sealed = dict(case.get("sealed") or {})
    out = {k: v for k, v in case.items() if k not in blind}
    sealed.update({k: case[k] for k in blind if k in case})
    out.update(evidence=evidence, missing_fields=missing, sealed=sealed)
    return out, f"Extracted {len(evidence) - len(missing)} of {len(evidence)} evidence fields; sealed {sorted(sealed)}."


def knockout(case, rules, ctx):
    ev, ko = case["evidence"], rules["knockout-criteria"]
    failed = []
    if ko["work_permit_required"] and ev["work_permit"] is not True:
        failed.append("no EU work permit (hard requirement)")
    if EDU_RANK.get(ev["education"] or "", 0) < EDU_RANK[ko["min_education"]]:
        failed.append(f"education below {ko['min_education']}")
    if not set(ev["languages"]) & set(ko["languages_any"]):
        failed.append(f"none of the required languages ({', '.join(ko['languages_any'])})")
    out = {**case, "knockout_pass": not failed, "failed_criteria": failed}
    return out, f"Knock-out {'passed' if not failed else 'failed: ' + '; '.join(failed)}."


def score(case, rules, ctx):
    scoring, ev = rules["scoring-criteria"], case["evidence"]
    weights, cap = scoring["weights"], scoring["experience_cap_years"]
    skills = len(ev["skills_found"]) / len(scoring["skills"])
    years = ev["years_experience"]
    experience = min(years, cap) / cap if years is not None else 0.0
    domain = 1.0 if ev["domain"] in scoring["domains"] else 0.0
    parts = {
        "skills": round(100 * weights["skills"] * skills, 1),
        "experience": round(100 * weights["experience"] * experience, 1),
        "domain": round(100 * weights["domain"] * domain, 1),
    }
    total = round(sum(parts.values()), 1)
    confidence = "low" if case["missing_fields"] else "high"
    out = {**case, "score": total, "score_breakdown": parts, "confidence": confidence}
    return out, f"Score {total}/100 {parts}, confidence {confidence}."


def draft_rejection(case, rules, ctx):
    policy = rules["rejection-communication"]
    if case.get("failed_criteria"):
        reasons = case["failed_criteria"][: policy["max_reasons"]]
    else:
        parts = case.get("score_breakdown", {})
        lowest = sorted(parts.items(), key=lambda kv: kv[1])[: policy["max_reasons"]]
        reasons = [f"{k}: {v} points" for k, v in lowest]
    name = (case.get("sealed") or {}).get("name", "candidate")
    signer = case.get("signed_off_by", "[awaiting sign-off]")
    letter = (
        f"Dear {name},\n\nThank you for applying. We will not invite you for an interview. "
        f"This decision was signed off by {signer}. The main reasons: {'; '.join(reasons)}.\n"
        f"You can ask for a review by a person within {policy['objection_days']} days. "
        f"Please quote decision reference {case['policy_snapshot']['id']}."
    )
    model = os.environ.get("LETTER_MODEL")
    if not model:
        return {**case, "letter": letter, "letter_reasons": reasons}, f"Drafted letter citing {reasons}."
    opening = write_with_model(model)
    if any(ch.isdigit() for ch in opening):
        raise PolicyError(f"t_reject: opening by {model} contains a number, which only the policy may set")
    letter = letter.replace("\n\n", f"\n\n{opening}\n\n", 1)
    out = {**case, "letter": letter, "letter_reasons": reasons, "letter_written_by": f"ollama:{model}"}
    return out, f"Opening written by {model}; facts fixed by policy, citing {reasons}."


def write_with_model(model):
    """A local language model writes the friendly opening. Facts stay in the fixed part of the letter."""
    prompt = ("Write two warm, plain sentences that open a letter telling a job applicant they were not "
              "selected after screening; they had no interview. Mention no reasons, names, dates or numbers. Reply with the two sentences only.")
    req = urllib.request.Request(f"{OLLAMA}/api/generate", json.dumps(
        {"model": model, "prompt": prompt, "stream": False, "options": {"temperature": 0}}).encode())
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            return json.load(r)["response"].strip()
    except OSError as e:
        raise ValueError(f"letter model {model} unreachable at {OLLAMA}: {e}") from e


def send(case, rules, ctx):
    until = ctx.now + timedelta(days=rules["rejection-communication"]["objection_days"])
    out = {**case, "sent_at": ctx.now.isoformat(), "objection_until": until.isoformat()}
    return out, f"Letter sent to {case['candidate_id']}; objection possible until {until.date()}."


def notify_recruiter(case, rules, ctx):
    reason = case.get("hold_reason", "unknown")
    notice = ctx.notify(case["candidate_id"], reason)
    notices = [*case.get("notices", []), notice]
    return {**case, "notices": notices}, f"Recruiter told that the case is on hold: {reason}."


def rebase(case, rules, ctx):
    """Move a running case to the policies now in effect, keeping what was decided before."""
    old, new = case["policy_snapshot"], ctx.registry.snapshot(ctx.now)
    dropped = ("decision", "signed_off_by", "signoff_mode", "review_decision", "review_note", "reviewed_by",
               "proposal", "letter", "letter_reasons", "knockout_pass", "failed_criteria", "score",
               "score_breakdown", "confidence", "hold_reason")
    earlier = {"snapshot": old["id"], "decision": case.get("decision"), "signed_off_by": case.get("signed_off_by")}
    out = {k: v for k, v in case.items() if k not in dropped}
    out["policy_snapshot"] = new
    out["past_snapshots"] = [*case.get("past_snapshots", []), old]
    out["superseded_decisions"] = [*case.get("superseded_decisions", []), earlier]
    notice = ctx.notify(case["candidate_id"], f"re-screened under {new['id']}, replaced {old['id']}")
    out["notices"] = [*case.get("notices", []), notice]
    return out, f"Case moved from {old['id']} to {new['id']}; decision cleared and screening restarted."


TASKS = {
    "t_parse": parse,
    "t_knock": knockout,
    "t_score": score,
    "t_reject": draft_rejection,
    "t_sendrej": send,
    "t_notify": notify_recruiter,
    "t_rebase": rebase,
}


def route_knockout(case, rules, ctx):
    if case["knockout_pass"]:
        return "knockout_pass", case, "passed the knock-out criteria"
    return "knockout_fail", {**case, "proposal": "reject"}, "failed a knock-out criterion"


def route_band(case, rules, ctx):
    policy = rules["escalation-rules"]
    total = case["score"]
    out = {**case, "proposal": "invite" if total >= policy["pass_score"] else "reject"}
    if policy["escalate_on_missing_data"] and case["confidence"] == "low":
        return "escalate", out, "evidence is missing"
    if total >= policy["pass_score"] or total < policy["fail_score"]:
        return "clear_case", out, f"score {total} is outside the review band"
    return "escalate", out, f"score {total} is in the review band"


def route_invite(case, rules, ctx):
    branch = "invite" if case.get("decision") == "invite" else "reject"
    return branch, case, "follows the signed decision"


def route_gate(case, rules, ctx):
    """The last check before a rejection leaves. A case that fails it goes to a person."""
    changed = [p for p in ctx.superseded if p.in_flight == "recheck"]
    if changed:
        names = ", ".join(f"{p.id} v{p.version}" for p in changed)
        return "rescreen", case, f"policy changed and must apply to running cases: {names}"
    prefix = rules["human-sign-off"]["signer_prefix"]
    signer = case.get("signed_off_by") or ""
    if not signer.startswith(prefix) or len(signer) == len(prefix):
        reason = "no named sign-off"
        return "hold", {**case, "hold_reason": reason}, reason
    return "release", case, f"signed off by {signer}"


DECISIONS = {
    "g_knock": route_knockout,
    "g_band": route_band,
    "g_invite": route_invite,
    "g_gate": route_gate,
}
