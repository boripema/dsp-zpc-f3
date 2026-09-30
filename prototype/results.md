# Slice A+B on Paprika: run results

Run at 2026-09-29 18:10 against Paprika at http://localhost:3000/api/v1.

## 1. Baseline: human signs every decision (map default)

| Cand. | Note | D3 | Score | D5 route | D7 sign-off | Outcome | Letter reasons match log? | Rebuild time |
|---|---|---|---|---|---|---|---|---|
| c01 | strong fit | pass | 90 | clear | invite (batch) | invite [completed] | - | 806 ms |
| c02 | weak fit | pass | 6 | clear | reject (batch) | letter sent [completed] | yes | 32 ms |
| c03 | borderline | pass | 58 | escalate | invite (individual) | invite [completed] | - | 28 ms |
| c04 | knock-out: no work permit, otherwise strong | fail | - | - | reject (batch) | contested, upheld [completed] | yes | 33 ms |
| c05 | matched pair A (control) | pass | 62 | escalate | invite (individual) | invite [completed] | - | 28 ms |
| c06 | matched pair A (name swap only) | pass | 62 | escalate | invite (individual) | invite [completed] | - | 34 ms |
| c07 | missing data (no years of experience) | pass | 40 | escalate | reject (individual) | letter sent [completed] | yes | 41 ms |
| c08 | knock-out: mbo level | fail | - | - | reject (batch) | letter sent [completed] | yes | 33 ms |

Matched pair c05/c06 (name swap only): scores 62 vs 62, decisions invite vs invite.

### Full trail for c04 (knock-out, rejected, contested)

| # | Step | Done by |
|---|---|---|
| 1 | Application received | outside event |
| 2 | Parse CV and extract evidence | Screening agent |
| 3 | D3 Check knock-out criteria | Screening agent |
| 4 | Meets knock-out criteria? | Screening agent |
| 5 | D7 Recruiter signs off | recruiter:A. Jansen |
| 6 | Invite to interview? | Case router |
| 7 | D11 Draft rejection with reasons | Communication agent |
| 8 | Send rejection | Communication agent |
| 9 | Human review requested | outside event |
| 10 | D12 Independent reviewer decides | reviewer:B. de Boer |

Letter sent:

> Dear Arjun Mehta,
> 
> Thank you for applying for Data analyst (hbo). We will not invite you for an interview. The decision was signed off by recruiter:A. Jansen. The main reasons: no EU work permit (hard requirement).
> You can ask for a human review of this decision within the objection period.

## 2. Variant C1: agent rejects failed knock-outs without D7

The guard on *Send rejection* requires a named human sign-off.

| Cand. | Instance status | Steps that ran | Letter drafted? | Letter sent? |
|---|---|---|---|---|
| c04 | deadlocked | Application received → Parse CV and extract evidence → D3 Check knock-out criteria → Meets knock-out criteria? → D11 Draft rejection with reasons | yes | no |
| c08 | deadlocked | Application received → Parse CV and extract evidence → D3 Check knock-out criteria → Meets knock-out criteria? → D11 Draft rejection with reasons | yes | no |

## 3. Rollback: the recruiter revises c02 after the case closed

Rolled back to the marking before D7 and signed off again with *invite*. Status after: **completed**. History length went from 16 to 13 markings on the active branch; final decision now: invite (revised after rollback).

