"""Unit tests. They need no Paprika. Run: python3 -m unittest discover -s tests"""

import json
import os
import shutil
import sys
import tempfile
import unittest
from unittest import mock
from datetime import UTC, datetime, timedelta
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE))

from policy_layer import console, steps  # noqa: E402
from policy_layer.__main__ import problems, process_steps  # noqa: E402
from policy_layer.registry import PolicyError, PolicyRegistry, digest_of, publish  # noqa: E402
from policy_layer.runner import Context, Runner, rules_for  # noqa: E402
from policy_layer.trace import check_case, outcome  # noqa: E402

LATER = datetime(2026, 12, 1, tzinfo=UTC)
CONFIG = BASE / "process" / "slice.config.json"
CAPABILITY = {"t_parse": "cv-parsing", "t_knock": "knockout-check", "t_score": "scoring", "t_reject": "rejection-drafting",
              "t_sendrej": "candidate-mail", "t_notify": "recruiter-notification", "t_rebase": "policy-rebase"}
DECISION = {"g_knock": "knockout-routing", "g_band": "escalation-routing", "g_invite": "case-routing", "g_gate": "release-gate"}


def application(**overrides):
    cv = {"work_permit": True, "education_level": "hbo", "languages": ["Dutch"], "skills": ["SQL", "Python"],
          "years_experience": 3, "domain": "finance"}
    return {"candidate_id": "x1", "name": "Test Person", "cv": {**cv, **overrides}}


