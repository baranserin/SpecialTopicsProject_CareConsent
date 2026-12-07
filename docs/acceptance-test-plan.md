# CareConsent Acceptance Test Plan

## 1. Introduction and Purpose

This plan defines how the CareConsent semester prototype will be evaluated for Issue #8. The approved proposal governs project scope, scenarios, and acceptance targets. The requirements and use case specifications define expected behaviour and provide identifiers for planning coverage. The plan describes test families, prerequisites, oracles, evidence, and ownership. Detailed procedures, individual test cases, and the final traceability matrix are separate deliverables. [Approved proposal](../proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.json) · [System requirements](requirements.md) · [Use case specification](use-cases.md)

The repository review used `docs/acceptance-planning` at `98dba7198c19372f941d709a7f9cd09c18945a1d`. Implementation observations and historical reports are identified separately from acceptance execution. [Repository overview](../README.md)

## 2. Test Objectives

- Verify that supported synthetic FHIR R4 records are validated, mapped with provenance, encrypted, registered, and recovered intact.
- Demonstrate that recipient, purpose, immutable record-version scope, expiry, and revocation are enforced by the gateway and relevant contracts, including direct API requests.
- Verify exact, permission-filtered clinical query results, consistent receipt reconciliation, and the approved local latency target.
- Validate separate research consent, restricted exports, and exactly-once settlement of valueless test credits.
- Demonstrate safe failure, readable outcomes for each persona, and reproducibility by a second team member.

## 3. Scope and Exclusions

The evaluation covers the Patient, Clinician, and Researcher workflows, the FHIR/RDF and SHACL pipeline, encrypted off-chain storage and key handling, the local Solidity contracts, the trusted gateway, and the five approved SPARQL templates. The gateway and key service remain trusted components. The evaluation uses synthetic records, private IPFS, development wallets, and local Anvil. [Approved proposal](../proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.json) · [User personas](user-personas.md) · [Contract interface](contract-interface.md)

Excluded are real patient records, live health-system integrations, clinical decision support, public-chain production deployment, real-money payments, and arbitrary querying as a supported feature. Rejection of arbitrary SPARQL remains in scope. Revocation is evaluated for future gateway releases. Previously downloaded copies and downstream use are outside gateway control, and release receipts establish neither human viewing nor onward sharing.

## 4. Test Levels and Strategy

| Level or activity | Planned purpose and evidence |
| --- | --- |
| Unit Testing | Exercise isolated validation, mapping, cryptography, identifier, and frontend decision logic with deterministic inputs. Retain assertions and runner output. |
| Component Testing | Verify the semantic reference, storage adapter, gateway components, and browser state components. Identify fakes, mocks, and real dependencies in each run record. |
| Contract Testing | Exercise the registry, consent manager, and research settlement with Foundry. Check caller restrictions, state transitions, digest commitments, events, and balance changes. |
| API Testing | Exercise the agreed gateway interface directly. Check authentication, role and grant enforcement, approved projections, and distinct errors without relying on UI controls. |
| Integration Testing | Check byte and state compatibility across Java/Jena, key handling, private Kubo, the EVM adapter, the contracts, and the browser. Use real dependencies for acceptance-critical assertions. |
| End-to-End Testing | Exercise role workflows from wallet or authenticated session to visible results, confirmed events, and credit changes. Keep synthetic UI or UI-to-Anvil checks separate from full-stack runs. |
| Security Testing | Verify the consent boundary, isolation, fail-closed behaviour, and the absence of prohibited data in inspected responses, logs, and chain data. |
| Performance Testing | Measure O4 on a documented local machine using the authorised clinical query path and the real release confirmation sequence. |
| Acceptance Testing | Evaluate O1–O6 against the approved targets with repeatable fixtures and retained evidence. Keep results for each required outcome. |
| Stakeholder Validation | Conduct role-based task walkthroughs and capture observed usability problems, stakeholder feedback, and scope questions. |
| Regression Testing | Rerun relevant suites and adjacent integration paths after fixes. Preserve the original failure, fix revision, and new evidence. |

## 5. Test Environment and Prerequisites

