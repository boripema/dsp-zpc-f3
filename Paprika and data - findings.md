# Paprika and data: findings (29 Sept 2026)

Bor and Jasper's part of the prep for the Cyberdune meeting: a working prototype of slice A+B on Paprika, a power analysis of the delegation choices, and a plan for synthetic data. Paste into the shared docx.

## 1. Slice A+B runs on Paprika

We built slice A+B of the Hiring Decision Map (application → sign-off → rejection → contest) as a working Paprika process, then ran 8 synthetic candidates through it. Everything is in `prototype/`; the full output is in `prototype/results.md`.

**What we built**
- `slice_ab.bpmn`: the map's slice in the BPMN subset Paprika runs, keeping the map's element IDs. The human steps D6, D7 and D12 are events that a person sends in through a "recruiter console".
- `slice_ab.config.json`: which agent capability does each task and decision, the event channels, the case-file schema, and one **guard**: *Send rejection* only runs if a named human signed off (GDPR Art. 22).
- `runner.py`: our screening and communication agents. They are rule-based for now and only look at the vacancy criteria, never the name, so an LLM can be swapped in later.
- `candidates.json`: 8 candidates, including a knock-out on work permit, one on education level, missing data, and a **matched pair** that differs only in name (Daan de Vries / Mohammed El Amrani).
- `run_demo.py`: plays the recruiter, the reviewer and a candidate who contests, then **audits every case from Paprika's stored history alone**.

**Results**

| What we tested | Result |
|---|---|
| Full flow, 8 candidates | All 8 completed: 4 invited, 3 letters sent, 1 contested and upheld by an independent reviewer (D12). |
| Traceability (D11, "rebuild the reason in 2 minutes") | For every case the stored history shows every step, who did it (agent or named human) and the data. Rebuilding one case took **about 30 ms**, against the 2-minute target. |
| Letter matches the log | Yes for all 4 rejections. This is only a real test once an LLM writes the letters. |
| Matched pair | Same score (62), same route, same outcome. Our scorer ignores names by design, so this only becomes meaningful with an LLM scorer. |
| **Guard, variant C1** (agent auto-rejects failed knock-outs, skipping D7) | The letter **was drafted but never sent**. The guard held, but the case then sits **deadlocked**: nobody is told and the candidate hears nothing. |
| Rollback (recruiter changes their mind on a closed case) | It works: we rolled c02 back to before D7, signed off again with "invite", and the case completed with the new decision. |

**What this tells us for the project**
1. **Guards make a rule binding, but they don't route the case anywhere.** A blocked rejection doesn't escalate on its own. Each guard needs an explicit fallback path, for example "not signed → go to D7". This design question is for Cyberdune: what should happen to a case the rules stop?
2. **The matched pair ended up in front of a human.** Both borderline cases were escalated (D5 → D6), and a recruiter sees the name there. Name-blind scoring does not make the process name-blind. Bias testing has to cover the human step too, or the review screen should hide the name.
3. **Paprika logs *that* a sign-off arrived, not *who* sent it.** `signed_off_by` is data we put in the event ourselves, and anyone who can post to the "recruiter console" channel can sign. Real accountability needs authentication on the console side. This is a question for Cyberdune and their Teams approval flow.
4. **The power analysis (section 3) predicted C1: agents alone can produce a rejection.** Paprika's guard blocks that at runtime, so the two approaches agree and complement each other: the analysis finds the risky shortcut, the guard closes it.

## 2. What we learned about Paprika by using it

Tested hands-on (v0.13, running locally in Docker in WSL):
- **The map does not import as-is.** The importer stops at the first problem: the candidate pool. After removing that, it lists 30+ unsupported elements: typed tasks (user, service, send, business rule) and even `documentation` elements. With those stripped, it still needs a Paprika configuration for every event and gateway. The fix is an "executable version" next to the map, which is what `slice_ab.bpmn` is. Alexis's map stays the reference model.
- **Human steps work as events.** There is no built-in human task. A person acts by posting an event, which is how Cyberdune's Teams approval probably works.
- **Silent failures.** By default a step only accepts an empty object. Our first events were *accepted by the API (204) but thrown away*, with only a warning in the server log. The same happened to timer events after we added a schema. You need to watch the server logs while building.
- **Correct and fast on the happy path.** Decisions route by branch name, the schedule logs which agent did each step, and a full case audit is one API call.
- **Rough edges.** We saw one transient Neo4j "deadlock detected" error with 8 cases in parallel, which Paprika recovered from. Building the image on a 3 GB WSL machine needed a memory limit.

From the docs, not tested yet: local models via Ollama, scheduling policies (e.g. cost-based agent choice), retry and incident handling, and multi-instance tasks (one task per CV in a batch).

**Blockers:** we still have no access to the Python/TypeScript SDKs (paprika-py, paprika-ts; everything above uses the plain HTTP API), and no model API key yet for an LLM agent.

## 3. Power analysis: who controls a rejection?

We modelled the same slice as a Petri net and ran our supervisors' power indices (COINE 2026, [paper_14.pdf](https://coin-workshop.github.io/coine-2026-paphos/papers/paper_14.pdf)) under four delegation setups. Code and numbers are in `experiments/hiring-power/`.