class PolicyDir(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        self.root = self.tmp / "policies"
        shutil.copytree(BASE / "policies", self.root)
        self.addCleanup(shutil.rmtree, self.tmp)

    def doc(self, pid="non-bias", version=2, at="2026-11-20T00:00:00+00:00", **rules):
        doc = json.loads((self.root / pid / "v1.json").read_text(encoding="utf8"))
        doc.update(version=version, effective_from=at)
        doc["rules"] = {**doc["rules"], **rules}
        return doc


class RegistryTests(PolicyDir):
    def test_repository_policies_load_and_match_the_process(self):
        registry = PolicyRegistry(BASE / "policies")
        self.assertEqual(problems(registry, process_steps()), [])

    def test_digest_ignores_key_order_but_not_values(self):
        self.assertEqual(digest_of({"a": 1, "b": 2}), digest_of({"b": 2, "a": 1}))
        self.assertNotEqual(digest_of({"a": 1}), digest_of({"a": 2}))

    def test_editing_a_published_version_is_refused(self):
        path = self.root / "non-bias" / "v1.json"
        path.write_text(path.read_text(encoding="utf8").replace('"reviewer_sees_name": true', '"reviewer_sees_name": false'), encoding="utf8")
        with self.assertRaisesRegex(PolicyError, "changed after publication"):
            PolicyRegistry(self.root)

    def test_deleting_a_published_version_is_refused(self):
        publish(self.root, self.doc())
        (self.root / "non-bias" / "v2.json").unlink()
        with self.assertRaisesRegex(PolicyError, "missing"):
            PolicyRegistry(self.root)

    def test_a_file_added_without_publishing_is_refused(self):
        (self.root / "non-bias" / "v2.json").write_text(json.dumps(self.doc()), encoding="utf8")
        with self.assertRaisesRegex(PolicyError, "not in lock"):
            PolicyRegistry(self.root)

    def test_publish_refuses_a_skipped_version(self):
        with self.assertRaisesRegex(PolicyError, "next version"):
            publish(self.root, self.doc(version=3))

    def test_publish_refuses_an_invalid_policy_and_leaves_no_file(self):
        doc = self.doc()
        doc["in_flight"] = "sometimes"
        with self.assertRaises(PolicyError):
            publish(self.root, doc)
        self.assertFalse((self.root / "non-bias" / "v2.json").exists())
        PolicyRegistry(self.root)

    def test_a_version_must_start_after_the_one_before(self):
        with self.assertRaisesRegex(PolicyError, "after the one before"):
            publish(self.root, self.doc(at="2020-01-01T00:00:00+00:00"))

    def test_effective_from_decides_the_active_version(self):
        registry = publish(self.root, self.doc())
        self.assertEqual(registry.active("non-bias", datetime(2026, 11, 19, tzinfo=UTC)).version, 1)
        self.assertEqual(registry.active("non-bias", datetime(2026, 11, 20, tzinfo=UTC)).version, 2)

    def test_no_version_in_effect_is_an_error(self):
        with self.assertRaisesRegex(PolicyError, "no version in effect"):
            PolicyRegistry(self.root).active("non-bias", datetime(2020, 1, 1, tzinfo=UTC))

    def test_snapshot_id_changes_only_with_the_policy_set(self):
        registry = PolicyRegistry(self.root)
        first = registry.snapshot(LATER)
        self.assertEqual(first["id"], registry.snapshot(LATER + timedelta(days=1))["id"])
        changed = publish(self.root, self.doc()).snapshot(LATER)
        self.assertNotEqual(first["id"], changed["id"])

    def test_bind_returns_the_versions_of_the_snapshot(self):
        registry = PolicyRegistry(self.root)
        snapshot = registry.snapshot(LATER)
        registry = publish(self.root, self.doc())
        self.assertEqual(registry.bind("t_signoff", snapshot)["non-bias"].version, 1)
        self.assertEqual(registry.bind("t_signoff", registry.snapshot(LATER))["non-bias"].version, 2)

    def test_a_version_can_change_which_steps_it_covers(self):
        doc = self.doc()
        doc["applies_to"] = ["t_parse"]
        registry = publish(self.root, doc)
        self.assertNotIn("non-bias", registry.bind("t_signoff", registry.snapshot(LATER)))

    def test_a_reference_with_the_wrong_digest_is_refused(self):
        registry = PolicyRegistry(self.root)
        with self.assertRaisesRegex(PolicyError, "digest"):
            registry.load_ref({"id": "non-bias", "version": 1, "digest": "sha256:0"})

    def test_superseded_lists_newer_versions_in_effect(self):
        registry = PolicyRegistry(self.root)
        snapshot = registry.snapshot(LATER)
        registry = publish(self.root, self.doc())
        self.assertEqual([p.id for p in registry.superseded(snapshot, LATER)], ["non-bias"])
        self.assertEqual(registry.superseded(snapshot, datetime(2026, 11, 2, tzinfo=UTC)), [])

    def test_check_finds_a_policy_for_an_unknown_step(self):
        doc = self.doc(at="2026-11-02T00:00:00+00:00")
        doc["applies_to"] = ["t_parse", "t_nonsense"]
        found = problems(publish(self.root, doc), process_steps())
        self.assertTrue(any("t_nonsense" in line for line in found))

    def test_check_finds_a_step_left_without_its_policy(self):
        doc = self.doc(at="2026-11-02T00:00:00+00:00")
        doc["applies_to"] = ["t_parse"]
        found = problems(publish(self.root, doc), process_steps())
        self.assertTrue(any(line.startswith("t_signoff") for line in found))


class Rules(unittest.TestCase):
    """Steps use what the policy says, not a value of their own."""

    def setUp(self):
        registry = PolicyRegistry(BASE / "policies")
        snapshot = registry.snapshot(LATER)
        self.rules = {pid: registry.load_ref(ref).rules for pid, ref in ((r["id"], r) for r in snapshot["policies"])}
        self.ctx = Context(LATER, registry)

    def parsed(self, **overrides):
        out, _ = steps.parse(application(**overrides), self.rules, self.ctx)
        return out

    def knocked(self, case, **rules):
        changed = {**self.rules, "knockout-criteria": {**self.rules["knockout-criteria"], **rules}}
        return steps.knockout(case, changed, self.ctx)[0]

    def test_parse_seals_blind_fields(self):
        out = self.parsed()
        self.assertNotIn("name", out)
        self.assertEqual(out["sealed"], {"name": "Test Person"})

    def test_parse_keeps_earlier_sealed_values_on_a_rescreen(self):
        out, _ = steps.parse(self.parsed(), self.rules, self.ctx)
        self.assertEqual(out["sealed"]["name"], "Test Person")

    def test_parse_only_counts_skills_the_policy_names(self):
        self.assertEqual(self.parsed(skills=["SQL", "Knitting"])["evidence"]["skills_found"], ["sql"])

    def test_knockout_follows_the_policy(self):
        case = self.parsed(education_level="mbo")
        self.assertFalse(self.knocked(case)["knockout_pass"])
        self.assertTrue(self.knocked(case, min_education="mbo")["knockout_pass"])

    def test_work_permit_rule_can_be_switched_off(self):
        case = self.parsed(work_permit=False)
        self.assertFalse(self.knocked(case)["knockout_pass"])
        self.assertTrue(self.knocked(case, work_permit_required=False)["knockout_pass"])

    def test_score_follows_the_weights(self):
        case = self.parsed()
        scoring = self.rules["scoring-criteria"]
        base = steps.score(case, self.rules, self.ctx)[0]["score"]
        weights = {"skills": 0.0, "experience": 0.0, "domain": 1.0}
        changed = {**self.rules, "scoring-criteria": {**scoring, "weights": weights}}
        self.assertEqual(steps.score(case, changed, self.ctx)[0]["score"], 100.0)
        self.assertNotEqual(base, 100.0)

    def test_score_ignores_identity(self):
        one = steps.score(self.parsed(), self.rules, self.ctx)[0]
        other = self.parsed()
        other["sealed"] = {"name": "Mohammed El Amrani"}
        self.assertEqual(one["score"], steps.score(other, self.rules, self.ctx)[0]["score"])

    def band(self, score, confidence="high", **rules):
        changed = {**self.rules, "escalation-rules": {**self.rules["escalation-rules"], **rules}}
        return steps.route_band({"score": score, "confidence": confidence}, changed, self.ctx)

    def test_escalation_bands(self):
        self.assertEqual(self.band(90)[0], "clear_case")
        self.assertEqual(self.band(10)[0], "clear_case")
        self.assertEqual(self.band(50)[0], "escalate")
        self.assertEqual(self.band(40)[0], "escalate")   # the lower bound is inside the band
        self.assertEqual(self.band(70)[0], "clear_case")  # the upper bound is outside it

    def test_missing_data_escalates_only_if_the_policy_says_so(self):
        self.assertEqual(self.band(90, "low")[0], "escalate")
        self.assertEqual(self.band(90, "low", escalate_on_missing_data=False)[0], "clear_case")

    def test_proposal_follows_the_pass_score(self):
        self.assertEqual(self.band(90)[1]["proposal"], "invite")
        self.assertEqual(self.band(10)[1]["proposal"], "reject")
        self.assertEqual(self.band(60, pass_score=50)[1]["proposal"], "invite")

    def test_letter_uses_the_objection_days_and_max_reasons(self):
        case = {"candidate_id": "x1", "failed_criteria": ["a", "b", "c"], "sealed": {"name": "T"},
                "policy_snapshot": {"id": "snap-1"}, "signed_off_by": "recruiter:A"}
        out = steps.draft_rejection(case, self.rules, self.ctx)[0]
        self.assertEqual(out["letter_reasons"], ["a", "b"])
        self.assertIn("14 days", out["letter"])
        self.assertIn("snap-1", out["letter"])

    def test_model_letter_that_drops_a_fact_is_refused(self):
        case = {"candidate_id": "x1", "failed_criteria": ["a", "b"], "sealed": {"name": "T"},
                "policy_snapshot": {"id": "snap-1"}, "signed_off_by": "recruiter:A"}
        with mock.patch.dict(os.environ, {"LETTER_MODEL": "m"}):
            with mock.patch.object(steps, "write_with_model", lambda m: "We met on 3 May."):
                with self.assertRaises(PolicyError):
                    steps.draft_rejection(case, self.rules, self.ctx)
            with mock.patch.object(steps, "write_with_model", lambda m: "Kind words."):
                out = steps.draft_rejection(case, self.rules, self.ctx)[0]
        self.assertEqual(out["letter_written_by"], "ollama:m")
        self.assertIn("Kind words.", out["letter"])
        self.assertIn("14 days", out["letter"])

    def test_send_sets_the_objection_deadline(self):
        out = steps.send({"candidate_id": "x1"}, self.rules, self.ctx)[0]
        self.assertEqual(datetime.fromisoformat(out["objection_until"]), LATER + timedelta(days=14))

    def test_gate_needs_a_named_recruiter(self):
        for signer in (None, "", "someone", "recruiter:"):
            case = {} if signer is None else {"signed_off_by": signer}
            branch, out, _ = steps.route_gate(case, self.rules, self.ctx)
            self.assertEqual(branch, "hold", signer)
            self.assertIn("hold_reason", out)
        self.assertEqual(steps.route_gate({"signed_off_by": "recruiter:A"}, self.rules, self.ctx)[0], "release")

    def test_gate_sends_back_only_for_recheck_policies(self):
        class P:
            id, version = "knockout-criteria", 2
            in_flight = "keep"
        ctx = Context(LATER, None, [P()])
        self.assertEqual(steps.route_gate({"signed_off_by": "recruiter:A"}, self.rules, ctx)[0], "release")
        P.in_flight = "recheck"
        self.assertEqual(steps.route_gate({"signed_off_by": "recruiter:A"}, self.rules, ctx)[0], "rescreen")


class RunnerTests(PolicyDir):
    def setUp(self):
        super().setUp()
        self.now = datetime(2026, 11, 10, tzinfo=UTC)
        self.runner = Runner(self.root, CONFIG, clock=lambda: self.now)

    def task(self, step, case):
        req = {"task": {"capabilities": [CAPABILITY[step]]}, "input_tokens": [{"tokens": [{"data": case}]}],
               "output_places": [{"id": "p1", "name": "next"}]}
        return self.runner.execute(req)["data"][0]["tokens"][0]["data"]

    def decision(self, step, case, *branches):
        places = [{"id": b, "name": b} for b in branches]
        req = {"decision": {"capabilities": [DECISION[step]]}, "input_tokens": [{"tokens": [{"data": case}]}], "output_places": places}
        entry = self.runner.decide(req)["data"][0]
        return entry["place_id"], entry["tokens"][0]["data"]

    def test_first_step_takes_a_snapshot_and_starts_the_trail(self):
        out = self.task("t_parse", application())
        self.assertEqual(out["policy_trail"][0]["step"], "t_parse")
        self.assertEqual({r["id"] for r in out["policy_trail"][0]["policies"]}, {"non-bias", "scoring-criteria"})
        self.assertEqual(len(out["policy_snapshot"]["policies"]), 6)

    def test_a_later_step_without_a_snapshot_is_refused(self):
        with self.assertRaisesRegex(PolicyError, "no policy snapshot"):
            self.task("t_knock", {"candidate_id": "x1", "evidence": {}})

    def test_a_case_stays_on_its_snapshot_after_a_change(self):
        case = self.task("t_parse", application(education_level="mbo"))
        publish(self.root, self.doc("knockout-criteria", at="2026-11-09T00:00:00+00:00", min_education="mbo"))
        out = self.task("t_knock", case)
        self.assertFalse(out["knockout_pass"])
        self.assertEqual(out["policy_trail"][-1]["policies"][0]["version"], 1)

    def test_the_next_case_uses_the_new_version_without_a_restart(self):
        publish(self.root, self.doc("knockout-criteria", at="2026-11-09T00:00:00+00:00", min_education="mbo"))
        out = self.task("t_knock", self.task("t_parse", application(education_level="mbo")))
        self.assertTrue(out["knockout_pass"])
        self.assertEqual(out["policy_trail"][-1]["policies"][0]["version"], 2)

    def test_screening_steps_do_not_receive_identity(self):
        seen = {}
        original = steps.TASKS["t_knock"]
        def spy(case, rules, ctx):
            seen.update(case)
            return original(case, rules, ctx)
        steps.TASKS["t_knock"] = spy
        self.addCleanup(steps.TASKS.__setitem__, "t_knock", original)
        out = self.task("t_knock", self.task("t_parse", application()))
        self.assertNotIn("sealed", seen)
        self.assertNotIn("name", seen)
        self.assertEqual(out["sealed"]["name"], "Test Person")  # kept on the case file for the letter

    def test_a_step_without_its_policy_is_refused(self):
        with self.assertRaisesRegex(PolicyError, "no policy bound"):
            rules_for("t_knock", {})

    def test_a_policy_without_a_required_rule_is_refused(self):
        registry = PolicyRegistry(self.root)
        policy = registry.versions["knockout-criteria"][1]
        broken = {"knockout-criteria": type(policy)(**{**policy.__dict__, "rules": {}})}
        with self.assertRaisesRegex(PolicyError, "missing rules"):
            rules_for("t_knock", broken)

    def test_rebase_moves_the_case_and_keeps_the_old_decision(self):
        log = self.tmp / "n.jsonl"
        self.runner.notify_log = log
        case = self.task("t_parse", application())
        case.update(decision="reject", signed_off_by="recruiter:A")
        publish(self.root, self.doc("knockout-criteria", at="2026-11-09T00:00:00+00:00", min_education="mbo"))
        out = self.task("t_rebase", case)
        self.assertNotEqual(out["policy_snapshot"]["id"], case["policy_snapshot"]["id"])
        self.assertNotIn("signed_off_by", out)
        self.assertNotIn("decision", out)
        self.assertEqual(out["superseded_decisions"][0]["decision"], "reject")
        self.assertEqual(out["past_snapshots"][0]["id"], case["policy_snapshot"]["id"])
        self.assertEqual(len(log.read_text(encoding="utf8").splitlines()), 1)

    def test_gate_rescreens_on_a_recheck_change(self):
        case = self.task("t_parse", application())
        case["signed_off_by"] = "recruiter:A"
        branches = ("release", "hold", "rescreen")
        self.assertEqual(self.decision("g_gate", case, *branches)[0], "release")
        doc = self.doc("knockout-criteria", at="2026-11-09T00:00:00+00:00")
        doc["in_flight"] = "recheck"
        publish(self.root, doc)
        self.assertEqual(self.decision("g_gate", case, *branches)[0], "rescreen")


class ConsoleTests(PolicyDir):
    def setUp(self):
        super().setUp()
        self.registry = PolicyRegistry(self.root)
        self.case = {"candidate_id": "x1", "sealed": {"name": "T"}, "policy_trail": [], "policy_snapshot": self.registry.snapshot(LATER)}

    def test_view_follows_non_bias(self):
        self.assertIn("name", console.reviewer_view(self.case, {"reviewer_sees_name": True}))
        hidden = console.reviewer_view(self.case, {"reviewer_sees_name": False})
        self.assertNotIn("name", hidden)
        self.assertNotIn("sealed", hidden)

    def test_sign_off_records_the_person_and_the_policies(self):
        out = console.sign_off(self.case, "recruiter:A", "reject", "batch", self.registry, LATER)
        entry = out["policy_trail"][-1]
        self.assertEqual(entry["actor"], "recruiter:A")
        self.assertEqual({r["id"] for r in entry["policies"]}, {"human-sign-off", "non-bias"})
        self.assertTrue(entry["name_shown"])

    def test_only_a_recruiter_can_sign_off(self):
        with self.assertRaisesRegex(PolicyError, "may not sign off"):
            console.sign_off(self.case, "someone", "reject", "batch", self.registry, LATER)

    def test_the_signer_cannot_review_their_own_rejection(self):
        case = {**self.case, "signed_off_by": "recruiter:A. Jansen"}
        with self.assertRaisesRegex(PolicyError, "may not review"):
            console.contest_decision(case, "reviewer:A. Jansen", "upheld", "", self.registry, LATER)
        out = console.contest_decision(case, "reviewer:B. de Boer", "upheld", "", self.registry, LATER)
        self.assertEqual(out["review_outcome"], "upheld")


class TraceTests(PolicyDir):
    def setUp(self):
        super().setUp()
        self.registry = PolicyRegistry(self.root)
        snapshot = self.registry.snapshot(LATER)
        refs = sorted((p.ref for p in self.registry.bind("t_knock", snapshot).values()), key=lambda r: r["id"])
        self.case = {"policy_snapshot": snapshot, "policy_trail": [
            {"step": "t_knock", "snapshot": snapshot["id"], "policies": refs, "at": LATER.isoformat()}]}
        self.ran = [("t_knock", "Knock-out", "tr1")]

    def test_a_clean_case_has_no_problems(self):
        self.assertEqual(check_case(self.case, self.ran, self.registry), ([], []))

    def test_a_step_missing_from_the_trail_is_a_problem(self):
        problems_found, _ = check_case(self.case, [*self.ran, ("t_score", "Score", "tr2")], self.registry)
        self.assertTrue(any("does not match" in p for p in problems_found))

    def test_a_wrong_version_in_the_trail_is_a_problem(self):
        self.case["policy_trail"][0]["policies"] = [{"id": "knockout-criteria", "version": 9, "digest": "x"}]
        self.assertTrue(check_case(self.case, self.ran, self.registry)[0])

    def test_an_empty_policy_list_is_a_problem(self):
        self.case["policy_trail"][0]["policies"] = []
        self.assertTrue(any("ran without" in p for p in check_case(self.case, self.ran, self.registry)[0]))

    def test_an_unknown_snapshot_is_a_problem(self):
        self.case["policy_trail"][0]["snapshot"] = "snap-other"
        self.assertTrue(any("unknown snapshot" in p for p in check_case(self.case, self.ran, self.registry)[0]))

    def test_a_letter_without_sign_off_is_a_problem(self):
        self.case["sent_at"] = LATER.isoformat()
        self.assertTrue(any("without a named sign-off" in p for p in check_case(self.case, self.ran, self.registry)[0]))

    def test_a_letter_reason_that_is_not_logged_is_a_problem(self):
        self.case.update(sent_at=LATER.isoformat(), signed_off_by="recruiter:A", letter_reasons=["made up"], failed_criteria=["real"])
        self.assertTrue(any("not in the log" in p for p in check_case(self.case, self.ran, self.registry)[0]))

    def test_an_older_version_at_sending_is_a_warning_and_not_a_problem(self):
        doc = json.loads((self.root / "non-bias" / "v1.json").read_text(encoding="utf8"))
        doc.update(version=2, effective_from="2026-12-01T00:00:00+00:00")
        registry = publish(self.root, doc)
        self.case.update(sent_at=(LATER + timedelta(hours=1)).isoformat(), signed_off_by="recruiter:A")
        found, warnings = check_case(self.case, self.ran, registry)
        self.assertEqual(found, [])
        self.assertTrue(any("non-bias" in w for w in warnings))

    def test_outcome_text(self):
        self.assertEqual(outcome({"decision": "invite"}), "invited to interview")
        self.assertEqual(outcome({"sent_at": "x"}), "rejected, letter sent")
        self.assertIn("contested", outcome({"sent_at": "x", "review_outcome": "upheld"}))


if __name__ == "__main__":
    unittest.main()