| Layer | Prerequisites and recorded configuration |
| --- | --- |
| Source and runner | Record the full application commit SHA, dependency and fixture revisions, local OS, and clean or modified workspace status. Use the existing `forge-std` submodule revision and lockfiles. |
| Python reference | Use Python 3 and its standard library. Record the interpreter version and command. The historical run used Anaconda Python 3.14.6. |
| Solidity and browser-to-chain | Use Foundry (`forge`, `cast`, `anvil`), Solidity 0.8.24, and a fresh isolated Anvil instance on chain ID 31337. Record the deployed ABI revisions, contract addresses, blocks, and dev account roles. Use snapshots or a fresh deployment to isolate time, grants, and balances. |
| Gateway and semantic integration | Main provides the Java 21 Spring Boot storage and EVM components with the Maven wrapper. Integrated runs require the agreed authenticated APIs, Apache Jena with SHACL and SPARQL support, the key service and the release path. Record runtime versions and component revisions. |
| Private storage | For actual private-Kubo runs, configure the two private nodes from the current setup guide. Record topology, dependency health and whether Kubo is real or simulated. Keep swarm credentials, keys and raw CIDs out of routine evidence. [Private Kubo setup](backend-ipfs-setup.md) |
| Frontend and full stack | Use Node.js 22 or later, npm, installed frontend dependencies, a Vite dev server, and a development wallet or clearly identified test wallet shim. The existing browser runner uses Edge or Chrome and Anvil. Full-stack acceptance requires the real gateway path with mock mode disabled. |

At the planning review, the Anaconda executable, Node.js, and npm were available. Frontend dependencies were absent. Java, Maven, Foundry tools, and the IPFS CLI were unavailable on the session's `PATH`. This records local availability only. Environment preparation belongs to the execution phase. [Contract setup](../contracts/README.md) · [Frontend setup and test prerequisites](../frontend/README.md) · [Storage branch gateway setup](https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/555cb7109afadbd91daabcd87afbf878207efc91/backend/README.md)

## 6. Test Data and Synthetic Fixtures

- Preserve the existing three synthetic profiles (P01–P03), the 20-entry malformed fixture manifest, and the ten hand-labelled query fixtures with their expected source-version order. Maintain a separate versioned evaluation dataset of 50 synthetic profiles and 1,000 valid clinical resources for O1 and O2. Record the generator or fixture revision and expected counts before execution.
- Include Condition, MedicationStatement, AllergyIntolerance, and Observation resources, valid and invalid patient references, recorded medication use, active and inactive statuses, dated observations, and predecessor/correction pairs. Use distinguishable synthetic values to reveal cross-patient and out-of-scope disclosure.
- Allocate separate Patient, Clinician, and Researcher development accounts, including an alternate clinician and multiple patients. Define grant states, confirmed-chain timestamps, signed consent scopes, funded and unfunded research requests, and explicit version and field projections. Record baseline balances and expected events.
- Keep malformed imports separate from the 20 tampered-envelope or wrong-key cases. Use controlled receipt variants and separate runs for a lost dependency, a pre-transmission failure, and interrupted delivery after response transmission begins.

[Semantic query documentation](../semantic/queries/README.md) · [Query fixture expectations](../semantic/queries/fixtures/query-fixtures.json) · [Malformed fixture manifest](../semantic/fixtures/invalid/manifest.json)

## 7. Acceptance Targets O1–O6

