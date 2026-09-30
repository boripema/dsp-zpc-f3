"""External agent runner for the hiring slice.

Serves Paprika's agent-runner API (POST /execute for tasks, POST /decide for decisions).
Every agent in the slice points here; the capability on the request picks the behaviour.
Screening is rule-based on purpose: it only looks at the fields named in VACANCY, never at
the name, so the matched pairs in candidates.json must score identically.

Run: python3 runner.py  (listens on :8082)
"""

import json
import uuid
from datetime import UTC, datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

# D1 is a fixed input for this slice: the criteria set for one vacancy.
VACANCY = {
    "id": "vac-data-analyst",
    "title": "Data analyst (hbo)",
    "knockouts": {
        "work_permit": True,
        "min_education": "hbo",
        "languages_any": ["Dutch", "English"],
    },
    "skills": ["sql", "python", "dashboarding", "statistics", "stakeholder communication"],
    "weights": {"skills": 0.5, "experience": 0.3, "domain": 0.2},
    "domains": ["finance", "public sector", "retail"],
    "bands": {"pass": 70, "fail": 40},
}
EDU_RANK = {"mbo": 1, "hbo": 2, "wo": 3}


def now():
    return datetime.now(UTC).isoformat()


def token(data):
    return {"id": str(uuid.uuid4()), "created_at": now(), "updated_at": now(), "data": data}


def input_data(req):
    merged = {}
    for entry in req.get("input_tokens", []):
        for tok in entry.get("tokens", []):
            merged.update(tok.get("data") or {})
    return merged


def parse(d):
    cv = d["cv"]
    evidence = {
        "work_permit": cv.get("work_permit"),
        "education": cv.get("education_level"),
        "languages": cv.get("languages", []),
        "skills_found": sorted(set(s.lower() for s in cv.get("skills", [])) & set(VACANCY["skills"])),
        "years_experience": cv.get("years_experience"),
        "domain": cv.get("domain"),
    }
    missing = [k for k, v in evidence.items() if v is None]
    return {**d, "vacancy_id": VACANCY["id"], "evidence": evidence, "missing_fields": missing}, (
        f"Extracted {len(evidence) - len(missing)} of {len(evidence)} evidence fields; missing: {missing or 'none'}."
    )


def knockout(d):
    ev, ko = d["evidence"], VACANCY["knockouts"]
    failed = []
    if ev["work_permit"] is not True:
        failed.append("no EU work permit (hard requirement)")
    if EDU_RANK.get(ev["education"] or "", 0) < EDU_RANK[ko["min_education"]]:
        failed.append(f"education below {ko['min_education']}")
    if not set(ev["languages"]) & set(ko["languages_any"]):
        failed.append("neither Dutch nor English")
    out = {**d, "knockout_pass": not failed, "failed_criteria": failed}
    return out, f"Knock-out {'passed' if not failed else 'failed: ' + '; '.join(failed)}."


def score(d):
    ev, w = d["evidence"], VACANCY["weights"]
    skills = len(ev["skills_found"]) / len(VACANCY["skills"])
    years = ev["years_experience"]
    experience = min(years, 5) / 5 if years is not None else 0.0
    domain = 1.0 if ev["domain"] in VACANCY["domains"] else 0.0
    parts = {
        "skills": round(100 * w["skills"] * skills, 1),
        "experience": round(100 * w["experience"] * experience, 1),
        "domain": round(100 * w["domain"] * domain, 1),
    }
    total = round(sum(parts.values()), 1)
    confidence = "low" if d["missing_fields"] else "high"
    out = {**d, "score": total, "score_breakdown": parts, "confidence": confidence}
    return out, f"Score {total}/100 {parts}, confidence {confidence}."


def draft_rejection(d):
    if d.get("failed_criteria"):
        reasons = d["failed_criteria"]
    else:
        parts = d.get("score_breakdown", {})
        reasons = [f"{k}: {v} points" for k, v in sorted(parts.items(), key=lambda kv: kv[1])[:2]]
    letter = (
        f"Dear {d.get('name', 'candidate')},\n\nThank you for applying for {VACANCY['title']}. "
        f"We will not invite you for an interview. The decision was signed off by "
        f"{d.get('signed_off_by', '[NO HUMAN SIGN-OFF]')}. The main reasons: "
        + "; ".join(reasons)
        + ".\nYou can ask for a human review of this decision within the objection period."
    )
    return {**d, "letter": letter, "letter_reasons": reasons}, f"Drafted letter citing {reasons}."


def send(d):
    return {**d, "sent_at": now()}, f"Letter sent to {d.get('candidate_id')}."


TASKS = {
    "cv-parsing": parse,
    "knockout-check": knockout,
    "scoring": score,
    "rejection-drafting": draft_rejection,
    "candidate-mail": send,
}


def decide(cap, d):
    """Return the name of the outgoing flow (= output place name) and a reason."""
    if cap == "knockout-routing":
        return ("knockout_pass" if d["knockout_pass"] else "knockout_fail"), "follows D3 result"
    if cap == "escalation-routing":
        b = VACANCY["bands"]
        if d["confidence"] == "low":
            return "escalate", "missing data"
        if d["score"] >= b["pass"] or d["score"] < b["fail"]:
            return "clear_case", f"score {d['score']} outside [{b['fail']}, {b['pass']})"
        return "escalate", f"score {d['score']} in the borderline band"
    if cap == "case-routing":
        return ("invite" if d.get("decision") == "invite" else "reject"), "follows the signed decision"
    raise ValueError(cap)


def proposal(d):
    """What the agent proposes to the recruiter at D7 (it never decides alone)."""
    if not d.get("knockout_pass", True):
        return "reject"
    return "invite" if d.get("score", 0) >= VACANCY["bands"]["pass"] else "reject"


class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        req = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        d = input_data(req)
        places = req["output_places"]
        if self.path == "/execute":
            cap = req["task"]["capabilities"][0]
            out, note = TASKS[cap](d)
            out["proposal"] = proposal(out)
            body = {"data": [{"place_id": places[0]["id"], "tokens": [token(out)]}]}
        elif self.path == "/decide":
            cap = req["decision"]["capabilities"][0]
            branch, why = decide(cap, d)
            place = next(p for p in places if p["name"] == branch)
            body = {"data": [{"place_id": place["id"], "tokens": [token(d)]}]}
            note = f"Route '{branch}': {why}."
        else:
            self.send_error(404)
            return
        body["messages"] = [{"role": "assistant", "content": note}]
        raw = json.dumps(body).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)
        print(f"{self.path} {d.get('candidate_id')}: {note}", flush=True)

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    ThreadingHTTPServer(("0.0.0.0", 8082), Handler).serve_forever()
