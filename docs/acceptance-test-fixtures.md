# CareConsent Acceptance Test Fixture Specification

## 1. Purpose and Scope

This specification defines the data needed to execute the CareConsent Issue #8 acceptance programme. It records the checked-in semantic fixtures, specifies separate full-scale synthetic inputs for O1 and O2, and defines how future executions will bind those inputs to consent, query, storage, settlement, and performance scenarios. The approved proposal governs scope and acceptance targets. The test plan and detailed test cases govern execution and expected outcomes. Fixture inventory and design are the scope of this document. [Approved proposal](../proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.json) · [System requirements](requirements.md) · [Acceptance test plan](acceptance-test-plan.md) · [Detailed test cases](test-cases.md)

This inventory is based on `docs/acceptance-planning` at `35fa11975c2aa613cdb848ede0ea9648e50438be`. The target environment is a local development deployment using synthetic data, private IPFS, and valueless test credits. Runtime verification remains separate from static fixture preparation. [Project overview](../README.md) · [Use case specification](use-cases.md)

## 2. Existing Fixture Inventory

Each valid FHIR R4 collection bundle contains one Patient. Clinical totals count only Condition, MedicationStatement, AllergyIntolerance and Observation. The three bundles contain 33 FHIR resource entries overall, including three Patient entries. The eight observations comprise four symptom and four exercise observations. [Valid fixtures](../semantic/fixtures/valid/)

| Patient | Bundle | Condition | MedicationStatement | AllergyIntolerance | Observation | Clinical total |
| --- | --- | --- | --- | --- | --- | --- |
| P01 | `p01.fhir.json` | 5 | 10 | 3 | 7 | 25 |
| P02 | `p02.fhir.json` | 1 | 1 | 1 | 1 | 4 |
| P03 | `p03.fhir.json` | 1 | 0 | 0 | 0 | 1 |
| **Total** | **3 collection bundles** | 7 | 11 | 4 | 8 | 30 |

The existing valid set also has three paired Turtle files (`p01.ttl` through `p03.ttl`) and three paired JSON-LD files (`p01.jsonld` through `p03.jsonld`). The semantic module supplies the CareConsent ontology, the versioned demonstration terminology catalogue v0.1, the FHIR-to-RDF mapping, and the SHACL shapes. Five `.rq` templates and the ten labelled query fixtures are listed in Section 8. [Ontology](../semantic/ontology/careconsent.ttl) · [Terminology catalogue](../semantic/ontology/terminology-catalogue.ttl) · [Mapping](../semantic/mappings/fhir-to-rdf.md) · [SHACL shapes](../semantic/shapes/careconsent-shapes.ttl)

