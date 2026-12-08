"""Unit tests for the measures of the model test. Run: python3 -m unittest discover -s tests"""

import sys
import unittest
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE / "impact"))

from evaluate import bootstrap, keyword_scores, load, measures, pick_threshold, proposals, stems, verdict  # noqa: E402

CHANGES = [{"id": "a", "affected": ["s1"]}, {"id": "b", "affected": ["s2", "s3"]}]


DATA = BASE / "impact" / "data"


@unittest.skipUnless((DATA / "changes.json").exists() and (DATA / "steps.json").exists(),
                     "impact/data/changes.json and steps.json are not in git (data/ is ignored); "
                     "Jasper has them. The pilot results cannot be rerun from the repository without them.")
class DataTests(unittest.TestCase):
    def test_labels_only_use_known_steps_and_splits_are_as_stated(self):
        steps, changes = load()
        ids = {s["id"] for s in steps}
        self.assertEqual(len(steps), 14)
        self.assertEqual(sum(c["split"] == "dev" for c in changes), 10)
        self.assertEqual(sum(c["split"] == "test" for c in changes), 30)
        self.assertEqual(len({c["id"] for c in changes}), 40)
        for change in changes:
            self.assertTrue(change["affected"], change["id"])
            self.assertLessEqual(set(change["affected"]), ids, change["id"])


class MeasureTests(unittest.TestCase):
    def test_perfect_proposals(self):
        m = measures({"a": {"s1"}, "b": {"s2", "s3"}}, CHANGES)
        self.assertEqual((m["recall"], m["precision"], m["nothing_missed"]), (1.0, 1.0, 1.0))
        self.assertEqual(m["steps_per_change"], 1.5)

    def test_a_miss_and_an_extra(self):
        m = measures({"a": {"s1", "s9"}, "b": {"s2"}}, CHANGES)
        self.assertAlmostEqual(m["recall"], 2 / 3)
        self.assertAlmostEqual(m["precision"], 2 / 3)
        self.assertEqual(m["nothing_missed"], 0.5)

    def test_nothing_proposed(self):
        m = measures({"a": set(), "b": set()}, CHANGES)
        self.assertEqual((m["recall"], m["precision"], m["steps_per_change"]), (0.0, 0.0, 0.0))

    def test_stems_drop_common_words_and_endings(self):
        self.assertEqual(stems("The letters are sending"), {"letter", "send"})

    def test_keyword_scores_count_shared_stems(self):
        steps = [{"id": "s1", "name": "Send letter", "description": "Sends the rejection."}]
        scores = keyword_scores([{"id": "a", "text": "Letters about a rejection"}], steps)
        self.assertEqual(scores["a"]["s1"], 2.0)

    def test_proposals_include_the_threshold(self):
        self.assertEqual(proposals({"a": {"s1": 0.5, "s2": 0.4}}, 0.5), {"a": {"s1"}})

    def test_pick_threshold_is_the_strictest_that_reaches_the_target(self):
        scores = {"a": {"s1": 0.9, "s2": 0.1}, "b": {"s2": 0.8, "s3": 0.3, "s1": 0.2}}
        self.assertEqual(pick_threshold(scores, CHANGES, target=0.6), 0.8)
        self.assertEqual(pick_threshold(scores, CHANGES, target=1.0), 0.3)

    def test_bootstrap_is_repeatable_and_brackets_the_estimate(self):
        proposed = {"a": {"s1"}, "b": {"s2"}}
        first = bootstrap(proposed, CHANGES, rounds=500)
        self.assertEqual(first, bootstrap(proposed, CHANGES, rounds=500))
        low, high = first["recall"]
        self.assertLessEqual(low, measures(proposed, CHANGES)["recall"])
        self.assertGreaterEqual(high, measures(proposed, CHANGES)["recall"])


class VerdictTests(unittest.TestCase):
    def v(self, recall, load_, base_recall, base_load):
        return verdict({"recall": recall, "steps_per_change": load_}, {"recall": base_recall, "steps_per_change": base_load}, 14)

    def test_much_higher_recall_at_the_same_load_beats_the_baseline(self):
        self.assertTrue(self.v(0.9, 4, 0.8, 4)["beats_baseline"])

    def test_higher_recall_with_more_work_does_not(self):
        self.assertFalse(self.v(0.95, 5, 0.8, 4)["beats_baseline"])

    def test_same_recall_with_a_step_less_does(self):
        self.assertTrue(self.v(0.8, 3, 0.8, 4)["beats_baseline"])

    def test_lower_recall_with_less_work_does_not(self):
        self.assertFalse(self.v(0.75, 2, 0.8, 4)["beats_baseline"])

    def test_usable_needs_recall_and_a_real_saving(self):
        self.assertTrue(self.v(0.8, 7, 0, 0)["usable"])
        self.assertFalse(self.v(0.79, 3, 0, 0)["usable"])
        self.assertFalse(self.v(0.9, 8, 0, 0)["usable"])


if __name__ == "__main__":
    unittest.main()
