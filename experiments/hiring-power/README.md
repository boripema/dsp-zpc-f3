# Power analysis: who controls a rejection?

Slice A+B of the Hiring Decision Map (application to contestable rejection), modelled as a Petri net. We compare four delegation setups using the power indices from the supervisors' paper "Exploring Measures of Agentic Power for Organisational Workflow Structures" (COINE 2026).

Run it:

```bash
git clone https://github.com/uva-cci/coine-aamas-2026
cd coine-aamas-2026 && uv sync
mkdir -p experiments/scenarios/hiring
cp <this folder>/run.py experiments/scenarios/hiring/
uv run experiments/scenarios/hiring/run.py
```

Output from 2026-09-29 is in `results.md`.
