# F3 Deliverable 2 handoff

Status as of 27 November 2026. The material in this folder is a draft for the F3 team.

## Start here

- [Report source](main.tex) and [compiled draft](main.pdf). The core is four A4 pages. Statements and Appendices A–F follow. Red text marks the evidence still needed.
- [Editable stakeholder deck](F3-stakeholder-presentation.pptx) and [offline PDF](F3-stakeholder-presentation.pdf). The PowerPoint includes notes for a 14-minute rehearsal.
- [Course checklist and rubric](CHECKLIST.md). It covers the report, stakeholder talk, final submission and symposium.
- [F3 Drive folder](https://drive.google.com/drive/folders/1qCWtWTP7YkKLNfPiL9XqtlwEsXvQNY2y?usp=drive_link) and [GitHub issues](https://github.com/boripema/dsp-zpc-f3/issues). Use Plan in Drive for task updates. It syncs with GitHub. The shared Overleaf project, shared editable deck and latest Plan refresh are unverified.

## Next work

| Item | Next action |
| --- | --- |
| [Stakeholder booking](https://github.com/boripema/dsp-zpc-f3/issues/1) | Andrea, Jasper, Hanna, Alexis and Maggie replied. Their only overlap was Wednesday 9 December in the morning. Bor sent the follow-up to Tom and Maarten on 27 November. Confirm their replies and the exact 30-minute slot before booking. [Datumprikker](https://datumprikker.nl/p5xsyk5vb5bv68y9) |
| [Hanna’s clickable prototype](https://github.com/boripema/dsp-zpc-f3/issues/5) | By end of Monday 30 November, link a working Figma prototype from the paper screens. Check review and sign-off, then the trace path from the incomplete current-rule response to the rule that applied. |
| [Alexis’s walkthrough record](https://github.com/boripema/dsp-zpc-f3/issues/6) | By end of Monday, run both tasks with Maggie and link dated notes with screen IDs, observed actions and any prompts or quotes. The WhatsApp handoff is already sent. |
| [Maggie’s human baseline](https://github.com/boripema/dsp-zpc-f3/issues/7) | By end of Monday, complete rows t01–t30 in the [blank pilot worksheet](https://github.com/boripema/dsp-zpc-f3/blob/policy-layer/policy-layer/impact/labelling-sheet.csv). Mark affected steps or none and record elapsed time. The case IDs and named steps match the pilot. The original step descriptions and independently checked labels are still needed for a direct comparison. |
| [Speaking parts and slides](https://github.com/boripema/dsp-zpc-f3/issues/20) | Each person owns one slide about their own work and presents that part. Bor and Jasper integrate and rehearse. Use one editable deck linked from Drive and the issue. |
| [Report and declarations](https://github.com/boripema/dsp-zpc-f3/issues/19) | The internal draft target is Tuesday 1 December. Start the shared Overleaf project from this source, add missing evidence and collect all five [AI declarations](https://github.com/boripema/dsp-zpc-f3/issues/18). The final PDF is due Friday 11 December at 23:59 Amsterdam time. [Canvas announcement](https://canvas.uva.nl/courses/59837/discussion_topics/1189307) |
| [Final prototyping workshop](https://canvas.uva.nl/courses/59837/pages/information-workshops-groups-and-location) | F3 is scheduled Friday 4 December, 15:00–16:00. Confirm the attendance arrangement and capture evidence for the test plan and impact–effort grid. |
| [Recruiter introduction](https://github.com/boripema/dsp-zpc-f3/issues/23) | Alexis can introduce the contact once they agree. The 22 October approval covers interviews and reactions to a short demo. A separate outside usability task needs written approval. Keep collected participant data on approved university storage. [Approval and scope](https://canvas.uva.nl/courses/59837/assignments/719119) |

## Presentation

The main story is a complete synthetic hiring case in PAPRIKA. Show how a proposed rejection is held until named sign-off. In a separate saved run, the case applied v2 after v3 was published.

- **Slides 4–5** contain the saved runs. A fresh live run and recording are pending. [Release record](https://github.com/boripema/dsp-zpc-f3/blob/policy-layer/policy-layer/results/cases/c02-forged-signoff-held.md) · [Policy version record](https://github.com/boripema/dsp-zpc-f3/blob/policy-layer/policy-layer/results/cases/c02-kept-older-version.md)
- **Slide 6** shows 35 of 35 scripted checks from 5 November on synthetic cases. Human usability and fairness outcomes remain unverified. [Run log](https://github.com/boripema/dsp-zpc-f3/blob/policy-layer/policy-layer/results/scenarios.md)
- **Slide 7** shows the Laya pilot. Laya found 92% of labelled affected steps and flagged 10.3 of 14 per change. Keyword search found 72% and flagged 4.0. The pilot required at least 80% found and no more than 7 steps to review. The prototype uses explicit rule-to-step links. [Pilot results](https://github.com/boripema/dsp-zpc-f3/blob/policy-layer/policy-layer/impact/RESULTS.md)
- **Slide 9** asks which policy changes should send an open case back for review and what evidence the case record should preserve.

Use the [recording plan](DEMO.md) for the demo. The local control file holds internal coordination. Keep the existing issues and Plan as the team’s task list.

## Walkthrough

Use Hanna’s paper screens if the clickable version is still in progress. Record date, case ID, screen ID, prompts, actions and one exact quote where captured.

1. **Review (S2, c07).** Ask why the application was rejected and what has to happen before the letter can leave.
2. **Trace (S3, c02).** Ask for the reason, signer and applied rule after a policy change. Show only current v3 first. Reveal the c02 record with applied v2 when the reviewer finds it or asks for the actual case record.

## Build

From this folder, run `tectonic main.tex` for the report. To regenerate the deck, install `pptxgenjs@3.12.0` and run `node build-slides.cjs F3-stakeholder-presentation.pptx`. The checked PDFs are ready to open.
