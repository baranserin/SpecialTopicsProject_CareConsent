# CareConsent integration-readiness assessment

## 1. Assessment scope and revision provenance

**Evidence snapshot — 7 December 2026.** Use this handoff to prepare component runs and identify what must be in place for Mode C. The readiness labels in Section 4 describe what can be exercised. Recorded execution statuses remain in the [acceptance cases] and [RTM]. The academic synthesis is in the [final project report](final-project-report-draft.md).

| Revision role | Commit | Capability or evidence boundary |
| --- | --- | --- |
| Documentation branch `docs/final-delivery-preparation` | `c9555f8e88a13286758d2394aacd7f47baec03eb` | Child of reviewed main. Contains the committed final-report draft. |
| Reviewed `main` | `5d81803bc5ccd4290c48c882d51fe1011e0c21f9` | Merged frontend, contracts, storage and Web3j adapters, semantic reference and fixtures. Backend HTTP exposes health and the development storage round trip. |
| Frontend PR #16 head | `aadb6d2a32310b17680b4eab77fafe0952dabf57` | Merged at `da96e42d5dbd45e4f50cb8f2ba5f28fade0e0bc8`. The live frontend client requires gateway authentication and records endpoints. |
| Earlier gateway tested by PR #16 | `c9938a0780d728f0fec3919d9a22884103c09456` | Pin for the reported cross-branch sign-in and record-flow checks. |
| Latest reviewed `origin/gateway_api` | `6a729498b3a2cc2a892d5f342f31c0c62278941c` | Unmerged. Includes wallet auth, FHIR/Jena import, records and corrections, sealed scopes, `ConsentGuard`, treatment request APIs and immutable research terms. Protected query, receipt and export orchestration remains open. |

