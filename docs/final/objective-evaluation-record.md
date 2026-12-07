# CareConsent objective evaluation record

## 1. Measurement rules and provenance

**Evidence snapshot — 7 December 2026.** Use this record to measure a nominated final candidate and prepare results for the Proposal Workbench. No qualifying final-candidate value is recorded for O1–O6. The original measurement authority is the [structured proposal][proposal] and the [approved acceptance specification][targets]. Supporting context is in the [final report][report], [integration assessment][readiness], [submission checklist][checklist] and [story delivery register][stories].

| Reviewed object | Exact revision and role |
| --- | --- |
| `docs/final-delivery-preparation` | `b050ba388005ffe6f7d7697fd1556b88e987d42c`, documentation base containing all four committed preparation documents. |
| Application `main` | [`5d81803bc5ccd4290c48c882d51fe1011e0c21f9`][main], merged frontend, contracts, storage, semantic reference and acceptance assets. |
| Frontend PR #16 head | `aadb6d2a32310b17680b4eab77fafe0952dabf57`, included in main through merge `da96e42d5dbd45e4f50cb8f2ba5f28fade0e0bc8`. [PR #16][pr16] |
| Earlier gateway tested by PR #16 | [`c9938a0780d728f0fec3919d9a22884103c09456`][gateway-early], pin for the reported 62/62 cross-branch checks. |
| Latest reviewed gateway | [`6a729498b3a2cc2a892d5f342f31c0c62278941c`][gateway], unmerged. Adds sealed scopes, consent guard, requests and terms beyond the earlier tested pin. |

| Record type | How to use it |
| --- | --- |
| Original proposal baseline | Preserve the proposal-stage starting value. Its historical zero values describe that stage. |
| Planned target | Keep the approved measurement method, unit, threshold and direction in Section 2. |
| Reference verification | Record fixture, oracle or traceability results with their own tools and revision. |
| Source-inspected evidence | Record the source path, ref and inspected assertions. Keep execution attribution pending unless a run record exists. |
| Team-reported component execution | Cite suite, tested revision, runtime dependencies and limits of the reported result. |
| Qualifying integrated measurement | Use an admitted run on the identified final candidate with the real applicable dependencies, approved fixtures and oracles, and attributable observation records. |
| Actual achieved value | Enter observed values with units, numerator/denominator where applicable, and a linked record. Preserve measured failures. Use **Not measured** when qualifying execution has yet to occur. |
| Final objective decision | Compare the reviewed candidate result with every applicable part of the approved target. Record **Met**, **Not met**, or **Open** here alongside the underlying case execution statuses. Unresolved prerequisites or missing required observations keep the objective open. |

## 2. Objective evaluation dashboard

### Approved measurements

The title, method, baseline and target are transcribed from the proposal. G1–G6 link to its goals. Section 5 provides the exact RTM requirement and case mappings, and the second table gives the story links and evidence owners. [Structured proposal][proposal] · [RTM objective rows][rtm]

