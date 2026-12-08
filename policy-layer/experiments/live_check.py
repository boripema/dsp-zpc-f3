"""Check the Countersign connector against a live PAPRIKA. Run experiments/live.py first, on a fresh start.

Prior art: https://github.com/uva-cci/paprika (Core API), and the PASS/FAIL style of experiments/scenarios.py.

Signs c02 (reject) and c03 (invite) the way Countersign does, then reads what Countersign would show.
"""

import json
import time
import urllib.error
import urllib.request

URL = "http://127.0.0.1:8093"
RECRUITER = "recruiter:A. Jansen"
results = []


def check(what, ok):
    results.append(ok)
    print(("PASS " if ok else "FAIL ") + what)


def post(case_id, decision, by):
    body = json.dumps({"id": case_id, "decision": decision, "by": by, "note": "Checked in Countersign."}).encode()
    req = urllib.request.Request(f"{URL}/signoff", body, {"Content-Type": "application/json"})
    try:
        return urllib.request.urlopen(req, timeout=90).status
    except urllib.error.HTTPError as e:
        return e.code


def snapshot():
    return json.load(urllib.request.urlopen(f"{URL}/snapshot", timeout=30))


def cases():
    return {c["id"]: c for c in snapshot()["cases"]}


start = cases()
check("nine cases from PAPRIKA, all waiting for a person", len(start) == 9 and all(c["status"] == "waiting" for c in start.values()))
check("the source says live from PAPRIKA", snapshot()["meta"]["source"].startswith("Live from PAPRIKA"))
check("someone who is not a recruiter is refused by the sign-off policy", post("c03", "reject", "intern:B. Smit") == 403)
check("c02 signed: reject", post("c02", "reject", RECRUITER) == 200)
check("a second click on c02 finds nothing to sign", post("c02", "reject", RECRUITER) == 409)
check("c03 reviewed and signed: invite", post("c03", "invite", RECRUITER) == 200)

end = time.time() + 60
while time.time() < end and not all(cases().get(c, {}).get("status") == "decided" for c in ("c02", "c03")):
    time.sleep(1)
now = cases()
c02, c03 = now["c02"], now["c03"]
check("c02 and c03 are decided in PAPRIKA", c02["status"] == c03["status"] == "decided")
check("c02: letter sent, signed by the recruiter", c02.get("decision", {}).get("signed_off_by") == RECRUITER and bool(c02["decision"]["letter"]))
check("c02: no problems in the record", c02["checks"]["problems"] == [])
check("c03: invited, signed by the recruiter", c03.get("decision", {}).get("decision") == "invite")
check("seven cases still wait", sum(c["status"] == "waiting" for c in now.values()) == 7)
print(f"{sum(results)} passed, {len(results) - sum(results)} failed")
