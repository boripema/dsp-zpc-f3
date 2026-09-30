"""Run slice A+B on Paprika with the synthetic candidates, then audit every case from the log.

Plays the outside world: the applicant tracking system (applications), the recruiter console
(D6 review, D7 sign-off, D12 review) and the candidate portal (a contest). Needs a running
Paprika at PAPRIKA_URL and runner.py reachable from it.

Run: python3 run_demo.py  -> prints a report and writes results.md next to this file.
"""

import json
import os
import re
import time
import urllib.error
import urllib.request
import uuid
from pathlib import Path

A = os.environ.get("PAPRIKA_URL", "http://localhost:3000") + "/api/v1"
RUNNER = os.environ.get("RUNNER_URL", "http://host.docker.internal:8082")
HERE = Path(__file__).parent
RECRUITER = "recruiter:A. Jansen"
REVIEWER = "reviewer:B. de Boer"
CONTESTS = {"c04"}  # candidates who ask for human review after the letter


def call(method, path, body=None, files=None):
    headers, data = {}, None
    if files:
        boundary = uuid.uuid4().hex
        parts = [
            f'--{boundary}\r\nContent-Disposition: form-data; name="{k}"; filename="{k}"\r\n\r\n'.encode()
            + v + b"\r\n"
            for k, v in files.items()
        ]
        data = b"".join(parts) + f"--{boundary}--\r\n".encode()
        headers["Content-Type"] = f"multipart/form-data; boundary={boundary}"
    elif body is not None:
        data, headers["Content-Type"] = json.dumps(body).encode(), "application/json"
    req = urllib.request.Request(A + path, data=data, method=method, headers=headers)
    try:
        with urllib.request.urlopen(req) as r:
            raw = r.read()
            return json.loads(raw)["data"] if raw else None
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"{method} {path}: {e.code} {e.read().decode()[:400]}") from None


# ---------- setup ----------

def reset():
    for p in call("GET", "/processes"):
        call("DELETE", f"/processes/{p['id']}")
    for a in call("GET", "/agents"):
        call("DELETE", f"/agents/{a['id']}")


def ensure_envs():
    have = {e["name"]: e["id"] for e in call("GET", "/environments")}
    for name in ["applicant-tracking", "recruiter-console", "candidate-portal"]:
        if name not in have:
            have[name] = call("POST", "/environments", {"name": name, "desc": name})["id"]
    return have


def register_agents():
    agents = {
        "Screening agent": ["cv-parsing", "knockout-check", "scoring", "knockout-routing", "escalation-routing"],
        "Communication agent": ["rejection-drafting", "candidate-mail"],
        "Case router": ["case-routing"],
    }
    ids = {}
    for name, caps in agents.items():
        a = call("POST", "/agents", {"name": name, "desc": name, "capabilities": caps})
        call("PUT", f"/agents/{a['id']}/runner", {"kind": "external", "name": f"runner-{a['id']}", "host": RUNNER})
        ids[a["id"]] = name
    return ids


def load(variant):
    bpmn = (HERE / "slice_ab.bpmn").read_text(encoding="utf8")
    if variant == "C1":
        # Delegation variant C1: a failed knock-out goes straight to the letter, skipping D7.
        bpmn = bpmn.replace('sourceRef="g_knock" targetRef="t_signoff"', 'sourceRef="g_knock" targetRef="t_reject"')
        bpmn = bpmn.replace('name="Hiring slice A+B"', 'name="Hiring slice A+B, variant C1 (auto-reject knock-outs)"')
    cfg = (HERE / "slice_ab.config.json").read_bytes()
    proc = call("POST", "/processes", files={"model": bpmn.encode(), "config": cfg})[0]
    trans = call("GET", f"/processes/{proc['id']}/transitions")
    places = {p["id"]: p for p in call("GET", f"/processes/{proc['id']}/places")}
    return {"id": proc["id"], "name": proc["name"], "trans": {t["id"]: t for t in trans}, "places": places}


# ---------- the outside world ----------

def waiting(proc, inst):
    """Map bpmn id of each event transition that has a token on its input -> token data."""
    marking = {e["place_id"]: e["tokens"] for e in call("GET", f"/processes/{proc['id']}/instances/{inst}/marking")}
    out = {}
    for t in proc["trans"].values():
        if t["kind"] == "event" and all(marking.get(p) for p in t["inputs"]):
            out[t["meta"]["bpmn"]["id"]] = marking[t["inputs"][0]][0]["data"] or {}
    return out


