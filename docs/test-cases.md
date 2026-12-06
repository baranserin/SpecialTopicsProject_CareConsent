# CareConsent Detailed Acceptance Test Cases

## 1. Purpose and Scope

This specification defines reproducible requirements-based tests for CareConsent Issue #8 using the approved proposal as the authority for scope and acceptance objectives. Test procedures cover the Patient, Clinician and Researcher workflows, gateway, semantic pipeline, private encrypted storage and local Solidity contracts. Apply the synthetic-only, private IPFS, local development chain and valueless test-credit constraints. Execute only against the isolated test environment. The specification covers expected behaviour at the planning baseline and records no new application execution. [Approved proposal](../proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.json) · [Acceptance test plan](acceptance-test-plan.md) · [Use cases](use-cases.md)

The source baseline is `docs/acceptance-planning` at `e49b7948b58d96565d5306d5f9f148df8bf674c8`. The candidate build and environment must be recorded separately at execution. No real health records, public-chain deployment, real money or live institutional integrations are used. [Repository overview](../README.md) · [System requirements](requirements.md)

## 2. Test Conventions and Status Definitions

- **Identifiers.** Case IDs are sequential within each category. Variant labels identify independent inputs or state transitions within a case. Record a distinct result for each attempted variant. A variant counts as an executed scenario only when its setup, actual result and execution evidence are retained.
- **Priorities.** P0 denotes release safety, privacy, integrity or a critical acceptance dependency. P1 denotes other mandatory acceptance behaviour. Priority does not waive an acceptance requirement.
- **Setup.** Record candidate SHA, dependency and fixture versions, synthetic account roles, contract addresses, request or release identifiers and required confirmed-chain times. Reset state between independent variants by using a fresh deployment or a harness snapshot. Use the agreed interfaces and approved test seams. API paths and error codes remain subject to the gateway contract.
- **Evidence.** Record executor and provenance, execution date/time zone, environment, commands or manual steps, expected and actual results, and exit code or reason it is inapplicable. Link attributable logs, assertions, sanitised request and response evidence, event references and timing data where relevant. Keep actual secrets, plaintext clinical test markers and raw CIDs out of routine evidence. Record matches by class or protected fingerprint. [Evidence requirements](acceptance-test-plan.md#14-test-execution-status-and-evidence-management)

| Status | Meaning |
| --- | --- |
| Not Executed | The case has no attributable execution for this candidate. |
| Blocked | A known prerequisite or unresolved oracle prevents meaningful evaluation at the stated level. Indicate the affected phase when a lower-level check remains runnable. |
| Passed | Actual execution met the expected result and is backed by retained evidence. |
| Failed | Actual execution deviated from at least one required outcome. |

## 3. Test Case Overview and Category Counts

The counts cover case specifications. The 27 O3 access-control scenarios and 10 O5 settlement scenarios are variants within those counts. No scenario is recorded as executed.

| Category | Scope | Case specifications |
| --- | --- | --- |
| TC-AUTH | Authentication and role control | 2 |
| TC-IMP | FHIR import, validation and mapping | 3 |
| TC-STO | Encryption and storage | 3 |
| TC-CON | Consent and access control | 3 |
| TC-QRY | Clinical queries | 3 |
| TC-AUD | Audit and receipt verification | 2 |
| TC-RES | Research and settlement | 2 |
| TC-VER | Record versioning | 1 |
| TC-ERR | Failure handling and recovery | 3 |
| TC-SEC | Security and privacy | 2 |
| TC-PERF | Performance | 1 |
| TC-UI | Usability and interfaces | 2 |
| TC-REP | Reproducibility and scope | 2 |

**Total case specifications.** 29.

## 4. Detailed Test Cases

### Authentication and role control

#### TC-AUTH-001 — Authenticate development accounts and invalidate changed sessions

- **Test type.** Positive, negative, security
- **Test level.** API and end-to-end
- **Priority.** P0
- **Related requirements.** FR-01, FR-02, NFR-02, NFR-03, NFR-04
- **Related user stories.** S3, S5, S9
- **Related use cases.** UC-01
- **Acceptance objectives.** O3
- **Preconditions.** The real gateway issues and verifies challenges and maps development accounts to roles.
- **Test data or fixtures.** Patient, Clinician, Researcher, unsupported account and second local chain context. Use a clean browser session per role.

**Execution steps**

1. Connect each account and request a fresh challenge. Inspect session, nonce, domain, chain, expiry and account binding.
2. Sign in the wallet and submit the signature. Attempt a role-appropriate and a cross-role operation.
3. In separate runs change account or chain, then try the protected operation with the old session. Repeat sign-in with the unsupported account.

**Expected results.** Each supported account receives only its verified role. Account or chain changes invalidate the previous session for protected operations. Reject unsupported roles and cross-role operations. Wallet private keys stay in the wallet.

- **Actual result.** Pending execution.
- **Execution status.** Blocked. Real gateway authentication and integrated role workspaces are unavailable.
- **Evidence reference.** Pending run record.

#### TC-AUTH-002 — Reject invalid, expired, replayed and mismatched challenges

- **Test type.** Negative, boundary, security
- **Test level.** API
- **Priority.** P0
- **Related requirements.** FR-01, FR-02, NFR-02, NFR-03
- **Related user stories.** S3, S5, S9
- **Related use cases.** UC-01
- **Acceptance objectives.** O3
- **Preconditions.** Gateway challenge expiry and binding are observable in isolated test sessions.
- **Test data or fixtures.** One correctly signed control and the variants below. Change one factor per run.

**Execution steps**

1. Sign and submit the control. Prepare one new challenge per variant except for deliberate replay.
2. Submit each variant through the agreed verification API and check session issuance.
3. Attempt a protected operation with any returned session and inspect the sanitised decision record.

**Expected results.** The control authenticates once. Each rejection variant leaves no usable authenticated session and exposes no protected fields.

| Variant | Input | Expected |
| --- | --- | --- |
| A01 | Valid signature over current challenge | Role-bound session |
| A02 | Alter signature bytes | Invalid signature rejected |
| A03 | Submit after challenge expiry | Expired challenge rejected |
| A04 | Resubmit previously accepted signed challenge | Consumed nonce rejected |
| A05 | Sign with a different relying domain | Domain mismatch rejected |
| A06 | Sign with a different chain identifier | Chain mismatch rejected |
| A07 | Another account signs original account's challenge | Signer/account mismatch rejected |
| A08 | Submit through a different session | Session binding mismatch rejected |

- **Actual result.** Pending execution.
- **Execution status.** Blocked. Real gateway challenge verification is unavailable.
- **Evidence reference.** Pending run record.

### FHIR import, validation and mapping

#### TC-IMP-001 — Import and map the full O1 valid dataset

- **Test type.** Positive, functional, integration
- **Test level.** Integration and acceptance
- **Priority.** P1
- **Related requirements.** FR-03, FR-04, FR-05, NFR-09, NFR-20
- **Related user stories.** S1
- **Related use cases.** UC-02
- **Acceptance objectives.** O1
- **Preconditions.** Use the committed [dataset manifest](../acceptance/fixtures/manifest.json) for the expected owners and source IDs. Enable integrated FHIR mapping and Jena SHACL.
- **Test data or fixtures.** The committed dataset has 50 synthetic Patient bundles with 1,000 clinical resources and 1,050 total FHIR entries. It covers Condition, MedicationStatement, AllergyIntolerance and Observation. Existing P01–P03 are smoke inputs.

**Execution steps**

1. Start with empty import and registry state. Authenticate as the owning Patient for each submission.
2. Import all manifest entries and record the accepted profile and resource identifiers by owner and type.
3. Inspect mapped RDF and SHACL reports. Resolve each ACC resource's relative Patient reference to the Patient entry with its `urn:fixture` full URL. Join source IDs, subject, provenance and version identifiers to the manifest and count distinct accepted resources. Inspect the RDF datatype of both whole and fractional Observation quantities and compare the populated quantity inventory to the source FHIR.

**Expected results.** Exactly 50 listed profiles and all 1,000 valid resources are accepted and mapped. Each accepted resource has the expected owner, traceable source and version provenance, an opaque version IRI and a conforming graph. Each relative reference resolves to the expected Patient. All populated mapped Observation quantities use `xsd:decimal`.

- **Actual result.** The pinned fixture audit validated 50 bundles and reference-mapped 1,000 clinical resources. The 6 December current Python reference check repeated these counts and verified 200 populated quantities as `xsd:decimal` in both Turtle and JSON-LD. Integrated import, reference resolution and engine validation await execution. [Current Python reference](acceptance-test-fixtures.md#current-python-reference-on-6-december-2026)
- **Execution status.** Blocked. The committed full-scale inputs are verified. The integrated FHIR/Jena import path is unavailable.
- **Evidence reference.** [1 December permanent dataset verification](evidence/issue-8/permanent-dataset-2026-12-01.txt) · [2 December portable verification transcript](evidence/issue-8/rtm-validation-2026-12-02.txt). Integrated run record pending.

#### TC-IMP-002 — Reject all 20 malformed FHIR inputs before storage registration

- **Test type.** Negative, data validation
- **Test level.** Component and integration
- **Priority.** P0
- **Related requirements.** FR-03, FR-04, NFR-09
- **Related user stories.** S1
- **Related use cases.** UC-02
- **Acceptance objectives.** O1
- **Preconditions.** Use the versioned manifest. For integration, instrument validation, pinning and registry calls and use the fixture reference date for N18.
- **Test data or fixtures.** `semantic/fixtures/invalid/manifest.json` and the files below. The reference phase uses `semantic/tools/check.py` and `semref.py`.

**Execution steps**

1. For reference reproduction, run the documented runner and extract the 20 per-fixture outcomes separately from the count check.
2. For acceptance, submit each file independently via the real import at clean state and record rule, field and rejection.
3. Inspect pin and registry calls and compare each outcome with the manifest.

**Expected results.** Each file is rejected with the exact manifest rule and field. Rejected input triggers no pin or registration. Python results apply to component verification only.

| Fixture | Expected rule | Expected field |
| --- | --- | --- |
| N01.json | R02 | Condition.subject |
| N02.json | R02 | MedicationStatement.subject |
| N03.json | R02 | AllergyIntolerance.patient |
| N04.json | R02 | Observation.subject |
| N05.json | R03 | Condition.subject |
| N06.json | R01 | Encounter |
| N07.json | R01 | MedicationRequest |
| N08.json | R10 | Observation.valueQuantity.value |
| N09.json | R08 | MedicationStatement.effectivePeriod |
| N10.json | R09 | MedicationStatement.effectivePeriod.start |
| N11.json | R06 | Condition.onsetDateTime |
| N12.json | R07 | Condition.clinicalStatus.coding.code |
| N13.json | R07 | MedicationStatement.status |
| N14.json | R11 | MedicationStatement.medicationCodeableConcept.coding.code |
| N15.json | R09 | Observation.effectiveDateTime |
| N16.json | R13 | Observation.valueQuantity.unit |
| N17.json | R09 | AllergyIntolerance.clinicalStatus.coding.code |
| N18.json | R12 | Patient.birthDate |
| N19.json | R05 | Condition.modifierExtension |
| N20.json | R04 | Condition.id |

- **Actual result.** Python reference verification matched all 20 expected malformed rule/field pairs. The 1 December generator review recorded them in its 39-check reference run. The 2 December portable audit also checked all 20 pairs. The 2 December final cross-check at HEAD d6cab0a reported a separate successful 39-check semantic rerun. Integrated rejection before pinning and registration awaits execution.
- **Execution status.** Blocked for integrated rejection-before-pinning-and-registration verification. The Python reference phase was executed successfully.
- **Evidence reference.** [1 December generator review](evidence/issue-8/generator-review-2026-12-01.txt) · [2 December portable verification transcript](evidence/issue-8/rtm-validation-2026-12-02.txt). Integrated run record pending.

#### TC-IMP-003 — Enforce import ownership and RDF-engine SHACL validation

- **Test type.** Negative, security, integration
- **Test level.** API and integration
- **Priority.** P0
- **Related requirements.** FR-01, FR-03, FR-04, FR-05, NFR-02, NFR-09
- **Related user stories.** S1
- **Related use cases.** UC-02
- **Acceptance objectives.** O1
- **Preconditions.** Provide integrated import, Jena SHACL and a test seam at mapped graph input before storage.
- **Test data or fixtures.** `p01.fhir.json`, `p02.fhir.json`, `p01.ttl`, `careconsent-shapes.ttl`, project terminology, a whole-valued Observation and two independent temporary graph mutations. Remove the sole `cc:subject` from one `HealthRecordVersion` in the first. Replace an Observation's `cc:valueQuantity` datatype with `xsd:integer` while keeping its whole numeric value and all other triples in the second.

**Execution steps**

1. Submit P02 data in a Patient P01 session and record rejection and storage activity.
2. Run an unmodified mapped record as its correct owner through Jena SHACL as the conforming control.
3. Repeat with each graph mutation independently just before Jena SHACL, keeping FHIR input unchanged. Record the engine report and observe the calls to encryption, manifest insertion, pinning and registration.

**Expected results.** Foreign-owner import is denied. The control conforms. The missing subject reports a `VersionShape` violation on `cc:subject`. The changed datatype reports a datatype violation on `cc:valueQuantity`. Both variants are rejected before encryption, manifest insertion, pinning or registration. Capture the actual engine decisions independently of the Python reference.

- **Actual result.** Pending execution.
- **Execution status.** Blocked. Integrated FHIR/Jena import and the controlled pre-storage graph seam are unavailable.
- **Evidence reference.** Pending run record.

### Encryption and storage

#### TC-STO-001 — Complete 1,000 encrypted round trips with digest-before-decryption

- **Test type.** Positive, security, integration
- **Test level.** Integration and acceptance
- **Priority.** P0
- **Related requirements.** FR-06, FR-07, FR-08, FR-09, NFR-01, NFR-04, NFR-05, NFR-06, NFR-10
- **Related user stories.** S2
- **Related use cases.** UC-03
- **Acceptance objectives.** O2
- **Preconditions.** Use the committed [dataset manifest](../acceptance/fixtures/manifest.json), private Kubo, the key service and a deployed registry. Provide sanitised tracing of encrypt, pin, verify, unwrap and decrypt.
- **Test data or fixtures.** 1,000 valid manifest resources. Define a repeat pair with identical accepted payload and two distinct version IDs to isolate fresh key and nonce behaviour.

**Execution steps**

1. Store each accepted version and have the owning patient sign its on-chain registration. Record the opaque ID, confirmed registry owner and digest, and verify CID association in the protected off-chain manifest.
2. For each of the 1,000 covered record versions, retrieve the encrypted envelope and independently compute SHA-256 over the exact bytes retrieved. Verify that the computed digest matches both the manifest digest and the confirmed registry digest, and that the registered owner matches the manifest owner. Complete all three checks before unwrapping the record key and performing authenticated payload decryption.
3. Compare recovered payload with accepted input. Inspect that the private object is ciphertext and use protected comparisons for key and nonce uniqueness.

**Expected results.** All 1,000 covered versions round-trip. For every version, the SHA-256 digest of the exact retrieved encrypted envelope matches both the manifest digest and the confirmed registry digest, and the registered owner matches the manifest owner. All three checks pass before record-key unwrap and authenticated payload decryption. AES-256-GCM uses a fresh key and nonce per version. Ciphertext remains on private IPFS and the CID is retained in the protected off-chain manifest. Complete TC-STO-002 and TC-SEC-001 for the remaining O2 evidence.

- **Actual result.** Pending execution.
- **Execution status.** Blocked. The 1,000 source resources are available and verified. Storage, key handling and the registry adapter have component evidence. Acceptance still needs a candidate run of the full workload through actual private Kubo and the registry.
- **Evidence reference.** [1 December permanent dataset verification](evidence/issue-8/permanent-dataset-2026-12-01.txt) · [2 December portable verification transcript](evidence/issue-8/rtm-validation-2026-12-02.txt). Integrated run record pending.

#### TC-STO-002 — Reject the 20 O2 tampered-envelope or wrong-key inputs

- **Test type.** Negative, security
- **Test level.** Integration and acceptance
- **Priority.** P0
- **Related requirements.** FR-08, FR-09, FR-26, NFR-01, NFR-04, NFR-10
- **Related user stories.** S2, S12
- **Related use cases.** UC-03, UC-15
- **Acceptance objectives.** O2
- **Preconditions.** Select ten pinned valid versions with non-empty ciphertext bodies. Record digests and provide controlled retrieval, key-service and registry fault injection with observable unwrap and decrypt calls.
- **Test data or fixtures.** The committed [storage-negative manifest](../acceptance/fixtures/storage-negative-manifest.json) defines ST-X01–ST-X20. Bind each definition to the required runtime version and retain per-scenario setup evidence. The FHIR negative set is separate.

**Execution steps**

1. Verify a successful control for each version. Substitute the changed envelope at retrieval for ST-X01–ST-X10, keeping registry digest unchanged.
2. Restore each envelope. Substitute the designated incorrect key after a successful digest gate for ST-X11–ST-X20.
3. For each variant, inspect gate, decrypt call, response and receipt and settlement side effects. Restore injected values.
4. With the envelope and manifest held at the successful control, run the additional registry subcases below independently and restore the matching control between them.

| Planned registry subcase | Isolated condition | Expected observation |
| --- | --- | --- |
| Incorrect registered digest | Keep the confirmed owner correct and provide a confirmed digest different from the exact envelope digest. | Integrity rejection at registry digest verification. |
| Incorrect registered owner | Keep the confirmed digest correct and provide a confirmed owner different from the manifest owner. | Integrity rejection at registry owner verification. |
| Blockchain unavailable | Make the blockchain connection unavailable during the registry lookup, after the successful manifest digest check. | Unavailable outcome before key unwrap or decryption. |

For each registry subcase, observe zero unwrap and decrypt calls, no clinical output or key disclosure, and no release receipt or settlement. These checks are additional to the 20 storage-negative manifest cases.

**Expected results.** Reject all 20 variants. A modified envelope fails before authenticated decryption. An incorrect key with the original envelope fails authenticated decryption without partial plaintext or key. No clinical response or eligible settlement is produced.

- **Actual result.** Pending execution.
- **Execution status.** Blocked. The 20 scenario definitions are available and verified. Acceptance still needs live retrieval and controlled registry, retrieval and key-service faults against a successfully registered runtime baseline.
- **Evidence reference.** [1 December permanent dataset verification](evidence/issue-8/permanent-dataset-2026-12-01.txt) · [2 December portable verification transcript](evidence/issue-8/rtm-validation-2026-12-02.txt). Live fault run record pending.

#### TC-STO-003 — Restrict manifest and key-service access

- **Test type.** Negative, security
- **Test level.** API and integration
- **Priority.** P0
- **Related requirements.** FR-07, FR-09, FR-26, NFR-02, NFR-04, NFR-05, NFR-06
- **Related user stories.** S2, S12
- **Related use cases.** UC-03, UC-15
- **Acceptance objectives.** O2
- **Preconditions.** Enable isolated gateway, private Kubo and key service with sanitised dependency-call tracing.
- **Test data or fixtures.** One registered version, authorised clinician and alternate unauthorised account.

**Execution steps**

1. Read through the supported gateway operation with an authorised grant and observe the digest gate.
2. Repeat as the alternate account using the same opaque version ID. Check whether that identity can access the manifest or key-service boundary.
3. Repeat the authorised request with key unwrap failing. Inspect response and dependency observations.

**Expected results.** Authorised access releases only the permitted projection. The unauthorised caller cannot obtain a CID, key or manifest, or trigger decryption. Key unwrap failure differs from a valid empty result and releases no clinical content.

- **Actual result.** Pending execution.
- **Execution status.** Blocked. Integrated manifest and key-service paths are unavailable.
- **Evidence reference.** Pending run record.

### Consent and access control

#### TC-CON-001 — Exercise treatment request, patient decision and visible grant states

- **Test type.** Positive, negative, usability
- **Test level.** API and end-to-end
- **Priority.** P0
- **Related requirements.** FR-10, FR-11, FR-12, FR-13, FR-14, NFR-02, NFR-11, NFR-16
- **Related user stories.** S3, S4, S5
- **Related use cases.** UC-04, UC-05, UC-06, UC-07
- **Acceptance objectives.** O3
- **Preconditions.** Real patient and clinician workflows and a controllable Anvil confirmation boundary are available.
- **Test data or fixtures.** Patient P01, Clinician A, P01/ms04, P01/ms05 and unrequested P01/a01. Reset the grant/request baseline for each row.

**Execution steps**

1. Submit the listed request or restore the clean pending-request snapshot.
2. Apply the row's patient decision or chain transition and correlate the UI with the request and grant state.
3. Inspect status API payloads and attempt the corresponding gateway release where specified.

**Expected results.** Match every row. For Pending, Refused and expired states, release attempts disclose neither clinical data nor a decryption key. For C04 verify the signed commitment uses the final immutable list.

| O3 scenario | Action | Expected |
| --- | --- | --- |
| C01 | Submit P01 treatment request for P01/ms04 and P01/ms05 | Pending. Status response and UI contain no clinical fields; a direct release attempt is denied. |
| C02 | Patient P01 refuses that pending request | Refused. No grant becomes active; direct release is denied. |
| C03 | Patient signs approval but holds the transaction unconfirmed | Pending confirmation. No active grant or release before confirmation. |
| C04 | Patient removes P01/ms05, selects the planned 30-day option, and confirms the grant | Active for P01/ms04 only. Recipient, Treatment purpose and expiry agree with the signed review. Adding unrequested P01/a01 requires a new request. |
| C05 | Let the confirmed grant expire. Open the status, then attempt release directly through the gateway API. | The status is Expired and exposes no protected health fields. The direct release is denied and discloses neither clinical content nor a decryption key. |

- **Actual result.** Pending execution.
- **Execution status.** Blocked. Real treatment request, gateway and clinician workspace are unavailable.
- **Evidence reference.** Pending run record.

#### TC-CON-002 — Enforce the direct-access decision matrix and exact expiry

- **Test type.** Positive, negative, boundary, security
- **Test level.** API and integration
- **Priority.** P0
- **Related requirements.** FR-01, FR-11, FR-12, FR-13, FR-17, FR-20, NFR-02, NFR-07, NFR-11
- **Related user stories.** S3, S4, S5, S12
- **Related use cases.** UC-05, UC-06, UC-07, UC-08, UC-15
- **Acceptance objectives.** O3
- **Preconditions.** Configure the real gateway and contract adapter with chain-time control, a pause before final verification, and sanitised dependency tracing. Restore a clean grant snapshot between rows unless a row defines its own sequence.
- **Test data or fixtures.** Patients P01/P02, Clinicians A/B and a Researcher. Baseline is a confirmed Treatment grant by P01 to A for P01/ms04 and P01/ms05 with expiry T. Use a known answer and independent requests for cache/replay comparison.

**Execution steps**

1. Establish the baseline confirmed grant and validate the two-version manifest. Use the agreed direct API for gateway requests, independent of browser controls.
2. Apply each row's single change or controlled transition. At time boundaries record the confirmed block time used by the decision; verify later transmission still requires all release gates.
3. Observe request and grant state, scope decision order, decrypt or key-service activity, confirmation and response. For C20 verify the prepared response never crosses the transmission boundary.

**Expected results.** Match the per-row outcome. The gateway recomputes the commitment over the complete canonical immutable grant list before checking membership of every requested version. Every denial discloses neither clinical content nor decryption keys. Pre-decryption denials make no decrypt/key-material request; C20 permits earlier preparation but blocks release.

| O3 scenario | Action | Expected |
| --- | --- | --- |
| C06 | Matching Treatment grant, request both granted versions | Permit exactly the scoped response. |
| C07 | Same grant, request only P01/ms04 | Permit the subset. Verify commitment against both granted versions first. |
| C08 | Omit the grant or use an unknown grant ID | Deny for missing grant. |
| C09 | Clinician B uses Clinician A's valid grant | Deny for recipient mismatch. |
| C10 | Clinician A requests Research with a Treatment grant | Deny cross-purpose use. |
| C11 | Change target patient to P02 while retaining P01 selection and grant | Deny patient mismatch. |
| C12 | Replace requested P01/ms04 with unselected P01/a01 | Deny ungranted version. |
| C13 | Supply a mismatched scope commitment to the contract adapter permission check | Adapter/contract rejects the mismatch and gateway releases nothing. |
| C14 | Replace one version in the retrieved immutable manifest while keeping the original on-chain commitment | Deny failed recomputation before membership or decryption. |
| C15 | Evaluate initial consent for an otherwise valid request at confirmed time T−1 second. | Initial consent passes at T−1 while the grant is valid. Transmission still requires valid consent at the final check and a receipt anchor accepted under a valid grant and confirmed before transmission. |
| C16 | Evaluate at confirmed time exactly T | Deny at the expiry boundary. |
| C17 | Evaluate at T+1 second | Deny expired grant. |
| C18 | After owner revocation confirms, submit a new request under that grant | Deny before decryption; the status is Revoked. |
| C19 | Replay the identical previously successful API request after confirmed revocation | Deny the replay; no cached clinical response or key. |
| C20 | Pause after preparation but before final consent verification, confirm revocation, then resume | Final verification rejects. Prepared content is discarded and no clinical bytes are sent. |
| C21 | Append P02/ms01 to an otherwise authorised P01 selection | Deny mixed-patient scope and disclose neither patient's data. |
| C22 | Call directly without an authenticated session | Reject before access to protected data. |
| C23 | Call the clinical query directly using a Researcher session | Reject the unauthorised role even with copied patient/grant identifiers. |

**C15 subvariants.** Record these results under C15. The O3 primary scenario count remains 27.

| Subvariant | Controlled transition | Expected |
| --- | --- | --- |
| C15a | Allow initial consent at T−1 and pause a prepared response before final verification. Advance confirmed chain time to exactly T and resume the final check. | Initial consent passes at T−1. Final verification denies release at T. Discard the prepared content and disclose neither clinical bytes nor a decryption key. |
| C15b | Allow initial consent and final verification before T. Hold the receipt-anchoring transaction until its execution block timestamp is exactly T. | The anchoring operation rejects the expired grant and produces no confirmed receipt commitment for this attempt. No clinical bytes or decryption key are transmitted. |

- **Actual result.** Pending execution.
- **Execution status.** Blocked. Real gateway authorisation, confirmed chain harness and controlled final-check pause are unavailable.
- **Evidence reference.** Pending run record.

#### TC-CON-003 — Verify contract caller restrictions independently of the UI

- **Test type.** Positive, negative, security
- **Test level.** Contract
- **Priority.** P0
- **Related requirements.** FR-12, FR-13, FR-20, NFR-02, NFR-11
- **Related user stories.** S3, S4
- **Related use cases.** UC-05, UC-06
- **Acceptance objectives.** O3
- **Preconditions.** Deploy the consent contract in a clean local test chain. Initialise an active P01 Treatment grant and designated gateway signer.
- **Test data or fixtures.** Local Patient owner, non-owner, non-allowlisted account and allowlisted gateway. Reuse ConsentManager caller tests.

**Execution steps**

1. Restore contract state for each row and execute the listed transaction using the specified caller.
2. Record revert or confirmed event, grant state and release-state changes.
3. Inspect the test result for absence of clinical data or key material and reconcile the before/after state.

**Expected results.** Match the caller outcomes below. A rejected call leaves the relevant grant or release state unchanged and produces no clinical content or decryption key.

| O3 scenario | Action | Expected |
| --- | --- | --- |
| C24 | Clinician B calls revokeGrant for Patient P01's grant | Caller rejected. Grant remains unchanged. |
| C25 | Non-allowlisted account calls recordRelease with an otherwise valid tuple | Caller rejected. No release event or commitment. |
| C26 | Previously authorised gateway calls recordRelease after its allowlisting is revoked | Caller rejected. No release event or commitment. |
| C27 | Patient owner calls revokeGrant before expiry and gateway then tries to recordRelease | Owner revocation succeeds once; the subsequent contract release is rejected and no new release event appears. |

- **Actual result.** Pending execution.
- **Execution status.** Blocked. Foundry is unavailable in the current terminal for the contract run.
- **Evidence reference.** Pending run record.

### Clinical queries

#### TC-QRY-001 — Compare all ten labelled clinical query fixtures with Jena results

- **Test type.** Positive, boundary, isolation
- **Test level.** Integration and acceptance
- **Priority.** P0
- **Related requirements.** FR-12, FR-16, FR-17, FR-18, FR-19, FR-27, NFR-07, NFR-12, NFR-16
- **Related user stories.** S6, S7
- **Related use cases.** UC-08, UC-09
- **Acceptance objectives.** O4
- **Preconditions.** Load the approved fixture and terminology revisions into an isolated deployment. Make the Jena query runner and authorised gateway path observable. Use the approved template projection and record its revision.
- **Test data or fixtures.** `semantic/queries/fixtures/query-fixtures.json`. Use the fixed S6 evaluation time `2026-12-01T00:00:00Z` and interval `[2025-12-01T00:00:00Z, 2026-12-01T00:00:00Z)`. These are fixture timestamps independent of the current system clock.

**Execution steps**

1. For each QF row, issue a confirmed Treatment grant for its patient and exact scope. Interpret `all` as all versions belonging to that patient in the integrated grant. Keep the other patient's fixture present to test isolation.
2. Run the named `.rq` template using Jena with the fixture's bound parameters. Run QF04 through the controlled template boundary to test its shorter interval. Include the authorised gateway path and correlate its response where applicable.
3. Compare exact ordered source version labels and the permitted field set. Verify T1 source dates and versions, optional-field handling in QF09 and retained recorded units in QF10. Record authorised empty results distinctly.

**Expected results.** Match all ten rows in source order without another patient's data or an out-of-scope version. In QF01, include ongoing use and P01/ms02 ending at the window start. Exclude P01/ms03 ending one second earlier, P01/ms07 starting exactly at the window end, P01/ms01 non-antibiotic, P01/ms06 entered-in-error, P01/ms10 intended-only and P02/ms01. Exclude prescription-only input under TC-IMP-002 (N07.json), which cannot establish use. Confirm QF02's explicit scope and distinguish QF03, QF06 and QF08 from denial. Preserve open production-semantic decisions in Section 7.

| Fixture | Template | Patient | Window UTC | Grant scope | Exact ordered expected labels |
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

- **Actual result.** Pending execution.
- **Execution status.** Blocked. Integrated Jena and gateway execution is unavailable. Fixture expectations are defined; final general query semantics and zero-row anchoring remain open.
- **Evidence reference.** Pending run record.

#### TC-QRY-002 — Reject unsupported query inputs and distinguish result classes

- **Test type.** Negative, API, security
- **Test level.** API and integration
- **Priority.** P0
- **Related requirements.** FR-12, FR-16, FR-17, FR-26, FR-27, NFR-02, NFR-07, NFR-16
- **Related user stories.** S6, S7, S12
- **Related use cases.** UC-08, UC-09, UC-15
- **Acceptance objectives.** O3, O4
- **Preconditions.** Use the agreed typed query interface with local-only instrumentation of Jena, gateway responses and connection attempts.
- **Test data or fixtures.** QF01 as a positive control, QF03 as the empty control and the variants below. Use harmless synthetic text for unsupported SPARQL inputs.

**Execution steps**

1. Establish a successful T1 control with valid bound parameters. Reset scope and dependencies between variants.
2. Submit each variant directly to the approved API and capture decision, response and engine/dependency counters.
3. Inspect whether data processing was invoked and compare every response with the expected class without inventing fixed status codes.

**Expected results.** Invalid inputs do not execute unsupported SPARQL. Denied, unavailable and authorised empty results are distinct, with no unauthorised or partial clinical output. Leave receipt treatment for authorised empty results to the unresolved oracle.

| Variant | Action | Expected |
| --- | --- | --- |
| Q01 | Unsupported template identifier | Reject before query execution |
| Q02 | Supply arbitrary SPARQL query text instead of a supported identifier/parameters | Reject raw query input before execution |
| Q03 | Supply SPARQL update as input | Reject update; no graph modification |
| Q04 | Supply a federated SERVICE operation as input | Reject federation; no outgoing federated query |
| Q05 | Omit a required patient or date parameter, or submit a malformed UTC date | Reject invalid parameters before template execution |
| Q06 | Use syntactically valid patient and template inputs with an invalid grant | Denied; no clinical projection |
| Q07 | Use a valid grant and make required backing objects or storage unavailable | Unavailable; no clinical projection |
| Q08 | Use valid QF03 input with all dependencies available | Authorised empty result |

- **Actual result.** Pending execution.
- **Execution status.** Blocked. The actual query API and integrated semantic execution are unavailable.
- **Evidence reference.** Pending run record.

#### TC-QRY-003 — Enforce permitted projection and close temporary datasets

- **Test type.** Positive, negative, isolation
- **Test level.** Integration and security
- **Priority.** P0
- **Related requirements.** FR-16, FR-17, FR-19, FR-26, NFR-07, NFR-12
- **Related user stories.** S6, S7, S12
- **Related use cases.** UC-08, UC-09, UC-15
- **Acceptance objectives.** O4
- **Preconditions.** Instrument actual Jena dataset creation, close and discard and provide one controlled failure after dataset creation.
- **Test data or fixtures.** QF02 and QF09 with excluded versions, synthetic extra fields and a separate concurrent request for another patient.

**Execution steps**

1. Run authorised queries and inspect that only permitted versions enter their temporary datasets and only allowlisted fields leave the gateway.
2. Run two isolated requests with different scopes and compare parsed outputs for cross-request markers. Repeat one request with a controlled failure after dataset creation.
3. Inspect lifecycle records after each success and failure and make a new request to detect retained data.

**Expected results.** Scope, patient and projection are enforced. Each created temporary dataset is closed and discarded in every outcome. Failure yields no partial clinical result; subsequent requests cannot observe residual data.

- **Actual result.** Pending execution.
- **Execution status.** Blocked. Integrated Jena and controllable lifecycle instrumentation are unavailable.
- **Evidence reference.** Pending run record.

### Audit and receipt verification

#### TC-AUD-001 — Anchor every clinical release before transmission and reconcile exact ciphertext digests

- **Test type.** Positive, negative, audit
- **Test level.** Integration and acceptance
- **Priority.** P0
- **Related requirements.** FR-20, FR-21, FR-26, NFR-05, NFR-06, NFR-13
- **Related user stories.** S4, S8, S12
- **Related use cases.** UC-06, UC-10, UC-13, UC-15
- **Acceptance objectives.** O4
- **Preconditions.** Real gateway, local chain and release-boundary instrumentation. Record expected confirmed events for the entire successful integrated gateway release population in the run.
- **Test data or fixtures.** Authorised clinical results for two different local recipients, one held confirmation and one rejected anchoring transaction. Use exact encrypted receipt bytes as controlled evidence inputs.

**Execution steps**

1. Observe final consent verification, submission and confirmation of the receipt anchor, and first clinical byte for each eligible request.
2. Hold confirmation and then release it for the successful control. Run a rejected-anchor variant independently.
3. For each successful attempt, hash the exact encrypted receipt bytes with SHA-256 and join the release ID to its confirmed event. Compare commitment, recipient, purpose, linked versions and time using authorised evidence.

**Expected results.** Clinical bytes begin only after a successful final check and confirmed commitment. No clinical byte is sent while confirmation is missing or rejected; no settlement follows failed release. All successful attempts in the denominator have a matching confirmed event. An anchor records an attempt and does not establish delivery, human viewing or onward sharing.

- **Actual result.** Pending execution.
- **Execution status.** Blocked. Integrated gateway receipt anchoring and encrypted receipt access for controlled comparison are unavailable.
- **Evidence reference.** Pending run record.

#### TC-AUD-002 — Verify patient history, delivery uncertainty and browser receipt compatibility

- **Test type.** Positive, negative, security, compatibility
- **Test level.** API, integration and end-to-end
- **Priority.** P0
- **Related requirements.** FR-01, FR-20, FR-21, FR-27, NFR-02, NFR-05, NFR-06, NFR-13, NFR-16
- **Related user stories.** S8, S12
- **Related use cases.** UC-10, UC-15
- **Acceptance objectives.** O4
- **Preconditions.** Provide authorised patient history, receipt/event controls and a transport interruption seam. Keep fixture receipt bytes in the protected harness.
- **Test data or fixtures.** Synthetic receipt and confirmed event, tampered and absent variants, two patient accounts and frontend `receiptDigest` mock.

**Execution steps**

1. Use an exact encrypted-byte match as the contract oracle. Observe history state and response fields for each listed scenario.
2. For H07 interrupt after first transmission and retain confirmed event and gateway coordinates. Record the later status without assuming zero received bytes.
3. For H08 compute SHA-256 of exact encrypted bytes and the mock SHA-256 of UTF-8 canonical JSON (`versionIds`, `releasedAt`, `outcome` in order). Compare both with the event for the same release.

**Expected results.** Match the expected states. Contract verification uses SHA-256 of exact encrypted receipt bytes. The mock digest uses a different representation and its test results are limited to mock logic. Browser input and representation of post-anchor outcome require agreement before integrated compatibility can pass.

| Variant | Action | Expected |
| --- | --- | --- |
| H01 | Owning Patient inspects exact bytes with matching confirmed event | Verified attempt with permitted receipt details |
| H02 | Change a byte in the retrieved encrypted receipt | Commitment discrepancy; do not show a verified receipt |
| H03 | Retain the confirmed event but remove private receipt details or bytes | Missing receipt; not verifiable |
| H04 | Supply private receipt with no corresponding confirmed event | No confirmed anchor; not verifiable |
| H05 | Disconnect chain while checking history | Verification unavailable; no verified claim |
| H06 | Another Patient or a Researcher requests the same private history | Deny without private receipt fields |
| H07 | Interrupt authorised transmission after anchoring and after response starts | Delivery unconfirmed; an anchor does not prove delivery |
| H08 | Check a ciphertext-anchored receipt using the browser mock digest input | Treat the encoding mismatch as an integration discrepancy, not a verified match |

- **Actual result.** Pending execution.
- **Execution status.** Blocked. Real history integration and the browser encrypted-byte and post-anchor status representation are unresolved.
- **Evidence reference.** Pending run record.

### Research and settlement

#### TC-RES-001 — Evaluate the ten-case O5 settlement suite

- **Test type.** Positive, negative, boundary, integration
- **Test level.** Contract, integration and acceptance
- **Priority.** P0
- **Related requirements.** FR-11, FR-12, FR-20, FR-22, FR-23, FR-24, FR-25, FR-26, FR-27, NFR-02, NFR-07, NFR-13, NFR-14, NFR-20
- **Related user stories.** S9, S10, S12
- **Related use cases.** UC-11, UC-12, UC-13, UC-15
- **Acceptance objectives.** O5
- **Preconditions.** Deploy local escrow, consent and release anchoring with separate role accounts. Provide an eligible attester, an untrusted signer, controllable expiry, and an isolated contract fixture for rejection cases.
- **Test data or fixtures.** A Patient, Researcher, allowlisted gateway and untrusted account. Use local test credits only. Set F to 10 test credits for the test setup and record escrow, grant, balance, request ID and release ID per row.

**Execution steps**

1. Reset to a clean chain for each row and record starting balances, grant and request status. Use supported funding and patient decision flows for cases involving those operations.
2. Run R01 through final consent check, confirmed encrypted-receipt commitment, export response attempt and eligible gateway attestation, in that order. Use the real export path for other applicable rows and isolated contract inputs to isolate the settlement guard where no gateway release is expected.
3. Run the R04 and R09 subvariants separately and record results under their parent IDs. For R04, confirm the exact chain timestamp, the other expiry's still-valid state, and the previously recorded release before attempting settlement. For R09, compare each retry with the balance and event baseline after the original settlement.
4. Read balances, request status, receipt and settlement events. Compare patient delta with F, confirm the request/release identifiers and record the precise denial or state change for each row.

**Expected results.** All ten outcomes must match. Only eligible authorised releases may earn an exactly-once payment. Denied, unfunded and ineligible requests transfer nothing to the Patient. Contract-only guards are supporting evidence. Integrated O5 requires the real gateway evidence where the scenario exercises export or attestation.

| O5 scenario | Setup and action | Expected outcome |
| --- | --- | --- |
| R01 | Fund an eligible request, confirm separate Research approval, then execute the nominal export and eligible settlement | Exactly one patient credit of F and one settlement event linking request and release. Escrow is consumed and export is limited to the approved projection. |
| R02 | Researcher balance F−1, attempt to fund fee F and request release | Funding fails. No funded request, export, patient credit or settlement event. |
| R03 | Fund then have the named Patient refuse before expiry; try release | Refusal is confirmed; F returns to Researcher. No export, patient credit or settlement event. |
| R04 | Evaluate the funded request expiry and Research grant expiry independently using R04a and R04b. | At each exact expiry boundary, deny the export and reject settlement. No patient credit or settlement event is produced. |
| R05 | Fund the request with a Treatment grant only; try export and isolated settlement validation | Reject Research export and settlement for wrong purpose. No patient credit or settlement event. |
| R06 | Use Research approval whose committed scope differs from the funded request | Reject the mismatched scope and release; no patient credit or settlement event. |
| R07 | Eligible funded request and grant, but settlement uses a release ID with no recorded attestation | Contract rejects missing release attestation. No patient credit or settlement event. |
| R08 | Eligible funded request and matching recorded release, but settlement is called by a non-allowlisted account | Reject caller. Balances and settlement state do not change. |
| R09 | Settle an eligible release once. Retry the original request/release pair in R09a and reuse the release ID against another funded request in R09b. | Reject both duplicate submissions. The patient receives one credit of F from the original settlement. Neither retry generates an additional settlement event. |
| R10 | Settle an eligible funded request, then attempt settlement of that same request with a different otherwise eligible recorded release ID | Reject the repeated request. Patient balance stays at the single original credit and only one settlement event exists for the request. |

**R04 and R09 subvariants.** Record these results under their parent IDs. The O5 primary suite remains ten scenarios. For each R04 subvariant, record an otherwise eligible Research release while both the request and grant are valid. Leave that release unsettled, then attempt a new export and separately call `settleResearch` with the recorded release at the applicable exact expiry. Set and record the gateway's confirmed decision time and the settlement transaction's execution-block timestamp at that boundary, restoring the snapshot between the two checks as needed. For each R09 subvariant, start from the state immediately after the first eligible settlement.

| Subvariant | Setup and action | Expected |
| --- | --- | --- |
| R04a | Set the funded request's expiry before the Research grant's expiry. At confirmed chain time exactly equal to the request expiry, keep the grant active and use the previously recorded release for the settlement attempt. | The gateway denies the expired request. The contract rejects settlement with `RequestIsExpired`. No export, patient credit or settlement event. Unused escrow is eligible for the documented refund. |
| R04b | Set the Research grant's expiry before the funded request's expiry. At confirmed chain time exactly equal to the grant expiry, keep the request funded and unexpired and use the previously recorded release for the settlement attempt. | The gateway denies the expired grant. The contract rejects settlement with `GrantIsExpired`. No export, patient credit or settlement event. |
| R09a | Retry `settleResearch` using the original request ID and release ID. | The contract rejects the duplicate release ID. The patient retains only the original credit of F and the retry emits no additional settlement event. |
| R09b | Reuse the original release ID with another funded request whose parties and scope match. | The contract rejects the duplicate release ID. The second request remains unpaid, the patient retains only the original credit of F, and the retry emits no additional settlement event. |

- **Actual result.** Pending execution.
- **Execution status.** Blocked. Integrated research export/attestation and local contract prerequisites are unavailable.
- **Evidence reference.** Pending run record.

#### TC-RES-002 — Enforce separate consent and the approved research projection

- **Test type.** Positive, negative, security
- **Test level.** API and end-to-end
- **Priority.** P0
- **Related requirements.** FR-11, FR-12, FR-22, FR-23, FR-24, NFR-02, NFR-07, NFR-14, NFR-16, NFR-20
- **Related user stories.** S9, S10
- **Related use cases.** UC-11, UC-12, UC-13
- **Acceptance objectives.** O5
- **Preconditions.** Use the real Researcher and Patient workflow, with durable binding between approved terms and the funded request/grant. Use the contract-controlled eligibility state.
- **Test data or fixtures.** One approved study purpose, P01/ms04, permitted medication fields, an unapproved field, a planted direct identifier and a P02 version. Use a funded local-credit request and separate Research approval.

**Execution steps**

1. Create and fund the one-patient request. Inspect what the Patient sees, including purpose, explicit version scope, requested fields, expiry and fee.
2. Run the approved variant and variants that alter a term. Inspect the actual response projection, attestation and balance/events.
3. Compare the approved terms recorded at review with the terms enforced by the gateway. Record any discrepancy separately from the ten O5 settlement results.

**Expected results.** Match the row outcomes. Only a separate confirmed Research grant for the reviewed purpose, versions, and permitted fields can authorise export. Direct identifiers never enter that export and terms mismatches cannot produce a payment.

| Variant | Action | Expected |
| --- | --- | --- |
| P01 | Patient reviews and approves a one-patient funded request for P01/ms04 and approved medication fields; include a synthetic direct identifier in source data | Export returns only approved permitted fields for P01/ms04, excluding the marker for the direct identifier. |
| P02 | Keep the approved request and alter the study purpose after approval | Reject the changed purpose. No unauthorised export or settlement. |
| P03 | Keep purpose and versions fixed and request an additional unapproved field | Reject the changed projection; no unapproved fields are returned or paid for. |
| P04 | Add a version from Patient P02 to the requested export | Reject the cross-patient projection. No export or settlement. |
| P05 | Submit a request for review, but the named Patient makes no research decision | Researcher sees request state, with no authorised export or eligible settlement. |

- **Actual result.** Pending execution.
- **Execution status.** Blocked. Real research workflow and durable linkage for approved study purpose, fields and expiry remain unavailable or unresolved.
- **Evidence reference.** Pending run record.

### Record versioning

#### TC-VER-001 — Create a correction with a new commitment and unchanged original grant scope

- **Test type.** Positive, negative, integration
- **Test level.** Integration and acceptance
- **Priority.** P0
- **Related requirements.** FR-05, FR-06, FR-07, FR-08, FR-09, FR-11, FR-12, FR-15, NFR-01, NFR-05, NFR-07, NFR-10
- **Related user stories.** S2, S3, S11
- **Related use cases.** UC-03, UC-05, UC-14
- **Acceptance objectives.** O2, O3
- **Preconditions.** Integrated version registration and storage are available. Register an original synthetic MedicationStatement and confirm a grant selecting only the original version.
- **Test data or fixtures.** Use a synthetic correction to P01/ms04, adjusting a valid clinical field while retaining patient identity. Label resulting opaque versions V1 and V2 in the evidence.

**Execution steps**

1. Record V1's confirmed digest and opaque ID and keep the exact signed grant list. Submit a corrected version through the normal workflow and wait for registration confirmation.
2. Compare predecessor link, opaque IDs, encrypted objects, digests, CIDs and protected comparisons for keys and nonces.
3. Request V2 under the V1-only grant and then under a separately confirmed matching grant explicitly listing V2. Inspect both decisions and the original registry entry.

**Expected results.** V2 has a new opaque ID, fresh key and nonce, distinct digest and encrypted-object reference. Its predecessor links to V1 and V1's commitment remains intact. The old grant denies V2. The matching new grant allows it when remaining release conditions hold. Separate retirement behaviour remains open.

- **Actual result.** Pending execution.
- **Execution status.** Blocked. Integrated correction, registry, manifest and authorised retrieval paths are unavailable.
- **Evidence reference.** Pending run record.

### Failure handling and recovery

#### TC-ERR-001 — Fail closed before transmission on storage, integrity and chain failures

- **Test type.** Negative, recovery, security
- **Test level.** Integration and end-to-end
- **Priority.** P0
- **Related requirements.** FR-09, FR-17, FR-20, FR-26, FR-27, NFR-04, NFR-07, NFR-13, NFR-16
- **Related user stories.** S2, S8, S12
- **Related use cases.** UC-03, UC-08, UC-09, UC-13, UC-15
- **Acceptance objectives.** O2, O4, O5
- **Preconditions.** Start with an authorised integrated release and health checks for controlled transport, Kubo, key-service and chain faults. Trace first clinical byte and dataset lifecycle.
- **Test data or fixtures.** QF01 or an approved funded research export on the local stack. Apply one fault per row against an otherwise healthy baseline; exercise a research run for settlement assertions.

**Execution steps**

1. Verify a successful control. Restore clean state for each fault, then inject it at the indicated boundary before transmission.
2. Capture decision, first clinical byte, temporary dataset cleanup and receipt/settlement state. Record actual status without adopting unstated HTTP codes.
3. Remove the fault. Compare result with authorised empty and denied controls and hand off recoverable retry to TC-ERR-002.

**Expected results.** All rows fail closed before any clinical transmission, with no partial plaintext or decryption key disclosed and no settlement. Close and discard any created dataset. Keep integrity failure, unavailable, authorised empty and denial distinct.

| Variant | Controlled fault | Expected |
| --- | --- | --- |
| F01 | Required CID has no retrievable object | Unavailable; no clinical transmission |
| F02 | All required private Kubo reads unavailable | Unavailable; no clinical transmission |
| F03 | Key service fails to unwrap key | Unavailable; no clinical transmission |
| F04 | Retrieve bytes whose digest differs from registry | Integrity failure; no authenticated decryption or clinical transmission |
| F05 | Verified original envelope is paired with a wrong key | Integrity failure; no partial plaintext |
| F06 | Gateway cannot establish current confirmed grant/chain state | Unavailable; do not rely on stale authorisation |
| F07 | Receipt anchoring transaction is rejected | Failed anchoring/unavailable; no clinical transmission |
| F08 | Receipt commitment remains unconfirmed at the controlled timeout | Unavailable; no clinical transmission before confirmation and no settlement for this failed release |

- **Actual result.** Pending execution.
- **Execution status.** Blocked. Real gateway integration and dependency-fault controls are unavailable.
- **Evidence reference.** Pending run record.

#### TC-ERR-002 — Reconcile safe retries against existing release and settlement state

- **Test type.** Positive, negative, recovery
- **Test level.** Integration and acceptance
- **Priority.** P0
- **Related requirements.** FR-12, FR-20, FR-25, FR-26, FR-27, NFR-02, NFR-13, NFR-14, NFR-16
- **Related user stories.** S4, S10, S12
- **Related use cases.** UC-06, UC-13, UC-15
- **Acceptance objectives.** O4, O5
- **Preconditions.** Provide local dependency controls and agreed reconciliation for uncertain transaction outcomes, with a test seam that preserves the original operation identity.
- **Test data or fixtures.** Three variants: recovered pre-transmission dependency failure, uncertain anchor confirmation for the same release ID, and uncertain settlement where chain evidence already records the credit. Repeat the first with confirmed revocation before retry.

**Execution steps**

1. Cause the first failure, restore the dependency and retry after refreshing consent. Compare valid and revoked cases.
2. For the uncertain anchor, make confirmation temporarily unavailable to the caller, then restore chain reads and inspect the recorded release ID before retry proceeds.
3. For the uncertain settlement, recover the existing request/release and event before any further transaction. Compare balances and all new events.

**Expected results.** Recoverable requests recheck eligibility before any release. The revoked retry remains denied. No clinical response can bypass final consent and confirmed anchoring. An already confirmed anchor or payment is reconciled. Any retry must avoid duplicate payment. Exact resend, evidence and transaction-recovery rules remain subject to Section 7.

- **Actual result.** Pending execution.
- **Execution status.** Blocked. Gateway retry protocol and uncertain transaction reconciliation oracles are unresolved.
- **Evidence reference.** Pending run record.

#### TC-ERR-003 — Record interrupted transmission and evaluate only agreed settlement oracles

- **Test type.** Negative, recovery, transport
- **Test level.** Integration and end-to-end
- **Priority.** P0
- **Related requirements.** FR-20, FR-21, FR-24, FR-25, FR-26, FR-27, NFR-07, NFR-13, NFR-14, NFR-16
- **Related user stories.** S8, S10, S12
- **Related use cases.** UC-10, UC-13, UC-15
- **Acceptance objectives.** O4, O5
- **Preconditions.** Provide an instrumented local transport that records when transmission begins and can interrupt immediately afterwards. Use real confirmed receipt anchoring.
- **Test data or fixtures.** One authorised clinical result and one otherwise eligible funded Research export. Include a pre-transmission failure as a control.

**Execution steps**

1. Run the pre-transmission failure control separately for the clinical query and the funded Research export. Hold receipt confirmation until the configured timeout prevents release. Observe the transmission boundary and verify that no clinical content is sent and no patient payment occurs.
2. Restore healthy dependencies and start a separate attempt for each post-transmission interruption. Verify final consent and confirmed receipt anchoring, allow transmission to begin, and then interrupt it at the harness boundary.
3. Inspect the Patient history for the interrupted attempt and reconcile the release ID, confirmed receipt and any recorded settlement state. Record any bytes observed at the harness. Treat the recipient byte count as unknown and verify that delivery remains unconfirmed.
4. Evaluate interrupted-export settlement eligibility or recovery only under an agreed policy. Retain the unresolved oracle and verify that a repeated attempt cannot produce a duplicate settlement.

**Expected results.** After transmission starts, retain the release attempt as delivery unconfirmed. Some bytes may have reached the recipient. A failed pre-transmission control delivers no clinical content or payment. An anchor alone neither proves delivery nor justifies settlement. Duplicate settlement is forbidden. The interrupted-export settlement eligibility, timing and recovery oracle remains unresolved.

- **Actual result.** Pending execution.
- **Execution status.** Blocked. Integrated transport/history is unavailable and interrupted-export settlement eligibility and recovery policy is unresolved.
- **Evidence reference.** Pending run record.

### Security and privacy

#### TC-SEC-001 — Inspect chain, responses, logs and stored data for forbidden disclosure

- **Test type.** Negative, privacy, security
- **Test level.** Integration and security
- **Priority.** P0
- **Related requirements.** FR-06, FR-07, FR-08, FR-17, FR-21, FR-23, NFR-04, NFR-05, NFR-06, NFR-07
- **Related user stories.** S1, S2, S3, S6, S7, S8, S9, S12
- **Related use cases.** UC-02, UC-03, UC-05, UC-08, UC-09, UC-10, UC-13, UC-15
- **Acceptance objectives.** O2, O3, O4, O5
- **Preconditions.** Use the integrated stack, local test wallets and a controlled marker scanner. The harness retains only sanitised summaries and narrow authorised evidence.
- **Test data or fixtures.** Plant distinguishable synthetic clinical text and patient identifiers in P01/P02 fixtures. Use protected matchers for test-only key/CID detection that never print matched sensitive values.

**Execution steps**

1. Run a nominal import/storage, treatment query, private audit and research export, and rejected and unavailable release variants.
2. Inspect transaction calldata, contract storage, blockchain event fields, private IPFS object bytes, API/browser bodies and routine application logs. Compare returned data against role, patient, version and projection expectations.
3. Record counts per marker class and evidence surface, sanitised fingerprints or locations, and source operation. Record any leakage as a failure without exposing the value.

**Expected results.** Chain data and routine logs contain none of the prohibited clinical text, plaintext patient IDs, encryption or wallet private keys, or raw CIDs. Private IPFS contains ciphertext. API and browser responses contain only specifically authorised clinical fields. They expose no keys, protected CIDs or unauthorised identity or clinical data. Research projection excludes direct identifiers.

- **Actual result.** Pending execution.
- **Execution status.** Blocked. Integrated execution and sanitised instrumentation across all boundaries are unavailable.
- **Evidence reference.** Pending run record.

#### TC-SEC-002 — Deny direct gateway bypass and isolate concurrent patient scopes

- **Test type.** Negative, isolation, security
- **Test level.** API and integration
- **Priority.** P0
- **Related requirements.** FR-01, FR-12, FR-16, FR-17, FR-21, FR-23, FR-26, NFR-02, NFR-04, NFR-07, NFR-11
- **Related user stories.** S3, S6, S7, S8, S9, S12
- **Related use cases.** UC-01, UC-08, UC-09, UC-10, UC-13, UC-15
- **Acceptance objectives.** O3, O4, O5
- **Preconditions.** Run the real authorisation layer and observe storage, key-service and temporary dataset boundaries. Disable mock mode.
- **Test data or fixtures.** P01 and P02 valid grants with disjoint owners, clinicians and version lists, one Researcher and a direct unauthenticated client. Give both patients distinctive synthetic markers.

**Execution steps**

1. Run two valid queries concurrently as a control and compare markers in the two datasets and responses.
2. Call the approved protected operations directly with the wrong account, copied opaque IDs, changed scope or no session. Include history and export as separate role boundaries.
3. Inspect decisions and whether the attempted call triggers unapproved key access, decryption or dataset population. Follow with a valid request to check isolation persists.

**Expected results.** Each valid query sees its own permitted versions and fields. Unauthorised direct requests to query, history or export are denied independently of UI state and cannot obtain clinical data, keys or protected receipt data. No other patient's markers appear in results or transient scopes.

- **Actual result.** Pending execution.
- **Execution status.** Blocked. The real gateway authorisation and temporary dataset path are unavailable.
- **Evidence reference.** Pending run record.

### Performance

#### TC-PERF-001 — Measure O4 nearest-rank p95 on the integrated release path

- **Test type.** Performance, acceptance
- **Test level.** Integrated API performance
- **Priority.** P1
- **Related requirements.** FR-16, FR-17, FR-20, NFR-08, NFR-13
- **Related user stories.** S6, S7, S8
- **Related use cases.** UC-08, UC-09, UC-10
- **Acceptance objectives.** O4
- **Preconditions.** Document the local test machine, OS, hardware, build and fixture SHA, chain settings, dependency versions, request mix, concurrency, cache and warm-up policy before the measured run. Confirm genuine private Kubo, key-service, Jena, gateway and Anvil paths.
- **Test data or fixtures.** Exactly 100 authorised local clinical query requests with recorded templates, grants and input fixtures. Use content-bearing scenarios through the real final verification and receipt anchoring path. Warm-up, if any, is separate.

**Execution steps**

1. Import the dataset before timing and establish valid grants. Exclude import and separate warm-up from the sample.
2. Record all 100 request timings with a monotonic client clock from submission to complete response, including confirmed receipt anchoring where clinical content is released. Retain every actual result, failure, timeout and available receipt reference.
3. Sort the 100 successful complete timings for a valid all-complete run. Compute p95 as rank ceiling(0.95 × 100), the 95th sorted value. Keep failed or timed-out requests in the run record. Record an incomplete run and evaluate its failure/blocker; do not silently drop or replace requests to produce a passing result.

**Expected results.** A valid run completes 100 authorised integrated requests and has nearest-rank p95 ≤ 3 seconds, excluding import. Link raw timings, outcomes, computation and environment. An incomplete run cannot establish the approved threshold.

- **Actual result.** Pending execution.
- **Execution status.** Blocked. The integrated execution and receipt path is unavailable.
- **Evidence reference.** Pending run record.

### Usability and interfaces

#### TC-UI-001 — Walk through patient consent and history on smartphone and laptop

- **Test type.** Usability, accessibility, functional
- **Test level.** End-to-end and stakeholder validation
- **Priority.** P1
- **Related requirements.** FR-10, FR-11, FR-13, FR-14, FR-21, FR-22, FR-23, NFR-15, NFR-16
- **Related user stories.** S3, S4, S5, S8, S9
- **Related use cases.** UC-05, UC-06, UC-07, UC-10, UC-12
- **Acceptance objectives.** O3, O4, O5
- **Preconditions.** Provide complete Patient workflows and supported smartphone-sized and laptop browsers. Record browser version, viewport, build and evaluator or participant role.
- **Test data or fixtures.** UP-01 tasks with pending Treatment and Research requests, explicit version list, eligible expiry, valueless fee, grant state and private synthetic history variants.

**Execution steps**

1. Walk through review, approval/refusal and revocation, first at smartphone size and then on a laptop. Use keyboard controls and observe focus, zoom and legibility.
2. Ask the participant to identify recipient, purpose, versions and expiry, and to explain the difference between treatment and separate research approval. Check requested fields and fee in research review.
3. Open history with a verified attempt and delivery-unconfirmed state. Ask what revocation can stop and what the receipt establishes. Retain task observations and any confusion.

**Expected results.** Required controls and terms are readable and operable on both form factors. A patient can distinguish the separate consent purposes, statuses and receipt meaning. The interface explains that revocation blocks future releases and does not recall previously downloaded copies. A verified anchor does not prove viewing or onward sharing.

- **Actual result.** Pending execution.
- **Execution status.** Blocked. Real research approval, history integration and complete usability walkthroughs are unavailable.
- **Evidence reference.** Pending run record.

#### TC-UI-002 — Distinguish integrated clinician and researcher outcomes on desktop

- **Test type.** Usability, accessibility, boundary
- **Test level.** End-to-end and stakeholder validation
- **Priority.** P1
- **Related requirements.** FR-14, FR-16, FR-19, FR-22, FR-23, FR-25, FR-26, FR-27, NFR-15, NFR-16
- **Related user stories.** S5, S6, S7, S9, S10, S12
- **Related use cases.** UC-07, UC-08, UC-09, UC-11, UC-13, UC-15
- **Acceptance objectives.** O3, O4, O5
- **Preconditions.** Prepare complete desktop role workspaces and each expected service outcome on the real gateway. Record browser, screen size and evaluator role.
- **Test data or fixtures.** UP-02 and UP-03 tasks using the local synthetic dataset, QF03 empty fixture and the variants below.

**Execution steps**

1. As each role, enter the correct workspace and perform the listed tasks on desktop. Include direct navigation to the wrong role area to check visible boundaries.
2. Observe result texts, role-specific fields, keyboard focus and recovery guidance for each variant.
3. Record expected and actual screen states and observed task outcomes separately. Collect stakeholder observations without marking an unperformed walkthrough complete.

**Expected results.** Every applicable state is distinct and usable. Each role sees only the permitted workflow and data, and the screen reflects the real outcome. Mock or placeholder screens do not establish this integrated result.

| Variant | Action | Expected screen state |
| --- | --- | --- |
| U01 | Clinician receives a permitted non-empty result | Successful with only permitted rows and provenance |
| U02 | Clinician submits an authorised query with no matches | Empty with distinct wording |
| U03 | Clinician or Researcher attempts a revoked or out-of-scope operation | Denied without clinical fields |
| U04 | A required dependency becomes unavailable | Unavailable and recoverability is communicated |
| U05 | Ciphertext verification fails | Integrity failure, with no misleading empty or success state |
| U06 | Researcher completes eligible funded export and then observes request history | Export status and single valueless credit settlement are intelligible |
| U07 | A post-start interruption is represented in the relevant scenario | Delivery unconfirmed; no claim of zero bytes or successful delivery |

- **Actual result.** Pending execution.
- **Execution status.** Blocked for integrated desktop validation. The earlier planning checkout had placeholder routes. PR #10 added Clinician and Researcher component workspaces and improved role-based wallet sign-in. The Clinician can inspect chain-backed permissions and select templates. The Researcher can fund requests, inspect escrow and claim eligible refunds. Clinical request submission, query execution, authenticated server sessions, receipt verification, complete research approval and exports still require the gateway.
- **Evidence reference.** [Demo runbook and pinned upstream sources](demo-script.md). Integrated walkthrough and stakeholder evidence pending.

### Reproducibility and scope

#### TC-REP-001 — Review the release scope, named ownership and acceptance records

- **Test type.** Static, governance, scope
- **Test level.** Acceptance review
- **Priority.** P1
- **Related requirements.** NFR-17, NFR-18, NFR-20
- **Related user stories.** S1, S2, S3, S4, S5, S6, S7, S8, S9, S10, S11, S12
- **Related use cases.** UC-01, UC-02, UC-03, UC-04, UC-05, UC-06, UC-07, UC-08, UC-09, UC-10, UC-11, UC-12, UC-13, UC-14, UC-15
- **Acceptance objectives.** O6
- **Preconditions.** Identify the candidate release and baseline used to enumerate merged changes. Obtain versioned artefact and review records for that candidate.
- **Test data or fixtures.** Approved proposal areas A1–A5 and epics E1–E6, candidate Git history and artefacts, requirement/use case references, named owner and peer-review records.

**Execution steps**

1. Enumerate every merged feature. Compare each to the approved areas and epics and record its module, owner, applicable stories and requirements.
2. Inspect fixtures, configuration, setup and demo script for synthetic-only records, local chain, private IPFS, valueless credits and absence of excluded integrations or real-money features.
3. Check versioned source, interfaces, semantic models, fixtures and setup instructions. Verify peer review and usable-screen walkthrough evidence where applicable, and link actual acceptance results separately.

**Expected results.** All merged features trace to A1–A5 and E1–E6. Versioned artefacts and named ownership exist. Required peer review, screen checks and accepted results have attributable evidence before closure. No real records, public-chain deployment, real-money features or excluded integrations are required.

- **Actual result.** Pending execution.
- **Execution status.** Not Executed.
- **Evidence reference.** Pending run record.

#### TC-REP-002 — Reproduce the integrated synthetic demonstration as a second team member

- **Test type.** Positive, reproducibility
- **Test level.** Acceptance and end-to-end
- **Priority.** P1
- **Related requirements.** NFR-17, NFR-18, NFR-19, NFR-20
- **Related user stories.** S1, S2, S3, S4, S5, S6, S7, S8, S9, S10, S11, S12
- **Related use cases.** UC-01, UC-02, UC-03, UC-04, UC-05, UC-06, UC-07, UC-08, UC-09, UC-10, UC-11, UC-12, UC-13, UC-14, UC-15
- **Acceptance objectives.** O6
- **Preconditions.** Have a second team member use a clean local setup, pinned candidate SHA and documented prerequisites with no hidden configuration supplied by the primary author.
- **Test data or fixtures.** Versioned local demo instructions and synthetic data, Anvil dev wallets and contracts, integrated gateway, Jena, private IPFS and valueless credits.

**Execution steps**

1. Follow the documented setup and deployment from the pinned candidate and record commands, environment and any missing instructions.
2. Replay the synthetic role workflows, including import/readback, consent/query/receipt, correction and funded research settlement. Compare outputs, events and balanced credits with the documented demonstration.
3. Repeat representative refusal or failure paths for each applicable workflow and identify the relevant epic and owner. Link this reproduction record to actual acceptance evidence.

**Expected results.** The second member independently reproduces setup and the expected synthetic demonstration, traces the work to approved scope and distinguishes blocked or failed steps from completed runs.

- **Actual result.** Pending execution.
- **Execution status.** Blocked. Full gateway and role workflow integration and reproducible setup are not available.
- **Evidence reference.** Pending run record.

## 5. Parameterised Acceptance Datasets

| Dataset | Required count and identifiers | Preparation and readiness |
| --- | --- | --- |
| O1 valid imports | 50 synthetic Patient bundles, 1,000 clinical resources and 1,050 total FHIR entries | Use the committed [dataset manifest](../acceptance/fixtures/manifest.json) for expected identifiers, ownership and types. P01–P03 remain smoke inputs. The [2 December portable verification transcript](evidence/issue-8/rtm-validation-2026-12-02.txt) records verification of all 52 permanent files, including both manifests. Integrated import and Jena mapping are pending. |
| O1 malformed imports | 20 existing files N01.json–N20.json | Use the checked-in manifest and the exact rule/field table in TC-IMP-002. Preserve fixture contents. |
| O2 nominal storage | 1,000 valid encrypted round trips | Use the 1,000 valid O1 resources, recording the version, opaque ID and registry commitment for each. Keep the separate freshness comparison outside the nominal count unless its versions belong to the manifest. |
| O2 negative storage | 20 tampered-envelope or wrong-key scenario definitions ST-X01–ST-X20 | Use the committed [storage-negative manifest](../acceptance/fixtures/storage-negative-manifest.json) to select eligible registered versions and apply controlled mutations. The live storage fault runs and their evidence are pending. |
| O3 decision matrix | 27 individually identified scenarios C01–C27, exceeding the required minimum of 20 | Use the three TC-CON case tables. Preserve each grant/request, account, time and caller state independently. |
| O4 clinical queries | 10 checked-in fixtures QF01–QF10 and 100 ordered performance workload definitions | Use the fixed S6 baseline in TC-QRY-001 and the workload order in the committed [dataset manifest](../acceptance/fixtures/manifest.json). Capture runtime timings in TC-PERF-001 once the integrated path is available. |
| O5 settlement | 10 identified scenarios R01–R10 | Use TC-RES-001 and retain per-variant request, release, initial/final balances, escrow and event evidence. Other research tests support the suite and do not change its ten-case count. |
| O6 reproducibility | One independent second-member reproduction, with scope review of every merged feature | Pin the candidate, documented local stack, synthetic demo and feature-to-area/epic evidence. |

### Required O2 negative inputs

These are scenario labels for future harness inputs. Select V01–V10 as the first ten eligible versions with non-empty ciphertext bodies in the pinned O2 manifest ordered by synthetic patient, resource type and source resource ID. Record the exact opaque IDs used. Each variant resets to the valid control. Retain only sanitised evidence. Every row must fail without partial plaintext, key disclosure or settlement.

| Scenario | Controlled input change | Expected rejection stage |
| --- | --- | --- |
| ST-X01 | V01, flip the low bit of the first ciphertext byte in the envelope, leaving its registered digest unchanged | Digest mismatch before authenticated decryption |
| ST-X02 | V02, flip the low bit of the first ciphertext byte in the envelope, leaving its registered digest unchanged | Digest mismatch before authenticated decryption |
| ST-X03 | V03, flip the low bit of the first ciphertext byte in the envelope, leaving its registered digest unchanged | Digest mismatch before authenticated decryption |
| ST-X04 | V04, flip the low bit of the first ciphertext byte in the envelope, leaving its registered digest unchanged | Digest mismatch before authenticated decryption |
| ST-X05 | V05, flip the low bit of the first ciphertext byte in the envelope, leaving its registered digest unchanged | Digest mismatch before authenticated decryption |
| ST-X06 | V06, flip the low bit of the first ciphertext byte in the envelope, leaving its registered digest unchanged | Digest mismatch before authenticated decryption |
| ST-X07 | V07, flip the low bit of the first ciphertext byte in the envelope, leaving its registered digest unchanged | Digest mismatch before authenticated decryption |
| ST-X08 | V08, flip the low bit of the first ciphertext byte in the envelope, leaving its registered digest unchanged | Digest mismatch before authenticated decryption |
| ST-X09 | V09, flip the low bit of the first ciphertext byte in the envelope, leaving its registered digest unchanged | Digest mismatch before authenticated decryption |
| ST-X10 | V10, flip the low bit of the first ciphertext byte in the envelope, leaving its registered digest unchanged | Digest mismatch before authenticated decryption |
| ST-X11 | V01, retain exact envelope and substitute a test key known to differ from that version's key | Digest matches; AES-GCM authentication fails |
| ST-X12 | V02, retain exact envelope and substitute a test key known to differ from that version's key | Digest matches; AES-GCM authentication fails |
| ST-X13 | V03, retain exact envelope and substitute a test key known to differ from that version's key | Digest matches; AES-GCM authentication fails |
| ST-X14 | V04, retain exact envelope and substitute a test key known to differ from that version's key | Digest matches; AES-GCM authentication fails |
| ST-X15 | V05, retain exact envelope and substitute a test key known to differ from that version's key | Digest matches; AES-GCM authentication fails |
| ST-X16 | V06, retain exact envelope and substitute a test key known to differ from that version's key | Digest matches; AES-GCM authentication fails |
| ST-X17 | V07, retain exact envelope and substitute a test key known to differ from that version's key | Digest matches; AES-GCM authentication fails |
| ST-X18 | V08, retain exact envelope and substitute a test key known to differ from that version's key | Digest matches; AES-GCM authentication fails |
| ST-X19 | V09, retain exact envelope and substitute a test key known to differ from that version's key | Digest matches; AES-GCM authentication fails |
| ST-X20 | V10, retain exact envelope and substitute a test key known to differ from that version's key | Digest matches; AES-GCM authentication fails |

## 6. Existing Test and Fixture Reuse

| Existing asset | Reuse and evidence boundary |
| --- | --- |
| Python reference runner and `semref.py` | Reuse manifest rule/field oracles, valid source records, opaque IRIs, mapping comparisons and Python query fixture expectations in the IMP and QRY categories. Separately validate RDF-engine SHACL, Jena query execution and real authorisation. |
| Semantic RDF, JSON-LD, SHACL and SPARQL fixtures | Reuse the existing patient bundles, shapes and five templates. Verify the fixture revision and use the ten labelled results as exact ordered oracles. |
| Solidity Foundry tests | Reuse registry correction/digest assertions, grant caller and expiry/revocation assertions, receipt events and research escrow/duplicate cases. Contract tests provide contract-layer evidence. The gateway and response order require separate integration evidence. |
| Frontend logic and local browser tests | Reuse scope commitment/status and mock receipt logic assertions. The existing E2E runner exercises browser interaction with local Anvil and a wallet shim. Real gateway authorisation, encrypted-receipt compatibility and integrated role workflows require separate evidence. |

**Reported independent local reference evidence.** On 30 November 2026, `semantic/tools/check.py` ran at `main` commit `dacecd8f80fc7b40dde8a0d2af542605727c2e4e` using Anaconda Python 3.14.6. The report records 39 successful checks, zero failures, exit code 0, and `RESULT: ALL CHECKS PASSED`, with no stderr and a clean working tree before and after. The 39 checks comprise 3 valid FHIR, 21 invalid-fixture-related (including manifest count), 3 RDF mapping, 11 query-related (including fixture count) and 1 opaque IRI check. The raw log is pending attachment. The run used the Python reference validator and evaluator and did not execute SPARQL or validate Java/Jena integration, RDF-engine SHACL or production gateway authorisation. JSON-LD graph-size comparison cannot prove semantic graph equivalence. It establishes neither O1 nor O4 acceptance. [Acceptance plan evidence](acceptance-test-plan.md#existing-evidence-and-provenance)

**Team-reported evidence.** The proposal work log reports verification of 48 registry/consent and 23 settlement tests. Treat these as reported contract-layer results pending linked logs and candidate reproduction. Existing frontend and backend test sources are reusable artefacts. This specification records no new execution or acceptance pass. [Proposal work log](../proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.json)

**Component evidence reviewed on 6 December 2026.** PR #13 records 76/76 Foundry tests from the earlier contract verification, 199/199 default backend tests across 27 classes and 9/9 live Anvil tests (six adapter and three chain-anchored storage checks). The chain-anchored checks use fake Kubo. Use that evidence for the applicable component assertions in TC-STO-001, TC-STO-002, TC-VER-001 and TC-SEC-001. The new registry subcases and the real private-Kubo workload are pending execution. See the dated RTM section for both attributed frontend totals and their unresolved discrepancy. [Component evidence and provenance](requirements-traceability-matrix.md#component-evidence-on-6-december-2026)

## 7. Known Blockers and Unresolved Test Oracles

| Blocker or decision | Effect on these specifications |
| --- | --- |
| Integrated stack and environment | The earlier planning checkout had placeholder routes. PR #10 introduced Clinician and Researcher component workspaces. Main includes the merged storage pipeline with manifest, key and EVM adapters. The live Anvil evidence covers the real chain with fake Kubo. Integrated runs still require authenticated gateway sessions, clinical request and query APIs, receipt verification, complete research approval and exports, plus Jena, the key service, private Kubo and local Anvil. [Demo runbook and pinned upstream sources](demo-script.md). |
| Gateway interface and recovery | Confirm API paths, payloads, authenticated role resolution and error format. Confirm durable release identity, reconciliation and retry behaviour after uncertainty. Test semantic outcome classes with the agreed API rather than prescribing status codes. |
| Query semantics | The fixed S6 timestamps and ten fixture results remain the baselines. Confirm general interval and status handling and the final projection with owners. QF04 is a controlled boundary fixture. |
| Empty-result receipt | Confirm whether an authorised zero-row result requires anchoring. Continue to test correct empty status, consent enforcement and projection controls. |
| Receipt interoperability | Confirm which bytes the browser receives and how it verifies the exact-encrypted-byte commitment. The frontend mock hashes a different canonical JSON representation. Confirm how later delivery status is represented with anchored bytes preserved. |
| Research request terms | Confirm durable association of approved study purpose, requested fields, version scope, funded request, grant and relevant expiry rules. The approved nominal workflow and field restrictions remain the tests' expected behaviour. |
| Interrupted transmission and settlement | Confirm the evidence of eligibility after interruption and the recovery policy for failed or uncertain settlement. Delivery can remain unconfirmed even after bytes begin to flow. Use the specified safety invariants while the affected eligibility and recovery oracles stay blocked. |
| Version retirement and partial registration | Confirm existing-grant behaviour after separate retirement and disposition of an already-pinned envelope when registration is unconfirmed. Preserve the original commitment and lack of automatic scope expansion for corrections. |
| Full-scale fixtures and runtime evidence | Both committed manifests and all permanent fixture files are verified. Use the [dataset manifest](../acceptance/fixtures/manifest.json) and [storage-negative manifest](../acceptance/fixtures/storage-negative-manifest.json) as versioned inputs. Provide controlled runtime test hooks and capture integrated run records. The portable fixture evidence is available. Raw logs for the 30 November reference report and team-reported component results remain pending. [Portable evidence index](evidence/issue-8/README.md) |

[Open use case decisions](use-cases.md#source-discrepancies-and-open-decisions) · [Plan risks and blockers](acceptance-test-plan.md#17-risks-blockers-and-unresolved-integration-decisions)

## 8. Coverage Summary

The detailed cases reference all **27 functional requirements (FR-01 through FR-27)**, **20 non-functional requirements (NFR-01 through NFR-20)**, **12 proposal stories (S1 through S12)** and **15 use cases (UC-01 through UC-15)**. The coverage is defined by the individual test headers and expected results. The objective-level index below uses the acceptance plan's approved target wording.

| Objective | Approved acceptance target | Principal test specifications |
| --- | --- | --- |
| O1 | Validate and map 50 synthetic patient profiles and 1,000 valid clinical resources. Reject all 20 malformed fixtures with specific reasons. | TC-IMP-001, TC-IMP-002, TC-IMP-003 |
| O2 | Complete 1,000 successful encrypted storage round trips. Reject all 20 specified tampered-envelope or wrong-key cases. Find no plaintext clinical fields in inspected blockchain data or routine logs. | TC-STO-001, TC-STO-002, TC-STO-003, TC-VER-001, TC-SEC-001 |
| O3 | Execute at least 20 access-control cases. Block all specified denial cases without disclosing a clinical result or decryption key. All specified valid cases must succeed when dependencies are available. | TC-CON-001, TC-CON-002, TC-CON-003, TC-AUTH-001, TC-AUTH-002, TC-SEC-002 |
| O4 | Match all 10 labelled query fixtures exactly, with no cross-patient or out-of-scope disclosure. Match confirmed receipt commitments for 100% of successful gateway release attempts. Achieve p95 response time of at most 3 seconds across 100 authorised local clinical query requests on a documented machine, excluding initial import. | TC-QRY-001, TC-QRY-002, TC-QRY-003, TC-AUD-001, TC-AUD-002, TC-PERF-001 |
| O5 | Match the expected outcomes of all 10 research settlement cases. Credit the agreed test-credit fee exactly once for an approved eligible release. Denied or unfunded requests produce no payment. | TC-RES-001, TC-RES-002, TC-ERR-002, TC-ERR-003 |
| O6 | Demonstrate a reproducible synthetic prototype. Trace every merged feature to the approved scope. Use synthetic acceptance fixtures and require zero excluded integrations or real-money features. | TC-REP-001, TC-REP-002 |

## 9. References

- [Repository README](../README.md)
- [Requirements and acceptance targets](requirements.md)
- [User personas](user-personas.md)
- [Use case specification](use-cases.md)
- [Acceptance test plan](acceptance-test-plan.md)
- [Contract-to-gateway interface](contract-interface.md)
- [Frontend screen flow](design/frontend-screen-flow.md)
- [Approved proposal and work log](../proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.json)
- [Clinical query templates and semantics](../semantic/queries/README.md)
- [Labelled query fixtures](../semantic/queries/fixtures/query-fixtures.json)
- [Invalid FHIR fixture manifest](../semantic/fixtures/invalid/manifest.json)
- [Synthetic valid FHIR and RDF fixtures](../semantic/fixtures/valid/)
- [SHACL shapes](../semantic/shapes/careconsent-shapes.ttl)
- [Semantic check runner](../semantic/tools/check.py) and [Python reference implementation](../semantic/tools/semref.py)
- [Solidity test sources](../contracts/test/)
- [Frontend logic tests](../frontend/tests/logic.test.mjs), [browser E2E test runner](../frontend/tests/e2e/run.mjs) and [mock receipt digest implementation](../frontend/src/chain/receipts.ts)
