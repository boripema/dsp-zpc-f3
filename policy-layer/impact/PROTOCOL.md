# Model test: which steps does a policy change affect?

Deliverable 1 says: "We want to try Laya, a small open model we can run ourselves, to propose which steps a policy change affects; it must beat a person searching the task descriptions." The risk behind it, also from Deliverable 1: "When a policy changes, people miss tasks it affects."

This protocol was written before Laya saw any of the test data.

## Status of this run

This is a pilot. Claude wrote the changes, the labels and the thresholds below, so nobody independent has checked them yet. Before the result goes in Deliverable 2:

1. Two team members label the changes independently, with `labelling-sheet.csv`. Compare the labels and settle the differences.
2. The team confirms or changes the thresholds below, before seeing new results.
3. A team member does the person baseline (see below).

## Task

Input: one policy change in plain language, and 14 process steps with their descriptions.
Output: the steps the change affects. A person confirms the proposal, so the model never changes a process on its own.

A step counts as affected if what it does, shows or records has to change for the process to follow the new policy.

## Data

- `data/steps.json`: the 14 work steps of the slice.
- `data/changes.json`: 40 synthetic policy changes. 10 are for development (`dev`) and 30 for the final comparison (`test`).

## Methods

| Method | What it does |
|---|---|
| Flag everything | Every step is proposed. Finds all, saves no work. |
| Keyword search | Proposes a step when the change and the step share enough word stems. A simple stand-in for searching the descriptions. |
| Laya | Asks Laya, per step, whether the change affects it, and proposes the step above a threshold. |
| Person | A team member searches the task descriptions and fills in the sheet, with the time it took. Not part of this pilot. |

## Rules for the comparison

Everything that can be tuned is chosen on `dev` only: the question wording, the threshold and the keyword threshold. For each method the threshold is the strictest one that reaches a recall of at least 0.90 on `dev`. The choice is then frozen in `results/frozen.json`, and `test` is run once.

Measures on `test`, counted per pair of change and step:

- Recall, the main measure: the share of affected steps that were proposed. A missed step keeps running on an old rule.
- Steps to check per change: how many steps a person has to look at.
- Precision: the share of proposed steps that are really affected.
- Changes with nothing missed.

Uncertainty: 95% bootstrap intervals over changes (10,000 resamples, seed 7).

## What counts as better

Set before running. Laya beats keyword search on `test` if either holds:

- its recall is at least 0.10 higher, and it does not propose more steps per change; or
- its recall is not lower, and it proposes at least 1 step fewer per change.

Laya is usable at all only if its recall on `test` is at least 0.80 and it proposes at most 7 of the 14 steps per change. If it fails, that is the result and it goes in the report. Deliverable 2 asks for the model against its baseline, including when the model does not beat it.

## Changes made after the first look at `dev`

The test data had not been used when these changes were made.

- Added a fourth wording, one `choice` question over all steps, after the first three proposed most steps on `dev`.
- Keyword search now needs at least one shared word stem. On `dev` it only reached the recall target at threshold 0, which proposes every step and is the same as "Flag everything". Comparing Laya with that would say nothing about keyword search.

## What this test cannot show

- 40 changes on 14 steps of one slice say little about other processes.
- The changes are synthetic, and one author wrote changes, descriptions and labels, so they may fit each other too well.
- It does not measure whether people trust or check the proposals.

## Added after the pilot (27 Nov 2026)

Written after the pilot result on `test` (see `RESULTS.md`), before any of the methods below were run. Everything above, and the pilot result, stays as it is.

### Why

- In the pilot, one `choice` question over all steps often found the main step of a change but missed the second one. Each policy already lists the steps it applies to (`applies_to` in `policies/`). Asking first which policy a change is about, and then proposing that policy's steps, may keep the main step and bring the second one along.
- Keyword search misses changes written in other words than the step descriptions. Sentence embeddings compare meaning instead of shared words.

### What was looked at before writing this

Claude checked how the labels relate to the policies' step lists, on `dev` and also on `test`. In 9 of the 10 `dev` changes and 26 of the 30 `test` changes, all affected steps fall within the list of one policy. Because `test` was looked at, the result of "Laya, policy first" on t01–t30 is exploratory, not a clean test. A clean test needs new changes (see "Still open").

### New methods

| Method | What it does |
|---|---|
| Laya, policy first | One Laya `choice` question, "Which policy is this change about?", over the 6 policies, each described by its title and summary. It proposes the most likely policy, and any other policy at or above the threshold, with all the steps in their `applies_to`. |
| Embeddings | Turns the change and each step (name and description) into vectors with the small open model `sentence-transformers/all-MiniLM-L6-v2`, run locally, and proposes every step whose cosine similarity is at or above the threshold. |

Fixed before running:

- One question wording per method, as above. No wordings are tried on `dev`.
- Thresholds follow the rule above: the strictest one that reaches a recall of at least 0.90 on `dev`. They are frozen in `results/frozen-after-pilot.json`, with the model versions, before `test` is run once.
- "Laya, policy first" has no fallback. Four steps are in no policy's list (`g_knock`, `g_invite`, `t_notify`, `t_rebase`), so this method can never propose them. The report counts how many affected steps are lost this way, because it also shows where the policies do not cover the process.

### Answer key

- On `test`, the main answer key is the one settled in issue #25: one team member labels t01–t30 blind, and two team members settle the cells where those labels and Claude's differ. This replaces step 1 of "Status of this run".
- Every method is scored against that key: flag everything, keyword search, the pilot's Laya, the two new methods and the person baseline (issue #7). Scores against Claude's labels are reported next to them, so the pilot stays comparable.
- `dev` keeps Claude's labels, so the thresholds are chosen on those.

### What counts as better

The rules in "What counts as better" above apply to each new method against keyword search, including the usability limits (recall at least 0.80, at most 7 steps per change). With 30 changes the intervals stay wide, so a difference that falls inside both intervals is reported as no clear difference. The person baseline is reported with its time per change, next to the methods.

### Order

1. The team confirms this section in issue #26, before any run.
2. Run both new methods on `dev` and freeze the thresholds.
3. Once #25 is done, run both new methods once on `test`, score every method against the new answer key, and add the result to `RESULTS.md`.

### Still open

- A clean test of "Laya, policy first" needs 10 to 15 new changes, written by a team member without looking at `policies/`, and labelled by another team member.
