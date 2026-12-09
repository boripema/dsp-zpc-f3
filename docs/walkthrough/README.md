# Walkthrough materials (#6)

Materials for the in-team Wizard-of-Oz walkthrough ([#6](https://github.com/boripema/dsp-zpc-f3/issues/6)): the two tasks, Review (S2, c07) and Trace (S3, c02), on Hanna's paper screens. This folder holds the materials only. Walkthrough notes and results go on the shared Drive page linked in Plan, never here.

All candidates, policies and decisions are synthetic. The c02 case record and the rejection-communication v3 change come from the PAPRIKA run in `policy-layer/results/cases/c02-kept-older-version.md`. The c07 screen is Hanna's paper scenario and differs from c07 in `prototype/candidates.json`.

## Files

| Folder | What it is | Use it when |
|---|---|---|
| `kit/` | Printable kit (4 A4 pages): run sheet, cut-out response cards for both tasks, observation sheet. `woz-kit.html` is the source of the PDF. | The walkthrough is in person, with paper screens and cards |
| `wizard-cards/` | Wizard console. The facilitator sees the task text, the cards and a note log; the reviewer sees only the current screen or card, full screen. Keys switch cards. | The walkthrough is a video call and the facilitator shares their screen |
| `self-test/` | Self-guided version. The reviewer clicks through both tasks, types notes per screen and answers questions; the owner sees a Results tab and can export CSV. | The reviewer works on their own laptop, for example during a voice call |
| `usability-session/` | Face-to-face session page for the usability test (#8), run on the moderator's laptop. The participant is guided step by step (welcome, background, tasks 1–4 of the test script in the `prototype/` screens, follow-up questions and ratings, closing); the moderator's hidden panel (M) holds the participant code, consent check, notes and observations. Tasks are timed automatically, clicks are logged, and everything exports as one CSV. Nothing is stored online; the data stays in that browser until cleared. | Only after written ethics approval (#2). Move each CSV to UvA Research Drive and clear the page before the next participant |
| `prototype/` | Clickable prototype driven by the policy layer: candidates c01–c08 from `prototype/candidates.json`, the six versioned policies, scoring and routing as in `policy_layer/steps.py`, policy snapshots, the release gate and the c02 case record. Covers the four tasks of the usability test script; press M for the moderator panel. | Reference or backup for the usability test (#8) and for the clickable Figma (#5) |

The `prototype/` page follows PAPRIKA's data, so its c07 is the PAPRIKA candidate (escalated because years of experience are missing). The kit, the wizard console and the self-test follow Hanna's paper c07 instead. "Ask for more" in the prototype is a design proposal and not part of the PAPRIKA run.

## Live versions

The pages were built as claude.ai artifacts. Saving answers works only on the live self-test link; opened from this repo, the self-test page runs in preview mode and saves nothing (the CSV download still shows the text to copy).

- Wizard console: https://claude.ai/artifact/46ucBuCX9zN4xKj3Zeiyq2
- Self-test: https://claude.ai/artifact/MLEZTTPbrTijkZcmjS9Nhv
- Prototype: https://claude.ai/artifact/Ettz7Ubee2hf3rsaSyBQqr
- Usability session: https://claude.ai/artifact/K31oNPKsNqckTdHpeFcAMi

`usability-session/F3-HR-interview-script.docx` is the printable script for the HR interview (#23, #8): opening with the study overview and consent, the five interview questions with probes (Q1–Q4 before the prototype is shown), Task 3 on the prototype, question 5 on the fictional example with the usability script's closing ratings, closing, and the steps after the interview, with space for notes under each question.

`usability-session/F3-usability-task3-script-and-notes.docx` is the printable pack for Task 3 of the F3 Usability Test Script Version 2 (reconstruct the c02 decision in the Countersign record): two pages of moderator guide (preparation, opening and consent script, task procedure, keyboard shortcuts of the Task 3 page, closing, after the session) and two pages of handwritten notes (the four checkpoints with their answers, time and help given, observations, the follow-up question, problems with a 0–4 severity, and the evidence reference for the report). Keep the filled-in sheets and their scans on UvA Research Drive, not in this repository.

The usability-session page names case c07 in tasks 1–2 and candidate c02 in task 3, so the participant knows which case to use; otherwise the task text, follow-up questions, ratings and closing questions are those of the F3 Usability Test Script Version 1.

Both are owned by Alexis; ask for access.

## Before using them

- Keep the cards, the kit's pages 2–3 and the wizard console away from the reviewer: they show where the deliberately poor answers are.
- On S3, the trace task shows only the current rule (a "v3" sticky over the V2 entry). Show the c02 case record (v2 applied) only when the reviewer asks for it.
- Known mismatches with PAPRIKA on Hanna's S3: scoring criteria is section 2.2 (S3 shows 2.1), and the reasons given to c02 are "domain: 0 points; skills: 0 points" (S3 shows "your experience does not match").

## AI use

The kit and all four pages were drafted with Claude (Claude Code) on 29 November 2026 and checked by Alexis. Log this in the AI usage log (Appendix E, [#16](https://github.com/boripema/dsp-zpc-f3/issues/16)).
