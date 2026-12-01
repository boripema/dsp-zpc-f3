# Demo: a policy change, from Maarten's question to the case record

One story for the stakeholder call, on top of the hiring process running in Paprika: **a policy changes, the system shows which steps it reaches, holds the case that must not go out, and the case record proves which version applied.** Written 1–2 Dec 2026. Sources are named in each row. Nothing here is from the summary pages alone.

## 1. Trace table: what Maarten asked for, and where it is in the code

Quotes are from the Cyberdune meeting of 9 Oct 2026 (`Cyberdune × UvA DSP Meeting — English Translation.md`, lines 170–226, in the course folder).

| What Maarten asked for | Policy rule | Process step | What the record stores | Gap |
|---|---|---|---|---|
| "policies can be set over particular tasks and processes and injected into the process at the right time" | Every policy file names its steps (`applies_to`) and a start date (`effective_from`) | The runner reads the policy folder on every step (`runner.py`, `_prepare`), so a new version needs no restart | Per step: the policy id, version and fingerprint (`policy_trail`) | **4 of 14 steps follow no policy**: `g_knock`, `g_invite`, `t_notify`, `t_rebase` (`python3 -m policy_layer coverage`). The two routing steps only pass on earlier results. The other two are the layer's own machinery, and no policy owner decides how fast or how a recruiter is told about a hold. |
| "not be embedded in the process itself, but in a layer above" | Rule values live only in `policies/*/v*.json` | The process model has no rule values; steps get rules through `rules` only (`steps.py`) | Which file each version is in | Which rules a step *needs* is still code (`NEEDS`, `RULE_KEYS` in `steps.py`). A new kind of rule needs a programmer. |
| "It has to be linkable, otherwise it isn't provable" | Each version has a fingerprint (`sha256`), fixed in `lock.json` | The registry refuses a version whose file changed after publication | Fingerprint per step; file per policy | The rendered record shows the file but not the fingerprint. It is in the record data. |
| "I used this specific policy — and trace that back to the original system" | Each policy names owner, document and section | — | Table "Which policies applied, and where they are kept" | The "original system" is our JSON copy of a synthetic handbook. Nothing checks the copy against a real source. |
| "it has to be able to listen for which policies exist and be updated continuously" | `publish()` is the only way to add a version | — | — | **Not built.** No link to an outside policy source (Excel or database). |
| "changes in the external policy database have to flow through to every branch of the Paprika process, and it has to be traceable" | `in_flight: keep` lets a running case finish on its version; `in_flight: recheck` stops it at the release gate | `g_gate` sends a rejection back to screening; `running_on_old_policy` lists open cases that are behind | A warning when a newer version was in effect; earlier decisions kept on file | A recheck only reaches rejections. An invitation already made is not reopened. |
| "At the end of a process you have to be able to attest that you were compliant with this policy" | `check_case` compares the trail with Paprika's history and with the registry | All steps | "Checks" section of the record | See section 2. The record shows *which* policy was used, but a well-made false entry passes. |
| "are we not biased in our recruiting pipeline?" | `non-bias`: `blind_fields`, `reviewer_sees_name` | `t_parse` seals the name; reviewers' view follows the policy | `name_shown` per human step | The name stays in the case file. Showing that the name was hidden does not show that outcomes are fair. That needs the per-vacancy outcome check from Deliverable 1, which is not built. |

## 2. Tampering: what the record catches and what it misses

`tests/test_record.py`, class `TamperTests`. Start from a clean c02 case, change one stored entry, and run the record checks. Paprika's own list of which steps ran is left untouched.

| Change after the fact | Result |
|---|---|
| A step claims a newer policy version (v3 instead of v2) | **Caught**: "recorded policies differ from the snapshot" |
| A step is removed from the trail | **Caught**: "the policy trail does not match the steps Paprika recorded" |
| The signer's name is removed | **Caught**: "a letter was sent without a named sign-off" |
| A rejection reason is added that was never logged | **Caught**: "the letter gives a reason that is not in the log" |
| A published policy file is edited in place | **Caught**: the registry refuses to load, so all cases stop |
| Another recruiter is named as signer | **Missed** |
| The sign-off time is moved | **Missed** |
| What screening read from the CV is changed | **Missed** |
| Score and reasons are changed together, consistently | **Missed** |
| The objection deadline is shortened | **Missed** |

**Limitation, for the report and the call:** the record proves which policy versions were bound to which steps, and it catches a careless forgery. It does not prove *who* signed, *when*, or that the stored facts are the ones screening actually produced. Anyone who can write case data in Paprika can make a consistent false record. Real attestation, Maarten's "hardest part", needs signatures from whoever does each step. That is not built; these tests mark the line. If one of the "missed" tests starts failing, a new check has been added and this section must change.

## 3. What changed in the case record after the walkthrough

