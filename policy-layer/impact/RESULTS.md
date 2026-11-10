# Model test: pilot result

Run once on the 30 test changes, with the set-up frozen on the 10 development changes. Laya 0.4.24, English checkpoint `7b928d8`, no fine-tuning, on a laptop. Full data: `results/test.json`, `results/frozen.json`.

**This is a pilot.** Claude wrote the changes, the labels and the thresholds. See "Status of this run" in `PROTOCOL.md` for what the team must do before this counts.

## Result

| Method | Recall (95% interval) | Steps to check per change, of 14 | Precision | Changes with nothing missed |
|---|---|---|---|---|
| Flag everything | 1.00 | 14.0 | 0.09 | 100% |
| Laya, threshold 0.1665 | 0.92 (0.84 to 1.00) | 10.3 (9.4 to 11.1) | 0.12 | 90% |
| Keyword search, at least 1 shared stem | 0.72 (0.56 to 0.88) | 4.0 (3.0 to 5.0) | 0.24 | 73% |

**Laya is not usable under the rules set in advance.** Recall passes (0.92, limit 0.80), but it proposes 10.3 steps per change, and the limit is 7.

**Laya does not beat keyword search under those rules.** It finds 0.21 more of the affected steps, but a person has to check 6.3 more steps per change. The rules count a recall gain only if the work does not go up.

## What the numbers mean

Laya gets its recall by proposing most steps. Its precision of 0.12 is close to the 0.09 of proposing everything, so there is little real selection going on.

An extra check, not part of the rules set in advance: if a person only looks at the top few steps of each method's ranking, keyword search does better at every cut-off.

| Steps checked | Laya finds | Keyword search finds |
|---|---|---|
| 1 | 18% | 36% |
| 2 | 31% | 59% |
| 3 | 36% | 64% |
| 5 | 46% | 72% |

Keyword search has the opposite weakness. It misses changes written in other words than the step description, and a missed step is the risk this test is about.

On the development set, four question wordings were tried. Asking one question per step worked best. One `choice` over all steps often found the main step but gave the others a probability near 0, so it missed the second step of a change.

## What follows from this

- Laya, used as it comes, should not go in the process for this task.
- The model card reports a large gain from fine-tuning on one's own decisions, from 0.362 to 0.766 accuracy on its own benchmark. That needs far more labelled examples than these 40.
- Keyword search plus a person is the honest baseline to beat for now, and the person baseline from Deliverable 1 is still to be done.
- A policy that lists its own steps (`applies_to`) already answers the question for known policies. The model only matters when a new rule arrives as plain text.

## Limits

40 synthetic changes, one author for changes, step descriptions and labels, one slice of one process. The intervals are wide. Laya warns that this checkpoint has some invalid calibration values, so its probabilities may not be reliable as probabilities, though the threshold was set from data and does not rely on them being calibrated.
