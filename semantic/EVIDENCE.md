# Verification record: semantic module

Stories covered: **S1** (import a structured medication, allergy, condition or observation record),
**S6** (list recorded antibiotic use overlapping the previous twelve months),
**S7** (review active conditions, active allergies and dated symptom or exercise observations).

## How to reproduce

```bash
git clone https://github.com/baranserin/SpecialTopicsProject_CareConsent
cd SpecialTopicsProject_CareConsent
python3 semantic/tools/check.py
python3 -m unittest discover -s semantic/tests -v
```

## Run log (fill in from your own run)

| Field | Value |
|---|---|
| Date | `YYYY-MM-DD` |
| Commit (`git rev-parse --short HEAD`) | `<hash>` |
| Python version (`python3 --version`) | `<version>` |
| `check.py` result | `<last line, e.g. RESULT: ALL CHECKS PASSED>` |
| Unit tests result | `<e.g. Ran 30 tests ... OK>` |

## What each story is verified by

| Story | Verified by | Expected |
|---|---|---|
| S1 import | Valid fixtures P01–P03 accepted; 20 negative fixtures rejected with the expected rule and field; RDF fixtures equal the mapper output | `check.py` sections 1–3, `tests/test_validation_rules.py` |
| S6 antibiotic use | QF01–QF04 and the window-boundary tests (ms02 in, ms03 out, ms07 out, ms08 ongoing in), grant scoping | `check.py` section 4, `tests/test_query_templates.py` |
| S7 conditions, allergies, observations | QF05–QF10, half-open window for symptoms and exercise, empty grant returns nothing | `check.py` section 4, `tests/test_query_templates.py` |

## Notes

- The Python reference implementation is not the production code (Java and Apache Jena in `backend/`); it provides an
  independent evaluation of the same rules and templates.
- Paste any failures or observations from your run below, with the date.
