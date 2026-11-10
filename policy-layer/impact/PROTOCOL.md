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
