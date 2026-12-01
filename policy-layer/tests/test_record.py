"""The case record after the walkthrough of 30 Nov 2026 (issue #6). No Paprika needed.

Each test is one thing the reviewer could not find on the old record. The case is the c02
"kept older version" story, replayed offline through the real runner (experiments/offline_case.py).
"""

import copy
import json
import shutil
import sys
import tempfile
import unittest
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE))
sys.path.insert(0, str(BASE / "experiments"))

import offline_case  # noqa: E402
from policy_layer.registry import PolicyError, PolicyRegistry  # noqa: E402
from policy_layer.trace import check_case, render  # noqa: E402


class Replay(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = Path(tempfile.mkdtemp())
        cls.root = cls.tmp / "policies"
        shutil.copytree(BASE / "policies", cls.root)
        cls.case = offline_case.replay(cls.root)
        cls.record = offline_case.record(cls.root, cls.case)
        cls.text = render(cls.record)

    @classmethod
    def tearDownClass(cls):
        shutil.rmtree(cls.tmp)


class RecordTests(Replay):
    def test_the_replay_is_clean_apart_from_the_version_warning(self):
        self.assertEqual(self.record["problems"], [])
        self.assertEqual(len(self.record["warnings"]), 1)

    def test_invite_threshold_is_shown(self):
        # Walkthrough 15:31: "I wonder what the threshold for inviting a candidate is."
        self.assertIn("**Score:** 6.0 of 100. Invite at 70 or more, reject below 40", self.text)
        self.assertIn("escalation-rules v1, section 3.1", self.text)

    def test_each_score_shows_what_screening_read(self):
        # Walkthrough 15:41: "I still don't know why they received zero points for both domain experience and skills."
        self.assertIn("| skills | 0.0 | 0 of 5 listed skills: none |", self.text)
        self.assertIn("| domain | 0.0 | hospitality | 20 points if one of: finance, public sector, retail |", self.text)
        self.assertIn("| experience | 6.0 | 1 year |", self.text)

    def test_version_status_is_in_plain_words(self):
        # Walkthrough 15:41: "I wonder why the system allowed an outdated version to be used."
        warning = self.record["warnings"][0]
        self.assertIn("rejection-communication v2 was used, although v3 has been in effect since 2026-11-05", warning)
        self.assertIn("keeps v2 because the policy lets a running case finish on the version it started with", warning)

    def test_objection_days_come_from_the_applied_version(self):
        # Walkthrough 15:42: "I wonder whether the candidate was given 28 or 21 days to object to the decision."
        self.assertIn("**Objection:** 28 days, until 03 Dec 2026, 09:30 UTC (rejection-communication v2, section 6.1).", self.text)
        self.assertIn("28 days", self.case["letter"])
        self.assertNotIn("21 days", self.text)

    def test_sign_off_date_is_shown(self):
        # Walkthrough limitation: the signer date came from paper S3 only.
        self.assertIn("**Decided by:** recruiter:A. Jansen on 05 Nov 2026, 09:22 UTC", self.text)

    def test_scoring_section_is_2_2_and_knock_out_is_2_1(self):
        # Walkthrough 15:42: S3 said 2.1 for scoring. The record has scoring 2.2; 2.1 is the knock-out policy.
        self.assertIn("Rule (scoring-criteria v1, section 2.2)", self.text)
        self.assertIn("| 2.1 | `policies/knockout-criteria/v2.json` |", self.text)


class TamperTests(Replay):
    """Change one stored entry after the fact and see whether the record notices.

    `ran` stands for Paprika's own history of which steps ran; it is not tampered with here.
    CAUGHT tests show what the checks protect. MISSED tests document a limitation: if one of
    them starts failing, the layer has gained a check and the README limitation must change.
    """

    def setUp(self):
        self.ran = [(e["step"], "", "") for e in self.case["policy_trail"]]
        self.registry = PolicyRegistry(self.root)

    def problems_after(self, change):
        case = copy.deepcopy(self.case)
        change(case)
        return check_case(case, self.ran, self.registry)[0]

    def entry(self, case, step):
        return next(e for e in case["policy_trail"] if e["step"] == step)

    # CAUGHT
    def test_caught_a_step_claims_a_newer_policy_version(self):
        def change(case):
            ref = self.entry(case, "t_sendrej")["policies"][0]
            ref.update(version=3, digest=self.registry.versions["rejection-communication"][3].digest)
        self.assertTrue(any("differ from the snapshot" in p for p in self.problems_after(change)))

    def test_caught_a_step_removed_from_the_trail(self):
        def change(case):
            case["policy_trail"] = [e for e in case["policy_trail"] if e["step"] != "t_signoff"]
        self.assertTrue(any("does not match the steps Paprika recorded" in p for p in self.problems_after(change)))

    def test_caught_the_sign_off_name_removed(self):
        self.assertTrue(any("without a named sign-off" in p for p in self.problems_after(lambda c: c.pop("signed_off_by"))))

    def test_caught_a_letter_reason_that_was_never_logged(self):
        def change(case):
            case["letter_reasons"] = ["no relevant degree"]
        self.assertTrue(any("not in the log" in p for p in self.problems_after(change)))

    def test_caught_a_published_policy_edited_in_place(self):
        path = self.root / "rejection-communication" / "v2.json"
        original = path.read_text(encoding="utf8")
        doc = json.loads(original)
        doc["rules"]["objection_days"] = 14
        path.write_text(json.dumps(doc), encoding="utf8")
        try:
            with self.assertRaises(PolicyError):
                PolicyRegistry(self.root)
        finally:
            path.write_text(original, encoding="utf8")

    # MISSED
    def test_missed_another_recruiter_named_as_signer(self):
        def change(case):
            case["signed_off_by"] = "recruiter:B. de Boer"
            self.entry(case, "t_signoff")["actor"] = "recruiter:B. de Boer"
        self.assertEqual(self.problems_after(change), [])

    def test_missed_the_sign_off_time_moved(self):
        def change(case):
            self.entry(case, "t_signoff")["at"] = "2026-11-04T17:00:00+00:00"
        self.assertEqual(self.problems_after(change), [])

    def test_missed_what_screening_read_from_the_cv(self):
        def change(case):
            case["evidence"]["domain"] = "retail"
        self.assertEqual(self.problems_after(change), [])

    def test_missed_score_and_reasons_changed_together(self):
        def change(case):
            case["score"] = 36.0
            case["score_breakdown"]["skills"] = 30.0
            case["letter_reasons"] = ["domain: 0.0 points", "experience: 6.0 points"]
        self.assertEqual(self.problems_after(change), [])

    def test_missed_the_objection_deadline_shortened(self):
        def change(case):
            case["objection_until"] = "2026-11-26T09:30:00+00:00"
        self.assertEqual(self.problems_after(change), [])


if __name__ == "__main__":
    unittest.main()
