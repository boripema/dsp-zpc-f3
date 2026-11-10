"""Run the model test in two stages, as PROTOCOL.md describes.

  .venv/bin/python impact/run.py dev    choose the wording and thresholds on dev, freeze them
  .venv/bin/python impact/run.py test   run the frozen set-up once on test
  python3 impact/run.py sheet           write the blank sheet for human labelling
"""

import csv
import json
import sys
import time
from pathlib import Path

from evaluate import HERE, bootstrap, keyword_scores, load, measures, pick_threshold, proposals, verdict

RESULTS = HERE / "results"
FROZEN = RESULTS / "frozen.json"
MODEL = "english"  # the test data is in English
WORDINGS = {
    "one choice over all steps": "choice",
    "per-step questions": "questions",
    "change and step together, affect": "Does the policy change affect this process step?",
    "change and step together, must change": "Must this process step change for the process to follow the new policy?",
}


def laya_scores(router, changes, steps, wording):
    scores = {}
    for change in changes:
        row = {}
        if WORDINGS[wording] == "choice":
            question = {"step": {"type": "choice", "instructions": "Which process step has to change because of this policy change?",
                                 "criteria": {s["id"]: f"{s['name']}: {s['description']}" for s in steps}}}
            row = router.predict(change["text"], question, model=MODEL)["answers"]["step"]["probabilities"]
        elif WORDINGS[wording] == "questions":
            questions = {s["id"]: {"type": "noul", "instructions":
                         f"Does this policy change require a change to the step '{s['name']}'? The step: {s['description']}"}
                         for s in steps}
            answers = router.predict(change["text"], questions, model=MODEL)["answers"]
            row = {sid: answers[sid]["noul"] for sid in answers}
        else:
            question = {"affected": {"type": "noul", "instructions": WORDINGS[wording]}}
            for s in steps:
                state = f"Policy change: {change['text']}\nProcess step: {s['name']}. {s['description']}"
                row[s["id"]] = router.predict(state, question, model=MODEL)["answers"]["affected"]["noul"]
        scores[change["id"]] = row
    return scores


def router():
    from laya import Router
    return Router()


def versions():
    import laya
    cache = Path.home() / ".cache/huggingface/hub/models--convaiinnovations--laya/refs/main"
    return {"laya": laya.__version__, "model": MODEL, "checkpoint": cache.read_text().strip() if cache.exists() else "unknown"}


def rounded(m):
    return {k: round(v, 3) for k, v in m.items()}


def stage_dev():
    steps, changes = load()
    dev = [c for c in changes if c["split"] == "dev"]
    keyword = keyword_scores(dev, steps)
    # At least one shared word stem: a search that matches nothing is not a search (see PROTOCOL.md).
    keyword_threshold = max(1.0, pick_threshold(keyword, dev))
    model, options = router(), {}
    for wording in WORDINGS:
        started = time.time()
        scores = laya_scores(model, dev, steps, wording)
        threshold = pick_threshold(scores, dev)
        result = measures(proposals(scores, threshold), dev)
        options[wording] = {"threshold": threshold, "dev": rounded(result), "seconds": round(time.time() - started, 1)}
        print(wording, options[wording], flush=True)
    # Prefer the wording that reaches the recall target with the least work for a person.
    best = min(options, key=lambda w: (options[w]["dev"]["steps_per_change"], -options[w]["dev"]["precision"]))
    frozen = {"wording": best, "threshold": options[best]["threshold"], "keyword_threshold": keyword_threshold,
              "keyword_dev": rounded(measures(proposals(keyword, keyword_threshold), dev)), "options": options, "versions": versions()}
    RESULTS.mkdir(exist_ok=True)
    FROZEN.write_text(json.dumps(frozen, indent=2) + "\n", encoding="utf8")
    print("Frozen:", best, frozen["threshold"], "keyword", keyword_threshold)


def stage_test():
    if not FROZEN.exists():
        sys.exit("Run the dev stage first.")
    out_path = RESULTS / "test.json"
    if out_path.exists():
        sys.exit(f"{out_path} exists. The protocol allows one run on test; delete it only for a new, declared run.")
    frozen = json.loads(FROZEN.read_text(encoding="utf8"))
    steps, changes = load()
    test = [c for c in changes if c["split"] == "test"]
    methods = {
        "Flag everything": {c["id"]: {s["id"] for s in steps} for c in test},
        "Keyword search": proposals(keyword_scores(test, steps), frozen["keyword_threshold"]),
    }
    started = time.time()
    scores = laya_scores(router(), test, steps, frozen["wording"])
    seconds = time.time() - started
    methods["Laya"] = proposals(scores, frozen["threshold"])
    results = {name: {**rounded(measures(p, test)), "interval": {k: [round(x, 3) for x in v] for k, v in bootstrap(p, test).items()}}
               for name, p in methods.items()}
    decision = verdict(measures(methods["Laya"], test), measures(methods["Keyword search"], test), len(steps))
    misses = {c["id"]: {"text": c["text"], "missed": sorted(set(c["affected"]) - methods["Laya"][c["id"]]),
                        "extra": sorted(methods["Laya"][c["id"]] - set(c["affected"]))} for c in test}
    report = {"results": results, "verdict": {k: (round(v, 3) if isinstance(v, float) else v) for k, v in decision.items()},
              "seconds": round(seconds, 1), "pairs": len(test) * len(steps), "per_change": misses, "scores": scores,
              "frozen": {k: frozen[k] for k in ("wording", "threshold", "keyword_threshold", "versions")}}
    out_path.write_text(json.dumps(report, indent=2) + "\n", encoding="utf8")
    print(json.dumps({"results": results, "verdict": report["verdict"]}, indent=1))


def stage_sheet():
    steps, changes = load()
    with open(HERE / "labelling-sheet.csv", "w", newline="", encoding="utf8") as f:
        writer = csv.writer(f)
        writer.writerow(["change_id", "policy_change", *[s["name"] for s in steps], "minutes_spent"])
        for change in changes:
            writer.writerow([change["id"], change["text"], *[""] * len(steps), ""])
    print(f"Wrote {HERE / 'labelling-sheet.csv'}. Put x in each step the change affects.")


if __name__ == "__main__":
    stages = {"dev": stage_dev, "test": stage_test, "sheet": stage_sheet}
    if len(sys.argv) != 2 or sys.argv[1] not in stages:
        print(__doc__)
        sys.exit(2)
    stages[sys.argv[1]]()