| Objective | Approved acceptance target | Required evidence |
| --- | --- | --- |
| O1 | Validate and map 50 synthetic patient profiles and 1,000 valid clinical resources. Reject all 20 malformed fixtures with specific reasons. | Import and mapping counts, source and version comparisons, SHACL engine output, and the rejection reason for each negative fixture. |
| O2 | Complete 1,000 successful encrypted storage round trips. Reject all 20 specified tampered-envelope or wrong-key cases. Find no plaintext clinical fields in inspected blockchain data or routine logs. | Per-version digest and authenticated decryption outcomes, all negative results, and linkage to a documented inspection of blockchain data and routine logs. |
| O3 | Execute at least 20 access-control cases. Block all specified denial cases without disclosing a clinical result or decryption key. All specified valid cases must succeed when dependencies are available. | Correlated API and contract decisions, response inspections, key-service call metadata, and confirmed timestamps for boundary and revocation cases. |
| O4 | Match all 10 labelled query fixtures exactly, with no cross-patient or out-of-scope disclosure. Match confirmed receipt commitments for 100% of successful gateway release attempts. Achieve p95 response time of at most 3 seconds across 100 authorised local clinical query requests on a documented machine, excluding initial import. | Expected and actual source identifiers and ordering, projected fields, release-to-event reconciliation, and per-request timings with the p95 calculation. |
| O5 | Match the expected outcomes of all 10 research settlement cases. Credit the agreed test-credit fee exactly once for an approved eligible release. Denied or unfunded requests produce no payment. | Initial and final balances, funded request and release identifiers, settlement events, and results for refusal, expiry, missing or unauthorised attestation, and duplicate attempts. |
| O6 | Demonstrate a reproducible synthetic prototype. Trace every merged feature to the approved scope. Use synthetic acceptance fixtures and require zero excluded integrations or real-money features. | Second team member's setup and demonstration record, versioned artefacts and ownership, and review of every merged feature against proposal areas A1–A5 and epics E1–E6. Inspect fixtures, configuration, and the demonstration script for synthetic-only data, local development, valueless test credits, and the absence of excluded integrations or real-money features. |

Targets are taken from the proposal's six objectives and the corresponding requirement baseline. [Approved proposal](../proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.json) · [System requirements](requirements.md#4-acceptance-targets)

## 8. Functional Testing

The following groups establish planning coverage for all 12 user stories, 15 use cases, and 47 requirements. Ranges are inclusive. Authentication and evidence controls apply across their dependent groups. Individual cases and full traceability will be specified separately.

| Test family | Stories and use cases | Requirements | Planned assessment |
| --- | --- | --- | --- |
| Identity and role boundaries | S3, S5, S9 · UC-01 | FR-01–FR-02, NFR-02–NFR-04 | Verify gateway challenge validation, role separation, and protected routes for each authenticated actor. |
| Record import and semantic mapping | S1 · UC-02 | FR-03–FR-05, NFR-09 | Compare accepted resource identifiers, provenance, validation reasons and engine-level SHACL results. Resolve relative Patient references in the ACC bundles, verify `xsd:decimal` for whole and fractional Observation quantities, and reject an invalid graph datatype before storage. |
| Encrypted storage and version correction | S2, S11 · UC-03, UC-14 | FR-06–FR-09, FR-15, NFR-01, NFR-04–NFR-06, NFR-10 | Verify exact authenticated round trips and fresh keys and nonces. Confirm predecessor linkage and retained commitments. An existing grant must exclude the new version until it is explicitly granted. |
| Treatment request, consent, and status | S3, S4, S5 · UC-04–UC-07 | FR-10–FR-14, FR-20, NFR-02, NFR-11, NFR-16 | Cover request, approval, refusal, revocation, expiry, and all status states. Observe that health fields are absent before permission becomes active and that status alone cannot authorise release. |
| Scoped clinical queries | S6, S7 · UC-08, UC-09 | FR-16–FR-20, FR-27, NFR-07–NFR-08, NFR-12–NFR-13, NFR-16 | Compare exact outputs for T1–T5, including the approved twelve-month evaluation, source dates and versions, and empty versus denied or unavailable outcomes. |
| Audit history | S8 · UC-10 | FR-20–FR-21, NFR-05–NFR-06, NFR-13, NFR-16 | Verify patient-visible receipt details, commitment reconciliation, modified or missing data, and the delivery-unconfirmed state. |
| Research consent, export, and settlement | S9, S10 · UC-11–UC-13 | FR-22–FR-25, NFR-02, NFR-07, NFR-14, NFR-16, NFR-20 | Verify terms review, separate approval or refusal, approved field projection, and one-time eligible settlement. |
| Failures and safe retries | S4, S7, S10, S12 · UC-06, UC-09, UC-13, UC-15 | FR-09, FR-12–FR-13, FR-17, FR-20, FR-25–FR-27, NFR-06–NFR-07, NFR-11, NFR-13–NFR-14, NFR-16 | Verify failure classifications, cleanup, release gating, reconciliation, and duplicate-settlement protection. |
| Usability, traceability, and reproducibility | S1–S12 · UC-01–UC-15 | NFR-15–NFR-20 | Review persona-specific interaction, outcome messages, artefact versioning, ownership, traceability, synthetic-only scope, and repeatable setup. |