The in-team walkthrough of 30 Nov (issue #6, walkthrough record in the #6_Walkthrough Drive folder) found five things missing. Four of them were already in the stored case data; the record did not print them.

| Walkthrough finding (time, record) | Now on the record | Test |
|---|---|---|
| 15:31 "I wonder what the threshold for inviting a candidate is." | Score next to "Invite at 70 or more, reject below 40", with the escalation policy and section | `test_invite_threshold_is_shown` |
| 15:41 "I still don't know why they received zero points for both domain experience and skills." | Per criterion: points, what screening read from the CV, the rule | `test_each_score_shows_what_screening_read` |
| 15:41 "I wonder why the system allowed an outdated version to be used." | "v2 was used, although v3 has been in effect since …; this case keeps v2 because the policy lets a running case finish on the version it started with" | `test_version_status_is_in_plain_words` |
| 15:42 "I wonder whether the candidate was given 28 or 21 days to object to the decision." | "Objection: 28 days, until … (rejection-communication v2, section 6.1)" | `test_objection_days_come_from_the_applied_version` |
| Limitation: the signer date came from paper only | "Decided by … on …", plus a time column per step | `test_sign_off_date_is_shown` |

The section mix-up (S3 said scoring 2.1) was in the paper screen, not the record: scoring is 2.2 and knock-out is 2.1 (`test_scoring_section_is_2_2_and_knock_out_is_2_1`). The walkthrough's second fix, flagging when the agent's finding contradicts the CV, is the major project and is not built.

`results/cases/c02-offline-replay.md` is the new record for the c02 story, made **without Paprika** (`python3 experiments/offline_case.py --save`). The records from 5 Nov in `results/cases/` keep the old layout until `experiments/scenarios.py` is run again on Paprika.

## 4. Ten-minute demo script

Run section 5 before the call. Keep two windows open: this repository on GitHub and a terminal in `policy-layer/`. Paprika 0.13.2's README describes an API, not a web app, so the evidence of the run is the report it produced.

Order follows who grades: Tom and Andrea value the implementation in Paprika, so it comes first. The policy waterfall and the Laya test, which Maarten valued, build on it.

| Time | What to show | What to say |
|---|---|---|
| 0:00–0:45 | The hiring slice as a process: `process/slice.bpmn` (14 work steps, 5 message events for the people, 2 timers) | Our hiring process from application to letter, as a BPMN model that Paprika runs. Rules are not in the model. |
| 0:45–2:30 | `curl http://localhost:3100/readyz`, then `results/scenarios.md` section 1 from this morning's run | Paprika runs every case: agents through Paprika's external runner (`/execute`, `/decide`), people through events from a recruiter console. Eight candidates end to end with the same scores and decisions as our September prototype, including an escalated case (c07) and a contested rejection upheld by an independent reviewer (c04). |
| 2:30–3:30 | `results/scenarios.md` section 5 (no sign-off) | An agent cannot send a rejection on its own: the release gate holds the letter and Paprika routes the case back to a person. In September this deadlocked; now it completes. |
| 3:30–5:30 | `policies/rejection-communication/v2.json`, `python3 -m policy_layer coverage`, then `results/scenarios.md` sections 2–4 | The policy waterfall. A policy is a versioned object outside the process with an owner, source and steps. A new version reaches every step it covers in the next run without a new process version. A running case keeps its version or is rechecked at the gate. Point at the four steps that follow no policy. |
| 5:30–7:00 | Run `python3 experiments/offline_case.py` live | The record a reviewer opens when a candidate objects: threshold, evidence per score, the version that applied and why, objection days, who signed and when. Each line answers something our walkthrough reviewer could not find (section 3). Say that this replay runs the same code without Paprika. |
| 7:00–8:30 | `impact/RESULTS.md` and the Deliverable 2 results table | Testing Laya: can a model find which steps a policy change affects? It finds more than a person with the step list, but asks a reviewer to check 10 of 14 steps per change against 1.2. Under our own rules it does not beat the person, so the prototype keeps explicit links. Two cheaper methods are planned in #26. |
| 8:30–9:30 | Section 2, the tampering table | What the record catches, and what it cannot prove. Ask: which of the five misses matters most for Cyberdune's attestation? |
| 9:30–10:00 | Section 1, the row "listen for which policies exist" | Ask: where do Cyberdune's real policies live today, so we can connect to that source next? |

**Fallbacks:** if the Paprika stack fails, show the recording from section 5 and the committed `results/scenarios.md`. If the laptop fails, `results/cases/c02-offline-replay.md` on GitHub shows the record.

## 5. Docker run sheet (Jasper or Bor, before the call)

Needs Docker Desktop running, Python 3.11 or newer, and read access to `uva-cci/paprika`. Time the first build and note it here; it has not been run on this Mac.

```bash
# 0. Offline checks first: no Docker needed
cd policy-layer
python3 -m unittest discover -s tests      # expect: OK (skipped=1) unless impact/data/ is present
python3 -m policy_layer check              # expect: OK: 6 policies, 6 published versions, all match the process model.

# 1. Build Paprika 0.13.2 once (outside this repository)
git clone --branch v0.13.2 https://github.com/uva-cci/paprika.git /tmp/paprika && cd /tmp/paprika
docker build --target prod -t paprika:local .
docker build --target migrate -t paprika-migrate:local .
cd -   # back to policy-layer

# 2. Start the stack on port 3100. This wipes that local Paprika.
docker compose -f stack/compose.yaml up -d
docker compose -f stack/compose.yaml ps     # expect: all services running
curl http://localhost:3100/readyz            # expect: a ready answer from Paprika's core API

# 3. Start the screen recording now (backup for the call), then run the scenarios
python3 experiments/scenarios.py            # writes results/scenarios.md and results/cases/*.md
head -5 results/scenarios.md                # expect: **35 expectations passed, 0 failed.**

# 4. Keep the stack up for the call. Afterwards:
docker compose -f stack/compose.yaml down
```

After step 3, `results/cases/c02-kept-older-version.md` has the new record layout from Paprika's own history. Commit the regenerated `results/` so the repository shows the run of that day. If an expectation fails, keep the report as it is: a failed expectation stays visible. On Windows or WSL, check that the core container can reach the runner at `host.docker.internal:8092`.
