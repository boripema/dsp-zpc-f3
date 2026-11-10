"""The human steps. A person acts by sending an event; this module builds that event.

Paprika has no built-in human task, so review (D6), sign-off (D7) and the contest review (D12)
are events from a recruiter console. The console binds the same policies as the runner,
decides what the person may see, and adds the step to the policy trail.
"""

from .registry import PolicyError
from .runner import rules_for, trail_entry


def reviewer_view(case, non_bias):
    """What a reviewer sees. Fields sealed by non-bias stay hidden unless the policy allows them."""
    view = {k: v for k, v in case.items() if k not in ("sealed", "policy_trail", "policy_snapshot")}
    if non_bias["reviewer_sees_name"] and "name" in (case.get("sealed") or {}):
        view["name"] = case["sealed"]["name"]
    return view


def _record(case, step, actor, registry, at, **fields):
    snapshot = case["policy_snapshot"]
    bound = registry.bind(step, snapshot)
    rules = rules_for(step, bound)
    view = reviewer_view(case, rules["non-bias"])
    entry = trail_entry(step, snapshot, bound, at, actor=actor, name_shown="name" in view)
    return {**case, **fields, "policy_trail": [*case["policy_trail"], entry]}


def review(case, actor, decision, note, registry, at):
    return _record(case, "t_review", actor, registry, at,
                   review_decision=decision, review_note=note, reviewed_by=actor)


def sign_off(case, actor, decision, mode, registry, at):
    prefix = registry.bind("t_signoff", case["policy_snapshot"])["human-sign-off"].rules["signer_prefix"]
    if not actor.startswith(prefix):
        raise PolicyError(f"t_signoff: {actor} may not sign off")
    return _record(case, "t_signoff", actor, registry, at,
                   decision=decision, signed_off_by=actor, signoff_mode=mode)


def _person(actor):
    return actor.split(":", 1)[-1].strip()


def contest_decision(case, actor, outcome, note, registry, at):
    policy = registry.bind("t_humanreview", case["policy_snapshot"])["human-sign-off"]
    independent = policy.rules["reviewer_must_differ_from_signer"]
    if independent and _person(actor) == _person(case.get("signed_off_by", "")):
        raise PolicyError(f"t_humanreview: {actor} signed this rejection and may not review it")
    return _record(case, "t_humanreview", actor, registry, at,
                   review_outcome=outcome, contest_reviewed_by=actor, contest_note=note)
