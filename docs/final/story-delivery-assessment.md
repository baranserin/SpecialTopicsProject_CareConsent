# CareConsent story delivery assessment

## 1. Assessment rules and provenance

**Evidence snapshot — 7 December 2026.** Use this register to decide what each story owner can verify next and what evidence is needed before entering a final status. The approved title is the proposal's `want` field. The quoted Given/When/Then criteria are the original `ac` fields. Direct requirements, use cases and related planned cases come from the RTM's story rows. The detailed cases provide the cross-cutting requirements and execution oracles. [Structured proposal][proposal] · [Story rows in the RTM][rtm] · [Acceptance cases][cases]

| Revision role | Exact pin | Evidence boundary |
| --- | --- | --- |
| Documentation branch `docs/final-delivery-preparation` | `56c659110732738c5afda9d5aa88d8bf062aa090` | Contains the committed report, integration assessment and final submission checklist. |
| Reviewed application `main` | `5d81803bc5ccd4290c48c882d51fe1011e0c21f9` | Merged application, semantic reference, fixtures and acceptance documents. |
| Frontend PR #16 head | `aadb6d2a32310b17680b4eab77fafe0952dabf57` | Included in main via merge `da96e42d5dbd45e4f50cb8f2ba5f28fade0e0bc8`. |
| Earlier gateway tested by PR #16 | `c9938a0780d728f0fec3919d9a22884103c09456` | Pin for the reported cross-branch authentication and record-flow checks. |
| Latest reviewed gateway | `6a729498b3a2cc2a892d5f342f31c0c62278941c` | Unmerged. Adds scopes, consent guard, request handling and terms beyond the earlier tested pin. |

