# Policy layer for PAPRIKA

A working first version of the idea from Deliverable 1: hiring policies live outside the process as versioned objects, a change reaches the steps it applies to, and each run shows which policy it followed.

Research question: *What should a policy layer for PAPRIKA look like, so that a policy change reaches the process steps it applies to and each run can show which policy it followed?*

Everything here is synthetic: candidates, policies and policy changes. The recruiter, reviewer and candidate are scripted. It shows what the system does and says nothing about how people behave.

## How it works

```
policies/<id>/v1.json     one file per version; lock.json fixes the content of published versions
        |
        |  read on every step, so a new version needs no restart and no new process version
        v
policy runner  <------->  PAPRIKA (runs the process, stores every step)
        |                     ^
        |                     |  a person acts by sending an event
        v                     |
case file: policy_snapshot + policy_trail        recruiter console (simulated)
```

Six policies replace the rules that were in the code of the 29 Sep prototype: knock-out criteria, scoring criteria, escalation rules, non-bias, human sign-off and rejection communication. Each one lists the steps it applies to, by BPMN element id.

- **A snapshot per case.** When a case starts, it fixes one version of every policy. A candidate is judged by one set of rules from start to finish.
- **A trail per step.** Each step records which policy versions it used, with their digests. Paprika's schema refuses a case file without this record.
- **Published means fixed.** A change is a new version with its own `effective_from`. If a published file is edited, the runner refuses to work and the case stops with an incident.
- **Running cases.** `in_flight: keep` lets a running case finish on its snapshot, and the case record warns about it. `in_flight: recheck` stops a rejection at the gate and restarts screening under the new version.
- **A release gate.** Before a letter leaves, the gate checks for a named sign-off. A case that fails goes back to the recruiter, who gets a notice. In the prototype such a case deadlocked and nobody was told.
- **Identity stays away from screening.** Non-bias seals the name. The runner removes it from what screening steps receive.

Changes to the process, compared with `prototype/slice_ab.bpmn`: `g_gate`, `t_notify` and `t_rebase` are new, and the rules moved out of the runner.

## Results

**[results/scenarios.md](results/scenarios.md)** has the run on a real Paprika v0.13.2: 35 of 35 expectations passed. In short:

| Question | Result |
|---|---|
| Same outcomes as the prototype with rules outside the code? | Yes, all 8 candidates |
| Does a change reach every step it applies to in the next run? | Yes, 7 steps across 3 policies, with no new process version |
| Do earlier cases still trace to the old version? | Yes |
| Can you tell when a running case is behind? | Yes, in a report and in the case record |
| Can a change reach running cases when it must? | Yes, for rejections, at the gate |
| Does a rejection without sign-off still deadlock (set-up S1)? | No: recruiter told, signed, one letter |
| Does an edited policy file stop the process? | Yes, with an incident that names the file |

Example case records are in [results/cases/](results/cases/). The timed test with people can use these pages.

**[impact/RESULTS.md](impact/RESULTS.md)** has the model test. Laya, used as it comes, is not usable for proposing affected steps: it proposes 10.3 of 14 steps per change. This is a pilot on draft labels.

The tests: 84 unit tests that need no Paprika, run on GitHub for every change to this folder. They include the case record after the walkthrough and a tampering test (see [DEMO.md](DEMO.md)). 14 faults put in on purpose were all caught.

## What this does not do yet

- **Sign-off identity is not verified.** Anyone who can post to the console channel can claim to be a recruiter. Real accountability needs a login, or Cyberdune's Teams identity.
- **The trail can be forged by someone with that access.** A wrong entry is caught, but a well-made false one would pass. Paprika's own history cannot tell who wrote the data in an event. The tampering test shows 5 changes caught and 5 missed, among them another signer's name, a moved sign-off time and a changed score ([DEMO.md](DEMO.md), section 2).
- **The name is still stored.** Screening does not receive it and the simulated review view hides it, but it stays in the case file and in the application event in Paprika.
- **There is no review screen.** The console is code that builds events. `name_shown` records what the policy says the screen would show.
- **A recheck only works on the rejection path.** An invitation or a sent letter is not reopened.
- **One vacancy, and no sync with a real policy source.** Policies are files with a pointer to a handbook. Cyberdune asked for a link with the organisation's own source, and that is not built.
- **Only external runners are covered.** An LLM agent on a Paprika internal runner would need the same binding.
- **The per-vacancy fairness check from Deliverable 1 is not built.**
- **One altered file stops all cases.** That is deliberate, but it means one mistake stops the whole process.
- **Two minutes for a person is untested.** Rebuilding a case takes the machine about 10 ms, which says nothing about a reviewer.

## Run it

Needs Docker, Python 3.11 or newer, and access to `uva-cci/paprika`.

```bash
# Unit tests and policy checks: no Paprika needed
python3 -m unittest discover -s tests
python3 -m policy_layer check
python3 -m policy_layer coverage

# Build Paprika once, from a checkout of tag v0.13.2
docker build --target prod -t paprika:local .
docker build --target migrate -t paprika-migrate:local .

# Start the stack on port 3100 and run the scenarios (this wipes that local Paprika)
cp ../prototype/paprika-stack/*.env stack/   # if they are not there yet
docker compose -f stack/compose.yaml up -d
python3 experiments/scenarios.py
docker compose -f stack/compose.yaml down

# Model test
uv venv .venv && uv pip install --python .venv/bin/python -r impact/requirements.txt
.venv/bin/python impact/run.py dev
.venv/bin/python impact/run.py test   # the protocol allows one run; it refuses to overwrite results
```

On Windows or WSL, check that the core container can reach the runner at `host.docker.internal:8092`.

To publish a new version in your own code, use `publish()` from `policy_layer/registry.py`. Do not add or edit a version file by hand: the registry will refuse it.

## Files

| Path | What |
|---|---|
| `policies/` | The policies and `lock.json` |
| `process/` | The BPMN slice and its Paprika configuration |
| `policy_layer/` | Registry, step logic, runner, console, case records, command line |
| `experiments/` | The scenarios, the scripted people and the policy changes they publish |
| `results/` | Scenario report and example case records |
| `impact/` | Model test: protocol, data, code, results, sheet for human labelling |
| `tests/` | Unit tests |
