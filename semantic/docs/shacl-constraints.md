# Import validation rules and their test fixtures

The import step rejects a FHIR bundle before any RDF is created. The rules are implemented in
`tools/semref.py` (`validate_bundle`) and exercised by the negative fixtures in `fixtures/invalid/`.
`tests/test_validation_rules.py` checks that each fixture produces exactly one error with the listed rule and field.

| Rule | Meaning | Fixture | Field reported |
|---|---|---|---|
| R01 | Unsupported resource type (only Patient, Condition, MedicationStatement, AllergyIntolerance, Observation) | N06 (Encounter), N07 (MedicationRequest) | `Encounter`, `MedicationRequest` |
| R02 | Resource has no patient reference | N01, N02, N03, N04 | `Condition.subject`, `MedicationStatement.subject`, `AllergyIntolerance.patient`, `Observation.subject` |
| R03 | Patient reference points to a patient not in the bundle | N05 | `Condition.subject` |
| R04 | Duplicate resource id | N20 | `Condition.id` |
| R05 | Unsupported `modifierExtension` | N19 | `Condition.modifierExtension` |
| R06 | Invalid date or dateTime | N11 | `Condition.onsetDateTime` |
| R07 | Status code outside the allowed set | N12, N13 | `Condition.clinicalStatus.coding.code`, `MedicationStatement.status` |
| R08 | Period end before start | N09 | `MedicationStatement.effectivePeriod` |
| R09 | Required field missing | N10, N15, N17 | `MedicationStatement.effectivePeriod.start`, `Observation.effectiveDateTime`, `AllergyIntolerance.clinicalStatus.coding.code` |
| R10 | Quantity value is not numeric | N08 | `Observation.valueQuantity.value` |
| R11 | ATC code is not a complete code | N14 | `MedicationStatement.medicationCodeableConcept.coding.code` |
| R12 | Birth date after the evaluation date | N18 | `Patient.birthDate` |
| R13 | Quantity value without a unit | N16 | `Observation.valueQuantity.unit` |

## Relation to the SHACL shapes

`shapes/careconsent-shapes.ttl` validates the RDF graph after mapping (for example opaque version IRIs, period order
and a unit for each observation value). The import rules above act earlier, on the FHIR input. Together they give two
layers of defence: malformed input is rejected at import, and the produced graph is checked again before it is stored
or queried.

## Evaluation date

Rule R12 uses the fixed evaluation date `2026-12-01` (`EVAL_DATE` in `semref.py`), the same date used to derive the
twelve-month window in the query templates.
