# Semantic module

Knowledge-engineering part of CareConsent: ontology, FHIR to RDF mapping, SHACL shapes, the five clinical SPARQL
templates, synthetic fixtures and a dependency-free Python reference implementation used to cross-check them.

## Folder map

| Path | Content |
|---|---|
| `ontology/careconsent.ttl` | CareConsent ontology (record, version and provenance classes and properties) |
| `ontology/terminology-catalogue.ttl` | Demo terminology catalogue (local demo codes and ATC codes, antibiotic class hierarchy) |
| `mappings/fhir-to-rdf.md` | Field-by-field mapping from FHIR R4 resources to RDF |
| `shapes/careconsent-shapes.ttl` | SHACL shapes for the RDF produced by the mapping |
| `queries/t1…t5-*.rq` | The five SPARQL templates (see `queries/README.md` for parameters and interval semantics) |
| `queries/fixtures/query-fixtures.json` | Ten hand-labelled query cases (QF01–QF10) with expected results |
| `queries/example-outputs.md` | Example outputs of the templates |
| `fixtures/valid/` | Three synthetic patients (P01–P03) as FHIR JSON, Turtle and JSON-LD |
| `fixtures/invalid/` | Twenty negative FHIR bundles (N01–N20) and `manifest.json` with the expected rule and field |
| `tools/semref.py` | Reference implementation: import validation rules R01–R13, FHIR to RDF mapper, template evaluation |
| `tools/build_fixtures.py` | Regenerates the fixtures |
| `tools/check.py` | Self-check of the whole module |
| `tests/` | Unit tests (`unittest`, no third-party packages) |
| `docs/shacl-constraints.md` | Which import rule is exercised by which negative fixture |
| `run_all.sh` | Runs the self-check and all tests |
| `EVIDENCE.md` | Reproducible verification record for the module's stories |

The production implementation is Java with Apache Jena in `backend/`. The Python code here defines the rules in
executable form and gives an independent evaluation so the hand-labelled expectations can be checked.

## Requirements

Python 3.9 or newer. No packages to install.

## Run

From the repository root:

```bash
python3 semantic/tools/check.py                  # self-check: fixtures, negative cases, query cases
python3 -m unittest discover -s semantic/tests   # unit tests
bash semantic/run_all.sh                         # both of the above
```

Exit code 0 means everything passed.

## What is tested

- **Import validation (R01–R13):** every valid bundle is accepted; every negative fixture is rejected with exactly
  its expected rule and field; each rule is covered by at least one fixture.
- **Query templates T1–T5:** the ten labelled cases, window boundaries (period ending exactly at window start is in,
  one second earlier is out, starting exactly at window end is out), grant scoping and cross-patient isolation.
- **Identifiers:** version IRIs are opaque 64-hex strings with no clinical text.
