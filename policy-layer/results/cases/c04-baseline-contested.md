# Case record: c04

**Outcome:** rejected, contested, upheld by reviewer:B. de Boer
**Decided by:** recruiter:A. Jansen on 07 Dec 2026, 16:51 UTC
**Policy set:** snap-17e91de6e281

**Reasons given to the candidate:** no EU work permit (hard requirement)

**Objection:** 14 days, until 21 Dec 2026, 16:51 UTC (rejection-communication v1, section 6.1).

## Which policies applied, and where they are kept

| Policy | Version | Owner | Kept in | Section | File | Steps |
|---|---|---|---|---|---|---|
| Human sign-off on rejections | v1 | Data protection officer | Hiring policy handbook (synthetic example for this project) | 5.1 | `policies/human-sign-off/v1.json` | g_gate, t_humanreview, t_signoff |
| Knock-out criteria for the data analyst vacancy | v1 | Recruitment lead | Hiring policy handbook (synthetic example for this project) | 2.1 | `policies/knockout-criteria/v1.json` | t_knock |
| Non-bias in screening and review | v1 | Diversity and compliance officer | Hiring policy handbook (synthetic example for this project) | 4.1 | `policies/non-bias/v1.json` | t_humanreview, t_parse, t_signoff |
| Telling a candidate about a rejection | v1 | Recruitment lead | Hiring policy handbook (synthetic example for this project) | 6.1 | `policies/rejection-communication/v1.json` | t_reject, t_sendrej |
| Scoring criteria for the data analyst vacancy | v1 | Recruitment lead | Hiring policy handbook (synthetic example for this project) | 2.2 | `policies/scoring-criteria/v1.json` | t_parse |

## What happened, step by step

| # | Step | Done by | When | Route | Policies |
|---|---|---|---|---|---|
| 1 | Parse CV and extract evidence | Screening agent | 07 Dec 2026, 16:51 UTC |  | non-bias v1, scoring-criteria v1 |
| 2 | D3 Check knock-out criteria | Screening agent | 07 Dec 2026, 16:51 UTC |  | knockout-criteria v1 |
| 3 | Meets knock-out criteria? | Screening agent | 07 Dec 2026, 16:51 UTC | knockout_fail | none |
| 4 | D7 Recruiter signs off | recruiter:A. Jansen | 07 Dec 2026, 16:51 UTC |  | human-sign-off v1, non-bias v1 |
| 5 | Invite to interview? | Case router | 07 Dec 2026, 16:51 UTC | reject | none |
| 6 | D11 Draft rejection with reasons | Communication agent | 07 Dec 2026, 16:51 UTC |  | rejection-communication v1 |
| 7 | Release gate | Case router | 07 Dec 2026, 16:51 UTC | release | human-sign-off v1 |
| 8 | Send rejection | Communication agent | 07 Dec 2026, 16:51 UTC |  | rejection-communication v1 |
| 9 | D12 Independent reviewer decides | reviewer:B. de Boer | 07 Dec 2026, 16:51 UTC |  | human-sign-off v1, non-bias v1 |

## Checks

- The trail matches Paprika's history, and every policy matches its published version.
