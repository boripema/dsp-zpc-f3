"""Connect Countersign to a live PAPRIKA: cases come from PAPRIKA, a signature goes back to it.

Prior art: https://github.com/uva-cci/paprika (Core API: marking and events), and experiments/harness.py
(Lab and the act loop) and policy_layer/runner.py (stdlib HTTP handler) in this repository.

Starts a clean run on the local PAPRIKA (it wipes processes and agents there first, like scenarios.py):
the eight candidates of the PAPRIKA run plus c09, the same policy changes as the offline export
(three v2 versions before the cases start, rejection communication v3 once all wait for a person).
Screening, the release gate and the letter run in PAPRIKA; review and sign-off wait for a person in
Countersign.

  GET  /snapshot   what Countersign shows, built from the case files in PAPRIKA's marking
  POST /signoff    {"id": "c03", "decision": "reject", "by": "recruiter:A. Jansen", "note": "..."}

Run: python3 experiments/live.py     then in signoff-ui: VITE_PAPRIKA_LIVE=http://127.0.0.1:8093 npm run dev
"""

import json
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE))
sys.path.insert(0, str(BASE / "experiments"))

import export_snapshot as ex  # noqa: E402
import harness as h  # noqa: E402
import offline_case as oc  # noqa: E402
from policy_layer import console  # noqa: E402
from policy_layer.registry import PolicyError  # noqa: E402
from policy_layer.trace import last_case  # noqa: E402

PORT = 8093
UI = "http://127.0.0.1:5190"
PERSON = ("t_review", "t_signoff")
AFTER_LETTER = ("ev_contest", "ev_timer")
SOURCE = "Live from PAPRIKA: every case file is read from PAPRIKA's current marking; signatures made here go to PAPRIKA."


class Live:
    def __init__(self):
        self.lab = h.Lab()
        self.lock = threading.Lock()
        self.sent = set()
        for name in ("non-bias.v2", "knockout-criteria.v2", "rejection-communication.v2"):
            oc.publish_change(self.lab.policy_dir, name, h.now())
        self.proc = self.lab.load()
        candidates = [*h.load_candidates(), ex.ADDED["c09"]]
        self.ids = {self.lab.client.start(self.proc["id"]): c for c in candidates}
        self.by_cid = {c["candidate_id"]: i for i, c in self.ids.items()}
        self.v3 = False
        threading.Thread(target=self.drive, daemon=True).start()

    def drive(self):
        """Send each application; publish v3 once every case waits for a person. People act in Countersign."""
        env = self.lab.environments["applicant-tracking"]
        while True:
            states = {i: self.lab.waiting(self.proc, i) for i in self.ids}
            for i, w in states.items():
                if "ev_app" in w and (i, "ev_app") not in self.sent:
                    self.lab.client.send_event(env, "application", i, self.ids[i])
                    self.sent.add((i, "ev_app"))
            if not self.v3 and all(any(s in w for s in PERSON) for w in states.values()):
                oc.publish_change(self.lab.policy_dir, "rejection-communication.v3", h.now())
                self.v3 = True
                print("all cases wait for a person; rejection-communication v3 published", flush=True)
            time.sleep(0.5)

    def case_file(self, i):
        """(status, case) from PAPRIKA, or None while the agents are still working on it."""
        w = self.lab.waiting(self.proc, i)
        for step in PERSON:
            if step in w:
                return "waiting", w[step]
        for step in AFTER_LETTER:
            if step in w:
                return "decided", w[step]
        if self.lab.client.instance(self.proc["id"], i)["status"] == "completed":
            # The objection timer carries no data, so the final case file comes from PAPRIKA's history.
            return "decided", last_case(self.lab.client.history(self.proc["id"], i))
        return None

    def snapshot(self):
        waiting, decided = {}, {}
        for i, cand in self.ids.items():
            found = self.case_file(i)
            if found:
                (waiting if found[0] == "waiting" else decided)[cand["candidate_id"]] = found[1]
        return ex.build(self.lab.policy_dir, h.now(), waiting, decided, SOURCE, "policy-layer/experiments/live.py")

    def wait_for(self, i, test, seconds):
        end = time.time() + seconds
        while time.time() < end:
            w = self.lab.waiting(self.proc, i)
            if test(w):
                return w
            time.sleep(0.3)
        raise TimeoutError(f"PAPRIKA did not move the case within {seconds} s")

    def sign(self, cid, decision, by, note):
        """A person signs in Countersign. An escalated case gets the review first, by the same person."""
        i = self.by_cid[cid]
        env = self.lab.environments["recruiter-console"]
        with self.lock:  # a double click finds the case gone and gets a 409, never a second signature
            w = self.lab.waiting(self.proc, i)
            if "t_review" in w:
                data = console.review(w["t_review"], by, decision, note or "Reviewed in Countersign.", self.lab.registry(), h.now())
                self.lab.client.send_event(env, "recruiter-review", i, data)
                w = self.wait_for(i, lambda w: "t_signoff" in w, 30)
            if "t_signoff" not in w:
                raise LookupError(f"{cid} is not waiting for a sign-off in PAPRIKA")
            data = console.sign_off(w["t_signoff"], by, decision, "individual", self.lab.registry(), h.now())
            self.lab.client.send_event(env, "recruiter-signoff", i, data)
            self.wait_for(i, lambda w: "t_signoff" not in w, 30)
        print(f"{cid}: {by} signed {decision}", flush=True)


def handler(live):
    class Handler(BaseHTTPRequestHandler):
        def reply(self, status, body):
            raw = json.dumps(body, ensure_ascii=False).encode()
            self.send_response(status)
            self.send_header("Access-Control-Allow-Origin", UI)
            self.send_header("Access-Control-Allow-Headers", "Content-Type")
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)

        def do_OPTIONS(self):
            self.reply(204, {})

        def do_GET(self):
            if self.path != "/snapshot":
                return self.reply(404, {"error": self.path})
            try:
                self.reply(200, live.snapshot())
            except Exception as e:  # Countersign shows this text instead of a blank page
                print(f"snapshot failed: {e!r}", flush=True)
                self.reply(500, {"error": f"snapshot failed: {e!r}"})

        def do_POST(self):
            if self.path != "/signoff":
                return self.reply(404, {"error": self.path})
            req = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            try:
                live.sign(req["id"], req["decision"], req["by"], req.get("note", ""))
            except PolicyError as e:
                return self.reply(403, {"error": str(e)})
            except (KeyError, LookupError) as e:
                return self.reply(409, {"error": str(e)})
            except TimeoutError as e:
                return self.reply(504, {"error": str(e)})
            self.reply(200, {"signed": req["id"]})

        def log_message(self, *args):
            pass

    return Handler


if __name__ == "__main__":
    live = Live()
    print(f"PAPRIKA connector on http://127.0.0.1:{PORT} ({len(live.ids)} cases started)", flush=True)
    ThreadingHTTPServer(("127.0.0.1", PORT), handler(live)).serve_forever()