| Objective and original title | Goal | Original measurement method | Original proposal baseline | Original target | Direction |
| --- | --- | --- | --- | --- | --- |
| O1 — Validate and map the planned synthetic evaluation dataset. | G1 | **Counted.** A reproducible validation run counts accepted resources, linked patient profiles, mapped resource types and rejected negative fixtures. Expected resource identifiers are compared before and after mapping. | 0 imported or mapped prototype records; no validation run has been performed. | 50 synthetic patient profiles and 1,000 valid clinical resources mapped; all 20 deliberately malformed fixtures rejected with a specific reason. | Increase |
| O2 — Verify every accepted encrypted version and reject tampered objects. | G2 | **Derived.** For all 1,000 resource versions, compare SHA-256 of the retrieved encrypted envelope with its registry commitment and attempt authenticated decryption. Repeat with 20 mutated objects and incorrect keys. | 0 verified prototype versions; integrity and encryption checks are not implemented. | 1,000 successful round trips for valid versions, 20 of 20 tampered or wrong-key cases rejected, and no plaintext clinical fields found in the inspected chain and application logs. | Increase |
| O3 — Enforce the complete consent decision matrix. | G3 | **Derived.** Execute at least 20 cases spanning valid grants, wrong recipient, wrong purpose, missing grant, excluded version, expiry boundary, revocation, replay and concurrent revoke-before-release. Inspect responses and key-service calls. | 0 implemented or executed access-control cases. | 100% of specified denial cases return no clinical result or decryption key, and every specified valid case succeeds when dependencies are available. | Increase |
| O4 — Return correct permission-filtered answers and reconcile release receipts. | G4 | **Derived.** Compare five templates over ten manually labelled synthetic query fixtures with expected record identifiers; join all successful gateway release attempts to event commitments. Measure 100 authorised local requests, excluding initial import, on a documented machine. | 0 verified query fixtures or reconciled release receipts; response latency is not yet measured. | 10 of 10 fixtures match exactly, no cross-patient or out-of-scope result appears, 100% of successful release attempts have a matching event commitment, and local p95 response time is at most 3 seconds. | Increase |
| O5 — Settle approved research sharing once per release identifier. | G5 | **Derived.** Execute ten settlement cases covering a funded approved export, refusal, expiry, insufficient funds, an untrusted attester and duplicate retries. Compare the patient's credit balance with settlement events. | 0 approved exports and 0 settlement cases implemented or executed. | All ten cases match their expected outcomes; an approved export credits its stated fee exactly once, while denied and unfunded requests transfer nothing. | Increase |
| O6 — Deliver a reproducible prototype without crossing the agreed scope boundaries. | G6 | **Counted.** Review every merged feature against A1-A5 and E1-E6; inspect fixtures, configuration and the demonstration script for real records, public deployment, real-money transfers and unplanned integrations. | 0 implementation artefacts reviewed; the project is at proposal stage. | Every merged feature traces to a planned epic, all acceptance fixtures are synthetic, and zero excluded integrations or real-money features are required by the release. | Hold |

### Measurement readiness

| Objective | Relevant stories | Responsible modules | Evidence available | Missing measurement evidence | Decision |
| --- | --- | --- | --- | --- | --- |
| O1 | S1 | E1 Ayset Mammadova and Bahattin Baran Serin, E5 Elif Naz Akdora for browser evidence | Portable corpus, mapping and malformed oracles. Gateway Java test source and PR #16 import smoke. | Full authenticated import, source/version reconciliation, SHACL and exact rejection with write-boundary evidence. | **Open** |
| O2 | S2, S11, S12 | E2 Bahattin Baran Serin and Hasan Samet Yurtbilir | Storage/registry reports, PR #16 registration smoke and pinned storage-negative definitions. | 1,000 real private-Kubo anchored round trips, 20 live faults and chain/log marker inspection. | **Open** |
| O3 | S3–S5, S9, S11, S12 | E3 Hasan Samet Yurtbilir and Bahattin Baran Serin, E5 Elif Naz Akdora for request/session UI | Contract execution reports and later guard/HTTP test source. | End-to-end requests and grant linking, confirmed chain-time and release-boundary records, and denial without content or keys. | **Open** |
| O4 | S4, S6–S8, S12 | E4 Ayset Mammadova and Bahattin Baran Serin, E5 Elif Naz Akdora and Enes Malik Çolak for history, E3 Hasan Samet Yurtbilir for the anchor interface | T1–T5, Python query oracles and ordered workload. Contract anchor and event-only UI evidence. | Actual Jena outputs, dataset isolation, encrypted receipt interoperability, first-byte correlation and the complete latency workload. | **Open** |
| O5 | S9, S10, S12 | E6 Hasan Samet Yurtbilir and Enes Malik Çolak, Bahattin Baran Serin for gateway export/attestation, Elif Naz Akdora for review UI | Reported contract tests and manual refund. Branch terms source. | Separate Research approval, actual export and eligible settlement with all ten case outcomes and retests. | **Open** |
| O6 | S1–S12 | E6 coordination Enes Malik Çolak and Elif Naz Akdora, with all module owners | Versioned source and runbooks, reproduced portable Mode A, approved module roster. | Final-candidate scope inventory, human review and a named second member's clean integrated replay. | **Open** |

## 3. Individual measurement protocols

Use the candidate header, case ledger and decision record in Section 4 for every protocol. Keep a compact evidence file at the granularity specified below. Link its path and digest instead of expanding the large datasets into document rows. Use the [Mode C preflight][runbook], [fixture specification][fixture-design] and existing [acceptance cases][cases] to decide which steps can run. A blocked stage stays visible in the execution record.

### O1 — Corpus validation and semantic mapping

