"""Versioned policies kept outside the process.

A policy is one JSON file per version: policies/<id>/v<n>.json. A version never changes once it
is published: lock.json holds the digest of every published version, and loading fails if a
file no longer matches. A change is a new version with its own effective_from.

A snapshot fixes which version of each policy a case runs under. The runner takes one when a
case starts, so a candidate is judged by one set of rules from start to finish.
"""

import hashlib
import json
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path

REQUIRED_FIELDS = {"id", "version", "title", "summary", "owner", "source", "effective_from",
                   "in_flight", "change_note", "applies_to", "rules"}
IN_FLIGHT_MODES = {"keep", "recheck"}


class PolicyError(Exception):
    """A policy is missing, invalid or has been altered. Callers must stop, not carry on."""


def digest_of(doc):
    canonical = json.dumps(doc, sort_keys=True, separators=(",", ":"), ensure_ascii=False)
    return "sha256:" + hashlib.sha256(canonical.encode("utf8")).hexdigest()


@dataclass(frozen=True)
class Policy:
    id: str
    version: int
    title: str
    summary: str
    owner: str
    source: dict
    effective_from: datetime
    in_flight: str
    change_note: str
    applies_to: tuple
    rules: dict
    path: Path
    digest: str

    @property
    def ref(self):
        return {"id": self.id, "version": self.version, "digest": self.digest}


def parse_policy(path):
    try:
        doc = json.loads(path.read_text(encoding="utf8"))
    except (OSError, json.JSONDecodeError) as e:
        raise PolicyError(f"{path}: cannot read policy: {e}") from e
    missing = REQUIRED_FIELDS - doc.keys()
    if missing:
        raise PolicyError(f"{path}: missing fields {sorted(missing)}")
    if doc["id"] != path.parent.name or path.name != f"v{doc['version']}.json":
        raise PolicyError(f"{path}: id or version does not match the file location")
    if doc["in_flight"] not in IN_FLIGHT_MODES:
        raise PolicyError(f"{path}: in_flight must be one of {sorted(IN_FLIGHT_MODES)}")
    if not doc["applies_to"]:
        raise PolicyError(f"{path}: a policy must apply to at least one step")
    try:
        effective = datetime.fromisoformat(doc["effective_from"])
    except ValueError as e:
        raise PolicyError(f"{path}: bad effective_from: {e}") from e
    if effective.tzinfo is None:
        raise PolicyError(f"{path}: effective_from needs a time zone")
    return Policy(doc["id"], doc["version"], doc["title"], doc["summary"], doc["owner"], doc["source"],
                  effective, doc["in_flight"], doc["change_note"], tuple(doc["applies_to"]), doc["rules"],
                  path, digest_of(doc))


class PolicyRegistry:
    """All policy versions in one directory, checked against lock.json when loaded."""

    def __init__(self, root):
        self.root = Path(root)
        self.lock_path = self.root / "lock.json"
        self.versions = {}  # policy id -> {version number -> Policy}
        for path in sorted(self.root.glob("*/v*.json")):
            policy = parse_policy(path)
            self.versions.setdefault(policy.id, {})[policy.version] = policy
        if not self.versions:
            raise PolicyError(f"{self.root}: no policies found")
        self._check_sequence()
        self._check_lock()

    def _check_sequence(self):
        for pid, versions in self.versions.items():
            numbers = sorted(versions)
            if numbers != list(range(1, len(numbers) + 1)):
                raise PolicyError(f"{pid}: versions must run 1, 2, 3...; found {numbers}")
            starts = [versions[n].effective_from for n in numbers]
            if starts != sorted(set(starts)):
                raise PolicyError(f"{pid}: each version must take effect after the one before")

    def _check_lock(self):
        lock = self._read_lock()
        published = {f"{p.id}@{p.version}": p for vs in self.versions.values() for p in vs.values()}
        for key, digest in lock.items():
            if key not in published:
                raise PolicyError(f"{key}: published version is missing from {self.root}")
            if published[key].digest != digest:
                raise PolicyError(f"{key}: file changed after publication ({published[key].path})")
        unpublished = sorted(set(published) - set(lock))
        if unpublished:
            raise PolicyError(f"not in lock.json: {unpublished}; publish a version, do not just add a file")

    def _read_lock(self):
        if not self.lock_path.exists():
            return {}
        return json.loads(self.lock_path.read_text(encoding="utf8"))

    def active(self, policy_id, at):
        """The newest version of a policy that has taken effect at this moment."""
        live = [p for p in self.versions.get(policy_id, {}).values() if p.effective_from <= at]
        if not live:
            raise PolicyError(f"{policy_id}: no version in effect at {at.isoformat()}")
        return max(live, key=lambda p: p.version)

    def snapshot(self, at):
        """Fix the version of every policy for one case."""
        refs = sorted((self.active(pid, at).ref for pid in self.versions), key=lambda r: r["id"])
        body = json.dumps(refs, sort_keys=True, separators=(",", ":"))
        return {"id": "snap-" + hashlib.sha256(body.encode("utf8")).hexdigest()[:12],
                "taken_at": at.isoformat(), "policies": refs}

    def load_ref(self, ref):
        """The policy a stored reference points to, or an error if it no longer matches."""
        policy = self.versions.get(ref["id"], {}).get(ref["version"])
        if policy is None:
            raise PolicyError(f"{ref['id']} v{ref['version']}: not in the registry")
        if policy.digest != ref["digest"]:
            raise PolicyError(f"{ref['id']} v{ref['version']}: digest does not match the case record")
        return policy

    def bind(self, step, snapshot):
        """The policies of a snapshot that govern one step, keyed by policy id."""
        policies = (self.load_ref(ref) for ref in snapshot["policies"])
        return {p.id: p for p in policies if step in p.applies_to}

    def superseded(self, snapshot, at):
        """Policies in a snapshot that have a newer version in effect at this moment."""
        current = (self.active(ref["id"], at) for ref in snapshot["policies"])
        versions = {ref["id"]: ref["version"] for ref in snapshot["policies"]}
        return [p for p in current if p.version > versions[p.id]]


def publish(root, doc):
    """Add a new version of a policy. This is the only way a policy changes."""
    root = Path(root)
    registry = PolicyRegistry(root) if any(root.glob("*/v*.json")) else None
    existing = registry.versions.get(doc["id"], {}) if registry else {}
    if doc["version"] != len(existing) + 1:
        raise PolicyError(f"{doc['id']}: next version is {len(existing) + 1}, got {doc['version']}")
    path = root / doc["id"] / f"v{doc['version']}.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(doc, indent=2) + "\n", encoding="utf8")
    try:
        policy = parse_policy(path)
    except PolicyError:
        path.unlink()
        raise
    lock_path = root / "lock.json"
    lock = json.loads(lock_path.read_text(encoding="utf8")) if lock_path.exists() else {}
    lock[f"{policy.id}@{policy.version}"] = policy.digest
    lock_path.write_text(json.dumps(lock, indent=2, sort_keys=True) + "\n", encoding="utf8")
    return PolicyRegistry(root)


def lock_all(root):
    """Write lock.json for files that are not locked yet. Used once, for the first versions."""
    root = Path(root)
    lock_path = root / "lock.json"
    lock = json.loads(lock_path.read_text(encoding="utf8")) if lock_path.exists() else {}
    for path in sorted(root.glob("*/v*.json")):
        policy = parse_policy(path)
        lock.setdefault(f"{policy.id}@{policy.version}", policy.digest)
    lock_path.write_text(json.dumps(lock, indent=2, sort_keys=True) + "\n", encoding="utf8")
    return lock
