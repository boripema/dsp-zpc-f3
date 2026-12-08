# Policy layer: scenario results

Run on 2026-12-07 17:52 against Paprika v0.13.2 (local stack). All candidates and policies are synthetic, and the recruiter, reviewer and candidate are scripted, so this shows what the system does and says nothing about how people behave.

**35 expectations passed, 0 failed.**

## 1. Baseline: policies as files, same outcomes as before

Eight synthetic candidates on version 1 of all policies. Expected: the outcomes of the 29 Sep prototype, now with every rule outside the code and a policy record at every step.

- **PASS** all 8 cases completed: ['completed']
- **PASS** same scores and decisions as the prototype
- **PASS** no problems in any case record

| Cand. | Score | Decision | Sign-off | Outcome | Steps with a policy record |
|---|---|---|---|---|---|
| c01 | 90 | invite | batch | invited to interview | 5 |
| c02 | 6 | reject | batch | rejected, letter sent | 8 |
| c03 | 58 | invite | individual | invited to interview | 6 |
| c04 | - | reject | batch | rejected, contested, upheld by reviewer:B. de Boer | 7 |
| c05 | 62 | invite | individual | invited to interview | 6 |
| c06 | 62 | invite | individual | invited to interview | 6 |
| c07 | 40 | reject | individual | rejected, letter sent | 9 |
| c08 | - | reject | batch | rejected, letter sent | 6 |


## 2. A policy change reaches every step it applies to in the next run

Three new versions are published while the process stays loaded: non-bias v2 (reviewers no longer see the name), knock-out criteria v2 (mbo allowed) and rejection communication v2 (28 days). The same process version then handles the same eight candidates.

- **PASS** all 8 cases completed: ['completed']
- **PASS** no new process version was needed
- **PASS** no problems in any case record

| Policy | Step | Times run | Versions used | All on new version |
|---|---|---|---|---|
| non-bias | t_parse | 8 | [2] | yes |
| non-bias | t_review | 5 | [2] | yes |
| non-bias | t_signoff | 8 | [2] | yes |
| non-bias | t_humanreview | 1 | [2] | yes |
| knockout-criteria | t_knock | 8 | [2] | yes |
| rejection-communication | t_reject | 3 | [2] | yes |
| rejection-communication | t_sendrej | 3 | [2] | yes |

- **PASS** every step of every changed policy ran on the new version
- **PASS** unchanged policies stayed on version 1: [1]
- **PASS** c08 (mbo) now passes the knock-out and is scored: score 64, decision invite
- **PASS** every letter states the new 28 days: 3 letters
- **PASS** no reviewer saw a name: [False]
- **PASS** earlier cases still trace to version 1

## 3. A change during a run, in_flight = keep

A case waits at sign-off when rejection communication v3 (21 days) is published. A running case keeps its policy set, so one candidate is judged by one set of rules. The risk from Deliverable 1 is that nobody can tell, so the layer must report it.

- **PASS** the case completed: ['completed']
- **PASS** the open case was reported as behind: [{'instance': '01a2516b-2b9e-7499-b482-9e334a941f7d', 'candidate_id': 'c02', 'newer': ['rejection-communication v3']}]
- **PASS** the letter kept the version the case started on
- **PASS** the case record warns that a newer version was in effect: ['decided under an older version: rejection-communication v2 was used, although v3 has been in effect since 2026-12-07; this case keeps v2 because the policy lets a running case finish on the version it started with']
- **PASS** the next run uses v3

## 4. A change during a run, in_flight = recheck

c04 has no work permit and is signed off as rejected. Before the letter leaves, knock-out criteria v3 drops that requirement and must reach running cases. Expected: the gate stops the letter, the case moves to the new policies, screening restarts and the recruiter is told.

- **PASS** the case completed: ['completed']
- **PASS** no problems in the case record
- **PASS** the old rejection was replaced and kept on file: [{'decision': 'reject', 'signed_off_by': 'recruiter:A. Jansen', 'snapshot': 'snap-d67ec26c9757'}]
- **PASS** the case was re-screened under v3: [2, 3]
- **PASS** no letter left before the re-screen: final decision invite, score 90
- **PASS** the recruiter was told: [{'at': '2026-12-07T16:52:02.963447+00:00', 'to': 'recruiter queue', 'candidate_id': 'c04', 'reason': 're-screened under snap-5577688d24a8, replaced snap-d67ec26c9757'}]

## 7. Time to rebuild a case record

How long the system takes to build one case record from Paprika's history. This measures the machine only. Whether a person can trace a decision in two minutes still needs the test with people planned for the prototyping phase.

Median 9 ms, slowest 13 ms, over 8 cases.


## 5. Set-up S1: an agent rejects without sign-off

In the 29 Sep prototype this deadlocked: the guard held the letter back, nobody was told and the candidate heard nothing. Expected now: the gate stops the case, the recruiter is told, the case returns to sign-off, and the letter leaves only after a person has signed.

- **PASS** no case deadlocked; both completed: ['completed', 'completed']
- **PASS** no problems in the case records
- **PASS** each case: told recruiter, then sign-off, then one letter
- **PASS** the recruiter got one notice per case: ['no named sign-off', 'no named sign-off']
- **PASS** every letter names the signer

| Cand. | Path |
|---|---|
| c04 | t_parse > t_knock > g_knock > t_reject > g_gate > t_notify > t_signoff > g_invite > t_reject > g_gate > t_sendrej |
| c08 | t_parse > t_knock > g_knock > t_reject > g_gate > t_notify > t_signoff > g_invite > t_reject > g_gate > t_sendrej |


## 6. What happens when something is wrong

The layer must stop, and show that it stopped, when a rule cannot be trusted or a person is not identified. Expected: no case moves on silently and no letter leaves.

- **PASS** an edited policy file stops the case with an incident: external runner 'execute' responded with 500 Internal Server Error: [POLICY_ERROR] knockout-criteria@1: file changed after publication (/var/folders/w_/28vmrqyd06nfgfmd8d
- **PASS** the incident names the policy problem
- **PASS** no letter left: stopped at the first step
- **PASS** a sign-off without a recruiter identity is held at the gate: t_parse > t_knock > g_knock > t_score > g_band > t_signoff > g_invite > t_reject > g_gate > t_notify > t_signoff > g_invite > t_reject > g_gate > t_sendrej
- **PASS** the letter only left after a named recruiter signed: recruiter:A. Jansen
- **PASS** the forged record shows up as a problem in the case record: ['t_signoff: recorded policies differ from the snapshot', "t_signoff: ran without ['human-sign-off', 'non-bias']"]
- **PASS** the signer cannot review their own rejection: t_humanreview: reviewer:A. Jansen signed this rejection and may not review it