1. Pin Design 1.1 and the input/negative manifests. Use ACC001–ACC050 with the correct authenticated patient bindings. Enumerate unique patient profiles, clinical resources by the four FHIR types, and Patient entries separately. The fixture inventory expects 250 per clinical type and 1,050 total entries including the 50 Patient entries.
2. For TC-IMP-001 and TC-IMP-003, compare each expected source label and resource identifier with its accepted version, mapped RDF version identifier and patient link. Keep a protected synthetic source-to-opaque-version crosswalk. Record the Java validation result, Jena SHACL outcome and case-specific shape/datatype controls. Count a resource once in the corpus and explain missing, duplicate, rejected or improperly mapped items.
3. For TC-IMP-002, exercise N01–N20 independently and compare **both** the reported rule and field to the negative manifest. Record rejected input, specific reason, and relevant pin, manifest and registration before/after observations. Separate rejection before writes from any recovery after an interrupted valid import. IR-04's interrupted-import risk is still source-inspected.
4. Reconcile accepted profiles and mapped clinical resources against the original 50 and 1,000 targets. Compare exact negative matches against 20 expected. Keep Python reference counts and branch Java test-source assertions in separate supporting fields. [Dataset manifest][dataset] · [Negative manifest][malformed] · [Gateway importer][importer] · [Java import tests][import-tests]

**Evidence rows.** `run_id, fixture_id, synthetic_patient_label, resource_type, source_id, version_ref, validation_outcome, SHACL_outcome, RDF_identifier_match, case_id, expected_rule_field, actual_rule_field, storage_effect, registration_effect, artifact_ref`.

**Execution summary.** Run ID **Pending** · accepted unique profiles out of 50 **Not measured** · mapped clinical resources out of 1,000 and per-type counts **Not measured** · exact negatives out of 20 **Not measured** · rejected-input side effects **Pending** · candidate decision **Open**.

### O2 — Encrypted storage and integrity

1. Pin the private Kubo topology and document genuine retrieval, manifest access, key service and deployed registry. Record mocks or fake storage as component-only evidence. For TC-STO-001, link each of the 1,000 accepted resources to its correctly registered version. Retrieve the exact encrypted envelope and compute its SHA-256. Confirm that the retrieved digest equals both the manifest digest and the confirmed registry digest, and that the registry owner matches the manifest owner, before record-key unwrap.
2. Record the authenticated AES-GCM decryption result and recovered-payload comparison. Use protected comparisons to verify fresh key and nonce for each version, including the separate repeat/correction control where specified. Expose only observations such as match, distinct, pass/fail and ordering. Exclude raw keys, wrapped keys, private CIDs and credentials from the shared record. Count one success per verified expected version.
3. For TC-STO-002, select the first ten eligible successfully registered versions with nonempty ciphertext bodies, sorted by patient ID, resource type and resource ID, per the pinned manifest. Retain an authorised baseline and restore it after each control. ST-X01–ST-X10 must fail the digest gate before unwrap/decryption. ST-X11–ST-X20 retain matching ciphertext and must fail authenticated decryption with the designated wrong-key control. Record the prescribed registry subcases separately. Missing eligible sources are blocked.
4. Confirm absence of clinical plaintext by inspecting chain calldata, events and routine application logs with the prescribed synthetic markers. Link authorised/denied manifest and key-service activity, correction evidence, and response/failure/privacy controls from the other O2 cases. Record counts of inspected surfaces and any findings. Distinguish a measured absence of plaintext from an uninspected surface. [Storage-negative manifest][storage-negative] · [Storage pipeline][storage] · [Contract and backend evidence][components]

**Evidence rows.** `version_ref, source_ref, Kubo_run_ref, retrieved_digest, manifest_digest, confirmed_registry_digest, registry_block, owner_match, comparison_before_unwrap, authenticated_decrypt_outcome, recovered_payload_match, key_fresh, nonce_fresh, fault_id, clinical_output_observed, inspection_artifact_ref`.

**Execution summary.** Run ID **Pending** · qualifying round trips out of 1,000 **Not measured** · specified faults rejected out of 20 **Not measured** · plaintext clinical findings by chain/log surface **Not measured** · candidate decision **Open**.

### O3 — Consent and access enforcement

