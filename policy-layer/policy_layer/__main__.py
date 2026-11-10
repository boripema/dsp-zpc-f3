"""Command line for the policy layer.

  python3 -m policy_layer check      validate policies against the process model
  python3 -m policy_layer coverage   show which policy governs which step
"""

import json
import re
import sys
from datetime import UTC, datetime
from pathlib import Path

from .registry import PolicyError, PolicyRegistry
from .steps import NEEDS, RULE_KEYS

BASE = Path(__file__).resolve().parent.parent
POLICIES = BASE / "policies"
BPMN = BASE / "process" / "slice.bpmn"
CONFIG = BASE / "process" / "slice.config.json"


def process_steps():
    """Work steps in the process model: tasks, gateways with a decision, and human events."""
    text = BPMN.read_text(encoding="utf8")
    names = dict(re.findall(r'<bpmn:(?:task|exclusiveGateway|intermediateCatchEvent) id="(\w+)" name="([^"]+)"', text))
    config = json.loads(CONFIG.read_text(encoding="utf8"))
    work = {i["associations"][0] for key in ("tasks", "decisions") for i in config[key]} | {"t_review", "t_signoff", "t_humanreview"}
    return {step: names[step] for step in names if step in work}


def problems(registry, steps):
    found = []
    for pid, versions in registry.versions.items():
        if pid not in RULE_KEYS:
            found.append(f"{pid}: no step code knows this policy")
        for policy in versions.values():
            unknown = set(policy.applies_to) - steps.keys()
            if unknown:
                found.append(f"{pid} v{policy.version}: applies to unknown steps {sorted(unknown)}")
            absent = RULE_KEYS.get(pid, set()) - policy.rules.keys()
            if absent:
                found.append(f"{pid} v{policy.version}: missing rules {sorted(absent)}")
            extra = policy.rules.keys() - RULE_KEYS.get(pid, set())
            if extra:
                found.append(f"{pid} v{policy.version}: rules no step uses {sorted(extra)}")
    snapshot = registry.snapshot(datetime.now(UTC))
    for step, needed in NEEDS.items():
        missing = needed - registry.bind(step, snapshot).keys()
        if missing:
            found.append(f"{step}: needs {sorted(missing)} but no active version applies to it")
    return found


def check():
    try:
        registry = PolicyRegistry(POLICIES)
    except PolicyError as e:
        print(f"FAILED: {e}")
        return 1
    found = problems(registry, process_steps())
    for line in found:
        print(f"FAILED: {line}")
    if not found:
        count = sum(len(v) for v in registry.versions.values())
        print(f"OK: {len(registry.versions)} policies, {count} published versions, all match the process model.")
    return 1 if found else 0


def coverage():
    registry = PolicyRegistry(POLICIES)
    snapshot = registry.snapshot(datetime.now(UTC))
    print(f"Policy set {snapshot['id']}\n")
    print("| Step | Name | Policies |\n|---|---|---|")
    for step, name in process_steps().items():
        bound = registry.bind(step, snapshot)
        refs = ", ".join(f"{p.id} v{p.version}" for p in bound.values()) or "none (no rule involved)"
        print(f"| {step} | {name} | {refs} |")
    return 0


if __name__ == "__main__":
    commands = {"check": check, "coverage": coverage}
    if len(sys.argv) != 2 or sys.argv[1] not in commands:
        print(__doc__)
        sys.exit(2)
    sys.exit(commands[sys.argv[1]]())
