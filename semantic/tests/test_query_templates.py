"""Tests for the five SPARQL templates (T1-T5), evaluated with the reference implementation in semref.py.

Covers the hand-labelled fixtures, window boundaries, scope isolation (grant) and cross-patient isolation.
Run:  python3 semantic/tests/test_query_templates.py
"""
import json, re, unittest
from _common import ROOT, S, run, build_dataset

QFS = json.loads((ROOT / "queries/fixtures/query-fixtures.json").read_text())
W = ("2025-12-01T00:00:00Z", "2026-12-01T00:00:00Z")


class LabelledFixtures(unittest.TestCase):
    def test_ten_fixtures_exist(self):
        self.assertEqual(len(QFS), 10)

    def test_every_fixture_matches_its_expected_result(self):
        for q in QFS:
            with self.subTest(id=q["id"]):
                w = tuple(q.get("window", [None, None]))
                grant = None if q["grant"]["mode"] == "all" else q["grant"]["versions"]
                self.assertEqual(run(q["template"], q["patient"], w, grant), q["expected"])


class T1WindowBoundaries(unittest.TestCase):
    """P01 data: ms02 ends exactly 2025-12-01T00:00:00Z, ms03 ends 2025-11-30T23:59:59Z,
    ms07 starts exactly 2026-12-01T00:00:00Z, ms08 is ongoing (no end)."""

    def test_period_ending_exactly_at_window_start_is_included(self):
        self.assertIn("P01/ms02", run("T1", "P01", W))

    def test_period_ending_one_second_before_window_start_is_excluded(self):
        self.assertNotIn("P01/ms03", run("T1", "P01", W))

    def test_period_starting_exactly_at_window_end_is_excluded(self):
        self.assertNotIn("P01/ms07", run("T1", "P01", W))

    def test_moving_window_start_one_second_later_drops_ms02(self):
        got = run("T1", "P01", ("2025-12-01T00:00:01Z", W[1]))
        self.assertNotIn("P01/ms02", got)

    def test_extending_window_end_by_one_second_adds_ms07(self):
        got = run("T1", "P01", (W[0], "2026-12-01T00:00:01Z"))
        self.assertIn("P01/ms07", got)

    def test_ongoing_period_is_included(self):
        self.assertIn("P01/ms08", run("T1", "P01", W))

    def test_non_use_statuses_and_non_antibiotics_are_excluded(self):
        got = run("T1", "P01", W)
        for excluded in ("P01/ms01", "P01/ms06", "P01/ms10"):  # metformin, entered-in-error, intended
            self.assertNotIn(excluded, got)

    def test_results_are_newest_start_first(self):
        self.assertEqual(run("T1", "P01", W), ["P01/ms08", "P01/ms05", "P01/ms09", "P01/ms04", "P01/ms02"])

    def test_empty_window_returns_nothing(self):
        self.assertEqual(run("T1", "P01", ("2000-01-01T00:00:00Z", "2000-01-02T00:00:00Z")), [])


class Isolation(unittest.TestCase):
    def test_other_patients_antibiotic_never_appears_for_p01(self):
        got = run("T1", "P01", W)
        self.assertTrue(all(x.startswith("P01/") for x in got))

    def test_other_patients_antibiotic_is_found_for_its_own_patient(self):
        got = run("T1", "P02", W)
        self.assertTrue(got and all(x.startswith("P02/") for x in got))

    def test_empty_grant_returns_nothing_for_every_template(self):
        for t in ("T1", "T2", "T3", "T4", "T5"):
            with self.subTest(template=t):
                self.assertEqual(run(t, "P01", ("2026-10-01T00:00:00Z", "2026-12-01T00:00:00Z"), grant=[]), [])

    def test_ungranted_versions_are_not_returned(self):
        got = run("T1", "P01", W, grant=["P01/ms05"])
        self.assertEqual(got, ["P01/ms05"])


class OtherTemplates(unittest.TestCase):
    def test_t2_returns_only_active_conditions(self):
        self.assertEqual(run("T2", "P01"), ["P01/c01", "P01/c02"])

    def test_t3_without_the_allergy_version_returns_nothing(self):
        all_but_a01 = [l for l in build_dataset()[1].values() if l.startswith("P01/") and l != "P01/a01"]
        self.assertEqual(run("T3", "P01", grant=all_but_a01), [])

    def test_t4_and_t5_respect_half_open_window(self):
        w = ("2026-10-01T00:00:00Z", "2026-12-01T00:00:00Z")
        self.assertEqual(run("T4", "P01", w), ["P01/sym2", "P01/sym1"])
        self.assertEqual(run("T5", "P01", w), ["P01/ex3", "P01/ex2", "P01/ex1"])
        self.assertEqual(run("T4", "P01", ("2030-01-01T00:00:00Z", "2030-02-01T00:00:00Z")), [])


class OpaqueIdentifiers(unittest.TestCase):
    def test_version_iris_are_64_hex_and_hide_clinical_text(self):
        labels = build_dataset()[1]
        self.assertTrue(labels)
        for iri in labels:
            self.assertRegex(iri, r"^https://careconsent\.example/id/version/[0-9a-f]{64}$")


if __name__ == "__main__":
    unittest.main(verbosity=2)
