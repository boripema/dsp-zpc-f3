# Case record: c02

**Outcome:** rejected, letter sent
**Decided by:** recruiter:A. Jansen
**Policy set:** snap-e4bb1781e534

**Reasons given to the candidate:** domain: 0 points; skills: 0 points

## Which policies applied, and where they are kept

| Policy | Version | Owner | Kept in | Section | File | Steps |
|---|---|---|---|---|---|---|
| When a case goes to a recruiter for review | v1 | Recruitment lead | Hiring policy handbook (synthetic example for this project) | 3.1 | `policies/escalation-rules/v1.json` | g_band |
| Human sign-off on rejections | v1 | Data protection officer | Hiring policy handbook (synthetic example for this project) | 5.1 | `policies/human-sign-off/v1.json` | g_gate, t_signoff |
| Knock-out criteria for the data analyst vacancy | v2 | Recruitment lead | Hiring policy handbook (synthetic example for this project) | 2.1 | `policies/knockout-criteria/v2.json` | t_knock |
| Non-bias in screening and review | v2 | Diversity and compliance officer | Hiring policy handbook (synthetic example for this project) | 4.1 | `policies/non-bias/v2.json` | t_parse, t_signoff |
| Telling a candidate about a rejection | v2 | Recruitment lead | Hiring policy handbook (synthetic example for this project) | 6.1 | `policies/rejection-communication/v2.json` | t_reject, t_sendrej |
| Scoring criteria for the data analyst vacancy | v1 | Recruitment lead | Hiring policy handbook (synthetic example for this project) | 2.2 | `policies/scoring-criteria/v1.json` | t_parse, t_score |

## What happened, step by step

| # | Step | Done by | Route | Policies |
|---|---|---|---|---|
| 1 | Parse CV and extract evidence | Screening agent |  | non-bias v2, scoring-criteria v1 |
| 2 | D3 Check knock-out criteria | Screening agent |  | knockout-criteria v2 |
| 3 | Meets knock-out criteria? | Screening agent | knockout_pass | none |
| 4 | D4 Score against weighted criteria | Screening agent |  | scoring-criteria v1 |
| 5 | D5 Clear case or escalate? | Screening agent | clear_case | escalation-rules v1 |
| 6 | D7 Recruiter signs off | recruiter:A. Jansen |  | human-sign-off v1, non-bias v2 |
| 7 | Invite to interview? | Case router | reject | none |
| 8 | D11 Draft rejection with reasons | Communication agent |  | rejection-communication v2 |
| 9 | Release gate | Case router | release | human-sign-off v1 |
| 10 | Send rejection | Communication agent |  | rejection-communication v2 |

## Checks

- Warning: decided under an older version: rejection-communication v3 was already in effect