def recruiter_review(d):
    # D6: a human judges the escalated case. Placeholder policy for the demo.
    ok = d.get("score", 0) >= 55
    return {**d, "review_decision": "invite" if ok else "reject",
            "review_note": f"Reviewed individually; score {d.get('score')} and evidence {d.get('evidence', {}).get('skills_found')}.",
            "reviewed_by": RECRUITER}


def recruiter_signoff(d):
    # D7: batch sign-off of the agent's proposal unless the case was reviewed individually.
    decision = d.get("review_decision") or d.get("proposal")
    return {**d, "decision": decision, "signed_off_by": RECRUITER, "signoff_mode": "individual" if "review_decision" in d else "batch"}


def act(proc, inst, cand, envs, sent):
    for bid, d in waiting(proc, inst).items():
        key = (inst, bid)
        if key in sent:
            continue
        if bid == "ev_app":
            env, name, data = "applicant-tracking", "application", cand
        elif bid == "t_review":
            env, name, data = "recruiter-console", "recruiter-review", recruiter_review(d)
        elif bid == "t_signoff":
            env, name, data = "recruiter-console", "recruiter-signoff", recruiter_signoff(d)
        elif bid == "ev_contest" and cand["candidate_id"] in CONTESTS:
            env, name, data = "candidate-portal", "contest", {**d, "contest_reason": "I will have a work permit through my partner's visa."}
        elif bid == "t_humanreview":
            env, name, data = "recruiter-console", "reviewer-decision", {**d, "review_outcome": "upheld", "reviewed_by_d12": REVIEWER,
                                                                         "review_note": "Work permit is a legal requirement at start date; upheld."}
        else:
            continue
        call("POST", f"/environments/{envs[env]}/events", {"name": name, "instance_id": inst, "data": data})
        sent.add(key)


def run(proc, cands, envs, timeout=150):
    insts = {call("POST", f"/processes/{proc['id']}/instances", {})["id"]: c for c in cands}
    sent, status, t0 = set(), {}, time.time()
    while time.time() - t0 < timeout:
        for inst, cand in insts.items():
            if inst in status:
                continue
            s = call("GET", f"/processes/{proc['id']}/instances/{inst}")["status"]
            if s != "running":
                status[inst] = s
            else:
                act(proc, inst, cand, envs, sent)
        if len(status) == len(insts):
            break
        time.sleep(1)
    return insts, status


# ---------- audit: rebuild each outcome from the stored history only ----------

def audit(proc, inst, agent_names):
    t0 = time.perf_counter()
    hist = call("GET", f"/processes/{proc['id']}/instances/{inst}/history")
    scheds = call("GET", f"/processes/{proc['id']}/instances/{inst}/schedulings")
    by_trans = {}
    for s in scheds or []:
        by_trans.setdefault(s.get("transition_id"), s)
    steps, last = [], {}
    for m in hist:
        tid = m.get("transition_id")
        if not tid:
            continue
        t = proc["trans"][tid]
        data = {}
        for e in m["marking"]:
            for tok in e["tokens"]:
                data.update(tok.get("data") or {})
        if t["kind"] in ("task", "decision"):
            s = by_trans.get(tid, {})
            actor = agent_names.get(s.get("agent_id"), s.get("agent_id", "?"))
        elif t["kind"] == "event":
            actor = data.get("signed_off_by") if t["meta"]["bpmn"]["id"] == "t_signoff" else "outside event"
            if t["meta"]["bpmn"]["id"] in ("t_review",):
                actor = data.get("reviewed_by")
            if t["meta"]["bpmn"]["id"] == "t_humanreview":
                actor = data.get("reviewed_by_d12")
        else:
            continue
        steps.append((t["name"], actor))
        last.update(data)
    ms = (time.perf_counter() - t0) * 1000
    logged = set(last.get("failed_criteria") or []) | {f"{k}: {v} points" for k, v in (last.get("score_breakdown") or {}).items()}
    letter = set(last.get("letter_reasons") or [])
    return {"steps": steps, "last": last, "ms": ms, "reasons_match": letter <= logged if letter else None, "n_markings": len(hist)}