The local commits and tracking refs match these review pins. The proposal still records the Proposal stage with `storyDelivery` unset. This document preserves the prior provisional baseline. [Reviewed main][main] · [PR #16][pr16] · [Earlier gateway][older-gateway] · [Latest gateway][gateway] · [Final report assessment](final-project-report-draft.md#19-story-delivery-assessment)

| Workbench `status` | Use at final review |
| --- | --- |
| `delivered` | The original story criteria and applicable Definition of Done checks are met on the final candidate. Link the attributable results and record human review and final delivery sign-off. |
| `partial` | An attributable part of the user workflow exists and one or more approved acceptance or evidence conditions remain open. The note names the gap. |
| `not` | The approved end-user action is unavailable. Templates, design, oracles and disabled UI may still provide useful supporting evidence. |

**Implementation availability** identifies the exact tree containing the capability. **Component verification** records a run and its real, fake or mock dependencies. **Source inspection** identifies assertions without an execution result for the inspected revision. **Integrated acceptance** requires the applicable candidate workflow, expected and observed outcomes and attributable evidence. **Human review** checks that the evidence meets the story and scope. **Final delivery sign-off** authorises the Workbench status. A merge, working screen or successful component run alone leaves the remaining stages open. [Acceptance entry and exit criteria](../acceptance-test-plan.md#13-entry-and-exit-criteria) · [Workbench Delivery fields][checklist]

## 2. Story delivery dashboard

**Provisional total — 0 `delivered`, 10 `partial`, 2 `not`.** Primary and deputy are the approved module owners, shown as short names here. Baran is Bahattin Baran Serin. Contributing epics denote interfaces needed for the story and do not change its ownership. Use the closure records for acceptance and run evidence. [Proposal module ownership][proposal] · [Integration entry gates][integration-gates]

| Story and original title | Epic · primary / deputy · contributors | Status | Available implementation and strongest evidence | Remaining condition and blocker | Next verification action |
| --- | --- | --- | --- | --- | --- |
| S1 — import a structured medication, allergy, condition or observation record | E1 · Ayset / Baran · E2, E5 | `partial` | Main reference and merged browser import client, gateway importer. A1–A3 and PR #16 import smoke. | Authenticated full-corpus provenance and exact pre-registration rejection. IR-04 affects interrupted import. | Run Java mapping/SHACL and authenticated import controls, then reconcile the corpus. |
| S2 — store an encrypted and verifiable version of each accepted record | E2 · Baran / Hasan · E1, E5 | `partial` | Merged storage and registry, gateway record and status APIs. Reported anchored adapter tests and live registered-version smoke. | Full registered workload and live fault checks. IR-01 affects the release-side no-disclosure boundary. | Run one traceable anchored control, then O2 workload and storage negatives. |
| S3 — grant a named clinician access to selected versions until a chosen expiry | E3 · Hasan / Baran · E2, E5 | `partial` | Wallet-signed grants on main, sealed scopes and linking on gateway. Reported grant demonstration and guard test source. | Live request and scope linking and real scope/recipient/purpose/expiry decisions. IR-01, IR-02, IR-05. | Run request and guard suites on the pinned gateway, then exercise the connected UI controls. |
| S4 — revoke an existing grant | E3 · Hasan / Baran · E4, E5 | `partial` | Wallet revocation and contract caller checks. Reported revocation and source-inspected guard transitions. | Denial after confirmed revocation, including prepared response and replay. IR-01. | Re-run the contract and guard controls, then observe the final release check. |
| S5 — see whether my requested access is pending, active, refused, expired or revoked | E3 · Hasan / Baran · E5 | `partial` | Chain-backed statuses on main and branch request state API. Reported chain-state smoke and MockMvc source. | Real request list, linking, confirmation and metadata-only states. IR-02, IR-05, plus IR-01 for direct release denials. | Run request API status checks and correlate them with the connected clinician experience. |
| S6 — list recorded antibiotic use overlapping the previous twelve months | E4 · Ayset / Baran · E2, E3, E5 | `not` | T1 SPARQL asset and disabled UI. Independent Python QF01–QF04 results. | Bound Jena execution and protected release with exact permitted provenance. IR-01, IR-03. | Confirm the fixture and scope in a component run, then compare QF01–QF04 on the integrated API. |
| S7 — review active recorded conditions, active allergies and dated symptom or exercise observations | E4 · Ayset / Baran · E2, E3, E5 | `not` | T2–T5 assets and disabled UI. Independent Python QF05–QF10 results. | Scoped projection, cleanup, protected release and distinct result states. IR-01, IR-03. | Verify candidate Jena projections, then execute integrated fixture and outcome controls. |
| S8 — inspect who received records through the gateway and when | E5 · Elif / Enes · E2, E3, E4 | `partial` | Event-only Activity and mock digest verifier. Reported event/receipt component checks. | Owner-scoped receipt details, exact encrypted-byte reconciliation and delivery uncertainty. IR-01, IR-03. | Agree the byte format and run same-release digest and history comparisons. |
| S9 — request a narrow dataset for a stated study purpose and test-credit fee | E6 · Hasan / Enes · E2, E3, E5 | `partial` | Main funding/refusal, gateway immutable terms. Reported escrow/refund and terms test source. | Live terms UI, separate Research approval and actual projected export. IR-01, IR-03. | Run terms HTTP controls, then demonstrate patient review and the constrained Research export. |
| S10 — receive the agreed test-credit fee once for an approved research release | E6 · Hasan / Enes · E2, E3, E5 | `partial` | Settlement contract, adapter and patient payment history. Reported contract suite and manual refusal/refund. | Eligible release attestation and final credit/event reconciliation. IR-01, IR-03. | Start with contract controls, then run R01–R10 with the eligible export and recovery path. |
| S11 — create a corrected version without silently changing earlier records | E2 · Baran / Hasan · E1, E3, E5 | `partial` | Merged correction client and storage/registry components, gateway correction API. PR #16 reports a fresh linked version. | Fresh key and unchanged predecessor, plus old-grant exclusion of the new version through protected access. IR-01. | Re-run corrected-version fixture and registry checks, then exercise old and new grant scopes. |
| S12 — receive a clear failure message when a safe release cannot be completed | E5 · Elif / Enes · E2, E3, E4, E6 | `partial` | Typed UI error states and storage/guard refusal logic. Reported storage components and record unavailability smoke. | Faults across the protected release path, first-byte and receipt boundaries, and safe retry. IR-01, IR-03. | Exercise component failure controls, then run integrated storage, anchor and retry cases. |

## 3. Individual story closure records

The closure action in each record applies the existing cases. The common final check covers all six Definition of Done conditions in Section 4. Source-inspected assertions below remain unexecuted in this assessment. A reported run against the earlier gateway carries only that run's scope. [Detailed cases][cases] · [Reported and independently reproduced evidence][evidence]

### S1 — import a structured medication, allergy, condition or observation record

> Given a supported synthetic FHIR record with a valid patient reference, when I import it, then the system accepts it and creates a traceable RDF representation; an invalid record instead returns a field-specific error without registration.

- **Trace.** E1, FR-03, FR-04, FR-05 · UC-02. **Mapped cases** — TC-IMP-001, TC-IMP-002, TC-IMP-003, TC-SEC-001, TC-REP-001, TC-REP-002.
- **Implementation.** Main has the Python reference, mapping, SHACL fixtures and browser import client. Gateway adds patient binding, R01–R13 and Jena RDF/SHACL validation before per-version storage. [Semantic mapping](../../semantic/mappings/fhir-to-rdf.md) · [Importer][importer]
- **Executed evidence.** Independent Mode A verifies 50 bundles, 1,000 reference-mapped clinical resources and 20 exact malformed rule/field pairs. PR #16 reports live import and malformed-input smoke against `c9938a0`. [Mode A][mode-a] · [PR #16][pr16]
- **Source evidence.** Branch mapper and importer tests check SHACL conformance, malformed rejection and no storage on rejection. The source includes a pre-SHACL test seam. [Mapper tests][mapper-tests] · [Importer tests][import-tests]
- **Closure.** Run the authenticated corpus and retain a provenance reconciliation for each expected source and version. Execute N01–N20 and ownership/SHACL controls with exact reasons and no registration on denial. Record the interrupted-import boundary separately from registration recovery under **IR-04**. [IR-04][ir04]
- **Owner / deputy.** Ayset Mammadova / Bahattin Baran Serin. **Pending** — final candidate, execution evidence, human reviewer and sign-off.

### S2 — store an encrypted and verifiable version of each accepted record

> Given an accepted record, when it is stored, then only an authenticated encrypted envelope is pinned and its digest is registered; a changed envelope or wrong key prevents all plaintext release.

- **Trace.** E2, FR-06, FR-07, FR-08, FR-09 · UC-03. **Mapped cases** — TC-STO-001, TC-STO-002, TC-STO-003, TC-VER-001, TC-ERR-001, TC-SEC-001, TC-REP-001, TC-REP-002.
- **Implementation.** Main stores AES-256-GCM envelopes on private Kubo with a protected manifest and wrapped keys. It checks the exact envelope digest and registry owner before unwrap. Gateway adds owner-scoped registration and record readback, and the frontend can resume already stored pending versions. [Storage pipeline][storage] · [Records service][records] · [Registration UI][import-ui]
- **Executed evidence.** PR #13 reports default and anchored storage coverage, including live Anvil with fake Kubo for the anchored storage tests. PR #16 reports 26 unique registered versions, owner/digest comparisons and 23 resumed registrations. A3 verified the 20 storage fault definitions. [Component report][components] · [PR #16][pr16] · [Mode A][mode-a]
- **Source evidence.** Record endpoint tests compare owner and digest and verify pending records withhold clinical fields. [Record endpoint tests][record-tests]
- **Closure.** Start with one confirmed registration and prove owner and exact digest comparison precede unwrap. Then retain 1,000 qualifying round trips, fresh key and nonce observations, all 20 prescribed fault outcomes, and permitted manifest access and marker inspections. **IR-01** gates protected-response assertions. [Storage fault fixtures](../acceptance-test-fixtures.md#6-encryption-and-storage-negative-variants) · [IR-01][ir01]
- **Owner / deputy.** Bahattin Baran Serin / Hasan Samet Yurtbilir. **Pending** — final candidate, execution evidence, human reviewer and sign-off.

### S3 — grant a named clinician access to selected versions until a chosen expiry

> Given a request for selected medication versions, when I sign a treatment grant, then only that recipient, purpose and immutable version list is authorised before expiry; a different recipient or additional version is denied.

- **Trace.** E3, FR-02, FR-10, FR-11, FR-12 · UC-01, UC-04, UC-05. **Mapped cases** — TC-AUTH-001, TC-AUTH-002, TC-CON-001, TC-CON-002, TC-CON-003, TC-VER-001, TC-SEC-001, TC-SEC-002, TC-UI-001, TC-REP-001, TC-REP-002.
- **Implementation.** Main computes the version commitment and signs grants through MetaMask. Gateway adds role-bound sessions, sealed scopes, treatment request linkage and the guard's snapshot checks. Main's browser grant path does not register the manifest or link the confirmed grant. [Grant client][grants] · [Scope manifest][scopes] · [Request service][requests] · [Guard][guard]
- **Executed evidence.** PR #16 reports wallet sign-in and a 30-day chain grant. The contract report covers recipient, purpose and expiry rules. [PR #16][pr16] · [Component report][components]
- **Source evidence.** Newer gateway tests exercise allowed full and reduced scope, denial predicates and request linking with controlled dependencies. [Guard tests][guard-tests] · [Request API tests][request-tests]
- **Closure.** Wire scope registration and confirmed linking. Retain live request, role, selected scope, wallet confirmation and chain-time evidence. Run the approved recipient, version, purpose and expiry controls and verify denial at the protected boundary. Track **IR-01** and **IR-02**, with **IR-05** for the linked authentication cases. [IR-01][ir01] · [IR-02][ir02] · [IR-05][ir05]
- **Owner / deputy.** Hasan Samet Yurtbilir / Bahattin Baran Serin. Elif owns browser wiring. **Pending** — final candidate, execution evidence, human reviewer and sign-off.

### S4 — revoke an existing grant

> Given a currently valid grant, when my revocation transaction is confirmed, then every subsequent release check denies that grant, including a prepared response awaiting its final check; the interface explains that earlier downloaded copies remain outside this control.

- **Trace.** E3, FR-12, FR-13, FR-20 · UC-06, UC-15. **Mapped cases** — TC-CON-001, TC-CON-002, TC-CON-003, TC-AUD-001, TC-ERR-002, TC-UI-001, TC-REP-001, TC-REP-002.
- **Implementation.** Main signs owner revocation and exposes confirmed grant state. Gateway rejects revoked grants at a fresh guard check. The prepared-response boundary and its release caller remain to be integrated. [ConsentManager][consent] · [Grant client][grants] · [Guard][guard]
- **Executed evidence.** PR #16 reports manual grant revocation. Foundry component evidence covers caller restrictions and revocation before the contract anchor. [PR #16][pr16] · [Component report][components]
- **Source evidence.** C18–C20 cover a later decision, repeated guard input and decisions before and after revocation. The guard suite does not observe prepared content or transmission. [Guard tests][guard-tests]
- **Closure.** For **IR-01**, record a confirmed revoke, a new call, replay of the previously authorised call and the existing pause-before-final-check case. Capture denied results, discard of prepared content and no subsequent protected transmission. Check that the UI explains the limit on earlier copies. [IR-01][ir01]
- **Owner / deputy.** Hasan Samet Yurtbilir / Bahattin Baran Serin. Elif owns the UI message. **Pending** — final candidate, execution evidence, human reviewer and sign-off.

### S5 — see whether my requested access is pending, active, refused, expired or revoked

> Given I have submitted a request, when I open its status, then the application shows the current request and grant state without exposing any health fields before permission is active.

- **Trace.** E3, FR-02, FR-10, FR-14 · UC-01, UC-04, UC-05, UC-07. **Mapped cases** — TC-AUTH-001, TC-AUTH-002, TC-CON-001, TC-CON-002, TC-UI-001, TC-UI-002, TC-REP-001, TC-REP-002.
- **Implementation.** Main can read chain grant state. Live request submission/listing are not wired. Gateway has authenticated request creation, role-scoped status, refusal and linkage to a confirmed grant. [Request client][request-client] · [Request service][requests]
- **Executed evidence.** PR #16 reports component checks for Active, Expired and Revoked chain states and the unavailable request feature. These are evidence for the covered states only. [PR #16][pr16]
- **Source evidence.** Branch HTTP tests cover C01, C02, C04 and C05 metadata and role boundaries. They do not supply a browser transition from pending confirmation to a linked grant. [Request API tests][request-tests]
- **Closure.** Resolve **IR-02** and exercise all five specified states and pending confirmation across the relevant sessions. Correlate browser and API metadata without pre-permission health fields. Use the applicable auth checks for **IR-05** and the release denials required by the cases once **IR-01** is addressed. [IR-02][ir02] · [IR-05][ir05] · [IR-01][ir01]
- **Owner / deputy.** Hasan Samet Yurtbilir / Bahattin Baran Serin. Elif owns live status wiring. **Pending** — final candidate, execution evidence, human reviewer and sign-off.

### S6 — list recorded antibiotic use overlapping the previous twelve months

> Given a valid medication grant and a fixed evaluation interval, when I run the antibiotic template, then it returns exactly the permitted matching MedicationStatement versions, excludes entered-in-error records and includes their source dates and versions; a prescription alone is not presented as confirmed use.

- **Trace.** E4, FR-16, FR-17, FR-18 · UC-08. **Mapped cases** — TC-QRY-001, TC-QRY-002, TC-QRY-003, TC-SEC-001, TC-SEC-002, TC-PERF-001, TC-UI-002, TC-REP-001, TC-REP-002.
- **Implementation.** Main holds T1 and a disabled run action. Gateway adds Jena import validation and consent decisions. A bound Jena query API and protected release remain missing. [Templates][queries] · [Query client][query-ui] · [Guard][guard]
- **Executed evidence.** A1 independently reproduced QF01–QF04 with the Python evaluator. QF02 matched `P01/ms05`, `P01/ms04` in that order. This is reference evidence. [Mode A][mode-a] · [Fixture oracles][fixture-oracles]
- **Source evidence.** The pinned SPARQL template defines date/status and terminology constraints. The gateway guard tests check scoped selection without executing Jena or inspecting response bytes. [T1 template][t1] · [Guard tests][guard-tests]
- **Closure.** Resolve **IR-01** and the **IR-03** receipt dependency for protected release. Run T1 on the permitted versions with the approved interval, exact case results, version and date provenance, and the prescribed empty, denial and projection controls. Attach the clinical shared isolation and workload evidence required by the mapped cases. [IR-01][ir01] · [IR-03][ir03]
- **Owner / deputy.** Ayset Mammadova / Bahattin Baran Serin. **Pending** — final candidate, execution evidence, human reviewer and sign-off.

### S7 — review active recorded conditions, active allergies and dated symptom or exercise observations

> Given grants covering the relevant record types, when I run each of the four remaining templates, then the results match the labelled fixtures and contain only permitted patient records; an empty match is distinguished from denial or a missing object.

- **Trace.** E4, FR-16, FR-17, FR-19, FR-27 · UC-09, UC-15. **Mapped cases** — TC-QRY-001, TC-QRY-002, TC-QRY-003, TC-SEC-001, TC-SEC-002, TC-PERF-001, TC-UI-002, TC-REP-001, TC-REP-002.
- **Implementation.** Main includes T2–T5 and template selection UI. Gateway provides import-time Jena and a guard, with no live scoped query endpoint. [Templates][queries] · [Query client][query-ui] · [Guard][guard]
- **Executed evidence.** A1 independently reproduced QF05–QF10 with the Python evaluator. [Mode A][mode-a]
- **Source evidence.** T2–T5 specify the filtered patterns and fields. Newer guard tests limit concurrent permitted version lists in the decision layer. Actual transient datasets and projected result isolation are unverified. [Templates][queries] · [Guard tests][guard-tests]
- **Closure.** Resolve **IR-01** and the applicable **IR-03** format dependency. Run T2–T5 in temporary Jena datasets, compare QF05–QF10 exactly, inspect patient/field boundaries and dataset cleanup, and demonstrate distinct authorised empty, denied and missing-object/unavailable states. Link the shared O4 isolation and timing runs. [IR-01][ir01] · [IR-03][ir03]
- **Owner / deputy.** Ayset Mammadova / Bahattin Baran Serin. **Pending** — final candidate, execution evidence, human reviewer and sign-off.

### S8 — inspect who received records through the gateway and when

> Given an authorised release attempt, when I open its history entry, then I see the recipient, purpose, versions, time and a receipt commitment matching a confirmed chain event; the entry does not claim to prove later human viewing or onward sharing.

- **Trace.** E5, FR-20, FR-21 · UC-10, UC-13. **Mapped cases** — TC-AUD-001, TC-AUD-002, TC-ERR-001, TC-ERR-003, TC-SEC-001, TC-SEC-002, TC-PERF-001, TC-UI-001, TC-REP-001, TC-REP-002.
- **Implementation.** Main records release commitments in the contract and displays chain event metadata in Activity. Its verifier hashes canonical JSON details. The gateway branch supplies no production receipt writer or owner-scoped history endpoint. [ConsentManager][consent] · [Activity][activity] · [Receipt verifier][receipts]
- **Executed evidence.** Reported contract anchoring and frontend component checks support chain events and verification logic in their respective scopes. [Component report][components] · [PR #16][pr16]
- **Source evidence.** The browser keeps missing details unverified. Comparing its hash input with the accepted encrypted-byte oracle exposes **IR-03**. [Receipt verifier][receipts] · [Receipt compatibility oracle](../acceptance-test-plan.md#10-integration-and-end-to-end-testing)
- **Closure.** Resolve **IR-01** and **IR-03**. Compare the exact encrypted bytes, confirmed commitment and owner-visible details for the same release ID. Verify altered, missing and delivery-unconfirmed history, role boundaries, and receipt reconciliation across successful release attempts. [IR-01][ir01] · [IR-03][ir03]
- **Owner / deputy.** Elif Naz Akdora / Enes Malik Çolak. Baran owns receipt production and retrieval. **Pending** — final candidate, execution evidence, human reviewer and sign-off.

### S9 — request a narrow dataset for a stated study purpose and test-credit fee

> Given no research grant exists, when I request an export with selected versions, requested fields, expiry and fee, then the patient sees those terms and can approve or refuse; a treatment grant cannot authorise this export.

- **Trace.** E6, FR-02, FR-22, FR-23 · UC-01, UC-11, UC-12, UC-13. **Mapped cases** — TC-AUTH-001, TC-AUTH-002, TC-RES-001, TC-RES-002, TC-SEC-001, TC-SEC-002, TC-UI-001, TC-UI-002, TC-REP-001, TC-REP-002.
- **Implementation.** Main can fund escrow and show chain status and refusal. Gateway adds immutable study terms and field allowlisting bound to the funded request's patient and version scope. The real terms form, patient Research approval and export are still unwired. [Settlement contract][settlement] · [Research terms service][terms]
- **Executed evidence.** PR #16 reports funding, patient refusal and refund. The contract report covers escrow and appropriate caller/purpose controls. [PR #16][pr16] · [Component report][components]
- **Source evidence.** Gateway HTTP tests assert terms immutability, field allowlisting, funded binding and the patient list view. The assertions address request metadata. Projected export bytes still need verification. [Research terms tests][terms-tests]
- **Closure.** Wire the terms into researcher submission and separate patient review. Capture the approved versions, fields, expiry and fee, and verify refusal, Treatment-purpose denial and identifier exclusion in the actual export. **IR-01** and **IR-03** gate the export; **IR-05** applies to the linked auth cases. [IR-01][ir01] · [IR-03][ir03] · [IR-05][ir05]
- **Owner / deputy.** Hasan Samet Yurtbilir / Enes Malik Çolak. Elif and Baran own frontend and gateway handoffs. **Pending** — final candidate, execution evidence, human reviewer and sign-off.

### S10 — receive the agreed test-credit fee once for an approved research release

> Given an approved research grant and sufficient funded test credits, when the trusted gateway attests an authorised export release, then the contract credits the stated fee to my development account once and emits a settlement event; repeating the same release identifier cannot pay again.

- **Trace.** E6, FR-24, FR-25 · UC-13, UC-15. **Mapped cases** — TC-RES-001, TC-RES-002, TC-ERR-002, TC-ERR-003, TC-UI-002, TC-REP-001, TC-REP-002.
- **Implementation.** Main has settlement, duplicate guards, the gateway transaction adapter and patient balance/event display. The later gateway supplies funded terms and consent prerequisites. It does not orchestrate an approved export or eligible attestation. [Settlement contract][settlement] · [Payment display][payments] · [Research terms service][terms]
- **Executed evidence.** Reported Foundry coverage includes duplicate settlement and expiry. The PR #16 manual workflow shows refund without settlement, and supplies no approved live export payment. [Component report][components] · [PR #16][pr16]
- **Source evidence.** The settlement contract and tests tie the funded request, attester, eligible release and unique settlement. The terms HTTP tests cover the earlier metadata step. [Settlement tests][settlement-tests] · [Research terms tests][terms-tests]
- **Closure.** After **IR-01** and the **IR-03** receipt dependency, run R01–R10 and their specified subvariants. Reconcile request/release IDs, initial/final balances and events for the one eligible credit, denied and unfunded cases, duplicate safeguards and agreed interrupted-delivery handling. [IR-01][ir01] · [IR-03][ir03]
- **Owner / deputy.** Hasan Samet Yurtbilir / Enes Malik Çolak. Baran owns gateway attestation. **Pending** — final candidate, execution evidence, human reviewer and sign-off.

### S11 — create a corrected version without silently changing earlier records

> Given a registered version and a grant covering it, when I import a correction, then a new version with a fresh key and digest is created; the earlier commitment remains, and sharing the correction requires explicit inclusion in a new grant.

- **Trace.** E2, FR-06, FR-15 · UC-14. **Mapped cases** — TC-VER-001, TC-REP-001, TC-REP-002.
- **Implementation.** Main has append-only correction storage and registry semantics and the browser correction action. Gateway adds the owner-bound correction/listing API and verification, with predecessor linkage. [Storage pipeline][storage] · [Correction importer][correction] · [Registration UI][import-ui]
- **Executed evidence.** PR #16 reports registering a new linked correction with a new digest and an unchanged registered predecessor. Browser gateway checks cover its pending and registered states. [PR #16][pr16]
- **Source evidence.** Branch tests check same-record grouping and new version linkage. The guard suite includes an older grant excluding the correction. [Record endpoint tests][record-tests] · [Guard tests][guard-tests]
- **Closure.** Demonstrate a new ID, key, nonce and digest, retained predecessor commitment and distinct version status. After **IR-01**, exercise the original grant with both versions and verify the corrected version can be shared only with explicit inclusion in a new grant. [IR-01][ir01]
- **Owner / deputy.** Bahattin Baran Serin / Hasan Samet Yurtbilir. Ayset owns import provenance. **Pending** — final candidate, execution evidence, human reviewer and sign-off.

### S12 — receive a clear failure message when a safe release cannot be completed

> Given storage is missing or the chain cannot confirm the receipt, when a recipient asks for my records, then the gateway releases no clinical content, returns a distinct unavailable result and leaves the request eligible for a safe retry.

- **Trace.** E5, FR-17, FR-20, FR-26, FR-27 · UC-13, UC-15. **Mapped cases** — TC-STO-002, TC-STO-003, TC-CON-002, TC-QRY-002, TC-QRY-003, TC-AUD-001, TC-AUD-002, TC-RES-001, TC-ERR-001, TC-ERR-002, TC-ERR-003, TC-SEC-001, TC-SEC-002, TC-UI-002, TC-REP-001, TC-REP-002.
- **Implementation.** Main storage rejects integrity failures and the browser distinguishes record denial, unavailability and empty states. Gateway guard and record APIs fail closed at their existing boundaries. Protected release, receipt timing and retry orchestration remain to be integrated. [Storage pipeline][storage] · [Gateway client][ui-errors] · [Guard][guard]
- **Executed evidence.** PR #16 reports an unavailable gateway-record control. Earlier backend runs cover storage and chain failure components. [PR #16][pr16] · [Component report][components]
- **Source evidence.** The reviewed client separates error types and the storage/guard sources verify checks before clinical decryption. Source inspection gives no evidence of the first-byte, cleanup or retry behaviour of a complete release route. [Gateway client][ui-errors] · [Storage pipeline][storage] · [Guard tests][guard-tests]
- **Closure.** With **IR-01** and **IR-03** resolved, observe the documented storage, key and anchor failures before first byte, distinct empty/denied/unavailable outcomes, cleanup, and refreshed eligibility and state reconciliation on retry. Record delivery as unconfirmed if interrupted after transmission starts. Verify no duplicate settlement. **IR-04** concerns separate interrupted-import recovery and provides no evidence for this story's release retry. [IR-01][ir01] · [IR-03][ir03] · [IR-04][ir04]
- **Owner / deputy.** Elif Naz Akdora / Enes Malik Çolak. Baran owns the gateway release/retry boundary. **Pending** — final candidate, execution evidence, human reviewer and sign-off.

## 4. Definition of Done verification

Use one sign-off record per story and final candidate. All checkpoints below are **pending for final sign-off** across the 12 stories. Existing component evidence or named owners can support individual checkpoints. Record a reviewed reason when a particular boundary does not apply to an individual action. The approved checkpoint remains in place for the story's applicable scope. [Proposal Definition of Done](../../proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.md#definition-of-done) · [RTM DoD mapping](../requirements-traceability-matrix.md#definition-of-done)

| Approved condition | Evidence to attach before sign-off | Current state |
| --- | --- | --- |
| DoD1 — The story meets its specified nominal and refusal outcomes. | Results for the linked cases on clean synthetic fixtures, including expected and actual outcomes and applicable refusal/failure controls. | Pending |
| DoD2 — Authorisation is enforced at the gateway and contract boundary. | Correlated recipient, purpose, versions, time and revocation checks where applicable, with no health result or key on denial. | Pending |
| DoD3 — Stored and returned versions are traceable and verifiable. | Source-to-version and exact encrypted-envelope comparisons, plus a confirmed receipt linked to the source/result on releasing paths. | Pending |
| DoD4 — Sensitive content stays out of public interfaces and routine logs. | Planted synthetic marker inspection across applicable calldata, events, browser responses, logs and stored objects. | Pending |
| DoD5 — The work is reproducible and within scope. | Clean second-member setup and replay with story/epic scope mapping, revisions and gaps. | Pending |
| DoD6 — The feature has a named owner, peer review and usable screens. | Owner assignment, actual human reviewer and disposition, and applicable success, empty, denied and unavailable walkthrough records. | Pending |

| Story | DoD1 and DoD2 evidence focus | DoD3 and DoD4 evidence focus | DoD5 and DoD6 replay/review focus |
| --- | --- | --- | --- |
| S1 | Accepted and malformed inputs, owning versus foreign patient. | Resource-to-RDF/version provenance, no registration or sensitive disclosure on rejection. | Repeat import and reject with mapped E1 ownership and readable field feedback. |
| S2 | Round trip and fault outcomes, authorised manifest/key access. | Exact envelope/owner/digest before unwrap, encrypted storage and marker inspection. | Repeat the encrypted round trip and denied retrieval, then review patient record states. |
| S3 | Request and signed subset, grant tuple and expiry denials. | Link sealed list to the confirmed grant, check denied outputs and opaque chain data. | Repeat scoped approval/refusal and review the signed scope and status presentation. |
| S4 | Owner revocation, new request, replay and final-check refusal. | Correlate prior receipt and confirmed revocation, record no subsequent protected bytes. | Repeat revocation and review the explanation of previously downloaded copies. |
| S5 | Five request/grant states with role and confirmation checks. | Match the visible state to request/chain evidence and check metadata-only pre-permission outputs. | Repeat patient and clinician state transitions and review status usability. |
| S6 | Exact T1 rows and bounded API/scope denials. | Source dates and versions, encrypted receipt evidence and no out-of-scope rows. | Repeat an authorised and refused T1 run and review the clinician outcome. |
| S7 | T2–T5 rows, allowed inputs and empty/denied/unavailable outcomes. | Source versions, confirmed receipts and no other patient/forbidden fields. | Repeat a query and its distinct negative outcomes and review the real desktop states. |
| S8 | Owner-only history and verification controls. | Exact encrypted receipt/event match and restricted receipt details. | Repeat verified and delivery-unconfirmed history and review the displayed meaning. |
| S9 | Funded terms, separate decision and Treatment denial. | Bind the chosen scope to version and receipt evidence and inspect the export projection. | Repeat Research review/refusal and verify readable terms, fields and fee. |
| S10 | Eligible and denied payment paths, caller and duplicate checks. | Reconcile request, grant, release, receipt, event and balances without sensitive data. | Repeat settlement and duplicate refusal and review the payment status. |
| S11 | Linked correction and original versus explicitly expanded grant. | Separate key, nonce and digest, unchanged predecessor and opaque on-chain fields. | Repeat correction, prior-version retrieval and new-scope choice with version labels. |
| S12 | Storage/anchor fault and retry with fresh authorisation. | Trace first-byte, cleanup, receipt and state reconciliation, with no unsafe disclosure. | Repeat representative faults and review distinct failure and recovery feedback. |

For each DoD ID, record **candidate SHA and dependencies · executor/date · case or observation · evidence link · observed result · reviewer/date and disposition**. The owner leaves incomplete observations as pending and retains original failed or blocked records when a retest occurs. The candidate, review, second-member replay and final sign-off fields are blank until those actions are attributable. [Execution record requirements](../acceptance-test-plan.md#14-test-execution-status-and-evidence-management) · [Second-member procedure](../demo-script.md#second-member-reproduction)

## 5. Story delivery dependencies

### Hard technical prerequisites

For the walkthrough, S1 supplies valid versioned records and S2 supplies anchored encrypted retrieval. S11 requires an existing registered predecessor. S3 requires an authenticated patient decision, the approved sealed list and a confirmed grant. S5's request/status path depends on request metadata and live grant-state reads. A valid guard decision itself takes the grant tuple and versions. It can be tested without the browser request-link workflow. [Scope and request handoff][requests] · [Guard][guard]

```mermaid
flowchart LR
    A["Authenticated roles and approved versions"] --> G["Confirmed grant and sealed scope"]
    G --> C["Initial guard and verified record retrieval"]
    C --> Q["S6/S7 scoped clinical query"]
    C --> R["S9 approved Research projection"]
    T["Funded terms and separate Research approval"] --> R
    Q --> F["Final consent check and confirmed receipt"]
    R --> F
    F --> X["Protected transmission attempt"]
    F --> H["S8 owner receipt and history verification"]
    X -->|"Eligible Research only"| S["S10 attestation and settlement"]
```

The arrows show protected-path prerequisites. S4 exercises denial at the final check after revocation. S12 exercises faults and retries at the retrieval, confirmation and transmission boundaries. The receipt dependency applies to real protected releases. The handling of authorised zero-row results and interrupted-delivery settlement remains subject to the existing open oracles. [Integration sequence](integration-readiness-assessment.md#5-integration-dependency-sequence) · [Open decisions](../acceptance-test-plan.md#17-risks-blockers-and-unresolved-integration-decisions)

### Recommended execution order and available work

1. Start controlled cross-branch verification for S1, the storage and pending-registration portions of S2, and the record and predecessor portions of S11. These scopes can generate useful evidence before protected release exists.
2. In parallel, run the existing contract caller/expiry/revocation tests and gateway auth, request and guard suites for S3–S5. Wire and exercise live scope/confirmation/status next. Run S8 event-only history and S9/S10 escrow, terms and contract controls as components. S12 can exercise existing record, storage and UI failure controls.
3. Integrate S6/S7 Jena execution and the shared final-check, receipt and transmission path. Then exercise S2's disclosure assertions, S3/S4 real access and revoke-before-release, S5's required direct denials, S8 verified receipts, S9/S10 approved Research release and payment, S11 old-grant exclusion and S12 fail-closed release/retry. Run S6/S7 oracles and template tests during implementation. The delivered clinician actions require the protected path.

**Workbench threshold.** Seven of 12 is **58.33%** and eight of 12 is **66.67%**. At least **eight genuinely delivered stories** meet the 60% check. The provisional assessment has zero delivered. Apply the original story criteria and Definition of Done to all 12 stories. The remaining dependencies leave delivery of eight stories unverified on the present pins. [Rubric and delivery checklist][checklist]

## 6. Owner-specific delivery responsibility

| Epic and proposal module | Owner / deputy | Stories and current action |
| --- | --- | --- |
| E1 · Health record import and semantic model | Ayset Mammadova / Bahattin Baran Serin | S1 `partial`. Run authenticated corpus, validation and provenance evidence. |
| E2 · Encrypted storage and record verification | Bahattin Baran Serin / Hasan Samet Yurtbilir | S2 and S11 `partial`. Verify storage workload, encrypted version integrity, correction and original grant scope. |
| E3 · Consent contracts and access gateway | Hasan Samet Yurtbilir / Bahattin Baran Serin | S3–S5 `partial`. Record scope/linking, contract caller/time boundaries, revocation and status with Elif and Baran. |
| E4 · Clinical query workspace | Ayset Mammadova / Bahattin Baran Serin | S6–S7 `not`. Deliver temporary Jena datasets, template results and evidence on the protected response path. |
| E5 · Patient dashboard and access history | Elif Naz Akdora / Enes Malik Çolak | S8 and S12 `partial`. Verify interoperable receipt history and real failure/retry states. Support the E3 request workflows. |
| E6 · Research sharing and test-credit settlement | Hasan Samet Yurtbilir / Enes Malik Çolak | S9 and S10 `partial`. Link terms, consent, eligible export and settlement evidence. |
| E6 · Project coordination, acceptance tests and demo package | Enes Malik Çolak / Elif Naz Akdora | Shared E6 epic, with its own coordination, acceptance and demo deliverables. Consolidate candidate/test evidence across S1–S12 and arrange human review and independent replay. |

The Workbench mechanically matches a `delivered` story to the epic of a module the member owns. Both Enes's coordination module and Hasan's research module use E6, and the mechanical result can match both on S9 or S10. Retain separate substantive evidence. Hasan's covers contract and research integration deliverables. Enes's covers approved coordination, acceptance and demonstration work and secondary contribution. A shared epic does not establish either member's personal delivery. The proposal's ownership and administrative assignments remain the authority. [Structured proposal][proposal] · [Contribution checklist](final-submission-checklist.md#5-individual-and-team-readiness)

## 7. Workbench transfer register

The first four columns match the `storyDelivery` fields. Each link is **supporting evidence**, identified by type and scope. Replace or supplement it with attributable final-candidate evidence after review. The last two columns are working fields for this register. Execution evidence and human reviewer are pending in every closure record. The proposal's `storyDelivery` stays unset until the team authorises the Workbench update. [Workbench field mapping][checklist]

| `story` | `status` | `evidence` | `note` | Final candidate | Delivery sign-off |
| --- | --- | --- | --- | --- | --- |
| S1 | `partial` | [Mode A][mode-a] · [PR #16][pr16] | Independent reference and reported import smoke. Full authenticated corpus and fault recovery due. | Pending | Pending |
| S2 | `partial` | [Storage/Anvil report][components] · [PR #16][pr16] | Reported components. Anchored workload, faults and privacy due. | Pending | Pending |
| S3 | `partial` | [PR #16][pr16] · [Guard tests][guard-tests] | Reported grant and inspected guard. Live scope/linking and protected controls due. | Pending | Pending |
| S4 | `partial` | [Contract report][components] · [Guard tests][guard-tests] | Reported contract run and inspected guard transitions. Final-check revocation due. | Pending | Pending |
| S5 | `partial` | [PR #16][pr16] · [Request tests][request-tests] | Reported chain states and inspected request source. Full user workflow due. | Pending | Pending |
| S6 | `not` | [T1 source][t1] · [Mode A][mode-a] | Reference oracle only for execution. The live clinical task awaits Jena and release. | Pending | Pending |
| S7 | `not` | [T2–T5 specifications][queries] · [Mode A][mode-a] | Reference and templates. Live projection, release and result classes due. | Pending | Pending |
| S8 | `partial` | [Activity source][activity] · [Contract report][components] | Event view and reported anchoring components. Owner-scoped receipt and digest agreement due. | Pending | Pending |
| S9 | `partial` | [PR #16][pr16] · [Terms test source][terms-tests] | Reported escrow/refund and inspected terms. Separate approval and projection due. | Pending | Pending |
| S10 | `partial` | [Settlement report][components] · [Payment display source][payments] | Reported contract and inspected UI. Actual eligible export/credit and retry reconciliation due. | Pending | Pending |
| S11 | `partial` | [PR #16][pr16] · [Record endpoint tests][record-tests] | Reported correction/registration and inspected ownership boundary. Old-grant release comparison due. | Pending | Pending |
| S12 | `partial` | [Component report][components] · [PR #16][pr16] | Reported storage/record failure checks. Actual pre-transmission failure and retry evidence due. | Pending | Pending |

## 8. Evidence limitations

- **PR #16 execution.** Team-reported at `aadb6d2` are 76/76 logic, 273/273 synthetic E2E, 62/62 cross-branch gateway checks against `c9938a0780d728f0fec3919d9a22884103c09456`, and 14/14 chain checks. The manual demo reports 26 registered versions. The two 262/262 reruns do not close **262/262 versus 245/262**. The separate **101/116 versus 116/116** also remains open. Matched configuration and assertion-level results are still needed. [PR #16][pr16] · [Historical RTM evidence](../requirements-traceability-matrix.md#evidence-and-status)
- **Latest gateway scope.** The C06–C21 guard source (`7d0b623`) and C22–C23 request API source (`377e70d`) provide partial coverage. TC-SEC-002 source covers concurrent decision isolation and request boundaries. The earlier 62/62 report does not cover these revisions. The prepared-content, query/history/export and transmission assertions await integrated runs. [Guard tests][guard-tests] · [Request API tests][request-tests]
- **Independent execution.** The 7 December review reproduced six Mode A reference/evidence checks. The generator's Windows symbolic-link probe was blocked by WinError 1314. Issue #8 retains the historical transcripts and file digests. No application test was run for this register. [Mode A][mode-a] · [Issue #8 evidence][issue8]
- **Delivery boundary.** **O1–O6 remain open.** **IR-04** and **IR-05** are source-inspected risks awaiting runtime reproduction. None of the 12 rows has a final candidate, final execution record, human reviewer approval or final delivery sign-off. No stakeholder outcome or independent integrated reproduction is claimed. [Integration assessment](integration-readiness-assessment.md#9-evidence-limitations) · [Final submission checklist][checklist]

[proposal]: ../../proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.json
[rtm]: ../requirements-traceability-matrix.md#user-stories
[cases]: ../test-cases.md
[checklist]: final-submission-checklist.md#4-delivery-and-evidence-fields
[integration-gates]: integration-readiness-assessment.md#7-integration-entry-and-exit-gates
[evidence]: integration-readiness-assessment.md#6-verification-evidence-reconciliation
[mode-a]: integration-readiness-assessment.md#independently-reproduced-mode-a-on-7-december
[issue8]: ../evidence/issue-8/README.md
[components]: ../contracts-test-report.md
[queries]: ../../semantic/queries/README.md
[fixture-oracles]: ../acceptance-test-fixtures.md#8-clinical-query-fixtures
[ir01]: integration-readiness-assessment.md#ir-01--missing-protected-release-path
[ir02]: integration-readiness-assessment.md#ir-02--missing-frontend-scope-registration-and-confirmed-grantrequest-linking
[ir03]: integration-readiness-assessment.md#ir-03--receipt-digest-interoperability-mismatch
[ir04]: integration-readiness-assessment.md#ir-04--potential-interrupted-import-retry-and-duplicate-version-issue
[ir05]: integration-readiness-assessment.md#ir-05--potential-delayed-authentication-response-during-wallet-changes
[main]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/tree/5d81803bc5ccd4290c48c882d51fe1011e0c21f9
[pr16]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/pull/16
[older-gateway]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/tree/c9938a0780d728f0fec3919d9a22884103c09456
[gateway]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/tree/6a729498b3a2cc2a892d5f342f31c0c62278941c
[storage]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/5d81803bc5ccd4290c48c882d51fe1011e0c21f9/backend/src/main/java/com/careconsent/gateway/storage/StoragePipeline.java#L111
[t1]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/5d81803bc5ccd4290c48c882d51fe1011e0c21f9/semantic/queries/t1-antibiotic-use.rq
[consent]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/5d81803bc5ccd4290c48c882d51fe1011e0c21f9/contracts/src/ConsentManager.sol#L41
[settlement]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/5d81803bc5ccd4290c48c882d51fe1011e0c21f9/contracts/src/ResearchSettlement.sol#L157
[settlement-tests]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/5d81803bc5ccd4290c48c882d51fe1011e0c21f9/contracts/test/ResearchSettlement.t.sol#L337
[import-ui]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/aadb6d2a32310b17680b4eab77fafe0952dabf57/frontend/src/components/ImportRecords.tsx#L101
[grants]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/aadb6d2a32310b17680b4eab77fafe0952dabf57/frontend/src/chain/grants.ts#L76
[request-client]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/aadb6d2a32310b17680b4eab77fafe0952dabf57/frontend/src/api/requests.ts#L23
[query-ui]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/aadb6d2a32310b17680b4eab77fafe0952dabf57/frontend/src/api/clinicalQueries.ts#L64
[activity]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/aadb6d2a32310b17680b4eab77fafe0952dabf57/frontend/src/components/AccessHistory.tsx#L65
[receipts]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/aadb6d2a32310b17680b4eab77fafe0952dabf57/frontend/src/chain/receipts.ts#L12
[payments]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/aadb6d2a32310b17680b4eab77fafe0952dabf57/frontend/src/components/ResearchPayments.tsx#L20
[ui-errors]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/aadb6d2a32310b17680b4eab77fafe0952dabf57/frontend/src/api/gateway.ts#L172
[importer]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/6a729498b3a2cc2a892d5f342f31c0c62278941c/backend/src/main/java/com/careconsent/gateway/semantic/HealthRecordImporter.java#L97
[correction]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/6a729498b3a2cc2a892d5f342f31c0c62278941c/backend/src/main/java/com/careconsent/gateway/semantic/HealthRecordImporter.java#L111
[records]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/6a729498b3a2cc2a892d5f342f31c0c62278941c/backend/src/main/java/com/careconsent/gateway/records/RecordsService.java#L116
[scopes]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/6a729498b3a2cc2a892d5f342f31c0c62278941c/backend/src/main/java/com/careconsent/gateway/access/ScopeManifest.java#L85
[requests]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/6a729498b3a2cc2a892d5f342f31c0c62278941c/backend/src/main/java/com/careconsent/gateway/access/AccessRequestService.java#L110
[terms]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/6a729498b3a2cc2a892d5f342f31c0c62278941c/backend/src/main/java/com/careconsent/gateway/access/AccessRequestService.java#L195
[guard]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/6a729498b3a2cc2a892d5f342f31c0c62278941c/backend/src/main/java/com/careconsent/gateway/access/ConsentGuard.java#L73
[mapper-tests]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/6a729498b3a2cc2a892d5f342f31c0c62278941c/backend/src/test/java/com/careconsent/gateway/semantic/FhirRdfMapperTest.java#L79
[import-tests]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/6a729498b3a2cc2a892d5f342f31c0c62278941c/backend/src/test/java/com/careconsent/gateway/semantic/HealthRecordImporterTest.java#L110
[record-tests]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/6a729498b3a2cc2a892d5f342f31c0c62278941c/backend/src/test/java/com/careconsent/gateway/records/RecordsEndpointTest.java#L160
[guard-tests]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/6a729498b3a2cc2a892d5f342f31c0c62278941c/backend/src/test/java/com/careconsent/gateway/access/ConsentDecisionMatrixTest.java#L135
[request-tests]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/6a729498b3a2cc2a892d5f342f31c0c62278941c/backend/src/test/java/com/careconsent/gateway/access/AccessEndpointsTest.java#L233
[terms-tests]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/6a729498b3a2cc2a892d5f342f31c0c62278941c/backend/src/test/java/com/careconsent/gateway/access/AccessEndpointsTest.java#L424
