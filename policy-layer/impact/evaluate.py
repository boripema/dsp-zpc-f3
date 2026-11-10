"""Measures and baselines for the model test. No model code here, so this runs anywhere.

See PROTOCOL.md for the rules of the comparison.
"""

import json
import random
import re
from pathlib import Path

HERE = Path(__file__).resolve().parent
TARGET_RECALL = 0.90
STOPWORDS = set("""a an the and or but if then than that this these those it its is are was were be been being to of in on at
by for with from as not no may must can will should now also only all any each every who whom which what when
where how we our you your they their he she his her i so such there here have has had do does did more most
into out up about after before own same some other new""".split())


def load():
    steps = json.loads((HERE / "data" / "steps.json").read_text(encoding="utf8"))
    changes = json.loads((HERE / "data" / "changes.json").read_text(encoding="utf8"))["changes"]
    return steps, changes


def stems(text):
    """Lower-case word stems without common words. Deliberately simple."""
    out = set()
    for word in re.findall(r"[a-z0-9]+", text.lower()):
        if word in STOPWORDS:
            continue
        for suffix in ("ing", "ed", "es", "s"):
            if word.endswith(suffix) and len(word) > len(suffix) + 2:
                word = word[: -len(suffix)]
                break
        out.add(word)
    return out


def keyword_scores(changes, steps):
    """Per change and step: how many word stems they share."""
    docs = {s["id"]: stems(f"{s['name']} {s['description']}") for s in steps}
    return {c["id"]: {sid: float(len(stems(c["text"]) & doc)) for sid, doc in docs.items()} for c in changes}


def proposals(scores, threshold):
    return {cid: {sid for sid, value in row.items() if value >= threshold} for cid, row in scores.items()}


def measures(proposed, changes):
    found = wanted = flagged = complete = 0
    for change in changes:
        gold, got = set(change["affected"]), proposed[change["id"]]
        found += len(gold & got)
        wanted += len(gold)
        flagged += len(got)
        complete += gold <= got
    return {"recall": found / wanted if wanted else 0.0,
            "precision": found / flagged if flagged else 0.0,
            "steps_per_change": flagged / len(changes),
            "nothing_missed": complete / len(changes)}


def pick_threshold(scores, changes, target=TARGET_RECALL):
    """The strictest threshold that still reaches the target recall."""
    values = sorted({v for row in scores.values() for v in row.values()}, reverse=True)
    for threshold in values:
        if measures(proposals(scores, threshold), changes)["recall"] >= target:
            return threshold
    return values[-1]


def bootstrap(proposed, changes, seed=7, rounds=10_000):
    """95% intervals over changes for recall and steps per change."""
    rng = random.Random(seed)
    recall, load_ = [], []
    for _ in range(rounds):
        sample = [rng.choice(changes) for _ in changes]
        m = measures(proposed, sample)
        recall.append(m["recall"])
        load_.append(m["steps_per_change"])
    recall.sort()
    load_.sort()
    low, high = int(rounds * 0.025), int(rounds * 0.975)
    return {"recall": (recall[low], recall[high]), "steps_per_change": (load_[low], load_[high])}


def verdict(model, baseline, steps_total):
    """Apply the rules of PROTOCOL.md."""
    usable = model["recall"] >= 0.80 and model["steps_per_change"] <= steps_total / 2
    gain = round(model["recall"] - baseline["recall"], 6)  # 0.9 - 0.8 is 0.0999... in floating point
    saves = round(baseline["steps_per_change"] - model["steps_per_change"], 6)
    better = (gain >= 0.10 and saves >= 0) or (gain >= 0 and saves >= 1)
    return {"usable": usable, "beats_baseline": better, "recall_gain": gain, "steps_saved": saves}
