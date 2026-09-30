# Prototype: slice A+B on Paprika

Slice A+B of the Hiring Decision Map (application → D7 sign-off → rejection → contest) as a runnable Paprika process. Results from the last run are in `results.md`.

| File | What |
|---|---|
| `slice_ab.bpmn` | Executable version of the slice (Paprika's BPMN subset, same element IDs as the map) |
| `slice_ab.config.json` | Agent capabilities, event channels, case-file schema, guard "no rejection without human sign-off" |
| `runner.py` | Screening and communication agents (rule-based, name-blind), serves Paprika's agent-runner API on :8082 |
| `candidates.json` | 8 synthetic candidates incl. knock-outs, missing data and a name-swapped matched pair |
| `run_demo.py` | Runs baseline + variant C1 + a rollback, audits every case from the history, writes `results.md` |

## Run it (Linux / WSL with Docker)

1. Paprika: clone `uva-cci/paprika` (needs access), then build the images:
   `docker build --target prod -t paprika:local .` and `docker build --target migrate -t paprika-migrate:local .`
   (on a small machine add `ENV GOFLAGS=-p=2` to the builder stage).
2. Start the stack: `docker compose up -d` in `paprika-stack/` (run it twice if the migration starts before Neo4j accepts connections). It uses a compose file with separate env files for Neo4j and the core; note that Neo4j treats every `NEO4J_*` variable as its own setting. Check it's up with `curl localhost:3000/readyz`.
3. `python3 runner.py &` (the core reaches it at `host.docker.internal:8082`; add `extra_hosts: ["host.docker.internal:host-gateway"]` to the core service).
4. `python3 run_demo.py`. It wipes all processes and agents on that Paprika instance first.

Gotchas we hit: events whose payload doesn't match the place schema are dropped silently (API still returns 204, warning only in the core log), and timer events carry no payload.