1. Bind C01–C27 to TC-CON-001 through TC-CON-003 and the supporting auth, query, version, security and UI cases in Section 5. Keep the proposal minimum of at least 20 access-control cases and preserve the complete planned C01–C27 matrix. Attach C15a/C15b to C15 rather than increasing the primary count. For independent scenarios start from the prescribed clean state.
2. Record the role/session, recipient, patient, purpose, approved complete version list and requested subset. Compare the recomputed canonical full-list commitment with the confirmed grant and then evaluate membership. Keep the runtime ID crosswalk protected. Capture request/approval state, exact confirmed timestamps and grant expiry `T`. Use `T−1`, `T` and `T+1` where specified and distinguish chain time from fixture clinical time.
3. Observe initial consent and each required final decision. For C15a record expiry at final verification. For C15b capture the receipt-anchor execution block at expiry. For C19 correlate replay after confirmed revocation with the earlier successful call, and for C20 record prepared-response discard after confirmed revocation. Keep guard-only observations separate from actual release-boundary evidence. A qualifying denial withholds clinical content and keys. Record an absence of key/unwrap calls for denials before that boundary, and observe discard/no transmission for cases with prior authorised preparation.
4. Report each valid expected outcome and each specified denial. Denial conformance is `100 × denials withholding clinical results and keys / all specified denial cases`; use the case-specific expected checks too. Account for missing rows explicitly and withhold a final conformance claim with an incomplete denominator. Report valid cases separately and require the expected successes when dependencies are available. [Consent matrix][consent-cases] · [Guard source][guard] · [Later tests][guard-tests]

**Evidence rows.** `case_id, subvariant, reset_ref, caller_role, patient_ref, recipient_ref, purpose, full_scope_commitment, requested_scope_ref, confirmed_state, chain_block, chain_time_UTC, expiry_T, initial_decision, final_decision, record_key_activity, prepared_discard, first_protected_byte_observed, outcome, artifact_ref`.

**Execution summary.** Run ID **Pending** · primary cases executed out of 27 **Not measured** · C15a/C15b **Pending** · conforming specified denials and valid outcomes **Not measured** · candidate decision **Open**.

### O4 — Clinical accuracy, receipt reconciliation and latency

