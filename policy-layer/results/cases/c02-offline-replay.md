# Case record: c02 (offline replay, no Paprika)

**Outcome:** rejected, letter sent
**Decided by:** recruiter:A. Jansen on 05 Nov 2026, 09:22 UTC
**Policy set:** snap-5ccb8c7b1802

**Reasons given to the candidate:** skills: 0.0 points; domain: 0.0 points

**Objection:** 28 days, until 03 Dec 2026, 09:30 UTC (rejection-communication v2, section 6.1).

## Score and threshold

**Score:** 6.0 of 100. Invite at 70 or more, reject below 40, a recruiter reviews in between (escalation-rules v1, section 3.1).

| Criterion | Points | What screening read from the CV | Rule (scoring-criteria v1, section 2.2) |
|---|---|---|---|
| skills | 0.0 | 0 of 5 listed skills: none | up to 50 points, by share of: sql, python, dashboarding, statistics, stakeholder communication |
| experience | 6.0 | 1 year | up to 30 points, full at 5 years |
| domain | 0.0 | hospitality | 20 points if one of: finance, public sector, retail |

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

| # | Step | Done by | When | Route | Policies |
|---|---|---|---|---|---|
| 1 | Parse CV and extract evidence | Screening agent | 05 Nov 2026, 09:02 UTC |  | non-bias v2, scoring-criteria v1 |
| 2 | D3 Check knock-out criteria | Screening agent | 05 Nov 2026, 09:04 UTC |  | knockout-criteria v2 |
| 3 | Meets knock-out criteria? | Screening agent | 05 Nov 2026, 09:06 UTC | knockout_pass | none |
| 4 | D4 Score against weighted criteria | Screening agent | 05 Nov 2026, 09:08 UTC |  | scoring-criteria v1 |
| 5 | D5 Clear case or escalate? | Screening agent | 05 Nov 2026, 09:10 UTC | clear_case | escalation-rules v1 |
| 6 | D7 Recruiter signs off | recruiter:A. Jansen | 05 Nov 2026, 09:22 UTC |  | human-sign-off v1, non-bias v2 |
| 7 | Invite to interview? | Case router | 05 Nov 2026, 09:24 UTC | reject | none |
| 8 | D11 Draft rejection with reasons | Communication agent | 05 Nov 2026, 09:26 UTC |  | rejection-communication v2 |
| 9 | Release gate | Case router | 05 Nov 2026, 09:28 UTC | release | human-sign-off v1 |
| 10 | Send rejection | Communication agent | 05 Nov 2026, 09:30 UTC |  | rejection-communication v2 |

## Checks

- Warning: decided under an older version: rejection-communication v2 was used, although v3 has been in effect since 2026-11-05; this case keeps v2 because the policy lets a running case finish on the version it started with