The following expected rule and field pairs are copied from the 20-entry malformed FHIR manifest. The integrated import must reject each source fixture with its specified reason before pinning or storage registration. [Malformed FHIR manifest](../semantic/fixtures/invalid/manifest.json) · [TC-IMP-002](test-cases.md#tc-imp-002--reject-all-20-malformed-fhir-inputs-before-storage-registration)

| Malformed FHIR file | Expected rule | Expected field |
| --- | --- | --- |
| `N01.json` | `R02` | `Condition.subject` |
| `N02.json` | `R02` | `MedicationStatement.subject` |
| `N03.json` | `R02` | `AllergyIntolerance.patient` |
| `N04.json` | `R02` | `Observation.subject` |
| `N05.json` | `R03` | `Condition.subject` |
| `N06.json` | `R01` | `Encounter` |
| `N07.json` | `R01` | `MedicationRequest` |
| `N08.json` | `R10` | `Observation.valueQuantity.value` |
| `N09.json` | `R08` | `MedicationStatement.effectivePeriod` |
| `N10.json` | `R09` | `MedicationStatement.effectivePeriod.start` |
| `N11.json` | `R06` | `Condition.onsetDateTime` |
| `N12.json` | `R07` | `Condition.clinicalStatus.coding.code` |
| `N13.json` | `R07` | `MedicationStatement.status` |
| `N14.json` | `R11` | `MedicationStatement.medicationCodeableConcept.coding.code` |
| `N15.json` | `R09` | `Observation.effectiveDateTime` |
| `N16.json` | `R13` | `Observation.valueQuantity.unit` |
| `N17.json` | `R09` | `AllergyIntolerance.clinicalStatus.coding.code` |
| `N18.json` | `R12` | `Patient.birthDate` |
| `N19.json` | `R05` | `Condition.modifierExtension` |
| `N20.json` | `R04` | `Condition.id` |

The Python reference module `semref.py` implements project import rules, mapping, RDF serialisation and template reference evaluation. `check.py` checks the existing fixture set. `build_fixtures.py` writes the valid and malformed semantic fixtures, terminology catalogue and labelled query fixture JSON. Its source is useful for studying the input patterns. Keep the acceptance dataset generator separate and do not invoke that builder as part of acceptance generation. [Reference module](../semantic/tools/semref.py) · [Reference checks](../semantic/tools/check.py) · [Existing fixture builder](../semantic/tools/build_fixtures.py)

## 3. Fixture Reuse Strategy

| Data class | Reuse and handling |
| --- | --- |
| Existing static data | Use P01–P03 for smoke import, semantic reference, consent, history and bounded query scenarios. Reuse checked-in expected RDF representations, N01–N20 rejection oracles and QF01–QF10 ordered results by pinning their source revision. Preserve their contents and order. |
| Planned static data | Maintain the separate 50-profile source dataset, its complete input manifest, the storage-negative definitions and the ordered performance workload. The workload and variant records can be represented as sections of their applicable manifests. |
| Runtime-generated data | Register encrypted versions, allocate opaque identifiers, create consent grants and requests, produce release receipts and settle local test credits in the integrated harness. Capture restricted run-time joins and matching commitments as evidence. |
| Runtime fault scenarios | Apply controlled substitutions or timing, transport and dependency faults to a resettable local setup. Record the scenario, observed boundary and outcome; discard temporary mutations. |

Use one immutable copy of each checked-in input by source path and commit. Any one-off altered graph for a negative engine test belongs in a controlled temporary harness. Preserve baseline P01–P03 and the separate ACC namespace even when they are loaded into the same isolated stack. [Detailed test case datasets](test-cases.md#5-parameterised-acceptance-datasets)

## 4. Full-Scale Synthetic Dataset Design

The proposed O1/O2 source set contains **50 new synthetic Patient profiles, ACC001–ACC050, and 1,000 valid clinical resources**, excluding the Patient resources. Each patient has 20 clinical records, five of each clinical type. The approved target sets the profile and clinical resource counts. The balanced split, namespace and allocation below are fixture design decisions. Use the proposal's 24-month evaluation span for the clinical event dates. [Approved proposal](../proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.json) · [O1 and O2 test targets](acceptance-test-plan.md#7-acceptance-targets-o1o6)

| Resource type | Per patient | Dataset total |
| --- | --- | --- |
| Patient profile | 1 | 50 profiles, excluded from the clinical count |
| Condition | 5 | 250 |
| MedicationStatement | 5 | 250 |
| AllergyIntolerance | 5 | 250 |
| Observation | 5 | 250, comprising 125 symptom and 125 exercise observations |
| **Clinical resource total** | **20** | **1,000** |

Use one FHIR R4 collection bundle per patient, with the Patient entry first. Visit patient indices from 1 to 50, then the four clinical types in table order, then each type's ordinal from 01 to 05. Use stable Patient IDs, bundle IDs such as `acc-001`, and globally unique clinical resource IDs of the form `ACCnnn-type-jj` where `type` is `cond`, `med`, `allergy` or `obs`. Each entry has a stable synthetic `fullUrl` such as `urn:fixture:Condition/ACC001-cond-01`. Store the source key as patient ID, resource type and resource ID. Use that key to record provenance and to join the runtime opaque version registered for the source. The semantic reference may derive a deterministic fixture IRI via its existing label convention. Release and registry identifiers remain governed by the integrated contract boundary. [Identifier mapping](../semantic/mappings/fhir-to-rdf.md) · [Contract interface](contract-interface.md)

For patient index `i` and zero-based clinical slot `s` in the bundle order, use month offset `(20 × (i − 1) + s) mod 24` from December 2024. Assign event starts to the first day of the resulting month at `09:00:00Z`. This spans `[2024-12-01T00:00:00Z, 2026-12-01T00:00:00Z)`. Give closed medication-use periods an end six calendar days after the start. Set each clinical record's `meta.lastUpdated` to `12:00:00Z` on the last calendar day of its assigned month. For AllergyIntolerance this is the timestamp captured by the mapped record. Assign each Patient a synthetic birth date of `1970-01-01` plus `i − 1` days. Use fixed reference validation date `2026-12-01` and preserve the separately pinned S6 query clock in Section 8. Keep source date generation independent of wall-clock time and runtime grant expiry.

### Planned output layout

The following is a proposed future layout. The generator and outputs are outside the deliverables for this documentation task.

```text
acceptance/
  fixtures/
    valid/
    manifest.json
    storage-negative-manifest.json
  tools/
    generate_fixtures.py
```

Use lowercase deterministic filenames such as `acc001.fhir.json` in `acceptance/fixtures/valid/`. Write the static manifests under `acceptance/fixtures/`. The generator in `acceptance/tools/` should read pinned semantic definitions and write only within the designated acceptance output location. The checked-in semantic fixture directory and catalogue remain read-only inputs.

## 5. FHIR Resource Distribution and Validation Rules

Use the documented project subset and place catalogue entries first in the coding arrays used by the reference mapper. The local coding system is `https://careconsent.example/cs/demo-catalogue/v0.1`, the medication system is `http://www.whocc.no/atc`, and the symptom category system is `https://careconsent.example/cs/observation-kind`. Condition, MedicationStatement and Observation use `subject.reference`. AllergyIntolerance uses `patient.reference`. Each reference is `Patient/ACCnnn` for the Patient in the same bundle. Clinical records carry `meta.lastUpdated` and required project fields. [FHIR-to-RDF mapping](../semantic/mappings/fhir-to-rdf.md) · [Reference code and allowed values](../semantic/tools/semref.py) · [Terminology catalogue](../semantic/ontology/terminology-catalogue.ttl)

| Resource | Proposed deterministic values and shape |
| --- | --- |
| Condition | Assign `LC-COND-001`, `LC-COND-002`, `LC-COND-003`, `LC-COND-004`, `LC-COND-001` from the local catalogue to slots 01–05. Use clinical status `active`, `resolved`, `inactive`, `remission`, `recurrence` in that order and `confirmed` verification. Map the assigned event time to `onsetDateTime`. |
| MedicationStatement | Use `A10BA02`, `C09AA03`, `J01CA04`, `J01FA10`, `J01XE01` in the documented ATC system and statuses `completed`, `completed`, `completed`, `active`, `stopped` in order. Supply `medicationCodeableConcept.coding` and `effectivePeriod.start`. Omit the period end for the ongoing `active` slot and use the closed period rule otherwise. |
| AllergyIntolerance | Cycle the local `LC-ALG-001`, `LC-ALG-002` and `LC-ALG-003` codes over five slots, starting at the first code. Use `active`, `inactive`, `resolved`, `active`, `active` clinical status with `confirmed` verification. |
| Observation | For odd patient indices allocate three symptom slots and two exercise slots, and for even indices allocate two symptom and three exercise slots. In each group use its consecutive ordinal. Use `final` status and the assigned event timestamp as `effectiveDateTime`. Cycle symptom codes `LC-SYM-001` and `LC-SYM-002` with the local `symptom` category. Omit `valueQuantity` for the first symptom slot and use numeric values 2 and 3 with unit `score` for subsequent slots. Use exercise codes `LC-EXR-001`, `LC-EXR-002`, `LC-EXR-003` in order with `activity` from `http://terminology.hl7.org/CodeSystem/observation-category` and numerical quantities 45 `min`, 3.2 `km`, and 2500 `m`, respectively. Keep the recorded unit. |

Reject duplicate identifiers, unresolved patient references, unsupported resource types and modifier extensions, invalid dates, missing required fields, unsupported statuses, reversed periods, invalid ATC and malformed quantities under the existing project rules R01–R13. In the full-scale positive dataset use catalogue-recognised codings, non-future birth dates, UTC datetimes for the relevant SHACL datatypes, and numeric quantities with units when present. Map subjects, source resources and record versions before engine-level SHACL evaluation. The controlled negative graph for TC-IMP-003 is a temporary mutation. The checked-in N01–N20 set remains the import oracle. [Validator rules](../semantic/tools/semref.py) · [SHACL shapes](../semantic/shapes/careconsent-shapes.ttl) · [Detailed import cases](test-cases.md#fhir-import-validation-and-mapping)

## 6. Encryption and Storage Negative Variants

Select V01–V10 from the first ten successfully registered O2 versions with non-empty ciphertext bodies, sorted by synthetic patient ID, resource type and source resource ID. Establish the successful O2 registration baseline before selection. Record the source order and the protected mapping to opaque runtime version IDs. Verify each retrieval control and restore it before the next variant. If a pinned source becomes unavailable, record the blocker for the affected variant. Use different variants on the same ten source versions as specified by TC-STO-002. [Storage test cases](test-cases.md#encryption-and-storage) · [Commitment formats](contract-interface.md#31-canonical-values-and-hash-constructions)

| Variants | Source assignment | Runtime change | Expected rejection |
| --- | --- | --- | --- |
| ST-X01–ST-X10 | V01–V10 in order | Substitute a temporary copy of the returned envelope with the low bit of its first ciphertext-body byte flipped. Preserve the registered digest and original object. | Recomputed SHA-256 differs from the registered digest; reject before authenticated decryption. |
| ST-X11–ST-X20 | V01–V10 in the same order | Return the original exact envelope so the digest matches. Use a test key known to differ from the version key at the authorised decryption seam. | Digest gate passes; AES-GCM authentication fails and releases no partial plaintext. |

For both groups capture the source and variant identifiers, record of the valid control, expected rejection stage, observed digest comparison and decrypt-call outcome, response eligibility, and associated receipt or settlement observations. Assert that no partial plaintext or key is disclosed and no settlement occurs. Use sanitised outcome flags and restricted evidence references. The static negative manifest describes the operand selection and fault recipe. Actual encryption uses fresh keys and nonces supplied by the runtime. Ciphertext, envelopes, key material, raw IPFS CIDs, registry digests and observed results must come from future authorised runs. The storage acceptance gate still requires 1,000 successful round trips, all 20 negatives rejected and the required blockchain and routine-log inspection. [Storage and privacy baseline](requirements.md#4-acceptance-targets)

## 7. Consent and Access-Control Scenarios

Use primary scenarios **C01–C27** under TC-CON-001 through TC-CON-003 and attach the separately labelled C15a and C15b results to C15. The O3 minimum remains at least 20 meaningful access-control cases. Reuse P01 and P02 source labels, separate synthetic role accounts and the case-specific selected versions. Create Patient, Clinician A, Clinician B, Researcher, gateway and unauthorised caller state on local Anvil, recording accounts by role. Start each independent variant from a clean snapshot. [O3 test cases](test-cases.md#consent-and-access-control) · [Consent use cases](use-cases.md) · [Contract boundary](contract-interface.md)

Each scenario definition records caller, patient, purpose, state, immutable grant version list, selected subset or changed input, expected decision and observation points. Resolve fixture source labels to runtime opaque version IDs. Recompute the scope commitment from the full immutable list in the canonical contract order before subset membership checks. Capture confirmed chain times for request status, initial authorisation, final verification and receipt anchoring as applicable. Define `T` as the scenario's grant expiry; use exact chain times `T−1`, `T` and `T+1` when specified, independent of synthetic clinical timestamps. C15a advances to expiry before final verification; C15b reaches expiry in the anchoring transaction's execution block. Preserve replay after confirmed revocation and the controlled concurrent revocation case. Acceptance requires all specified valid outcomes with dependencies available and denial without clinical content or decryption keys for every denial case.

## 8. Clinical Query Fixtures

Use the five existing templates T1–T5 with the ten labelled cases below. The S6 evaluation time is **`2026-12-01T00:00:00Z`** with the fixed half-open interval **`[2025-12-01T00:00:00Z, 2026-12-01T00:00:00Z)`**. Interpret `all` as the subject patient's full scope in integrated grants; retain other patients in the controlled environment to detect cross-patient disclosure. Preserve source ordering, explicit subsets and empty results. These are test fixtures independent of the wall clock. [Query fixture JSON](../semantic/queries/fixtures/query-fixtures.json) · [Query definitions](../semantic/queries/README.md) · [TC-QRY-001](test-cases.md#tc-qry-001--compare-all-ten-labelled-clinical-query-fixtures-with-jena-results)

| Fixture | Template | Patient | Window (UTC) | Grant scope | Exact ordered expected labels |
| --- | --- | --- | --- | --- | --- |
| QF01 | T1 | P01 | `[2025-12-01T00:00:00Z, 2026-12-01T00:00:00Z)` | All versions for that patient | P01/ms08, P01/ms05, P01/ms09, P01/ms04, P01/ms02 |
| QF02 | T1 | P01 | `[2025-12-01T00:00:00Z, 2026-12-01T00:00:00Z)` | P01/ms01, P01/ms04, P01/ms05 | P01/ms05, P01/ms04 |
| QF03 | T1 | P03 | `[2025-12-01T00:00:00Z, 2026-12-01T00:00:00Z)` | All versions for that patient | Empty list |
| QF04 | T1 | P01 | `[2026-03-09T00:00:00Z, 2026-10-05T00:00:00Z)` | All versions for that patient | P01/ms09, P01/ms04 |
| QF05 | T2 | P01 | None | All versions for that patient | P01/c01, P01/c02 |
| QF06 | T2 | P03 | None | All versions for that patient | Empty list |
| QF07 | T3 | P01 | None | All versions for that patient | P01/a01 |
| QF08 | T3 | P01 | None | P01/a02, P01/a03, P01/c01 | Empty list |
| QF09 | T4 | P01 | `[2026-10-01T00:00:00Z, 2026-12-01T00:00:00Z)` | All versions for that patient | P01/sym2, P01/sym1 |
| QF10 | T5 | P01 | `[2026-10-01T00:00:00Z, 2026-12-01T00:00:00Z)` | All versions for that patient | P01/ex3, P01/ex2, P01/ex1 |

T1 fixture expectations use overlap of recorded medication periods with the query window. A period ending at the window start overlaps; one starting at the window end is excluded. Preserve the existing cases for ongoing use, non-antibiotics, entered-in-error, intended-only and excluded versions. A prescription alone is unsupported as recorded use (N07). QF04 remains a controlled boundary fixture. Exact fixture results stand while final general query interval, status and projection rules and receipt treatment of zero-row responses remain open. The reference evaluator supplies component evidence. O4 requires actual SPARQL execution, patient and scope isolation, and confirmation of matching receipt commitments for all successful gateway release attempts in the integrated acceptance population.

## 9. Research and Settlement Scenarios

Use the ten primary cases **R01–R10** in TC-RES-001. Keep R04a/R04b and R09a/R09b linked to their parents. The local setup uses Patient, Researcher, allowlisted gateway and untrusted roles. Use test fee `F = 10` valueless credits as specified in the case. Pin the source versions, selected study purpose, allowed fields, excluded direct identifier marker, funding state, and expected balances and event counts. Create request and release IDs at runtime and join them in protected evidence. Separate approval for Research is required. [O5 settlement cases](test-cases.md#research-and-settlement) · [Settlement interface](contract-interface.md#5-research-settlement-and-refund-flow-epic-e6)

- For **R04a**, use an active Research grant when the funded request reaches its exact expiry. For **R04b**, keep the funded request unexpired when the grant reaches its exact expiry. Record an eligible release before either expiry, leave it unsettled, and use it for the settlement rejection check at the applicable boundary. Neither denial pays the Patient.
- For **R09a**, repeat the original request/release pair after settlement. For **R09b**, reuse the original release ID with another funded request with matching parties and scope. Keep the original credit and expect no additional settlement event. R10 retains the independent repeated-request case with a different release ID.
- Reuse the approved remaining nominal and rejection outcomes from the ten-case suite. Keep all balances in valueless local credits. Derive state-specific variants without counting them as additional primary cases. A confirmed anchor records a release attempt. Settlement eligibility after interrupted transmission and uncertain transaction recovery remain open.

## 10. Performance Request Dataset

The proposed static workload is 20 repetitions of a fixed sequence of five content-bearing known-answer requests. Use **QF01, QF05, QF07, QF09 and QF10** in that order, giving exactly **100 authorised local clinical query requests**, 20 per template. Pin the existing fixture revision, fixed QF windows, Patient P01 and the fixture grant scope. Within each cycle number the positions 1–5; assign `PERF-nnn` using ordinal `5 × (cycle − 1) + position`. These are workload and correlation labels. Use real runtime release attempts and identifiers for the measured requests. This workload mix is a proposed test design and leaves the approved threshold unchanged. [Performance case](test-cases.md#tc-perf-001--measure-o4-nearest-rank-p95-on-the-integrated-release-path) · [NFR-08 and performance procedure](acceptance-test-plan.md#11-performance-testing)

Import the source data, create confirmed Treatment grants and record software versions, hardware, OS, dependency configuration, dataset revision, cache policy and chain confirmation settings before timing. Plan sequential execution with one request in flight and document any separate warm-up. Exercise the real gateway, Jena, storage/key and final verification/receipt path. Bind each measured request to its expected query result, then retain actual response, timing and release/event evidence. Use a monotonic client clock from submission to complete response. Exclude initial import and warm-up. For a complete run of 100, sort the durations and use the 95th value (nearest rank, ceiling of 0.95 × 100). The approved threshold remains **p95 ≤ 3 seconds**. Record all failures and timeouts and retain the run as incomplete if necessary; do not discard or replace entries to manufacture a passing sample.

## 11. Manifest Structure and Fixture Traceability

The proposed manifests describe immutable inputs. Store observed evidence in a separate run record. Include a schema version and fixed generator design version, pinned source commit, reference validator and terminology revisions, clock and ordering rules, expected counts and stable file rows. Use relative paths with forward slashes, byte lengths and lowercase SHA-256 values of exact file bytes. Hash the manifest itself in separate execution evidence to avoid a self-reference. [Evidence conventions](acceptance-test-plan.md#14-test-execution-status-and-evidence-management) · [Detailed test identifiers](test-cases.md)

| Manifest section | Required fields and links |
| --- | --- |
| Dataset and profiles | Dataset ID and version, source revision, fixed clocks, generation settings, expected and per-file counts, relative path, byte length and SHA-256, Patient ID, owned resource keys and expected types. |
| Expected outcomes | Stable fixture/scenario ID and source path or rule, expected result or ordered source labels, optional parent variant, associated test case IDs and acceptance objectives. Reference N01–N20 and QF01–QF10 at their pinned paths. |
| Storage negatives | Variant ID, source ordinal and deterministic selector, referenced positive dataset, controlled fault and expected rejection stage, linked TC-STO-002 and O2. Runtime ciphertext and sensitive associations belong in protected run data. |
| Scenario and workload references | C01–C27, R01–R10 and subvariant references from the test cases, performance ordinal, template, patient, bind parameters, grant label, expected QF reference, intended outcome class and test objective. |
| Execution evidence join | Candidate and source SHAs, manifest hash, runtime opaque identifiers and case/variant label, actual outcome, block/timestamp or duration, sanitised evidence location and provenance. |

Use the following links when evaluating the approved objectives. The datasets establish the test inputs; the named integration and evidence gates remain required.

| Objective | Fixture and evidence linkage |
| --- | --- |
| O1 | ACC001–ACC050 and 1,000 valid clinical records, with N01–N20 rejection and specific rule/field evidence. Compare accepted and mapped identifiers through FHIR and Jena SHACL. |
| O2 | The 1,000 encrypted round trips, the 20 specified storage negatives, and absence of plaintext clinical fields in inspected blockchain data and routine logs. |
| O3 | At least 20 access-control cases. Exercise C01–C27 with subvariants and assert all specified denials without clinical results or keys and all valid outcomes when dependencies are available. |
| O4 | All ten exact ordered query outcomes, no cross-patient or out-of-scope disclosures, 100% matching confirmed receipt commitments for successful gateway release attempts, and p95 at most 3 seconds over 100 authorised local requests excluding import. |
| O5 | All ten R01–R10 results, exactly-once eligible settlement, and no payment for denied or unfunded requests. |
| O6 | Synthetic fixtures and local demonstration, versioned reproducible setup by a second team member, every merged feature reviewed against A1–A5 and E1–E6, and no excluded integrations or real-money features. |

## 12. Reproducibility and Validation Procedures

1. Pin the candidate and source revisions, Python interpreter, generator design and catalogue, mapping and SHACL revisions. Record the pinned setup for an independent second team member. Keep the input workspace unchanged.
2. In a future execution, write to a clean acceptance output directory. Use deterministic iteration from Section 4, explicit date arithmetic, sorted JSON keys, two-space indentation, UTF-8 without a byte-order mark, LF line endings and one final newline. Avoid locale dependence, filesystem order, random source fields and wall-clock metadata in hashed files.
3. Parse the completed output and independently count 50 unique Patient profiles, exactly 20 clinical records per patient and 1,000 clinical records. Verify the 250/250/250/250 split and 125/125 observation split, global uniqueness of resource IDs, one Patient per bundle, valid patient links, absence of collisions with P01–P03, expected type distribution, supported codes and timestamps, and stable bundle-entry ordering.
4. Run the generated bundles through the pinned read-only Python reference validator `validate_bundle`, with bytecode cache writes disabled. Require zero errors for each valid input. Compare file, patient and resource-level manifest entries with parsed data. Verify every byte count and SHA-256 against the final file; detect missing, extra or stale files. Confirm negative/query oracle bytes and existing inputs are unchanged.
5. Generate twice in isolated output directories under identical pinned inputs. Compare the complete relative file list and exact bytes, including ordered manifests, and require equal file hashes. Record generator/execution inputs and a detached manifest hash. A generated fixture's SHA-256 concerns its file bytes; the storage digest is calculated separately from the exact runtime encrypted envelope.
6. Execute future integrated FHIR mapping and Jena SHACL, actual scoped SPARQL, encryption and retrieval, consent and settlement only after prerequisites are met. Resolve relative Patient references in the ACC bundles, verify `xsd:decimal` for whole and fractional Observation quantities, and use a temporary invalid-datatype graph to confirm rejection before storage. Preserve expected and observed results separately and link every case and fixture version to dated run evidence, commands and exit codes. Complete O6 reproduction under the approved local scope.

Python reference validation establishes compatibility with the project reference rules. It does not establish full FHIR conformance, RDF-engine SHACL validation, actual SPARQL execution or integrated acceptance. The existing `check.py` evaluates the checked-in fixture set. Its historical evidence does not validate the future full-scale output or establish O1 or O2. [Historical reference evidence](acceptance-test-plan.md#existing-evidence-and-provenance)

### Current Python reference on 6 December 2026

On main at `ac819eb4475b041cf048d69e770664607fbbf85d`, the Python serializer emits whole and fractional Observation quantities as explicitly typed `xsd:decimal` literals in Turtle and as typed string values in JSON-LD. The 39 successful reference checks produced identical output at current main and at `d0dc690de38b7445f4922d64e9ab730006052e66` and `dacecd8f80fc7b40dde8a0d2af542605727c2e4e`. The checker compares Turtle text and JSON-LD graph size. A separate check using the current Python mapper validated all 50 permanent bundles, mapped 1,000 clinical resources and checked 200 populated decimal quantities in both representations. [Reference checker](../semantic/tools/check.py) · [Serializer](../semantic/tools/semref.py)

All 52 permanent files matched the Design 1.1 dataset byte for byte. The generator and audit continue to read the historical semantic revision from Git. Use the pinned RDF for historical comparisons and the current serialization for comparisons at the reviewed main revision. Java mapper parity, RDF-engine SHACL and actual scoped SPARQL still require execution. [Historical fixture evidence](evidence/issue-8/README.md) · [Planned engine cases](test-cases.md#fhir-import-validation-and-mapping)

## 13. Privacy and Synthetic Data Constraints

Use only programmatically defined Patient IDs, dates, codes and synthetic markers. Exclude real records, names, contact details, national identifiers and production accounts. Keep the research projection free of direct identifiers and enforce the approved patient, scope and field restrictions. Synthetic direct-identifier markers are permitted only as controlled test inputs for rejection and projection checks.

At execution use isolated local development accounts, private IPFS and authorised key service access. Never commit wallet private keys, raw AES keys, wrapped key material or raw IPFS CIDs. Keep clinical content and plaintext patient identifiers out of chain data and routine logs. The gateway and off-chain key service handle protected runtime inputs. Expose only permitted projection fields, sanitised check results and restricted evidence references. Record duplicate-settlement and failure outcomes without copying sensitive bytes. [Security and privacy boundaries](contract-interface.md#2-privacy-invariants-on-chain-vs-off-chain) · [Cross-cutting rules](use-cases.md#6-cross-cutting-security-and-privacy-rules)

## 14. Fixture Readiness, Limitations and Dependencies

### Current readiness on 2 December 2026

The committed [generator](../acceptance/tools/generate_fixtures.py) and permanent fixtures are available. The [dataset manifest](../acceptance/fixtures/manifest.json) describes 50 synthetic Patient bundles, 1,000 clinical resources, 1,050 total FHIR entries and 100 ordered performance workload definitions. The [storage-negative manifest](../acceptance/fixtures/storage-negative-manifest.json) defines 20 scenarios. The permanent dataset verification and portable audit checked all 52 fixture files, including both manifests. Integrated FHIR import and Jena mapping, encrypted round trips, live storage faults and performance measurements remain pending. [1 December permanent dataset verification](evidence/issue-8/permanent-dataset-2026-12-01.txt) · [2 December portable verification transcript](evidence/issue-8/rtm-validation-2026-12-02.txt)

### Original design baseline

| Item | Readiness or dependency at the design baseline |
| --- | --- |
| Checked-in semantic inputs | Three Patient profiles, 30 clinical entries, paired Turtle/JSON-LD assets, 20 malformed FHIR fixtures, 10 labelled query fixtures, terminology and SHACL shapes are available for reuse. The existing source assets were inventoried without regeneration or execution. |
| Full-scale inputs and manifests | Planned. The ACC bundles, manifests and separate generator are required for full-scale fixture preparation. The deterministic allocation and workload mix in this document are design decisions. |
| O2 storage variants | Specified as future runtime manipulations. Require registered encrypted versions, controlled retrieval and key-service seams, private IPFS, gateway integration and isolated chain. |
| Consent, query, research and performance | Require the integrated gateway/API, completed role workflows, Jena, storage, key service, confirmed chain and receipt paths, and safe test controls. The integration baseline and command prerequisites are maintained in the test plan. |
| Open integration oracles | Confirm API and role bindings, general query interval/status/projection semantics, zero-row receipt handling, encrypted-byte receipt compatibility and display of later delivery status, durable research terms, interrupted settlement eligibility and retry reconciliation, and retirement or incomplete registration treatment. Preserve the existing case outcomes until those decisions are resolved. |

The earlier Python run remains limited historical reference evidence. No O1 or O2 acceptance pass is recorded here. [Plan blockers](acceptance-test-plan.md#17-risks-blockers-and-unresolved-integration-decisions) · [Use case decisions](use-cases.md#source-discrepancies-and-open-decisions) · [Detailed case oracles](test-cases.md#7-known-blockers-and-unresolved-test-oracles)

## 15. References

- [Repository README](../README.md)
- [Approved project proposal](../proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.json)
- [Requirements](requirements.md), [use cases](use-cases.md), [acceptance test plan](acceptance-test-plan.md) and [detailed test cases](test-cases.md)
- [Contract interface](contract-interface.md)
- [Valid semantic fixtures](../semantic/fixtures/valid/) and [malformed FHIR manifest](../semantic/fixtures/invalid/manifest.json)
- [Clinical query definitions](../semantic/queries/README.md) and [labelled query fixture JSON](../semantic/queries/fixtures/query-fixtures.json)
- [CareConsent ontology](../semantic/ontology/careconsent.ttl), [terminology catalogue](../semantic/ontology/terminology-catalogue.ttl), [mapping](../semantic/mappings/fhir-to-rdf.md) and [SHACL shapes](../semantic/shapes/careconsent-shapes.ttl)
- [Python reference implementation](../semantic/tools/semref.py), [existing fixture builder source](../semantic/tools/build_fixtures.py) and [reference check runner](../semantic/tools/check.py)