1. Run T1–T5 in Jena against QF01–QF10 using the pinned test clock, parameters and eligible versions. Compare the complete ordered rows with each oracle, including permitted fields, source/version provenance and dates. Compare authorised zero-row outputs with denied and unavailable controls. Observe the isolated temporary dataset's contents and disposal after success and failure, with the two-patient controls from the detailed cases. Count exact fixture matches out of ten and record any cross-patient or out-of-scope disclosure.
2. For each successful gateway release attempt in the evaluated run population, record the release ID and compute SHA-256 over the **exact encrypted receipt bytes**. Link the confirmed event, check the commitment and tuple, and trace final consent, anchor confirmation and first protected byte in order. Verify patient history using the agreed representation. Every successful attempt belongs in the denominator. Report reconciliation as `100 × successful attempts with matching confirmed commitment / all successful attempts`. An empty denominator or incomplete capture leaves reconciliation unestablished. Keep denied, unavailable and delivery-unconfirmed outcomes separate. The owners still need to record the authorised zero-row receipt oracle and interrupted-delivery handling. [Query fixtures][query-fixtures] · [Browser verifier][receipt-ui] · [Release and receipt checks][runbook]
3. Use the existing manifest `performanceWorkload` in ordinal order, PERF-001–PERF-100. Complete import and any separate warm-up first. Document the machine, dependencies, request mix, concurrency, cache policy and confirmation settings. Time each authorised local request at the client with a monotonic clock from submission to complete response, including required anchor confirmation. Record duration in seconds or convert all observations consistently to seconds before comparison.
4. For a valid set of 100 successful complete observations, sort ascending independently of dispatch order. The nearest rank is `ceil(0.95 × 100) = 95`, so p95 is the **95th observation in the sorted series** (one-based) and must be **≤ 3 seconds**. Keep failures, timeouts and incomplete requests in the run ledger, separately report their counts and reasons, and flag the incomplete run. It cannot establish the approved p95. Preserve each invalid or failed run and any full rerun as separate evidence. [Approved timing method](../acceptance-test-plan.md#11-performance-testing) · [Ordered workload manifest][dataset] · [Detailed timing case](../test-cases.md#tc-perf-001--measure-o4-nearest-rank-p95-on-the-integrated-release-path)

**Evidence rows.** Query/receipt ledger `fixture_or_request_id, template, bound_parameters_ref, expected_order, observed_order, provenance_match, projection_match, dataset_id, cleanup_outcome, outcome, release_id, encrypted_receipt_SHA256, confirmed_event_ref, anchor_time, first_byte_observation, artifact_ref`. Timing ledger `ordinal, workload_id, request_start_monotonic, response_end_monotonic, duration_s, terminal_outcome, receipt_ref, failure_or_timeout_reason`.

**Execution summary.** Run IDs **Pending** · exact fixtures out of ten and disclosure findings **Not measured** · receipt matches / successful attempts and percentage **Not measured** · completed / 100, failed, timed out and incomplete **Not measured** · qualifying p95 in seconds **Not measured** · candidate decision **Open**.

### O5 — Research export and settlement

1. Pin R01–R10 and the documented R04a/R04b and R09a/R09b subvariants under their parent IDs. The primary suite remains ten. Start with synthetic patient and researcher roles, the documented test fee `F = 10` valueless credits, and the case-specific funding and grant states. Record funded request ID, approved purpose, patient/recipient, expiry, immutable scope, approved fields and the separate Research grant. Compare the actual projection to the allowed fields and check exclusion of the direct-identifier marker.
2. Record the confirmed-chain state at initial and final eligibility checks, the receipt for the attempted export, the release ID, the response attempt, and the trusted gateway attestation required for settlement. Confirm eligibility independently of the anchor. Keep interrupted-delivery eligibility and transaction recovery pending until the owners agree the oracle. Record delivery as unconfirmed where the observed transport state warrants it.
3. Join each confirmed settlement event to request/grant/release references and capture escrow, initial and final patient and researcher balances in **test credits**. Compute `patient credit delta = final patient balance − initial patient balance` for each isolated case or retry start state. An eligible nominal release credits the agreed fee exactly once and has one matching event. Denied/unfunded controls transfer nothing to the patient. Record refusals/refunds separately from credit and retain event/balance snapshots for insufficient funds, wrong purpose/scope, missing attestation and untrusted caller controls.
4. For R04a and R04b use the existing eligible unsettled release and distinguish request expiry from grant expiry at their exact confirmed boundaries. For R09a and R09b preserve the original credit, test the same pair and repeated release respectively, and record zero additional credit/events on denial. R10 covers the same settled request with a different eligible release. Count qualifying primary matches out of ten and retain subvariant and unresolved interruption outcomes separately. [TC-RES-001 table and subvariants][research-cases] · [Research fixture definitions](../acceptance-test-fixtures.md#9-research-and-settlement-scenarios) · [Settlement contract][settlement]

**Evidence rows.** `case_id, subvariant, request_ref, terms_ref, Research_grant_ref, approved_versions_fields_ref, funding_and_escrow_state, release_id, receipt_event_ref, response_attempt_state, eligibility_basis, attester_role, settlement_tx_event, balances_before_after, patient_delta_credits, incremental_event_count, outcome, artifact_ref`.

**Execution summary.** Run ID **Pending** · qualifying primary matches out of ten **Not measured** · R04a/R04b and R09a/R09b records **Pending** · eligible fee/event reconciliation and denial deltas in credits **Not measured** · interrupted-delivery oracle **Pending** · candidate decision **Open**.

### O6 — Scope compliance and reproducibility

1. Freeze the candidate and the baseline used for the merged-feature inventory. Enumerate each merged feature and map it to A1–A5 and E1–E6, the applicable story and requirement, and the named owner/deputy. Count mapped features against all inventoried merged features. Compare fixtures, configuration, local deployment and demo instructions against synthetic data only, allowed integrations and valueless credits. Record findings for actual excluded integrations or real-money features after inspection.
2. Record setup and dependency versions, candidate/fixture SHAs, local service prerequisites and deploy instructions. Retain the human review record and outstanding dispositions. Use TC-REP-001 for inventory, ownership and scope inspection and TC-REP-002 for a named second member's clean local integrated replay.
3. Give the second member the pinned instructions and capture their actual commands, environment, nominal role workflows, representative refusal/failure paths and story/epic traceability. Record results, blocked steps, deviations and observation evidence with reviewer/date. The Mode A portable replay is independently reproduced evidence for fixture and evidence integrity. It does not close Mode C or TC-REP-002. [Scope and reproduction cases][repro-cases] · [Second-member runbook](../demo-script.md#second-member-reproduction)

**Evidence rows.** `feature_ref, candidate_commit, comparison_base, area_id, epic_id, story_requirements_ref, module_owner, deputy, synthetic_scope_observation, excluded_feature_finding, setup_and_dependency_ref, review_ref, second_operator_run_ref, outcome, artifact_ref`.

**Execution summary.** Run ID **Pending** · mapped merged features / all inventoried merged features **Not measured** · excluded integration/real-money findings **Not measured** · human review **Pending** · named second-member Mode C record **Pending** · candidate decision **Open**.

## 4. Measurement record templates

Copy the following fields for each final-candidate run. Use the per-objective schemas for bulk data and attach the file. Record only sanitised references in material shared with reviewers. Keep protected synthetic crosswalks and exact private receipt artifacts in the approved evidence location, with only safe IDs or digests in the register. [Execution status and evidence management](../acceptance-test-plan.md#14-test-execution-status-and-evidence-management)

| Candidate and environment form | Fillable value |
| --- | --- |
| Run ID, objective/cases, executor and execution date/time zone | Pending |
| Candidate SHA(s), branch/build revision, contract/ABI revision and fixture revision/digests | Pending |
| Machine, OS, dependency versions, topology, runtime settings and mock/fake use | Pending |
| Chain/deployment and role refs, confirmed clock and any test time controls | Pending |
| Command/procedure, preflight outcomes, corpus or workload ref and applicable oracles | Pending |
| Evidence location, execution scope and protected/sanitised artifact handling | Pending |

| Case/subvariant or structured ledger ref | Expected outcome / unit | Observed outcome / unit | Execution status and exit code | Evidence path/link and SHA-256 where applicable | Defect, blocker or retest ref |
| --- | --- | --- | --- | --- | --- |
| Pending | Pending | Not measured | Pending | Pending | Pending |

Record **Passed**, **Failed**, **Blocked** or **Not Executed** per existing case conventions. Record exact reason for blocked or unexecuted rows, and the actual failed result for a failed row. For a manual check record why an exit code is inapplicable. Preserve the original run ID and evidence when linking a subsequent defect retest.

| Objective result form | Fillable value |
| --- | --- |
| Objective ID and linked candidate/run records | Pending |
| Target and unit, actual values, numerator/denominator and formula where applicable | Target from Section 2 · actual Not measured |
| Failed, blocked and unexecuted case summaries with original run and retest links | Pending |
| Evidence artifacts, paths/digests and result calculation | Pending |
| Reviewer, review date, disposition and remaining exceptions | Pending |
| Final objective decision and decision date | Open · Pending |

## 5. Objective-to-evidence reconciliation

The requirements and case IDs below are the exact protected RTM objective rows. Retain the case catalogue's recorded statuses. The right-hand columns identify supporting oracles/reports and who supplies the missing qualifying artifact. [RTM objective rows][rtm] · [Case catalogue][cases] · [Module ownership](../../README.md#modules-and-features)

| Objective | RTM requirements | Exact RTM planned cases | Fixtures and supporting evidence | Missing artifact and owner |
| --- | --- | --- | --- | --- |
| O1 | FR-01, FR-03, FR-04, FR-05, NFR-02, NFR-09, NFR-20 | TC-IMP-001, TC-IMP-002, TC-IMP-003 | [Corpus manifest][dataset], [N01–N20][malformed], [Issue #8][issue8], PR #16 import smoke and Jena test source. | Ayset supplies authenticated validation/RDF/SHACL, counts and provenance; Baran supplies ownership and no-write evidence. Elif captures browser import where applicable. |
| O2 | FR-05, FR-06, FR-07, FR-08, FR-09, FR-15, FR-26, NFR-01, NFR-02, NFR-04, NFR-05, NFR-06, NFR-10 | TC-STO-001, TC-STO-002, TC-STO-003, TC-VER-001, TC-ERR-001, TC-SEC-001 | [Corpus manifest][dataset], [storage negatives][storage-negative], registered-version smoke and [storage/Anvil report][components]. | Baran supplies real private-Kubo, freshness and 1,000 retrieval records plus fault/unwrap observations. Hasan supplies registry state and chain privacy evidence. Ayset supports input/version mapping. |
| O3 | FR-01, FR-02, FR-10, FR-11, FR-12, FR-13, FR-14, FR-15, FR-16, FR-17, FR-20, FR-26, NFR-02, NFR-03, NFR-04, NFR-05, NFR-07, NFR-11, NFR-15, NFR-16 | TC-AUTH-001, TC-AUTH-002, TC-CON-001, TC-CON-002, TC-CON-003, TC-QRY-002, TC-VER-001, TC-SEC-001, TC-SEC-002, TC-UI-001, TC-UI-002 | [C01–C27 and subvariants][consent-cases], P01/P02, [Foundry evidence][components], [guard tests][guard-tests] and [request tests][request-tests]. | Hasan supplies chain time, confirmation and caller records. Baran supplies authenticated API, guard and release observations. Elif supplies linked request/status and consent UI outcomes. |
| O4 | FR-01, FR-09, FR-12, FR-13, FR-16, FR-17, FR-18, FR-19, FR-20, FR-21, FR-26, FR-27, NFR-02, NFR-05, NFR-06, NFR-07, NFR-08, NFR-12, NFR-13, NFR-15, NFR-16 | TC-QRY-001, TC-QRY-002, TC-QRY-003, TC-AUD-001, TC-AUD-002, TC-ERR-001, TC-ERR-002, TC-ERR-003, TC-SEC-001, TC-SEC-002, TC-PERF-001, TC-UI-001, TC-UI-002 | [QF01–QF10][query-fixtures], [PERF-001–PERF-100][dataset], Python A1 and reported contract/UI components. | Ayset supplies actual Jena outputs and isolation traces with Baran. Baran and Hasan supply release, receipt bytes/event and timing instrumentation. Elif and Enes supply patient history and review/reconciliation. |
| O5 | FR-01, FR-09, FR-11, FR-12, FR-17, FR-20, FR-21, FR-22, FR-23, FR-24, FR-25, FR-26, FR-27, NFR-02, NFR-05, NFR-06, NFR-07, NFR-13, NFR-14, NFR-15, NFR-16, NFR-20 | TC-RES-001, TC-RES-002, TC-ERR-001, TC-ERR-002, TC-ERR-003, TC-SEC-001, TC-SEC-002, TC-UI-001, TC-UI-002 | [R01–R10 and subvariants][research-cases], [settlement report][components], PR #16 refund and branch terms test source. | Hasan supplies settlement outcomes, balances and events. Baran supplies approved scoped export and eligibility/attestation/retry evidence. Elif and Enes supply role workflow and reconciliation records. |
| O6 | NFR-17, NFR-18, NFR-19, NFR-20 | TC-REP-001, TC-REP-002 | [Scope and replay cases][repro-cases], [demo runbook][runbook], [Issue #8][issue8] and prior Mode A replay. | Enes and Elif coordinate the feature inventory, human review and named second-member replay. Module owners supply versioned setup/artifacts and the operator supplies the actual replay record. |

## 6. Workbench transfer register

The first three columns match the actual `objectiveResults` Workbench fields. Transfer after authorised review, replacing Pending with the qualifying result and its evidence link. A measured result below target can be reported as achieved actual evidence with its Not met decision. An unexecuted measurement stays pending. [Workbench field mapping](final-submission-checklist.md#4-delivery-and-evidence-fields)

| `objective` | `achieved` | `evidence` | Target reference | Measurement status | Candidate revision | Reviewer approval |
| --- | --- | --- | --- | --- | --- | --- |
| O1 | Pending | Pending | Section 2 O1 · 50 profiles, 1,000 resources, 20 exact rejections | Open · Not measured | Pending | Pending |
| O2 | Pending | Pending | Section 2 O2 · 1,000 round trips, 20 fault rejections, no inspected plaintext | Open · Not measured | Pending | Pending |
| O3 | Pending | Pending | Section 2 O3 · minimum 20 cases, complete planned matrix, specified denial and valid outcomes | Open · Not measured | Pending | Pending |
| O4 | Pending | Pending | Section 2 O4 · 10 exact results, isolation, 100% receipt match and p95 ≤ 3 s over 100 requests | Open · Not measured | Pending | Pending |
| O5 | Pending | Pending | Section 2 O5 · ten settlement outcomes, agreed fee exactly once, no payment for denied/unfunded | Open · Not measured | Pending | Pending |
| O6 | Pending | Pending | Section 2 O6 · complete epic trace, synthetic scope and second-member integrated reproduction | Open · Not measured | Pending | Pending |

## 7. Evaluation limitations

- **O1–O6 remain open.** No qualifying final-candidate measurement, human approval or independent integrated replay has been recorded. This task adds a measurement register and no new test execution. [Integration limitations][readiness] · [Story evidence boundary][stories]
- **Portable Mode A on 7 December.** All six documented checks exited 0. A1 reported 39 passes including 20 malformed and ten Python query outcomes. A2 verified 52 files. A3 verified 49 pinned blobs, 50 bundles, 1,000 reference-mapped clinical resources and 1,050 FHIR entries. A4 reported 18 passes with two matching generations, actual junction rejection, simulated probes and symbolic-link creation blocked by WinError 1314. A5 verified 47 requirements, 221 bidirectional links and 685 relationships, with protected mappings and statuses intact. A6 verified seven published files against `29d0c3461a17547eb8d9dcc503992a528a54e683`. These establish portable reference, fixture and evidence integrity only. [Mode A record](integration-readiness-assessment.md#independently-reproduced-mode-a-on-7-december) · [Historical evidence provenance][issue8]
- **Earlier execution and discrepancies.** PR #16 reported 62/62 gateway checks on `c9938a0780d728f0fec3919d9a22884103c09456`. Its two earlier-frontend 262/262 reruns leave **262/262 versus 245/262** unresolved. **101/116 versus 116/116** also remains unresolved. Later gateway C06–C21 guard and C22–C23 request API assertions and TC-SEC-002 decision/isolation assertions are source-inspected. They provide partial coverage and add no executed results to PR #16. [PR #16][pr16] · [Guard tests][guard-tests] · [Request tests][request-tests]
- **Findings affecting measurement.** High-severity open blockers are **IR-01** missing protected release path, **IR-02** missing frontend scope registration and confirmed grant/request linking, and **IR-03** receipt digest interoperability mismatch. Medium-severity **IR-04** interrupted-import retry/possible duplicate versions and **IR-05** delayed authentication across wallet changes remain source-inspected risks awaiting runtime reproduction. Record any qualifying retest with its own candidate and evidence. [Findings register](integration-readiness-assessment.md#3-integration-findings-register)

[proposal]: ../../proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.json
[targets]: ../acceptance-test-plan.md#7-acceptance-targets-o1o6
[rtm]: ../requirements-traceability-matrix.md#acceptance-objectives
[cases]: ../test-cases.md
[fixture-design]: ../acceptance-test-fixtures.md
[runbook]: ../demo-script.md
[report]: final-project-report-draft.md
[readiness]: integration-readiness-assessment.md
[checklist]: final-submission-checklist.md
[stories]: story-delivery-assessment.md
[dataset]: ../../acceptance/fixtures/manifest.json
[malformed]: ../../semantic/fixtures/invalid/manifest.json
[storage-negative]: ../../acceptance/fixtures/storage-negative-manifest.json
[consent-cases]: ../test-cases.md#consent-and-access-control
[query-fixtures]: ../../semantic/queries/fixtures/query-fixtures.json
[research-cases]: ../test-cases.md#tc-res-001--evaluate-the-ten-case-o5-settlement-suite
[repro-cases]: ../test-cases.md#reproducibility-and-scope
[issue8]: ../evidence/issue-8/README.md
[components]: ../contracts-test-report.md
[pr16]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/pull/16
[main]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/tree/5d81803bc5ccd4290c48c882d51fe1011e0c21f9
[gateway-early]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/tree/c9938a0780d728f0fec3919d9a22884103c09456
[gateway]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/tree/6a729498b3a2cc2a892d5f342f31c0c62278941c
[importer]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/6a729498b3a2cc2a892d5f342f31c0c62278941c/backend/src/main/java/com/careconsent/gateway/semantic/HealthRecordImporter.java#L97
[import-tests]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/6a729498b3a2cc2a892d5f342f31c0c62278941c/backend/src/test/java/com/careconsent/gateway/semantic/HealthRecordImporterTest.java#L110
[storage]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/5d81803bc5ccd4290c48c882d51fe1011e0c21f9/backend/src/main/java/com/careconsent/gateway/storage/StoragePipeline.java#L175
[guard]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/6a729498b3a2cc2a892d5f342f31c0c62278941c/backend/src/main/java/com/careconsent/gateway/access/ConsentGuard.java#L73
[guard-tests]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/6a729498b3a2cc2a892d5f342f31c0c62278941c/backend/src/test/java/com/careconsent/gateway/access/ConsentDecisionMatrixTest.java#L135
[request-tests]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/6a729498b3a2cc2a892d5f342f31c0c62278941c/backend/src/test/java/com/careconsent/gateway/access/AccessEndpointsTest.java#L233
[receipt-ui]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/aadb6d2a32310b17680b4eab77fafe0952dabf57/frontend/src/chain/receipts.ts#L12
[settlement]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/5d81803bc5ccd4290c48c882d51fe1011e0c21f9/contracts/src/ResearchSettlement.sol#L157