The local refs and commit ancestry match the review pins. Treat runs with the earlier and later gateway commits as separate configurations. [Main][main] · [PR #16][pr16] · [Earlier gateway][gateway-old] · [Latest gateway][gateway] · [Live setup]

## 2. Module integration readiness

Module readiness reflects the outstanding work at that boundary. A module with partial evidence may still have component work ready to execute. **Baran** refers to Bahattin Baran Serin throughout. The owners and epics follow the structured proposal, including its assignment of project coordination to E6. [Proposal][proposal] · [Repository ownership](../../README.md#modules-and-features) · [Acceptance responsibilities](../acceptance-test-plan.md#16-responsibilities-and-module-dependencies)

| Module and epic | Primary / second member | Implemented capabilities | Missing dependency | Available evidence | Remaining work | Readiness |
| --- | --- | --- | --- | --- | --- | --- |
| Health record import and semantic model · E1 Import and model chronic-care records | Ayset Mammadova / Bahattin Baran Serin | Main has Python reference, ontology, shapes and fixtures. Gateway branch has patient binding, rules R01–R13, Jena RDF/SHACL and authenticated import. | Controlled live gateway and owner-bound corpus execution. | A1–A3 reference/fixture results, Java corpus and rejection test source, PR #16 import smoke. [Importer][importer] · [Java tests][import-tests] | Run the authenticated corpus and malformed/SHACL controls. Capture provenance and check import fault recovery with E2. | Controlled cross-branch execution ready |
| Encrypted storage and record verification · E2 Protect and verify stored record versions | Bahattin Baran Serin / Hasan Samet Yurtbilir | Main has AES-256-GCM envelopes, wrapped keys, protected manifest, dual Kubo pinning and anchored load. Cross-branch UI/API support pending registration and correction. | Registered workload, real private Kubo and dependency traces for storage and key faults. | PR #13 backend and Anvil report, PR #16 registration and correction smoke, verified storage fault definitions. [Storage][storage] · [Component report] | Run O2 volume, storage-negative and privacy cases. Resolve interrupted-import recovery with E1 and E5. | Partial component evidence |
| Consent contracts and access gateway · E3 Enforce patient-controlled sharing permissions | Hasan Samet Yurtbilir / Bahattin Baran Serin | Main has registry, grant, revocation and release-anchor contracts and adapter calls. Gateway branch has sealed scopes, grant linking and initial guard decisions. | Frontend request/scope wiring and a protected consumer of the guard with chain-time controls. | Foundry component report, C06–C23 guard and request API source. [Contract tests][consent-tests] · [Guard][guard] · [Request tests][request-tests] | Correlate request, manifest and confirmed grant. Wire guard before record decryption and at the final release boundary. | Partial component evidence |
| Clinical query workspace · E4 Answer bounded clinical-history questions | Ayset Mammadova / Bahattin Baran Serin | Main has T1–T5, ten labelled oracles and a disabled frontend query action. Gateway branch has import-time Jena mapping. | Template allowlist and bound query API, isolated datasets, projected responses and release orchestration. | A1 Python oracle results and versioned templates. [Query templates](../../semantic/queries/README.md) · [Query client][query-client] | Implement and test Jena execution, patient/field isolation, cleanup and the measured release path. | Blocked by missing integration |
| Patient dashboard and access history · E5 Explain and verify the patient's sharing history | Elif Naz Akdora / Enes Malik Çolak | Main frontend has wallet client, import, registration recovery, record states, chain events and payments. Protected record operations use the separate gateway. | Live request and scope APIs wired to the UI, compatible owner-scoped receipts, complete role workflows. | PR #16 browser and manual evidence, code for session memory and event-only Activity. [Frontend requirements](../../frontend/docs/requirements-status.md) · [Receipt verifier][receipt-client] | Wire requests and scope, verify delayed-auth handling, and display verified and delivery-unconfirmed history using the agreed receipt evidence. | Partial component evidence |
| Research sharing and test-credit settlement · E6 Demonstrate compensated research sharing within the agreed scope | Hasan Samet Yurtbilir / Enes Malik Çolak | Main has escrow, refusal/refund, settlement guards and payment history. Gateway branch binds immutable terms to a funded one-patient request. | Separate patient approval, live terms UI, field-limited export, eligible gateway attestation and retry oracle. | Foundry settlement checks, PR #16 manual refund, branch terms test source. [Settlement contract][settlement] · [Request tests][request-tests] | Bind approved terms to the Research grant and release. Exercise the ten settlement cases with balances and events. | Partial component evidence |
| Project coordination, acceptance tests and demo package · E6 Demonstrate compensated research sharing within the agreed scope | Enes Malik Çolak / Elif Naz Akdora | Versioned requirements, fixtures, RTM, test suite, Mode A/B/C runbook and final-report draft. | Pinned integrated candidate, attributable results, peer review and clean second-member Mode C replay. | Six reproduced Mode A checks, scoped team component reports, historical Issue #8 bundle. [Runbook] · [Issue #8 evidence] | Assign run owners, track blockers and reconcile evidence by candidate. Schedule independent replay once its prerequisites pass. | Independent reproduction required |

## 3. Integration findings register

### IR-01 — Missing protected release path

| Field | Assessment |
| --- | --- |
| Severity and status | **High. Open integration blocker.** |
| Source and trace | `5d81803` has chain writes and disabled query UI. `6a72949` has a decision service and no protected query/export/release controller. FR-12, FR-13, FR-16–FR-20, FR-23–FR-27, NFR-07, NFR-08, NFR-11–NFR-14. TC-CON-002, TC-QRY-001–003, TC-AUD-001, TC-RES-001–002, TC-ERR-001–003, TC-SEC-002 and TC-PERF-001. [ConsentGuard][guard] · [Chain adapter][chain-adapter] · [Query client][query-client] |
| Expected and inspected | An authenticated recipient passes initial consent before record keys are unwrapped. The gateway selects only allowlisted data, closes temporary datasets, rechecks current permission, and confirms the receipt anchor before sending content. Current source supplies individual guards, storage and contract steps. No integrated caller provides those guarantees across a response. |
| Impact and owners | Clinical and Research release, privacy, receipt reconciliation and latency are blocked. **Baran** owns gateway release, **Ayset** owns Jena execution, **Hasan** owns contract checks and attestation, **Elif** owns the live states, and **Enes** coordinates acceptance. |
| Closure and verification | Run one valid and one denied control on an instrumented candidate. Correlate initial decision, unwrap, dataset cleanup, final decision, anchor and first clinical byte. Complete C15a/C15b/C20 using documented time controls, the denied pre-transmission controls, and the Research release and settlement checks before accepting the workflow. [Mode C runbook][Runbook] · [Acceptance cases] |

### IR-02 — Missing frontend scope registration and confirmed grant/request linking

| Field | Assessment |
| --- | --- |
| Severity and status | **High. Open frontend/gateway integration blocker.** |
| Source and trace | `aadb6d2` computes and submits the on-chain grant and uses placeholder request handling. `6a72949` requires a registered scope for confirmed-grant linking. FR-10–FR-14, NFR-02, NFR-11, NFR-16. TC-CON-001, TC-CON-002 and TC-UI-001–002. [Frontend grant][grant-client] · [Request client][request-client] · [Scope endpoint][scope-controller] · [Grant linking][access-service] |
| Expected and inspected | The clinician submits a treatment request and the patient may refuse or approve a subset. The selected versions must resolve to the sealed manifest, and the request links to the confirmed grant. The browser does not register that manifest or perform the link. A wallet-confirmed grant can therefore be absent from the request flow or lack a resolvable gateway scope. |
| Impact and owners | Live Pending/Refused/Active transitions and the permitted selection are unproven. **Elif** owns frontend wiring, **Baran** owns scope and request APIs, **Hasan** owns the grant boundary, and **Enes** owns the acceptance record. |
| Closure and verification | Run C01–C05 with separate patient and clinician sessions. Capture the submitted and reduced lists, refusal, C03 pending confirmation, confirmed grant ID, sealed commitment and linked request state. Verify adding an unrequested version is refused and that invalid or expired states confer no release. Record the release part as blocked until IR-01 closes. [TC-CON-001](../test-cases.md#tc-con-001--exercise-treatment-request-patient-decision-and-visible-grant-states) |

### IR-03 — Receipt digest interoperability mismatch

| Field | Assessment |
| --- | --- |
| Severity and status | **High. Open interface and verification blocker.** |
| Source and trace | `aadb6d2` hashes canonical JSON details. The acceptance oracle at `5d81803` hashes the exact encrypted receipt bytes. FR-20, FR-21, FR-27, NFR-13, NFR-16. TC-AUD-001–002, TC-ERR-003 and TC-UI-001. [Receipt verifier][receipt-client] · [Contract formats](../contract-interface.md#31-canonical-values-and-hash-constructions) · [Compatibility oracle](../acceptance-test-plan.md#10-integration-and-end-to-end-testing) |
| Expected and inspected | The patient should verify the same commitment as the gateway and confirmed event for one release ID. The browser's current digest covers a different representation. Activity can show event metadata and an unverified state when receipt details are absent. |
| Impact and owners | A genuine encrypted receipt cannot be verified through the current browser rule. O4's 100% reconciliation is unproven. **Baran** owns receipt production and owner access, **Elif** owns Activity verification, **Hasan** owns chain compatibility, and **Enes** owns the evidence comparison. |
| Closure and verification | Agree how the patient verifier receives the required representation. For one nominal release compare SHA-256 of the exact encrypted bytes with the event and UI result. Run altered, absent, wrong-owner and chain-unavailable controls and record delivery uncertainty alongside the original commitment. |

### IR-04 — Potential interrupted-import retry and duplicate-version issue

| Field | Assessment |
| --- | --- |
| Severity and status | **Medium. Source-inspected risk. Runtime reproduction pending.** |
| Source and trace | In `6a72949` the validated bundle is stored one version at a time. In `aadb6d2` a service-unavailable import message says nothing was stored and retry is safe. FR-03, FR-05–FR-08 and FR-27. Relevant existing cases are TC-IMP-001, TC-STO-001 and TC-VER-001. The retry check below is a targeted integration retest. [Import loop][importer] · [Per-version storage][storage] · [Import failure message][import-client] |
| Expected and inspected | When completion is uncertain, the caller needs a truthful outcome and a safe way to reconcile or resume. Earlier writes may remain if a later version fails. Pending-registration recovery resumes versions already stored and covers a different stage. |
| Impact and owners | A repeated import could create extra versions or leave pending objects the user did not expect. **Baran** owns persistence/retry semantics, **Ayset** owns bundle/record identity, **Elif** owns actionable UI states, and **Enes** owns test evidence. |
| Closure and verification | Use a disposable synthetic bundle and a controlled storage interruption with an observable earlier write. Compare fixture resource counts, manifest and pending IDs before and after recovery. Require the agreed recovery behaviour to preserve existing versions without unexpected duplicates and to reflect known or uncertain state accurately. Keep registration-interruption evidence separate. |

### IR-05 — Potential delayed authentication response during wallet changes

| Field | Assessment |
| --- | --- |
| Severity and status | **Medium. Source-inspected risk. Runtime reproduction pending.** |
| Source and trace | In `aadb6d2` the gateway client installs the token before the wallet hook compares the result with the latest account and chain. The mismatch branch throws without explicitly revoking the returned session. Ordinary logout clears the local token and contacts the gateway on a best-effort basis. FR-01, FR-02, NFR-02–NFR-04. TC-AUTH-001. [Gateway wallet client][wallet-client] · [Wallet hook][wallet-hook] · [Gateway sessions][sessions] |
| Expected and inspected | An abandoned sign-in response should not become the active browser session, and the server must honour invalidation. The existing reported browser control exercises removal of account permission after sign-in. The delayed-response boundary remains unverified. |
| Impact and owners | Local bearer state or a stale server session could remain inconsistent with the wallet state. **Elif** owns browser state, **Baran** owns session invalidation, and **Enes** owns the acceptance record. |
| Closure and verification | Add a defensive session-lifecycle test using a controlled delayed completion. Assert there is no stale authenticated workspace or retained browser token after account or network changes. Verify server rejection of an invalidated session and that subsequent normal sign-in still succeeds. Retain only status and timing metadata. |

## 4. Acceptance readiness matrix

| Label | Classification | Cases |
| --- | --- | ---: |
| Main | Main component execution ready | 2 |
| Cross-branch | Controlled cross-branch execution ready | 4 |
| Partial | Partial component evidence | 13 |
| Blocked | Blocked by missing integration | 9 |
| Independent | Independent reproduction required | 1 |
| **Total** | | **29** |

Requirement IDs and objectives follow the detailed cases. The next action is the first useful run or preparation step. For a blocked case, an available component or oracle check can proceed while the integrated case waits for its named prerequisite. [Acceptance cases] · [RTM] · [Requirements](../requirements.md)

| Case | Requirements · objectives | Existing evidence | Readiness | Missing prerequisite or execution setup | Next verification action | Owners |
| --- | --- | --- | --- | --- | --- | --- |
| TC-AUTH-001 | FR-01, FR-02, NFR-02, NFR-03, NFR-04 · O3 | PR #16 live roles and normal account-permission logout. | Cross-branch | Isolated real gateway and test roles with account/chain controls. | Run role, account, chain and old-session checks. Add the IR-05 lifecycle regression. | Baran, Elif |
| TC-AUTH-002 | FR-01, FR-02, NFR-02, NFR-03 · O3 | Gateway auth and expiry HTTP tests cover A01–A08 in source. PR #16 covered selected variants. | Cross-branch | Pinned auth stack and controllable challenge expiry. | Run the existing auth and expiry classes, then retain each A01–A08 API result and protected-operation control. | Baran, Elif |
| TC-IMP-001 | FR-03, FR-04, FR-05, NFR-09, NFR-20 · O1 | A2/A3 corpus, Java mapping assertions and PR #16 smoke. | Partial | Authenticated patient bindings and full corpus execution. | Run Java corpus mapping checks. Import the 50 bundles through the owning sessions and reconcile all 1,000 versions, types and source identifiers. | Ayset, Baran |
| TC-IMP-002 | FR-03, FR-04, NFR-09 · O1 | A1 matched all 20 rule/field pairs, importer source checks no writes, PR #16 exercised N01. | Cross-branch | Pinned import API and observable storage/registry baseline. | Submit N01–N20 through authenticated import and compare exact rule/field output and unchanged storage/registration. | Ayset, Baran |
| TC-IMP-003 | FR-01, FR-03, FR-04, FR-05, NFR-02, NFR-09 · O1 | Ownership, required RDF subject and decimal-typing Java tests in source. | Cross-branch | Gateway test seam before SHACL and controlled wallet binding. | Run foreign-patient, missing-subject and datatype controls with storage observation and a valid control. | Ayset, Baran |
| TC-STO-001 | FR-06, FR-07, FR-08, FR-09, NFR-01, NFR-04, NFR-05, NFR-06, NFR-10 · O2 | Merged pipeline, Anvil component report and PR #16 registration smoke. | Partial | Full registered corpus, private Kubo and protected key traces. | Prove one digest-before-unwrap control, then record 1,000 encrypted round trips with owner, digest and freshness evidence. | Baran, Hasan |
| TC-STO-002 | FR-08, FR-09, FR-26, NFR-01, NFR-04, NFR-10 · O2 | Storage tamper/wrong-key tests and 20 pinned fault definitions. | Partial | Ten eligible registered versions and controlled fault seams. | Run ST-X01–ST-X20 with clean controls, then the registry subcases. Verify gate order and no plaintext or key disclosure. | Baran, Hasan |
| TC-STO-003 | FR-07, FR-09, FR-26, NFR-02, NFR-04, NFR-05, NFR-06 · O2 | Owner-scoped record reads and protected key-service source. | Partial | Authorised release control and sanitised manifest/key call traces. | Run existing key-service component controls now. When the release path exists, compare allowed, wrong-role and unwrap-failure requests. | Baran, Hasan |
| TC-CON-001 | FR-10, FR-11, FR-12, FR-13, FR-14, NFR-02, NFR-11, NFR-16 · O3 | Gateway HTTP source covers metadata for C01, C02, C04 and C05. | Partial | Real request UI and gateway linkage, confirmation control and release endpoint. | Run the request HTTP suite, then replay C01–C05 with observed UI, confirmed grant and specified release denial. | Elif, Baran, Hasan |
| TC-CON-002 | FR-01, FR-11, FR-12, FR-13, FR-17, FR-20, NFR-02, NFR-07, NFR-11 · O3 | C06–C23 guard and request HTTP source. | Partial | Actual direct-release API and controlled chain, final check and anchor. | Run the guard/request component tests. Replay the full matrix and C15a/C15b/C20 after instrumenting release. | Hasan, Baran |
| TC-CON-003 | FR-12, FR-13, FR-20, NFR-02, NFR-11 · O3 | Foundry source and reported contract suite. | Main | Documented Foundry setup, caller roles and clean local test chain or fixture state. | Run `forge test --match-contract ConsentManagerTest -vvv` from `contracts/` and retain the C24–C27 caller and state evidence. | Hasan, Baran |
| TC-QRY-001 | FR-12, FR-16, FR-17, FR-18, FR-19, FR-27, NFR-07, NFR-12, NFR-16 · O4 | T1–T5 and ten reproduced Python oracle outcomes. | Blocked | Bound template execution in Jena and protected query release. | Check the pinned oracle and interval, then compare QF01–QF10 with actual Jena rows, order and version provenance once wired. | Ayset, Baran |
| TC-QRY-002 | FR-12, FR-16, FR-17, FR-26, FR-27, NFR-02, NFR-07, NFR-16 · O3, O4 | Template list and disabled query UI. | Blocked | Real query API, allowlist and controlled dependency outcomes. | Prepare the existing unsupported-input and result-class fixtures. On the live API compare QF03 empty with denial and unavailable, and verify the template boundary. | Ayset, Baran, Elif |
| TC-QRY-003 | FR-16, FR-17, FR-19, FR-26, NFR-07, NFR-12 · O4 | Reference data selection and QF09 projection oracle. | Blocked | Temporary Jena datasets and lifecycle instrumentation. | Prepare QF09 and paired patient scopes. Compare populated/projected data and dataset closure after success and failure. | Ayset, Baran |
| TC-AUD-001 | FR-20, FR-21, FR-26, NFR-05, NFR-06, NFR-13 · O4 | Chain adapter and contract anchor tests. | Blocked | Receipt producer, final consent, confirmed anchor and first-byte trace. | Run the contract anchor control, then correlate exact receipt bytes, confirmed event and transmission ordering on clinical release. | Baran, Hasan |
| TC-AUD-002 | FR-01, FR-20, FR-21, FR-27, NFR-02, NFR-05, NFR-06, NFR-13, NFR-16 · O4 | Event-only Activity and mock-format verifier. | Blocked | Owner-scoped receipt data, interoperable digest and delivery state. | Capture the event-only baseline. With the agreed format, exercise verified, altered, missing and delivery-unconfirmed history. | Elif, Baran, Enes |
| TC-RES-001 | FR-11, FR-12, FR-20, FR-22, FR-23, FR-24, FR-25, FR-26, FR-27, NFR-02, NFR-07, NFR-13, NFR-14, NFR-20 · O5 | Foundry settlement cases, reported refund and branch terms source. | Blocked | Separate approval, eligible export, attestation and release reconciliation. | Run contract escrow and duplicate controls now. Record R01–R10 and subvariants with request, release, event and balance evidence after integration. | Hasan, Baran, Enes |
| TC-RES-002 | FR-11, FR-12, FR-22, FR-23, FR-24, NFR-02, NFR-07, NFR-14, NFR-16, NFR-20 · O5 | Funded terms and field allowlist tests exist on the branch. | Partial | Approved Research scope and actual field projection. | Run terms HTTP tests. Then compare the approved two-field export with the identifier marker, changed terms and Treatment controls. | Hasan, Baran, Elif |
| TC-VER-001 | FR-05, FR-06, FR-07, FR-08, FR-09, FR-11, FR-12, FR-15, NFR-01, NFR-05, NFR-07, NFR-10 · O2, O3 | Branch correction tests and PR #16 manual linked version. | Partial | Protected freshness evidence and real old-grant checks on both versions. | Register the correction from a clean baseline and verify the predecessor. Compare later old-grant requests for the original and the correction. | Baran, Hasan, Ayset, Elif |
| TC-ERR-001 | FR-09, FR-17, FR-20, FR-26, FR-27, NFR-04, NFR-07, NFR-13, NFR-16 · O2, O4, O5 | Storage fail-closed tests and PR #16 unavailable UI check. | Partial | Integrated release control and storage, key and chain fault instrumentation. | Rerun storage fault checks. Once admitted, record first clinical byte, cleanup and receipt/settlement state for each pre-transmission fault. | Baran, Ayset, Hasan, Elif |
| TC-ERR-002 | FR-12, FR-20, FR-25, FR-26, FR-27, NFR-02, NFR-13, NFR-14, NFR-16 · O4, O5 | Contract duplicate guards and planned recovery oracle. | Blocked | Retry identity and an agreed uncertain-transaction reconciliation path. | Run the existing duplicate contract controls, then restore dependencies and compare valid/revoked retries and existing confirmed state before any repeat write. | Baran, Hasan |
| TC-ERR-003 | FR-20, FR-21, FR-24, FR-25, FR-26, FR-27, NFR-07, NFR-13, NFR-14, NFR-16 · O4, O5 | Contract anchoring capability and planned transport controls. | Blocked | Instrumented first-byte boundary and agreed interrupted-export settlement oracle. | Set up the documented pre/post-transmission observations. On the candidate assert delivery unconfirmed, preserve the anchor and reconcile payment under the agreed rule. | Baran, Hasan, Elif |
| TC-SEC-001 | FR-06, FR-07, FR-08, FR-17, FR-21, FR-23, NFR-04, NFR-05, NFR-06, NFR-07 · O2, O3, O4, O5 | Chain ABI/storage and auth/request logging component evidence. | Partial | Marker-based candidate workload across real query, receipt and export. | Inspect component logs and chain artifacts now. Later correlate markers across ciphertext, responses, logs, calldata and events. | Baran, Hasan, Ayset, Elif |
| TC-SEC-002 | FR-01, FR-12, FR-16, FR-17, FR-21, FR-23, FR-26, NFR-02, NFR-04, NFR-07, NFR-11 · O3, O4, O5 | Guard concurrency, copied-identifier checks and request role boundaries in source. | Partial | Real query/history/export APIs and observation of dataset and key boundaries. | Run existing isolation tests then compare paired authorised sessions and the documented denial controls at each protected endpoint. | Baran, Ayset, Hasan |
| TC-PERF-001 | FR-16, FR-17, FR-20, NFR-08, NFR-13 · O4 | Pinned workload of 100 requests. | Blocked | Measurable integrated release path and documented local machine/setup. | Verify workload order and pre-import. When admitted, capture all 100 outcomes and timings and compute the 95th sorted complete time for a valid run. | Ayset, Baran, Enes |
| TC-UI-001 | FR-10, FR-11, FR-13, FR-14, FR-21, FR-22, FR-23, NFR-15, NFR-16 · O3, O4, O5 | Reported responsive browser checks and patient UI source. | Partial | Live patient decisions and verified and delivery-unconfirmed history. | Rehearse the patient layout at smartphone size and laptop. Repeat with real consent actions, terms, keyboard/focus and history. | Elif, Enes, Baran |
| TC-UI-002 | FR-14, FR-16, FR-19, FR-22, FR-23, FR-25, FR-26, FR-27, NFR-15, NFR-16 · O3, O4, O5 | Role shells, disabled controls and typed failure states. | Partial | Live desktop clinician/researcher actions and representative outcomes. | Check role navigation now. Run the actual request, query, export and failure states with gateway evidence once wired. | Elif, Baran, Enes |
| TC-REP-001 | NFR-17, NFR-18, NFR-20 · O6 | Versioned repo, roster, RTM and portable evidence audit. | Main | Pin the comparison baseline. Obtain final peer review and actual results when available. | Enumerate merged features on reviewed main against A1–A5/E1–E6 and repeat the inventory at the final candidate. | Enes, Elif, module leads |
| TC-REP-002 | NFR-17, NFR-18, NFR-19, NFR-20 · O6 | Independent Mode A replay. Integrated demonstration pending. | Independent | Clean second-member environment and pinned, documented Mode C candidate. | Assign a named second member to replay Mode A and admitted components now. Request integrated replay when the gate in Section 7 passes. | Enes, Elif, designated second member |

## 5. Integration dependency sequence

Solid arrows denote runtime prerequisites for the protected paths shown. The dated component evidence and existing source establish the available inputs. The clinical and research paths after preparation are target integration. The diagram covers responses that carry protected content. The zero-row receipt oracle remains open. [Release design](../backend-architecture.md#3-release-state-machine-implemented-in-a-later-phase) · [Open integration decisions][Acceptance plan]

```mermaid
flowchart LR
    A["Authenticated role and registered versions"] --> G["Confirmed grant and resolvable sealed scope"]
    T["Funded request and approved Research terms"] --> P["Research projection"]
    G --> C["Initial ConsentGuard decision"]
    C --> Q["Verified storage and scoped Jena dataset"]
    C --> P
    Q --> F["Final consent check"]
    P --> F
    F --> H["Confirmed encrypted receipt anchor"]
    H --> R["Protected response attempt"]
    R -->|"Eligible research only"| S["Gateway attestation and settlement"]
```

**Hard dependencies.** Register the sealed scope before linking the confirmed grant through the treatment request API. A protected release needs a valid grant and verified full scope before record-key unwrap, then a final consent check and confirmed receipt before transmission. A Treatment request-link UI is needed for the coordinated treatment walkthrough. The guard itself evaluates the grant, caller, purpose, patient and version list without a request-link parameter. Research settlement additionally needs approved terms, matching funded request, an eligible release attempt and trusted attestation. The receipt anchor alone does not establish eligibility. [Request service][access-service] · [Guard][guard] · [Settlement contract][settlement]

**Recommended handoff order.** The ordering helps isolate failures. Component checks and owner work can proceed in parallel when their own prerequisites are available.

1. **Baran and Elif** pin a controlled auth/records setup. Run sign-in, owner-scoped import, wallet registration, pending recovery and correction before moving the walkthrough to sharing. **Ayset** supplies the corpus and mapping controls.
2. **Elif and Baran** wire request creation/listing/refusal, approve the chosen scope and link the confirmed grant. **Hasan** supplies the account, confirmation and expiry controls. Run request API and guard suites independently during wiring.
3. **Ayset and Baran** connect authorised versions to an isolated Jena dataset and execute the five bound templates. Build the Research projection against the allowlist in parallel. Verify dataset cleanup and denied boundary calls.
4. **Baran, Hasan and Elif** agree receipt bytes and owner access. Connect final consent, anchor confirmation, first-byte trace and patient history. Agree zero-row, interruption and retry oracles with **Enes** before scoring affected cases.
5. **Hasan and Baran** connect separately approved Research terms, eligible export and settlement. **Elif** exercises review and feedback in the applicable workspaces. **Enes** gates Mode C, records the clinical and Research walkthroughs, then coordinates the acceptance suites and independent replay.

## 6. Verification evidence reconciliation

### Team-reported execution

| Source | Reported result | Scope |
| --- | --- | --- |
| PR #16 at `aadb6d2` | **76/76** logic tests | Frontend logic and gateway client checks. |
| PR #16 at `aadb6d2` | **273/273** E2E checks | Synthetic browser, headless Edge, wallet shim, isolated Vite and Anvil. The PR reports repeated normal and CPU-throttled runs. |
| PR #16 at `aadb6d2` | **62/62** gateway checks | Earlier gateway `c9938a0780d728f0fec3919d9a22884103c09456`, in-memory database, private Kubo and isolated Anvil. Auth, records, pending recovery and correction smoke. The later guard/request tests were outside this configuration. |
| PR #16 at `aadb6d2` | **14/14** chain checks | Persistent manual-chain harness, restart, crash and clock catch-up. |
| PR #16 manual | **26 unique registered versions across 25 records** | Real MetaMask, including 23 resumed pending registrations and one correction. Owner and digest comparisons reported. Research example funded, refused and refunded. |
| PR #16 replay of `7cd565ebb1060494b96d21b9c18a4a13737ff4bd` | **262/262 twice** | Successful runs of the earlier frontend under the PR author's setup. |

Keep **262/262 versus 245/262** open. The two reruns show the earlier frontend can complete the suite and do not identify why 17 checks were unsuccessful in the prior run. Obtain assertion-level logs and match frontend, browser, Vite, Anvil, wallet shim and host conditions. The separate **101/116 versus 116/116** discrepancy also remains open. Earlier Foundry **76/76**, backend default **199/199** and live Anvil **9/9** are team reports. The latter includes chain-anchored storage with fake Kubo. [PR #16][pr16] · [Live setup] · [Component report] · [Historical RTM evidence](../requirements-traceability-matrix.md#evidence-and-status)

### Source-inspected coverage at `6a72949`

| Cases | Source assertion | Boundary still due |
| --- | --- | --- |
| C06–C14 | Full scope/subset approval and denial for missing grant, recipient, purpose, patient, membership, controlled contract refusal and manifest mismatch. C13 uses a chain double. | Protected response and actual chain/HTTP evidence. |
| C15–C21 | T−1, T and T+1, revocation, repeated guard decision and mixed-patient scope. C20 compares guard decisions before/after revocation. | C15a/C15b, denial of a previously successful HTTP request when replayed after revocation in C19, and prepared-response discard and transmission in C20. |
| C22–C23 | MockMvc rejects absent or wrong-role sessions at the implemented request, scope, linking and terms boundaries. | The clinical query endpoint, including the C23 Researcher role denial. |
| TC-SEC-002 | 20 concurrent guard decisions per patient, disjoint scopes, copied-ID and record-key unwrap assertions. Request HTTP test denies another patient's copied request ID. | Actual concurrent datasets and response markers, direct history/export checks and observed dependency boundaries. |

The new source is attributable to `7d0b623` and `377e70d` on the gateway branch. Its assertions inform the matrix without adding to the reported 62 checks. [Guard matrix][guard-tests] · [Request API tests][request-tests] · [Acceptance cases]

### Independently reproduced Mode A on 7 December

The table records a summary of the prior 7 December integration review, which used Anaconda Python 3.14.6 and Git 2.56.1.windows.1 on Windows at reviewed main. The final execution of each documented check exited 0. A separate transcript for that execution is not currently published. The historical Issue #8 artifacts document earlier runs and retain their original execution dates and revisions. [Exact Mode A commands](../demo-script.md#mode-a--reference-and-fixture-verification) · [7 December report](final-project-report-draft.md#184-independently-reproduced-portable-mode-a) · [Issue #8 evidence]

| Check | Exit | Observed |
| --- | ---: | --- |
| A1 Semantic reference | 0 | 39 PASS lines, 20 exact malformed rule/field outcomes and ten Python query cases. QF02 returned `P01/ms05`, `P01/ms04` in order. |
| A2 Generator verify | 0 | All 52 permanent files verified. |
| A3 Fixture audit | 0 | 49 pinned blobs, 50 bundles, 1,000 reference-mapped resources and 1,050 entries. Verified 20 storage fault definitions and 100 workload requests, among the fixture oracles. |
| A4 Generator negative checks | 0 | 18 PASS lines. Two actual generations matched all 52 files. Junction rejection executed. Seven probes used simulated inputs. Windows blocked symbolic-link creation with WinError 1314. |
| A5 RTM verification | 0 | 47 requirements, 12 stories, 15 use cases, 29 cases, six objectives, 221 bidirectional links and 685 relationships. Protected rows, statuses and historical evidence digests matched. |
| A6 Published evidence | 0 | Seven published files matched pinned `29d0c3461a17547eb8d9dcc503992a528a54e683` by bytes and SHA-256 and matched the checkout under the documented text rule. |

These results verify the reference, fixture bytes and traceability/evidence checks. A4's storage-fault inputs describe the runtime tests. Its executed failure probes concern fixture generation. Java/Jena, runtime SPARQL, Kubo, wallet/browser and integrated release testing require separate runs. This handoff records the prior execution and adds no new application run. [Evidence boundary](../evidence/issue-8/README.md#acceptance-boundary)

## 7. Integration entry and exit gates

| Gate | Measurable conditions and required record |
| --- | --- |
| Start controlled component execution | Record the exact frontend, gateway if used, contract and fixture revisions, expected cases, owner, environment, mock settings and real/fake dependencies. Confirm the selected run's documented prerequisites and smoke control. Use disposable state for browser, time and fault tests. Record case IDs, exact commands, exit/results and gaps. |
| Start integrated Mode C | Identify a pinned integrated build and admit only steps whose dependencies pass preflight. Require gateway-authenticated roles with mocks disabled, matching chain 31337, expected bytecode and gateway allowlisting, confirmed reads/writes, private manifest/keys, and two mutually peered loopback Kubo nodes with no public bootstrap. Demonstrate the synthetic pin/retrieve/digest/decrypt control, Jena SHACL and SPARQL paths, an authorised and a denied protected control, and receipt/first-byte instrumentation. Confirm the applicable query, receipt and transport oracles. Funded Research additionally requires separate approval, projection and eligible settlement. Record any gated step as blocked. |
| Accept a defect retest | Preserve the original observed discrepancy or source-risk record. Pin the fix SHA and fixtures, repeat the relevant control and regression checks, compare expected and actual outcomes, and retain attributable evidence. Run adjacent nominal and refusal paths where the change crosses a requirement boundary. If runtime reproduction or a required oracle is still absent, record that gap. |
| Select the final acceptance candidate | Identify one versioned build with a documented dependency set and evidenced preflight for the required workflows. Check the merged feature inventory against A1–A5/E1–E6, named owners, versioned artifacts and synthetic-only scope. Review unresolved defects/oracles with owners and record which cases the candidate admits. Candidate selection starts attributable acceptance execution. |
| Accept the candidate | Retain qualifying actual results for all six objectives and apply the proposal Definition of Done. Verify nominal and refusal outcomes, gateway/contract authorisation, version and receipt traceability, sensitive-data inspection, reproducibility within scope, and named ownership with peer review and usable screens. Failed, blocked or unexecuted mandatory results keep acceptance open. |
| Request independent second-member reproduction | Supply the pinned integrated candidate, versioned setup, fixture digests, available dependencies, expected demonstration and evidence form to a named second member for a clean setup. The operator records actual commands, nominal workflows and representative refusals/failures, outcomes and epic/owner trace. A same-workstation fixture comparison covers portable reproduction only. |

The existing exit targets are **O1** 50 profiles, 1,000 clinical resources and all 20 malformed cases rejected with reasons. **O2** requires 1,000 encrypted round trips, all 20 specified storage negatives rejected and zero plaintext clinical fields in inspected chain and logs. **O3** requires at least 20 access-control cases, every specified denial withholding results and keys, and every valid case succeeding when dependencies are available. **O4** requires 10/10 exact query outcomes, zero out-of-scope disclosure, 100% successful-release receipt reconciliation and p95 ≤ 3 seconds across 100 authorised local requests excluding import. **O5** requires all ten settlement cases, crediting the agreed fee exactly once for an eligible release and zero payment for denied or unfunded requests. **O6** requires traceable merged features, reproducible synthetic operation and zero excluded integrations or real-money features. [Approved targets](../acceptance-test-plan.md#7-acceptance-targets-o1o6) · [Entry, exit and Definition of Done](../acceptance-test-plan.md#13-entry-and-exit-criteria) · [Second-member procedure](../demo-script.md#second-member-reproduction)

## 8. Owner-specific next actions

| Owner | Required implementation handoff | Acceptance and evidence handoff |
| --- | --- | --- |
| **Baran** | Supply the isolated gateway candidate and API contracts. Complete protected release, receipt and retry handling with Ayset/Hasan. Resolve or bound IR-04 storage recovery and IR-05 server invalidation. | Capture auth and records controls, owner/digest and unwrap ordering, chain timestamps, anchor/first-byte ordering and clean dependency fault results. |
| **Elif** | Wire scope registration, request status/refusal and confirmed grant linking, then terms review and receipt verification. Align import and wallet state with actual gateway outcomes. | Run the wallet lifecycle and interrupted-registration checks, match E2E replay environments, and capture patient and recipient workflow and status observations. |
| **Ayset** | Deliver the allowlisted Jena query service with isolated temporary datasets, clinical projections and lifecycle cleanup. Keep corpus and provenance mappings pinned. | Provide authenticated import and SHACL evidence, exact QF01–QF10 comparisons, paired patient isolation and the workload order for O4. |
| **Hasan** | Supply the confirmed-chain, expiry and revocation controls and contract interface support. Align Research approval, release linkage, attestation and settlement rules with Baran. | Retain C24–C27 caller/event results, exact expiry blocks, and R01–R10 event/balance reconciliation with duplicate controls. |
| **Enes** | Coordinate decisions and handoffs. Keep requirements, fixtures, protected mappings and thresholds as the agreed baselines. | Maintain attributed run records, classify blockers and retests, reconcile component evidence and coordinate Mode C, final scope review, human review and a named second-member replay. Collect stakeholder findings only from actual sessions. |

## 9. Evidence limitations

**O1–O6 remain open.** The 7 December review independently reproduced Mode A. Application evidence is limited to attributed team reports and source inspection at the listed revisions. The latest gateway matrix tests, full private-Kubo storage workload, live query/release/receipt path, research export and settlement, integrated latency, human peer review and independent Mode C replay still require qualifying records. IR-04 and IR-05 remain source-inspected risks. Maintain both E2E discrepancies and the Windows symbolic-link limitation in subsequent evidence summaries. Avoid aggregating unrelated suites into an integrated pass total. [RTM] · [Final project report](final-project-report-draft.md#20-objective-results-and-evaluation-framework) · [Evidence rules](../acceptance-test-plan.md#14-test-execution-status-and-evidence-management)

[proposal]: ../../proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.json
[acceptance cases]: ../test-cases.md
[acceptance plan]: ../acceptance-test-plan.md#17-risks-blockers-and-unresolved-integration-decisions
[RTM]: ../requirements-traceability-matrix.md
[Runbook]: ../demo-script.md
[Issue #8 evidence]: ../evidence/issue-8/README.md
[Component report]: ../contracts-test-report.md
[Live setup]: ../../frontend/docs/live-mode-setup.md
[main]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/tree/5d81803bc5ccd4290c48c882d51fe1011e0c21f9
[pr16]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/pull/16
[gateway-old]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/tree/c9938a0780d728f0fec3919d9a22884103c09456
[gateway]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/tree/6a729498b3a2cc2a892d5f342f31c0c62278941c
[storage]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/5d81803bc5ccd4290c48c882d51fe1011e0c21f9/backend/src/main/java/com/careconsent/gateway/storage/StoragePipeline.java#L111
[chain-adapter]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/5d81803bc5ccd4290c48c882d51fe1011e0c21f9/backend/src/main/java/com/careconsent/gateway/chain/ChainClient.java#L98
[consent-tests]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/5d81803bc5ccd4290c48c882d51fe1011e0c21f9/contracts/test/ConsentManager.t.sol#L298
[settlement]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/5d81803bc5ccd4290c48c882d51fe1011e0c21f9/contracts/src/ResearchSettlement.sol#L157
[query-client]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/aadb6d2a32310b17680b4eab77fafe0952dabf57/frontend/src/api/clinicalQueries.ts#L64
[grant-client]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/aadb6d2a32310b17680b4eab77fafe0952dabf57/frontend/src/chain/grants.ts#L76
[request-client]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/aadb6d2a32310b17680b4eab77fafe0952dabf57/frontend/src/api/requests.ts#L23
[receipt-client]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/aadb6d2a32310b17680b4eab77fafe0952dabf57/frontend/src/chain/receipts.ts#L12
[import-client]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/aadb6d2a32310b17680b4eab77fafe0952dabf57/frontend/src/components/ImportRecords.tsx#L51
[wallet-client]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/aadb6d2a32310b17680b4eab77fafe0952dabf57/frontend/src/wallet/wallet.ts#L392
[wallet-hook]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/aadb6d2a32310b17680b4eab77fafe0952dabf57/frontend/src/wallet/useWallet.ts#L195
[importer]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/6a729498b3a2cc2a892d5f342f31c0c62278941c/backend/src/main/java/com/careconsent/gateway/semantic/HealthRecordImporter.java#L97
[import-tests]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/6a729498b3a2cc2a892d5f342f31c0c62278941c/backend/src/test/java/com/careconsent/gateway/semantic/HealthRecordImporterTest.java#L110
[scope-controller]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/6a729498b3a2cc2a892d5f342f31c0c62278941c/backend/src/main/java/com/careconsent/gateway/access/ScopeController.java#L43
[access-service]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/6a729498b3a2cc2a892d5f342f31c0c62278941c/backend/src/main/java/com/careconsent/gateway/access/AccessRequestService.java#L150
[guard]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/6a729498b3a2cc2a892d5f342f31c0c62278941c/backend/src/main/java/com/careconsent/gateway/access/ConsentGuard.java#L73
[sessions]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/6a729498b3a2cc2a892d5f342f31c0c62278941c/backend/src/main/java/com/careconsent/gateway/auth/SessionStore.java#L70
[guard-tests]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/6a729498b3a2cc2a892d5f342f31c0c62278941c/backend/src/test/java/com/careconsent/gateway/access/ConsentDecisionMatrixTest.java#L135
[request-tests]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/6a729498b3a2cc2a892d5f342f31c0c62278941c/backend/src/test/java/com/careconsent/gateway/access/AccessEndpointsTest.java#L233
