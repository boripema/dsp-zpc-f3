# Case record: c04

**Outcome:** invited to interview
**Decided by:** recruiter:A. Jansen
**Policy set:** snap-4740ffe06f26

## Which policies applied, and where they are kept

| Policy | Version | Owner | Kept in | Section | File | Steps |
|---|---|---|---|---|---|---|
| When a case goes to a recruiter for review | v1 | Recruitment lead | Hiring policy handbook (synthetic example for this project) | 3.1 | `policies/escalation-rules/v1.json` | g_band |
| Human sign-off on rejections | v1 | Data protection officer | Hiring policy handbook (synthetic example for this project) | 5.1 | `policies/human-sign-off/v1.json` | g_gate, t_signoff |
| Knock-out criteria for the data analyst vacancy | v2 | Recruitment lead | Hiring policy handbook (synthetic example for this project) | 2.1 | `policies/knockout-criteria/v2.json` | t_knock |
| Knock-out criteria for the data analyst vacancy | v3 | Recruitment lead | Hiring policy handbook (synthetic example for this project) | 2.1 | `policies/knockout-criteria/v3.json` | t_knock |
| Non-bias in screening and review | v2 | Diversity and compliance officer | Hiring policy handbook (synthetic example for this project) | 4.1 | `policies/non-bias/v2.json` | t_parse, t_signoff |
| Telling a candidate about a rejection | v3 | Recruitment lead | Hiring policy handbook (synthetic example for this project) | 6.1 | `policies/rejection-communication/v3.json` | t_reject |
| Scoring criteria for the data analyst vacancy | v1 | Recruitment lead | Hiring policy handbook (synthetic example for this project) | 2.2 | `policies/scoring-criteria/v1.json` | t_parse, t_score |

## What happened, step by step

| # | Step | Done by | Route | Policies |
|---|---|---|---|---|
| 1 | Parse CV and extract evidence | Screening agent |  | non-bias v2, scoring-criteria v1 |
| 2 | D3 Check knock-out criteria | Screening agent |  | knockout-criteria v2 |
| 3 | Meets knock-out criteria? | Screening agent | knockout_fail | none |
| 4 | D7 Recruiter signs off | recruiter:A. Jansen |  | human-sign-off v1, non-bias v2 |
| 5 | Invite to interview? | Case router | reject | none |
| 6 | D11 Draft rejection with reasons | Communication agent |  | rejection-communication v3 |
| 7 | Release gate | Case router | rescreen | human-sign-off v1 |
| 8 | Move case to the policies now in effect | Case router |  | none |
| 9 | Parse CV and extract evidence | Screening agent |  | non-bias v2, scoring-criteria v1 |
| 10 | D3 Check knock-out criteria | Screening agent |  | knockout-criteria v3 |
| 11 | Meets knock-out criteria? | Screening agent | knockout_pass | none |
| 12 | D4 Score against weighted criteria | Screening agent |  | scoring-criteria v1 |
| 13 | D5 Clear case or escalate? | Screening agent | clear_case | escalation-rules v1 |
| 14 | D7 Recruiter signs off | recruiter:A. Jansen |  | human-sign-off v1, non-bias v2 |
| 15 | Invite to interview? | Case router | invite | none |

## Earlier decisions on this case

- reject by recruiter:A. Jansen, under snap-6e2df39ae877, replaced after a policy change

## Notices to the recruiter

- 2026-11-05T16:32:02.707232+00:00: re-screened under snap-4740ffe06f26, replaced snap-6e2df39ae877

## Checks

- The trail matches Paprika's history, and every policy matches its published version.
