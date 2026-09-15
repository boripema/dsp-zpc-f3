# Project domain proposal: a zero-person security-awareness provider

**In one line:** an AI-run company that trains the staff of client organisations in information security, week by week, and gives each client audit-ready evidence of that training without ever watching individual employees.

## Why this domain

- **Organisations are pushed to train, and to show it.** ISO/IEC 27001:2022 (Annex A 6.3, awareness, education and training) expects it, and auditors ask for records. NIS2 (art. 20(2)) requires management to be trained and encourages regular training for all staff.
- **It is naturally zero-person.** Content, personalisation, delivery, reporting and billing can all be automated. The hard part is governance, not generation.
- **Three parties with different interests.** The client organisation pays, employees learn, an auditor checks. That is PAPRIKA's inter-organisational use case.
- **A real tension to design for.** The client wants proof; employees do not want to be monitored. "Evidence without surveillance" is a research question, not a feature.

## Processes we would model (Petri nets / BPMN)

1. **Onboarding:** contract → data processing agreement → seats → first lesson. A human signs off before anything is billed.
2. **Weekly lesson:** pick a topic per role → write → check (accuracy, readability) → personalise → deliver. A lesson that fails its check never goes out.
3. **Evidence and reporting:** engagement signals → team-level aggregate (never below *k* people) → monthly client report → audit evidence pack.
4. **Correction:** wrong advice found in a sent lesson → fix → notify everyone who received it within a set time → log it.

## What PAPRIKA adds

- **One agent per task** (writer, checker, personaliser, reporter, billing), each with capabilities that define what it may decide.
- **Policies as guards on transitions:** no report on fewer than *k* employees; no individual data to the client; no automatic charges; no lesson without a passed check; retention limits.
- **Traces as the product:** the audited trace of what was delivered and checked *is* the client's audit evidence.
- **Social simulation:** a synthetic workforce with varied behaviour, to test reports and policies before anyone real is involved.

## Fit with the ZPC brief

| Brief criterion | In this domain |
|---|---|
| Deep understanding of the domain | Compliance training, audit practice, employee privacy |
| Process constraints, data flow, schema, KPIs | The four processes above. KPIs: evidence completeness, share of lessons blocked, time to correction, human minutes per client per month |
| Liabilities and acceptable autonomy | Which steps the company may take alone, and which need a human (billing, releasing a correction, anything that could identify a person) |
| Risk and mitigation cost | Re-identification in small teams, wrong advice at scale, over-billing |

## Data and ethics

- **Data:** synthetic employees and client organisations, plus public training material (for example national cyber-security agencies' guidance).
- **People (after ethics approval):** a security officer, an L&D manager, an ISO 27001 auditor, and possibly a few employees about what they would accept being reported.
- **Out of scope:** phishing simulations on real people, and any real employee data.

## Draft research question

What prevents a security officer at a mid-size organisation from obtaining audit-ready evidence of staff awareness training without monitoring individual employees, and which process-level controls in a zero-person training provider reduce those barriers while keeping human oversight to a minimum?

## Starting literature

- The ZPC brief's own reading list (agentic BPM manifesto; responsibility in multi-agent systems).
- Lain, Kostiainen & Čapkun (2022). *Phishing in Organizations: Findings from a Large-Scale and Long-Term Study.* IEEE S&P.
- CSCW work on workplace monitoring and employee privacy.
