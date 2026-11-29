# Walkthrough materials (#6)

Materials for the in-team Wizard-of-Oz walkthrough ([#6](https://github.com/boripema/dsp-zpc-f3/issues/6)): the two tasks, Review (S2, c07) and Trace (S3, c02), on Hanna's paper screens. This folder holds the materials only. Walkthrough notes and results go on the shared Drive page linked in Plan, never here.

All candidates, policies and decisions are synthetic. The c02 case record and the rejection-communication v3 change come from the PAPRIKA run in `policy-layer/results/cases/c02-kept-older-version.md`. The c07 screen is Hanna's paper scenario and differs from c07 in `prototype/candidates.json`.

## Files

| Folder | What it is | Use it when |
|---|---|---|
| `kit/` | Printable kit (4 A4 pages): run sheet, cut-out response cards for both tasks, observation sheet. `woz-kit.html` is the source of the PDF. | The walkthrough is in person, with paper screens and cards |
| `wizard-cards/` | Wizard console. The facilitator sees the task text, the cards and a note log; the reviewer sees only the current screen or card, full screen. Keys switch cards. | The walkthrough is a video call and the facilitator shares their screen |
| `self-test/` | Self-guided version. The reviewer clicks through both tasks, types notes per screen and answers questions; the owner sees a Results tab and can export CSV. | The reviewer works on their own laptop, for example during a voice call |

## Live versions

The pages were built as claude.ai artifacts. Saving answers works only on the live self-test link; opened from this repo, the self-test page runs in preview mode and saves nothing (the CSV download still shows the text to copy).

- Wizard console: https://claude.ai/artifact/46ucBuCX9zN4xKj3Zeiyq2
- Self-test: https://claude.ai/artifact/MLEZTTPbrTijkZcmjS9Nhv

Both are owned by Alexis; ask for access.

## Before using them

- Keep the cards, the kit's pages 2–3 and the wizard console away from the reviewer: they show where the deliberately poor answers are.
- On S3, the trace task shows only the current rule (a "v3" sticky over the V2 entry). Show the c02 case record (v2 applied) only when the reviewer asks for it.
- Known mismatches with PAPRIKA on Hanna's S3: scoring criteria is section 2.2 (S3 shows 2.1), and the reasons given to c02 are "domain: 0 points; skills: 0 points" (S3 shows "your experience does not match").

## AI use

The kit and both pages were drafted with Claude (Claude Code) on 29 November 2026 and checked by Alexis. Log this in the AI usage log (Appendix E, [#16](https://github.com/boripema/dsp-zpc-f3/issues/16)).
