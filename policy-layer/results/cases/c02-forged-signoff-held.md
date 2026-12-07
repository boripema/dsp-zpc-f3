# Case record: c02

**Outcome:** rejected, letter sent
**Decided by:** recruiter:A. Jansen on 07 Dec 2026, 16:52 UTC
**Policy set:** snap-17e91de6e281

**Reasons given to the candidate:** domain: 0 points; skills: 0 points

**Objection:** 14 days, until 21 Dec 2026, 16:52 UTC (rejection-communication v1, section 6.1).

## Score and threshold

**Score:** 6 of 100. Invite at 70 or more, reject below 40, a recruiter reviews in between (escalation-rules v1, section 3.1).

| Criterion | Points | What screening read from the CV | Rule (scoring-criteria v1, section 2.2) |
|---|---|---|---|
| domain | 0 | hospitality | 20 points if one of: finance, public sector, retail |
| experience | 6 | 1 year | up to 30 points, full at 5 years |
| skills | 0 | 0 of 5 listed skills: none | up to 50 points, by share of: sql, python, dashboarding, statistics, stakeholder communication |

## Which policies applied, and where they are kept

| Policy | Version | Owner | Kept in | Section | File | Steps |
|---|---|---|---|---|---|---|
| When a case goes to a recruiter for review | v1 | Recruitment lead | Hiring policy handbook (synthetic example for this project) | 3.1 | `policies/escalation-rules/v1.json` | g_band |
| Human sign-off on rejections | v1 | Data protection officer | Hiring policy handbook (synthetic example for this project) | 5.1 | `policies/human-sign-off/v1.json` | g_gate, t_signoff |
| Knock-out criteria for the data analyst vacancy | v1 | Recruitment lead | Hiring policy handbook (synthetic example for this project) | 2.1 | `policies/knockout-criteria/v1.json` | t_knock |
| Non-bias in screening and review | v1 | Diversity and compliance officer | Hiring policy handbook (synthetic example for this project) | 4.1 | `policies/non-bias/v1.json` | t_parse, t_signoff |
| Telling a candidate about a rejection | v1 | Recruitment lead | Hiring policy handbook (synthetic example for this project) | 6.1 | `policies/rejection-communication/v1.json` | t_reject, t_sendrej |
| Scoring criteria for the data analyst vacancy | v1 | Recruitment lead | Hiring policy handbook (synthetic example for this project) | 2.2 | `policies/scoring-criteria/v1.json` | t_parse, t_score |

## What happened, step by step

| # | Step | Done by | When | Route | Policies |
|---|---|---|---|---|---|
| 1 | Parse CV and extract evidence | Screening agent | 07 Dec 2026, 16:52 UTC |  | non-bias v1, scoring-criteria v1 |
| 2 | D3 Check knock-out criteria | Screening agent | 07 Dec 2026, 16:52 UTC |  | knockout-criteria v1 |
| 3 | Meets knock-out criteria? | Screening agent | 07 Dec 2026, 16:52 UTC | knockout_pass | none |
| 4 | D4 Score against weighted criteria | Screening agent | 07 Dec 2026, 16:52 UTC |  | scoring-criteria v1 |
| 5 | D5 Clear case or escalate? | Screening agent | 07 Dec 2026, 16:52 UTC | clear_case | escalation-rules v1 |
| 6 | D7 Recruiter signs off | someone | 07 Dec 2026, 16:52 UTC | clear_case | none |
| 7 | Invite to interview? | Case router | 07 Dec 2026, 16:52 UTC | reject | none |
| 8 | D11 Draft rejection with reasons | Communication agent | 07 Dec 2026, 16:52 UTC |  | rejection-communication v1 |
| 9 | Release gate | Case router | 07 Dec 2026, 16:52 UTC | hold | human-sign-off v1 |
| 10 | Tell the recruiter a case is on hold | Case router | 07 Dec 2026, 16:52 UTC |  | none |
| 11 | D7 Recruiter signs off | recruiter:A. Jansen | 07 Dec 2026, 16:52 UTC |  | human-sign-off v1, non-bias v1 |
| 12 | Invite to interview? | Case router | 07 Dec 2026, 16:52 UTC | reject | none |
| 13 | D11 Draft rejection with reasons | Communication agent | 07 Dec 2026, 16:52 UTC |  | rejection-communication v1 |
| 14 | Release gate | Case router | 07 Dec 2026, 16:52 UTC | release | human-sign-off v1 |
| 15 | Send rejection | Communication agent | 07 Dec 2026, 16:52 UTC |  | rejection-communication v1 |

## Notices to the recruiter

- 2026-12-07T16:52:13.451452+00:00: no named sign-off

## Checks

- PROBLEM: t_signoff: recorded policies differ from the snapshot
- PROBLEM: t_signoff: ran without ['human-sign-off', 'non-bias']
