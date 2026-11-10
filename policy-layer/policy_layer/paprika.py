"""A small client for the parts of the Paprika HTTP API this project uses."""

import json
import os
import urllib.error
import urllib.request
import uuid


class PaprikaError(Exception):
    pass


class Paprika:
    def __init__(self, base_url=None):
        self.api = (base_url or os.environ.get("PAPRIKA_URL", "http://localhost:3100")) + "/api/v1"

    def call(self, method, path, body=None, files=None):
        headers, data = {}, None
        if files:
            boundary = uuid.uuid4().hex
            parts = [f'--{boundary}\r\nContent-Disposition: form-data; name="{k}"; filename="{k}"\r\n\r\n'.encode()
                     + v + b"\r\n" for k, v in files.items()]
            data = b"".join(parts) + f"--{boundary}--\r\n".encode()
            headers["Content-Type"] = f"multipart/form-data; boundary={boundary}"
        elif body is not None:
            data, headers["Content-Type"] = json.dumps(body).encode(), "application/json"
        req = urllib.request.Request(self.api + path, data=data, method=method, headers=headers)
        try:
            with urllib.request.urlopen(req) as r:
                raw = r.read()
                return json.loads(raw)["data"] if raw else None
        except urllib.error.HTTPError as e:
            raise PaprikaError(f"{method} {path}: {e.code} {e.read().decode()[:500]}") from None

    def reset(self):
        """Remove all processes and agents on this instance. Only for a local test stack."""
        for p in self.call("GET", "/processes"):
            self.call("DELETE", f"/processes/{p['id']}")
        for a in self.call("GET", "/agents"):
            self.call("DELETE", f"/agents/{a['id']}")

    def ensure_environments(self, names):
        have = {e["name"]: e["id"] for e in self.call("GET", "/environments")}
        for name in names:
            if name not in have:
                have[name] = self.call("POST", "/environments", {"name": name, "desc": name})["id"]
        return have

    def register_agent(self, name, capabilities, runner_host):
        agent = self.call("POST", "/agents", {"name": name, "desc": name, "capabilities": capabilities})
        self.call("PUT", f"/agents/{agent['id']}/runner",
                  {"kind": "external", "name": f"runner-{agent['id']}", "host": runner_host})
        return agent["id"]

    def load_process(self, bpmn, config):
        proc = self.call("POST", "/processes", files={"model": bpmn, "config": config})[0]
        transitions = self.call("GET", f"/processes/{proc['id']}/transitions")
        return {"id": proc["id"], "name": proc["name"], "transitions": {t["id"]: t for t in transitions}}

    def start(self, process_id):
        return self.call("POST", f"/processes/{process_id}/instances", {})["id"]

    def instance(self, process_id, instance_id):
        return self.call("GET", f"/processes/{process_id}/instances/{instance_id}")

    def marking(self, process_id, instance_id):
        return self.call("GET", f"/processes/{process_id}/instances/{instance_id}/marking")

    def history(self, process_id, instance_id):
        return self.call("GET", f"/processes/{process_id}/instances/{instance_id}/history")

    def schedulings(self, process_id, instance_id):
        return self.call("GET", f"/processes/{process_id}/instances/{instance_id}/schedulings") or []

    def incidents(self, process_id, instance_id):
        return self.call("GET", f"/processes/{process_id}/instances/{instance_id}/incidents") or []

    def send_event(self, environment_id, name, instance_id, data):
        self.call("POST", f"/environments/{environment_id}/events",
                  {"name": name, "instance_id": instance_id, "data": data})
