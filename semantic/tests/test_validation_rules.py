"""Tests for the FHIR import validation rules R01-R13 (semref.validate_bundle).

Run:  python3 semantic/tests/test_validation_rules.py   (or: python3 -m unittest discover -s semantic/tests)
"""
import copy, json, unittest
from _common import ROOT, S, PIDS, load_bundle

MANIFEST = json.loads((ROOT / "fixtures/invalid/manifest.json").read_text())


class ValidFixtures(unittest.TestCase):
    def test_valid_fixtures_have_no_errors(self):
        for pid in PIDS:
            with self.subTest(pid=pid):
                self.assertEqual(S.validate_bundle(load_bundle(pid)), [])


class NegativeFixtures(unittest.TestCase):
    def test_manifest_lists_20_cases(self):
        self.assertEqual(len(MANIFEST), 20)

    def test_every_negative_fixture_gives_exactly_its_expected_error(self):
        for m in MANIFEST:
            with self.subTest(file=m["file"]):
                bundle = json.loads((ROOT / "fixtures/invalid" / m["file"]).read_text())
                self.assertEqual(S.validate_bundle(bundle), [(m["expectedRule"], m["expectedField"])])

    def test_all_rules_r01_to_r13_are_covered_by_a_fixture(self):
        covered = {m["expectedRule"] for m in MANIFEST}
        self.assertEqual(covered, {f"R{i:02d}" for i in range(1, 14)})


class Mutations(unittest.TestCase):
    """Small in-memory edits of a valid bundle: independent of the stored negative fixtures."""

    def setUp(self):
        self.b = copy.deepcopy(load_bundle("P01"))

    def _first(self, rtype):
        return next(e["resource"] for e in self.b["entry"] if e["resource"]["resourceType"] == rtype)

    def test_period_end_before_start_is_r08(self):
        ms = self._first("MedicationStatement")
        ms["effectivePeriod"] = {"start": "2026-02-01T00:00:00Z", "end": "2026-01-01T00:00:00Z"}
        self.assertIn(("R08", "MedicationStatement.effectivePeriod"), S.validate_bundle(self.b))

    def test_period_end_equal_to_start_is_allowed(self):
        ms = self._first("MedicationStatement")
        ms["effectivePeriod"] = {"start": "2026-02-01T00:00:00Z", "end": "2026-02-01T00:00:00Z"}
        self.assertNotIn("R08", [r for r, _ in S.validate_bundle(self.b)])

    def test_dropping_the_status_is_r09(self):
        ms = self._first("MedicationStatement")
        del ms["status"]
        self.assertIn(("R09", "MedicationStatement.status"), S.validate_bundle(self.b))

    def test_future_birth_date_is_r12(self):
        self._first("Patient")["birthDate"] = "2030-01-01"
        self.assertIn(("R12", "Patient.birthDate"), S.validate_bundle(self.b))

    def test_boolean_quantity_value_is_r10(self):
        obs = next(e["resource"] for e in self.b["entry"]
                   if e["resource"]["resourceType"] == "Observation" and "valueQuantity" in e["resource"])
        obs["valueQuantity"]["value"] = True
        self.assertIn(("R10", "Observation.valueQuantity.value"), S.validate_bundle(self.b))

    def test_unsupported_resource_type_is_r01(self):
        self.b["entry"].append({"resource": {"resourceType": "Encounter", "id": "e1"}})
        self.assertIn(("R01", "Encounter"), S.validate_bundle(self.b))

    def test_empty_bundle_has_no_errors(self):
        self.assertEqual(S.validate_bundle({"entry": []}), [])


if __name__ == "__main__":
    unittest.main(verbosity=2)