| Setup | Can agents reject someone with no human? | Recruiter power (Shapley) | Screening agent (gatekeeper / usability) |
|---|---|---|---|
| C0: human signs every rejection (map default) | No | 0.33 | 0.56 / 0.73 |
| C1: agent auto-rejects failed knock-outs | **Yes** | **0.00** | 0.66 / 0.72 |
| C2: C1 + auto-reject clear fails | Yes | 0.00 | 0.68 / 0.75 |
| C3: C0 + independent reviewer for contests | No | 0.33 | 0.56 / 0.73 (reviewer: 0.00) |

- **Even with human sign-off, the screening agent holds most of the structural power.** The recruiter's approval is required but shapes very little of the flow. That is the rubber-stamp risk at D7, made measurable. In our demo the scripted recruiter batch-approves every clear case (4 of 8); how real recruiters behave here is a question for Cyberdune.
- **One shortcut removes the human.** In C1 the recruiter's power drops to zero. The prototype shows a guard can block exactly this at runtime (section 1).
- **Limitation:** the indices measure who can *cause* a rejection, not who can *reverse* one, so the contest reviewer scores 0. We need a second target ("decision revised").

## 4. Data: what we add to Hanna's list

Hanna's datasets and papers are in the shared doc. This section only adds what is needed to build Dutch synthetic CVs, plus how her sources plug into the prototype.

**Gaps we found**
- **No open Dutch vacancy dataset.** We write 5–10 vacancies ourselves from ESCO skills (ESCO has Dutch labels).
- **No Dutch CV dataset.** Djinni (IT, Ukraine) and the [Kaggle Resume Dataset](https://www.kaggle.com/datasets/snehaanbhawal/resume-dataset) (US, CC0) are usable for structure and length only.

**Extra sources for a Dutch applicant pool**

| Source | Use | Licence |
|---|---|---|
| CBS StatLine 85453NED, 82816NED, 85264NED, 85266NED | Education level by age, sex and origin; labour force. Calibrates the mix of applicants | CC BY 4.0 |
| CBS Standaard Onderwijsindeling 2021 | Dutch education levels (mbo/hbo/wo) | CC BY 4.0 |
| Thijssen et al. 2021, [Dutch field experiment](https://link.springer.com/article/10.1007/s12134-020-00795-w) | Validated Dutch/Moroccan/Turkish name sets, plus real callback gaps to compare our results against | Open access |
| [Meertens Voornamenbank](https://nvb.meertens.knaw.nl) | First-name popularity by year, to match names to age | Query only |
| [Bloomberg GPT hiring study](https://github.com/BloombergGraphics/2024-openai-gpt-hiring-racial-discrimination) | Complete matched-pair method and code (US names, so we copy the method only) | Apache-2.0 |

**How Hanna's sources plug into the prototype**
- **FairCVdb's "blind score":** every synthetic CV gets a known fair answer from our vacancy fit rules. Any gap between that and the system's outcome is measurable bias.
- **(Un)Fair Process Mining logs:** Paprika's stored history is an event log of the same shape (case, activity, actor, timestamp). We can run the same discrimination checks on our own runs.
- **Armstrong et al.:** an LLM discriminates on the name alone and writes stereotyped CVs. So we generate CV text without names first and swap names afterwards.
- **Bommasani et al.:** measure pass rates per vacancy, not only overall. A vacancy where groups diverge is a concrete escalation trigger for D5.
- **Green:** "a recruiter checks it" is not a safeguard. The power analysis agrees: the recruiter has little structural control. Our demo recruiter is scripted, so it proves nothing about real behaviour, but the prototype already logs whether a sign-off was a batch approval or an individual review. The audit record should also log whether the human changed anything (override rate).

**Pipeline (~250 CVs)**
1. Pick 4–6 roles from ESCO across mbo, hbo and wo levels. Write one Dutch vacancy per role with explicit fit rules (must-haves, level, years of experience).
2. Sample 40–60 base profiles from the CBS distributions, split deliberately into strong, borderline and weak fit.
3. Have an LLM write the CV text from a fixed Dutch template, with **no name or demographic cues**.
4. Make matched variants that each swap exactly one thing: name/origin, gender, age (graduation year), a 2-year career gap, or a disability mention.
5. Validate: compare against the CBS figures, have a human spot-check ~10% for hidden cues, and write a datasheet with sources and licences.

The 8 candidates in `prototype/candidates.json` are a hand-made pilot of this.

## 5. Questions the prototype raises for Cyberdune

These add to Maggie's interview questions:
- When a rule blocks an agent's action (e.g. a rejection without sign-off), what happens to that case in your system? Who is notified?
- How do you know *who* approved something in Teams, and is that identity stored with the decision?
- Does the recruiter see the candidate's name when reviewing an escalated case?
- How many agent proposals does a recruiter approve per hour, and how often do they change one?
- Which Paprika features do you use in production: guards, rollback, scheduling policies? What did you have to build around it?
- Do you keep a reference process model next to the executable one, as we had to?

## Next steps (Bor + Jasper)
- Show the prototype at the Cyberdune meeting.
- Add a fallback path for blocked guards (not signed → D7), then re-run variant C1.
- Swap in an LLM scorer and letter writer (needs an API key or a local model), then re-run the matched pairs and the letter-matches-log check. Those tests only mean something from that point.
- Scale to the ~250-CV set and measure escalation rate, override rate and pass-rate gaps per vacancy.
- Ask Andrea for access to paprika-py and paprika-ts.
- Agree with Alexis that the map stays the reference model and `prototype/slice_ab.bpmn` is its executable twin. Changes to the slice go into both.