**Antibiotic query acceptance baseline (S6, T1).** Use the fixed evaluation time `2026-12-01T00:00:00Z` and the half-open interval `[2025-12-01T00:00:00Z, 2026-12-01T00:00:00Z)`. These timestamps are fixed acceptance fixture values independent of the current system date. Compare the exact permitted source versions whose recorded antibiotic use overlaps the interval. For this fixture, a use period ending exactly at the start overlaps. A use period starting exactly at the end falls outside the interval. Exclude `entered-in-error` statements and prescriptions alone as evidence of recorded use.

[Proposal stories and acceptance tests](../proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.json) · [Requirements baseline](requirements.md) · [Use case coverage](use-cases.md#7-user-story-coverage)

## 9. Security and Privacy Testing

- **Authentication and role enforcement.** Check valid and rejected signatures, expiry, single-use nonces, and replay across session, domain, account, and chain. Check session handling on account or chain changes. Confirm that wallet private keys are never requested, collected, or logged. Apply authorisation assertions to direct API access as well as role workspaces.
- **Consent gates.** Verify the complete, canonically ordered immutable grant version list against the on-chain scope commitment, then check membership of each requested version. Cover wrong recipient, purpose, owner or patient, missing grant, excluded version, exact expiry, and confirmed revocation. Test at confirmed chain time `T−1` and `T`, where `T` is expiry. Replay a previously successful direct API access request after confirmed revocation and verify that the gateway denies it before decryption, with no clinical content or decryption key disclosed. Pause a prepared response before the final consent check, confirm revocation, then assert that the gateway blocks output. Preserve the use cases' boundary for races after that check.
- **Encryption, key protection, and storage.** Verify AES-256-GCM with fresh keys and nonces, protected off-chain key material, and digest comparison over the exact encrypted envelope before authenticated decryption. Inspect controlled missing objects, unavailable private IPFS, digest mismatch, tampering, wrong keys, and key unwrap failure. Verify no pre-transmission failure leaks partial plaintext.
- **Query isolation.** Check rejection of unsupported template identifiers, raw SPARQL, updates, `SERVICE` federation, and invalid or unbound inputs. Confirm that only authorised versions are decrypted into the temporary dataset, patient filtering and projection exclude other patients and fields, and the dataset is closed and discarded after success and failure.
- **Leakage review.** Inspect relevant response bodies, transaction calldata, event payloads, contract state, and routine logs using planted synthetic markers. Check for clinical content, plaintext patient identifiers, raw CIDs, encryption keys, and wallet private keys. Retain redacted evidence and the scope of the inspection.
- **Research and audit.** Verify separate research consent, allowed fields and direct-identifier exclusion, funded escrow, trusted gateway attestation, and duplicate-settlement protection for the release and request. Compare exact encrypted receipt bytes with the associated confirmed commitment. Exercise interrupted transmission and verify that the system records delivery unconfirmed without claiming what bytes reached the recipient.

[Contract interface](contract-interface.md) · [Release and privacy rules](use-cases.md#6-cross-cutting-security-and-privacy-rules) · [Clinical template restrictions](../semantic/queries/README.md)

## 10. Integration and End-to-End Testing

| Integration path | Planned checks and evidence |
| --- | --- |
| Import to storage and registry | Trace a synthetic record through validation, RDF/SHACL, per-version encryption, private IPFS, and confirmed registry commitment. Confirm the registry owner matches the manifest owner and the computed envelope digest matches both recorded digests before key unwrap and decryption. Check the successful registration control and separate registry digest, owner and chain-availability variants. Confirm predecessor linkage for a correction. Record storage and registration status separately if one side fails. |
| Patient and clinician treatment path | Authenticate through the real gateway, request access, inspect Pending, approve or refuse, and exercise expiry and revocation. Run scoped T1–T5 through Jena and the gateway, confirm receipt anchoring before sending clinical content, and reconcile the patient history with recorded events. |
| Research path | Submit and fund a one-patient request, approve or refuse separately, and verify the projection. Observe final consent verification, confirmed receipt commitment, export response attempt, and gateway-attested settlement for an eligible release. Check balance and event reconciliation for duplicate attempts and ineligible releases. |
| Failure and recovery path | Observe denial, authorised empty results, unavailability, and integrity failures. A failure before transmission blocks clinical bytes and settlement. An interruption after transmission starts records delivery unconfirmed and may have delivered some bytes. Reconcile the existing release and settlement records before retry. Keep interrupted-delivery eligibility and recovery subject to the open decisions in Section 17. |
| Receipt compatibility | For the same release identifier, compare gateway ciphertext-based SHA-256 and the confirmed on-chain event, then exercise browser verification with the agreed receipt representation. Check mismatch, missing data, unavailable chain, and unconfirmed delivery independently. |

The contract's documented anchoring operation checks grant state on chain. A confirmed receipt anchor records a release attempt. It cannot establish delivery or justify settling a failed release. Keep tests with mock receipt digests and UI-to-Anvil test shims separate from full gateway acceptance. [Use cases and open decisions](use-cases.md) · [Contract interface](contract-interface.md) · [Frontend screen design](design/frontend-screen-flow.md)

## 11. Performance Testing

Measure NFR-08 on the authorised local clinical query path using the agreed integrated build, genuine private storage, the normal key and Jena paths, and confirmed receipt anchoring where the response releases clinical content. Document hardware, OS, runtime and configuration versions, chain confirmation settings, fixture size, request mix, concurrency, and any warm-up or cache policy before recording the measurement run. Exclude initial import and any separate warm-up from the sample.

Collect 100 authorised local clinical query request timings from submission to complete response, with a monotonic clock at the test client. Record outcomes, full timings, and receipt references where applicable. Report failures and timeouts with the run and do not silently discard or replace them. The planned calculation uses the nearest-rank p95 (the 95th value in the sorted set of 100 timings). The approved threshold is **p95 ≤ 3 seconds**. Document the method and any invalid run separately from the acceptance result. [System requirements](requirements.md#33-performance) · [Approved proposal](../proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.json)

## 12. Usability and Stakeholder Validation

Plan walkthroughs for UP-01 (Patient), UP-02 (Clinician), and UP-03 (Researcher) using synthetic data. Exercise patient tasks on a smartphone-sized viewport and laptop, and the clinician and researcher workflows on desktop or laptop. Observe keyboard navigation, focus behaviour, visible status, readable consent terms, and the distinction among successful, empty, denied, unavailable, and delivery-unconfirmed outcomes where applicable.

Ask participants to explain who receives which versions, for what purpose and duration, and the effect of revocation. Check whether they understand receipt limitations and the use of valueless research credits. Record persona or participant role, device and build, task outcomes, observation notes, and feedback using approved evidence handling. The personas are hypothetical and the walkthroughs remain planned. [User personas](user-personas.md) · [Frontend screen flow](design/frontend-screen-flow.md)

## 13. Entry and Exit Criteria

**Entry.** Identify the test revision, fixture revision, targets, and owners. Confirm local prerequisites and dependency health for the selected level. Review expected results and fault controls before execution. Integrated acceptance additionally requires the real gateway and applicable role workflows, agreed contracts and API boundaries, and decisions that determine test oracles. Record a blocker per affected test when a dependency or oracle is unavailable. Component and reference suites can proceed independently when their own prerequisites are met.

**Exit.** Evaluate every O1–O6 target on the candidate build and retain the evidence for every required result. Complete scope and coverage review, retest resolved defects, and review outstanding failures and blockers with the responsible owners. Keep the acceptance outcome pending while mandatory targets are failed, blocked, or not executed. Apply all six criteria in the approved proposal's Definition of Done before accepting a feature.

1. **Nominal and refusal outcomes.** Run each story's linked acceptance cases against a clean synthetic fixture set. Confirm the specified nominal and refusal outcomes and attach the actual results and supporting evidence at final submission.
2. **Gateway and contract authorisation.** Verify the recipient, purpose, record-version list, time, and revocation checks at the gateway and relevant contract boundaries. Denial cases must disclose neither clinical results nor decryption keys.
3. **Version and receipt traceability.** Verify the encrypted envelope against its registered digest and trace each released result to its source version and corresponding confirmed receipt event.
4. **Sensitive-data protection.** Use planted synthetic identifiers and clinical strings to inspect transaction calldata, events, browser responses, routine application logs, and storage objects. Confirm that public interfaces and routine logs expose no prohibited sensitive data and that stored health content is encrypted.
5. **Reproducibility and scope.** A second team member must follow the setup instructions, reproduce the local synthetic demonstration, and identify the epic and module responsible for the change. Apply the scope review specified under O6.
6. **Named ownership, peer review, and usability.** Assign named team members, record peer review of the change, and walk through the successful, empty, denied, and unavailable screens before accepting implementation.

## 14. Test Execution Status and Evidence Management

| Status | Meaning |
| --- | --- |
| Not Executed | No attributable execution has taken place for the identified candidate and scope. |
| Passed | The identified execution met all expected results and retained sufficient evidence. |
| Failed | Actual execution deviated from one or more expected results. |
| Blocked | A named prerequisite, dependency, environment condition, or unresolved oracle prevents meaningful execution or evaluation. |

Record the planned result or pass criterion before execution, separately from the observed result and status. Each run record must include the test or objective identifier, execution date and time zone, full commit SHA, fixture version, environment and dependency versions, exact command or manual procedure, expected result, actual result, exit code (or an explicit reason it is inapplicable), and the evidence location. For integrated runs, retain applicable API assertions, transaction and event references, timings, and sanitised logs. Record the executor and provenance so local, independently reproduced, and team-reported results can be distinguished. Store redacted evidence in the designated project evidence location and link it from the execution record. Missing evidence must be identified explicitly.

### Existing evidence and provenance

**Reported independent local reference run.** On 30 November 2026, `semantic/tools/check.py` was run locally against `main` at `dacecd8f80fc7b40dde8a0d2af542605727c2e4e` with Anaconda Python 3.14.6. The run reported **39 successful checks, 0 failed, exit code 0**, and `RESULT: ALL CHECKS PASSED`. Its totals were 3 valid FHIR fixture checks, 21 invalid-fixture-related checks including the manifest count, 3 RDF mapping checks, 11 query-related checks including the fixture count, and 1 opaque version IRI check. No stderr output was reported, and the Git working tree was clean before and after. The raw execution log has yet to be attached. [Reference runner](../semantic/tools/check.py) · [Reference implementation](../semantic/tools/semref.py)

The run used the Python reference evaluator only. It did not execute a SPARQL engine or validate Java/Jena integration, RDF-engine SHACL conformance, or production gateway authorisation. Its JSON-LD comparison checks graph size and cannot establish semantic graph equivalence. The fixture-scale checks and reported outcome do not establish achievement of O1 or O4.

**Team-reported results.** The proposal work log reports verification of 48 core registry and consent tests and 23 settlement tests. This plan records the report as contract-level provenance, pending a linked run record and independent reproduction against the candidate build. The repository also contains frontend test runners and storage-branch test artefacts. Their presence establishes available coverage, and any execution status requires a linked run record. [Proposal work log](../proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.json) · [Contract test instructions](../contracts/README.md) · [Frontend test instructions](../frontend/README.md#tests)

**6 December 2026 component review.** At main revision `ac819eb4475b041cf048d69e770664607fbbf85d`, the Python semantic and fixture checks reproduced their expected results. The dated RTM section records the separate current-mapper check, both conflicting frontend E2E reports, the 76/76 Foundry result and the 199/199 default backend and 9/9 live Anvil results. The chain-anchored storage tests use fake Kubo. An attributable run against the two real private Kubo nodes is still required for that evidence. [Component evidence and provenance](requirements-traceability-matrix.md#component-evidence-on-6-december-2026)

**Current acceptance status.** Application execution evidence comes from the attributed component reports. O1–O6 have no recorded acceptance pass. Integrated suites whose stated prerequisites are missing remain blocked for those paths. Other planned runs are Not Executed until attributable results are recorded.

## 15. Defect Reporting and Retesting

Record the affected objective, story, use case, or requirement, the observed build SHA and environment, synthetic reproducer references, steps, expected and observed outcomes, impact, owner, and sanitised evidence. Distinguish a product defect from an environment blocker or an unresolved requirement. Prioritise unauthorised disclosure, unsafe release, and incorrect or duplicate settlement for immediate triage.

Retest on the identified fix revision under equivalent conditions. Compare the original failure with the new result, rerun adjacent denial, recovery, or settlement checks where relevant, and record evidence for closure or reopening. Keep the original execution record and link the retest.

## 16. Responsibilities and Module Dependencies

Responsibilities follow the module assignments in the proposal. Leads provide testable integration builds and supporting evidence. The acceptance lead consolidates evidence and assigns review and reproducibility work. [Proposal module assignments](../proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.json) · [Repository responsibilities](../README.md#modules-and-features)

| Module | Owner and supporting member | Acceptance dependency |
| --- | --- | --- |
| E1 Health record import and semantic model | Ayset Mammadova · Bahattin Baran Serin | Versioned synthetic dataset, FHIR validation and mapping, terminology, and SHACL evidence. |
| E2 Encrypted storage and record verification | Bahattin Baran Serin · Hasan Samet Yurtbilir | Gateway, protected key handling, private IPFS, encryption and integrity checks, and EVM integration. |
| E3 Consent contracts and access gateway | Hasan Samet Yurtbilir · Bahattin Baran Serin | Consent and registry interfaces, Foundry evidence, exact expiry, and release anchoring. |
| E4 Clinical query workspace | Ayset Mammadova · Bahattin Baran Serin | Five Jena-executed templates, scoped dataset lifecycle, reference expectations, and integration outcomes. |
| E5 Patient dashboard and access history | Elif Naz Akdora · Enes Malik Çolak | Role interactions, truthful execution states, and compatible receipt verification with the gateway. |
| E6 Research sharing and settlement | Hasan Samet Yurtbilir · Enes Malik Çolak | Research grant/request linkage, funded escrow, attested release, and settlement evidence. |
| E6 Project coordination, acceptance, and demo | Enes Malik Çolak · Elif Naz Akdora | Acceptance evidence, defect follow-up, stakeholder walkthroughs, and second-member reproduction. |

### Readiness at the planning baseline

| Area | Repository observation |
| --- | --- |
| Solidity | Registry, consent, and settlement source, ABIs, deployment scripts, and Foundry tests are present in the planning branch (`RecordRegistry.t.sol`, `ConsentManager.t.sol`, `ResearchSettlement.t.sol`). |
| Frontend | The patient workspace combines chain-backed interactions and labelled mock data or gateway-unavailable states. `tests/logic.test.mjs` covers receipt, scope, and grant logic. `tests/e2e/run.mjs` supports browser checks against local Anvil using a wallet shim. The Clinician and Researcher routes render workspace notices. The real gateway authentication, request, export, and receipt paths remain integration dependencies. |
| Semantic | Reference fixtures, SHACL shapes, and five `.rq` templates are present. The Python runner supplies local reference checks. Integrated SHACL and SPARQL execution require the gateway/Jena path. |
| Backend storage branch | The remote `storage_pipeline` tip was verified at `555cb7109afadbd91daabcd87afbf878207efc91`. This separate branch contains a Java 21 Spring Boot scaffold, cryptography and key-wrapping components, redaction, a dual-node encrypted Kubo object store, component tests, and an opt-in private IPFS integration test. The planning branch contains no `backend/` tree. The storage artefacts do not establish working end-to-end authorisation, Jena execution, release, or settlement integration. |

[Contract tests](../contracts/test/) · [Frontend logic tests](../frontend/tests/logic.test.mjs) · [Frontend E2E runner](../frontend/tests/e2e/run.mjs) · [Frontend routes](../frontend/src/app/routes.tsx) · [Semantic reference runner](../semantic/tools/check.py) · [Verified storage branch revision](https://github.com/baranserin/SpecialTopicsProject_CareConsent/commit/555cb7109afadbd91daabcd87afbf878207efc91)

**Upstream readiness on 2 December 2026.** The workspace notices above describe the earlier planning checkout. PR #10 added Clinician and Researcher component workspaces and updated role-based wallet sign-in. Gateway-dependent workflows and integrated acceptance remain pending. [Component walkthrough and pinned upstream sources](demo-script.md) · [Team-reported upstream results](requirements-traceability-matrix.md#evidence-and-status)

### Readiness on 6 December 2026

The main checkout can run the portable Python reference and fixture checks and, with the documented local dependencies, the frontend, contract, storage and EVM component demonstrations. The merged backend supplies AES-256-GCM envelopes, wrapped keys, a protected manifest, private Kubo adapters and an anchored load that verifies the registered owner and exact envelope digest before decryption. The development round trip checks an unregistered object. Protected browser-to-gateway authentication, scoped query execution, receipt interoperability and release remain integration gates. [Mode A and B procedures](demo-script.md) · [Backend setup](../backend/README.md)

## 17. Risks, Blockers, and Unresolved Integration Decisions

| Topic | Open decision or blocker and test impact |
| --- | --- |
| Gateway availability and API | Agree endpoint paths, payloads, authenticated role resolution, and error formatting. Full-stack authorisation and UI acceptance depend on the real gateway plus Clinician and Researcher workspaces. |
| Query semantics | Confirm interval boundaries, counted medication and observation statuses, and final projection details with the module owners. Preserve the proposal's reference twelve-month interval, five-template restriction, and exact fixture results. The shorter T1 fixture is a boundary test. |
| Empty query receipts | Confirm whether an authorised zero-row response requires receipt anchoring. Empty results still require consent and isolation checks and must be distinguishable from denial and unavailability. |
| Receipt compatibility and historical verification | The frontend mock hashes UTF-8 canonical JSON of `versionIds`, `releasedAt`, and `outcome`. The contract specifies SHA-256 over the exact encrypted receipt bytes. Frontend and backend owners must confirm the shared representation, how the verifier receives its input, and how later delivery status is shown while preserving anchored bytes. |
| Research terms | Confirm durable linkage among the funded request, grant, study purpose, approved fields, and their expiry rules. The field-level projection and separate research consent remain required. |
| Research delivery and settlement | Confirm the evidence for settlement eligibility following interrupted transmission, and recovery after a failed or uncertain settlement transaction. Use final consent check, confirmed receipt, response attempt, and then eligible gateway-attested settlement in the nominal flow. Anchoring alone does not establish delivery or eligibility. |
| Version retirement and incomplete registration | Confirm the effect of separate retirement on existing grants and the treatment of a pinned envelope when registration remains unconfirmed. Corrections create new versions and leave earlier commitments and existing scopes intact. |
| Gateway reconciliation and retries | Confirm the release-identifier and reconciliation protocol for uncertain outcomes. Exercise duplicate protection and preserve delivery-unconfirmed reporting without assuming that an interrupted response delivered zero bytes. |
| Environment and evidence | JDK, Foundry, private Kubo, frontend dependencies, and integrated services must be available for their relevant runs. Verify versioned full-scale fixture availability and capture raw logs before treating historical reports as reproducible evidence. |

Track these decisions with the affected module owners and use the confirmed decisions to define detailed test oracles. Preserve approved acceptance targets while recording blocked cases. [Use case integration decisions](use-cases.md#source-discrepancies-and-open-decisions) · [Frontend interface questions](design/frontend-screen-flow.md) · [Mock receipt digest](../frontend/src/chain/receipts.ts)

## 18. References

- [CareConsent approved project proposal](../proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.json)
- [Repository README](../README.md)
- [System requirements and acceptance targets](requirements.md)
- [User personas](user-personas.md)
- [Use case specification](use-cases.md)
- [Contract-to-gateway interface](contract-interface.md)
- [Frontend screen flow](design/frontend-screen-flow.md)
- [Clinical SPARQL templates and fixtures](../semantic/queries/README.md)
- [Semantic check runner](../semantic/tools/check.py) and [Python reference implementation](../semantic/tools/semref.py)
- [Solidity contract setup and tests](../contracts/README.md)
- [Frontend setup, current status, and tests](../frontend/README.md)