def main():
    cands = json.loads((HERE / "candidates.json").read_text(encoding="utf8"))
    reset()
    envs = ensure_envs()
    agent_names = register_agents()
    base, c1 = load("A+B"), load("C1")
    out = ["# Slice A+B on Paprika: run results", "", f"Run at {time.strftime('%Y-%m-%d %H:%M')} against Paprika at {A}.", ""]

    insts, status = run(base, cands, envs)
    out += ["## 1. Baseline: human signs every decision (map default)", "",
            "| Cand. | Note | D3 | Score | D5 route | D7 sign-off | Outcome | Letter reasons match log? | Rebuild time |",
            "|---|---|---|---|---|---|---|---|---|"]
    audits = {}
    for inst, c in insts.items():
        a = audit(base, inst, agent_names)
        audits[c["candidate_id"]] = (inst, a)
        L = a["last"]
        names = [s[0] for s in a["steps"]]
        route = "escalate" if any("D6" in n for n in names) else ("clear" if "score" in L else "-")
        end = L.get("review_outcome") and f"contested, {L['review_outcome']}" or ("letter sent" if "sent_at" in L else L.get("decision", status[inst]))
        out.append(f"| {c['candidate_id']} | {c['note']} | {'pass' if L.get('knockout_pass') else 'fail'} | {L.get('score', '-')} | {route} | "
                   f"{L.get('decision', '-')} ({L.get('signoff_mode', '-')}) | {end} [{status.get(inst, 'still running')}] | "
                   f"{ {True: 'yes', False: 'NO', None: '-'}[a['reasons_match']] } | {a['ms']:.0f} ms |")
    c05, c06 = audits["c05"][1]["last"], audits["c06"][1]["last"]
    out += ["", f"Matched pair c05/c06 (name swap only): scores {c05.get('score')} vs {c06.get('score')}, "
                f"decisions {c05.get('decision')} vs {c06.get('decision')}.", ""]
    inst04, a04 = audits["c04"]
    out += ["### Full trail for c04 (knock-out, rejected, contested)", "", "| # | Step | Done by |", "|---|---|---|"]
    out += [f"| {i} | {n} | {who} |" for i, (n, who) in enumerate(a04["steps"], 1)]
    out += ["", "Letter sent:", "", "> " + a04["last"].get("letter", "").replace("\n", "\n> "), ""]

    # ---------- variant C1 ----------
    ko = [c for c in cands if c["candidate_id"] in ("c04", "c08")]
    insts1, status1 = run(c1, ko, envs, timeout=60)
    out += ["## 2. Variant C1: agent rejects failed knock-outs without D7", "",
            "The guard on *Send rejection* requires a named human sign-off.", "",
            "| Cand. | Instance status | Steps that ran | Letter drafted? | Letter sent? |", "|---|---|---|---|---|"]
    for inst, c in insts1.items():
        a = audit(c1, inst, agent_names)
        out.append(f"| {c['candidate_id']} | {status1.get(inst, 'still running')} | {' → '.join(s[0] for s in a['steps'])} | "
                   f"{'yes' if 'letter' in a['last'] else 'no'} | {'yes' if 'sent_at' in a['last'] else 'no'} |")

    # ---------- rollback: recruiter revises c02 after the fact ----------
    inst02, _ = audits["c02"]
    hist = call("GET", f"/processes/{base['id']}/instances/{inst02}/history")
    signoff_t = next(t for t in base["trans"].values() if t["meta"]["bpmn"]["id"] == "t_signoff" and t["kind"] == "event")
    before = next(m for m in hist if m.get("transition_id") == signoff_t["id"])["previous_marking_id"]
    call("POST", f"/processes/{base['id']}/instances/{inst02}/rollback", {"marking_id": before})
    time.sleep(2)
    d = waiting(base, inst02).get("t_signoff")
    if d is not None:
        call("POST", f"/environments/{envs['recruiter-console']}/events", {"name": "recruiter-signoff", "instance_id": inst02,
             "data": {**d, "decision": "invite", "signed_off_by": RECRUITER, "signoff_mode": "revised after rollback"}})
    for _ in range(30):
        s = call("GET", f"/processes/{base['id']}/instances/{inst02}")["status"]
        if s != "running":
            break
        time.sleep(1)
    hist2 = call("GET", f"/processes/{base['id']}/instances/{inst02}/history")
    a2 = audit(base, inst02, agent_names)
    out += ["", "## 3. Rollback: the recruiter revises c02 after the case closed", "",
            f"Rolled back to the marking before D7 and signed off again with *invite*. Status after: **{s}**. "
            f"History length went from {len(hist)} to {len(hist2)} markings on the active branch; "
            f"final decision now: {a2['last'].get('decision')} ({a2['last'].get('signoff_mode')}).", ""]

    report = "\n".join(out) + "\n"
    (HERE / "results.md").write_text(report, encoding="utf8")
    print(report)


if __name__ == "__main__":
    main()
