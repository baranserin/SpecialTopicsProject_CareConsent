# CareConsent story delivery assessment

The [12 December 2026 assessment](#9-phase-62-story-delivery-assessment--12-december-2026) follows the 7 December historical snapshot in Sections 1–8.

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

## 9. Phase 6.2 story delivery assessment · 12 December 2026

**CareConsent · SEN0401 Special Topics in Software Engineering · Responsible analyst Enes Malik Çolak · Europe/Istanbul.** The committed documentation revision is `4ee8c034b8190e445a33e60f7702baef8fd3946b`. Phase 5 ran at `fc930c58fb96025db3e3bab7cf445e0034b2c21d`. The application baseline is `be1d0389e9c68643072ed7f0c23369ad5304e01b`. The five changes from that baseline to the execution revision are documentation. The Phase 6.1 objective assessment in the working tree is operator-reviewed and approved for this reconciliation. Candidate nomination, candidate evidence review and formal story approval remain pending. Sections 2–4 retain the approved ownership, story criteria, mappings and Definition of Done. [Structured proposal][proposal] · [Proposal documentation][s62-proposal-doc] · [RTM story mappings][rtm] · [Runtime provenance][s62-runtime] · [Phase 6.1 assessment][s62-objectives]

| Evidence used | Boundary for this assessment |
| --- | --- |
| Phase 5 manual | Enes's real Chrome/MetaMask sequence and separate authenticated API/chain observations cover manual P01 through block 40. These are operator-reported. The full transcripts for the 5 replay, 10 duplicate-export and 13 version checks are unavailable. |
| Phase 5 live backend | Six hash-verified retained artifacts support storage, fault, privacy and performance observations on a separate isolated stack with real HTTP, Anvil and private Kubo. Sessions, signers and selected fault seams belong to the test harness. |
| Phase 5 components and browser suites | Local Surefire metadata corroborates **451/451** executed Maven tests. The guard and MockMvc results apply to their controlled dependencies. The Foundry **76/76**, synthetic browser E2E **278/278**, live Gateway **62/62**, flows **82/82**, receipts **58/58**, outage **8/8**, anchor **8/8** and fields **12/12** are operator-reported. Test source identifies their scope. The operator reported exit 0 for the flows suite. The anchor process exit remains uncaptured. The **1,267** selected checks overlap across levels and do not establish complete case or story coverage. |
| Earlier and source-only evidence | The Issue #8 and 7 December Mode A records, PR #16 at its earlier gateway pin, Baran's `b24a5a9` integrated backend run, Hasan's contract/gateway results and Elif's separately pinned browser and manual results retain their original attribution. Phase 4 documents the first manual import and setup failures. Source inspection can establish available functionality, displayed wording in the code and designed assertions. Execution requires an attributable result. |

[Runtime suite boundaries and evidence inventory][s62-runtime] · [Phase 4 smoke record][s62-phase4] · [Historical backend reports][s62-historical-backend] · [Historical contract verification][components] · [Historical frontend results][s62-frontend] · [Acceptance entry and exit criteria][s62-acceptance-gates] · [Acceptance execution and counting rules][s62-plan]

### Current delivery dashboard

**Provisional technical totals are 0 `delivered`, 12 `partial` and 0 `not`.** The historical S6 and S7 classifications were `not`. Both are now provisionally `partial` given the live query evidence. A demonstrated nominal workflow applies to the stated execution lane. **Formal delivery is pending for all 12 stories**, with Workbench `storyDelivery` unset. The existing six DoD conditions and applicable candidate case, human review, participant validation and independent integrated replay gates remain pending for sign-off. The Workbench threshold is at least **8/12** reviewed and approved stories (66.67%). [Approved status rules](#1-assessment-rules-and-provenance) · [Definition of Done](#4-definition-of-done-verification) · [Candidate and replay gates][integration-gates]

| Story | Nominal workflow | Acceptance coverage at observed level | Technical assessment | Formal delivery | Principal closure |
| --- | --- | --- | --- | --- | --- |
| S1 · Structured import | Demonstrated, manual P01 and isolated full corpus | 50 bundles and 1,000 clinical versions, with 20/20 exact Java component negatives and live N01 feedback | `partial` | Pending | Full source-to-RDF/version crosswalk and authenticated N01–N20 no-write ledger, plus IR-04 recovery. |
| S2 · Encrypted storage | Demonstrated, private storage and registry | 1,000 round trips, 20/20 faults and 3/3 registry controls | `partial` | Pending | Candidate evidence, manifest/key authorisation and broader privacy, version and recovery checks. |
| S3 · Scoped Treatment grant | Demonstrated, three-version manual grant and separate reduced approval in the live flow suite | Exact scope and selected expiry, recipient, purpose and membership controls at different levels | `partial` | Pending | Per-variant candidate C01–C05 and required direct/transition denials. |
| S4 · Revocation | Demonstrated, observed revoke and replay refusal | 403, no added release, history retained, plus component prepared-response control and synthetic UI wording | `partial` | Pending | Real C20 discard/no protected transmission and candidate UI observation. |
| S5 · Request status | Demonstrated with the browser wallet shim and partially demonstrated with Chrome/MetaMask | Five states and metadata-only list in reported flows. Manual pending, confirmed approval and revoked permission. | `partial` | Pending | Correlate each status with the chain and API, protect pre-permission metadata boundaries and capture delayed-auth controls. |
| S6 · Antibiotic history | Demonstrated, manual T1 with runtime window | Ordered manual pair and block-30 anchor, with exact Jena QF01–QF04, three controlled HTTP fixtures | `partial` | Pending | Exact live expressible fixtures, controlled QF04 evidence and date/version projection trace. |
| S7 · Other clinical queries | Demonstrated, all four templates in reported live shim flows | Exact Jena results for QF05–QF10 and controlled HTTP results for QF05–QF08 | `partial` | Pending | Live canonical window disposition and per-template isolation, projection, cleanup and result classes. |
| S8 · Patient sharing history | Demonstrated, verified Activity and correction receipts | 58/58 receipt checks, 8/8 reported anchor checks and exact-byte V1/V2 observations | `partial` | Pending | Exact receipt joins for all successful attempts, real H07 and attributable participant comprehension. |
| S9 · Narrow Research request | Demonstrated, funded 10-credit request and separate consent/export | Manual two-field display and selected controlled/automated projection and terms refusals | `partial` | Pending | Funded refusal/refund and direct denial, changed terms and candidate planted-marker controls. |
| S10 · One-time Research settlement | Demonstrated, one 10-credit payment | Nominal chain and balances, duplicate export 403 and contract/adapter repeat-ID checks | `partial` | Pending | R01–R10 candidate ledger, interrupted-export rules and payment UI synchronization. |
| S11 · Immutable correction | Demonstrated, manual V1/V2 and distinct scopes | 13/13 reported version assertions and separate automated freshness evidence | `partial` | Pending | Same-pair live freshness and explicit rejection of V2 under V1 at the controlled boundary. |
| S12 · Safe release failure | Partially demonstrated, real outage and retry plus anchor-refusal evidence | Distinct unavailable, integrity, denied and empty outcomes across real and controlled lanes | `partial` | Pending | Real key/anchor-timeout, first-byte, prepared discard and safe retry/interruption evidence. |

### S1 — import a structured medication, allergy, condition or observation record

**Actor and intended benefit.** Patients — my selected health history can be interpreted consistently.

> Given a supported synthetic FHIR record with a valid patient reference, when I import it, then the system accepts it and creates a traceable RDF representation; an invalid record instead returns a field-specific error without registration.

**Implementation and earlier evidence.** The baseline's browser import sends a wallet-bound FHIR bundle through Java validation, Jena mapping and engine-level SHACL before creating encrypted versions for registration. The portable 7 December replay checked the 50-profile, 1,000-clinical-resource corpus and 20 exact negative pairs in the reference evaluator. PR #16 recorded earlier import smoke. Phase 4's first P01 attempt stopped on a blank KEK setting and accepted the bundle after local configuration, with 25 registrations through block 28. The Phase 5 restart/readback is reported and does not identify whether a process-level KEK override was absent. [Baseline importer][s62-importer] · [Historical Mode A][mode-a] · [PR #16][pr16] · [Phase 4 evidence][s62-phase4]

- **Supported record and traceable RDF.** The live, hash-verified acceptance lane imported **50/50** synthetic bundles and stored and registered **1,000/1,000** clinical versions, **250** each of MedicationStatement, AllergyIntolerance, Condition and Observation. All 1,000 accepted FHIR resources matched readback. Component test metadata records **25/25** Java validator, **11/11** mapper and **10/10** importer tests, including sampled RDF source/subject correspondence and a Jena-rejected missing-subject graph. The live totals verify storage/readback. The complete Java source-to-RDF and opaque-version correspondence for all 1,000 remains unmeasured. The real Gateway browser-shim suite reported the valid P01 pending and registration path. [Phase 5 storage evidence][s62-storage] · [Java importer tests][s62-import-tests] · [Gateway browser suite][s62-gateway] · [O1 evidence][s62-o1]
- **Field error and absence of registration.** The 20 parameterised Java negative controls match **20/20** exact rule/field pairs. The separate importer component loop observes zero fake-Kubo pins, zero manifest rows and no patient binding across those rejections. The real Gateway suite's N01 check reports `R02` on `Condition.subject` and an unchanged API-visible version count. Its foreign-patient import check asserts the displayed refusal. Complete live HTTP rule/field, pin, manifest and registry before/after evidence for N01–N20 is still due. Pending-registration recovery and deliberate repeat import cover different conditions from interruption mid-import. [Java validator tests][s62-validator] · [Negative fixtures][s62-negatives] · [Gateway browser suite][s62-gateway]

**Delivery and closure.** Nominal demonstrated. The provisional assessment is `partial` and formal delivery is pending. **Ayset Mammadova / Bahattin Baran Serin** produce the exact source/RDF/subject/registered-version reconciliation, with recorded Java SHACL and ownership controls, and the authenticated N01–N20 ledger for TC-IMP-001/002/003. Elif Naz Akdora captures the actual browser feedback. For **IR-04**, induce a controlled partial multi-version import on the candidate and reconcile retry, pending, duplicate and orphan state across manifest, Kubo and registry. [Import cases][s62-import-cases] · [IR-04][ir04]

### S2 — store an encrypted and verifiable version of each accepted record

**Actor and intended benefit.** Patients — storage nodes cannot read its clinical contents and later changes can be detected.

> Given an accepted record, when it is stored, then only an authenticated encrypted envelope is pinned and its digest is registered; a changed envelope or wrong key prevents all plaintext release.

**Implementation and earlier evidence.** The baseline stores AES-256-GCM envelopes on paired private Kubo nodes. The protected manifest carries the wrapped key and sealed object reference. The gateway checks owner and the retrieved/registered digest before key unwrap and supports resuming already stored pending registrations. Earlier PR #13 separated the live Anvil/fake-Kubo component lane. Baran's 7 December `b24a5a9` run independently measured 1,000 successful readbacks and all 20 faults plus three registry controls. [Baseline storage pipeline][s62-storage-source] · [Historical contracts and gateway][components] · [Historical storage results][s62-historical-backend]

- **Encrypted-only pin and registered digest.** Phase 5 measured **1,000/1,000** ciphertext objects pinned on both nodes, registry and manifest digest matches, owner matches, verified checks before unwrap/decrypt and authenticated plaintext equal to accepted input. Version IDs, encrypted object references, envelope digests, DEKs and nonces were each **1,000 distinct**. Separately, the manual environment had **25/25** registered ciphertext envelopes on each node with matching SHA-256 and CCE1 magic. The two inventories also contained a reported directory DAG node of unresolved origin. The 25-object comparison measured ciphertext and digest, with no decrypt/readback measurement in that comparison. [Phase 5 storage and manual inventories][s62-storage] · [Manual IPFS observations][s62-clinical]
- **Tamper and wrong-key refusal.** All **10/10** altered envelopes stopped before unwrap/decrypt, and **10/10** wrong-key tests reached AES-GCM authentication with a matching digest and failed safely. All 20 returned 409 `INTEGRITY_FAILURE`. The three supplemental registry controls returned **409/409/503** and stopped before unwrap. Across 23/23 controls, the record shows zero plaintext/key disclosure or added receipt/transaction. These are observed story-level refusal outcomes on the controlled clinical-release stack. Phase 6.1 records O2's exact target reached, including zero forbidden clinical plaintext findings in inspected chain and routine logs. The wider browser marker scan and candidate manifest/key-role trace remain distinct linked-case evidence. [Phase 5 faults][s62-storage] · [O2 target reconciliation][s62-o2]

**Delivery and closure.** Nominal and core story outcomes demonstrated. The provisional assessment is `partial` and formal delivery is pending. **Bahattin Baran Serin / Hasan Samet Yurtbilir** attach candidate storage and fault records, complete TC-STO-003 authorised/denied manifest access and failing key unwrap, and reconcile applicable TC-ERR-001 recovery and TC-VER-001 freshness. Ayset Mammadova supports source joins and Elif Naz Akdora captures browser marker and record-state observations. **IR-01** affects protected-output fault evidence. **IR-04** applies separately to interrupted import/registration reconciliation. Record persisted-KEK restart provenance on the isolated candidate. [Storage and failure cases][s62-storage-cases] · [Phase 5 open findings][s62-findings]

### S3 — grant a named clinician access to selected versions until a chosen expiry

**Actor and intended benefit.** Patients — sharing is limited to the appointment's needs.

> Given a request for selected medication versions, when I sign a treatment grant, then only that recipient, purpose and immutable version list is authorised before expiry; a different recipient or additional version is denied.

**Implementation and earlier evidence.** The baseline registers the sealed canonical list, signs a wallet grant, links the confirmed grant to its request and checks confirmed recipient, patient, purpose, scope and time at the gateway. PR #16 reported the earlier 30-day grant at its own gateway pin. Hasan's historical contract results verify exact permission tuples and caller/expiry boundaries. [Request service][s62-request-service] · [Consent guard][s62-guard] · [Historical contract report][components]

- **Selected list, signed approval and expiry.** In Chrome/MetaMask, the request selected `P01/ms01`, `P01/ms04` and `P01/ms05`. The Patient approved all three for Treatment, for 30 days, and the grant confirmed at block **29**. T1 ran under that permission. The reported live flow suite checks the C04 reduced-approval behaviour after a confirmation hold and failed-link recovery. It checks the commitment for one retained version out of two, the recipient, Treatment and the 30-day option. The unrequested-version linking control returned 422. The manual full approval and the automated reduced approval are separate. The exact canonical source IDs and time/link observations still need a candidate ledger. Manual V1/V2 grants corroborate distinct immutable whole-grant scopes. [Manual Treatment][s62-clinical] · [Live flows][s62-flows] · [Version observations][s62-version]
- **Recipient, purpose, membership and time refusals.** The flows and live privacy lanes support wrong-clinician 403, purpose crossover refusal and an expired-direct refusal. Executed guard/HTTP tests cover exact tuple and ungranted-version checks, C06/C07 complete-list verification with full and subset input, and controlled time transitions. Foundry and the live Anvil adapter support strict `T−1` allow and `T` deny at the contract/read boundary. Explicit membership rejection under the canonical scope and the real C15a/C15b final-check and anchor transitions with key/response counters are still due. The public query consumes the whole confirmed grant scope. [Consent matrix reconciliation][s62-o3] · [Controlled query tests][s62-query-http]

**Delivery and closure.** Nominal demonstrated. The provisional assessment is `partial` and formal delivery is pending. **Hasan Samet Yurtbilir / Bahattin Baran Serin** capture confirmed grant/time and guard/response evidence. Elif Naz Akdora owns wallet, scope and link-state capture. Retain C01–C05 (including held confirmation, reduced list and unrequested-version refusal) and exact recipient/purpose/expiry and membership controls at their prescribed levels with no protected content, key or side effects. Address **IR-01**, **IR-02** and delayed auth under **IR-05** for the mapped session cases. [Consent cases][s62-consent-cases] · [Phase 5 open findings][s62-findings]

### S4 — revoke an existing grant

**Actor and intended benefit.** Patients — future releases through the application stop.

> Given a currently valid grant, when my revocation transaction is confirmed, then every subsequent release check denies that grant, including a prepared response awaiting its final check; the interface explains that earlier downloaded copies remain outside this control.

**Implementation and earlier evidence.** The baseline offers owner revocation, observes confirmation and rechecks grant eligibility after preparation, before anchoring. Historical PR #16 reports manual revocation. The earlier Foundry caller records cover non-owner refusal and owner revocation followed by contract release refusal. [Grant UI source][s62-revoke-ui] · [Release pipeline][s62-release] · [Historical caller restrictions][components]

- **Confirmed revoke and subsequent refusal.** At block **31** the Patient revoked the manual Treatment grant. The clinician UI stopped offering it. The authenticated replay returned **403**, zero clinical rows, zero new releases and no added block. The earlier verified receipt stayed visible. The operator's supplemental check set was **5/5**. The flow suite also reported a new query denied after revoke with no new release. These executions give no manual key/unwrap counters. [Manual revoke and replay][s62-revoke] · [Live flows][s62-flows]
- **Prepared response.** The executed controlled HTTP C20 case observed 403, no rows/anchor/receipt/protected write, and opened/closed dataset counts after a controlled revoke during preparation. The real manual replay was issued after revocation. A real confirmed revoke while a response is paused before final verification remains open. [Controlled HTTP C20][s62-query-http] · [O3 evidence][s62-o3]
- **Explanation about retained copies.** The baseline permission panel and revocation dialog explain that stopping future releases cannot recall copies already received or downloaded. An explicit wording assertion is in the reported **278/278** synthetic browser E2E suite with wallet shim. The Phase 5 manual report records the revoke and its outcome, without separately capturing the wording or participant understanding. [Revocation UI][s62-revoke-ui] · [Synthetic browser assertion][s62-e2e] · [Manual revoke][s62-revoke]

**Delivery and closure.** Nominal demonstrated. The provisional assessment is `partial` and formal delivery is pending. **Hasan Samet Yurtbilir / Bahattin Baran Serin** capture the real **IR-01** C20 pause, confirmed revoke, discard and zero protected transmission or key disclosure, alongside new-request and identical-replay refusal and unchanged earlier history. Elif Naz Akdora captures the revocation wording in the candidate Patient walkthrough, with Enes Malik Çolak coordinating the applicable TC-UI-001 participant evidence. [Consent and release cases][s62-consent-cases] · [IR-01][ir01]

### S5 — see whether my requested access is pending, active, refused, expired or revoked

**Actor and intended benefit.** Clinicians — I understand whether a patient-authorised review is available.

> Given I have submitted a request, when I open its status, then the application shows the current request and grant state without exposing any health fields before permission is active.

**Implementation and earlier evidence.** The baseline connects Sent requests to authenticated request metadata and live grant status. The role-scoped gateway lists pending/refused requests and resolves active, expired and revoked states from the confirmed linked grant. PR #16 previously showed selected Active/Expired/Revoked chain states, at a pin with request integration incomplete. Later historical flow and request records are scoped to their own revisions. [Request service][s62-request-service] · [Sent requests view][s62-sent] · [Historical frontend results][s62-frontend]

| Required state or constraint | What Phase 5 observed |
| --- | --- |
| Pending | Manual user requested three versions and saw opaque IDs and registration dates before approval. The reported live flow suite asserts Pending in the API and browser, including a held transaction without an active linked grant. |
| Active | Manual approval confirmed at block 29 and enabled a query. Live flows showed an Active linked row after confirmation/retry, with Requested 2 and Approved 1. |
| Refused | The flow suite asserts the Patient's refusal, no linked grant and the Clinician's Refused label. The controlled request HTTP suite checks refusal and blocked linking. A Chrome/MetaMask refused Treatment request is outside the manual report. |
| Expired | The flow suite asserts the Expired label and 403/no rows after advancing live chain time. Controlled request tests inspect linked expiry. An exact live decision timestamp and manual expired state are outstanding. |
| Revoked | Manual block-31 revocation removed the active permission and replay returned 403. The flow suite asserts the Revoked label and absence of a release on denial. Controlled HTTP checks status. |
| No early health fields | The manual pre-approval view was opaque. The flow suite checks pending status for no clinical titles/codes/values and the Sent requests rendering for no record titles. The executed **13/13** access HTTP suite supplies component evidence. A complete status/API/UI privacy trace, with direct refusals when ineligible, remains due. |

[Manual Clinical record][s62-clinical] · [Manual revocation][s62-revoke] · [Flow assertions][s62-flows] · [Request HTTP tests][s62-access-http]

**Delivery and closure.** Nominal demonstrated in the reported live browser-shim suite and partially demonstrated with Chrome/MetaMask. The provisional assessment is `partial` and formal delivery is pending. **Hasan Samet Yurtbilir / Bahattin Baran Serin**, with Elif Naz Akdora, retain each label tied to actual request, linked grant and confirmed state with only allowed metadata. Record direct pending, refused and expired denials and no release before confirmation (**IR-01/02**). Capture independent stale browser completion and server-session invalidation during delayed account/chain changes (**IR-05**). [Consent and UI coverage][s62-plan] · [Phase 5 open findings][s62-findings]

### S6 — list recorded antibiotic use overlapping the previous twelve months

**Actor and intended benefit.** Clinicians — I can review the permitted medication history before consultation.

> Given a valid medication grant and a fixed evaluation interval, when I run the antibiotic template, then it returns exactly the permitted matching MedicationStatement versions, excludes entered-in-error records and includes their source dates and versions; a prescription alone is not presented as confirmed use.

**Implementation and earlier evidence.** The baseline exposes T1 through the protected query API and clinician UI. Jena runs the predefined template over consent-scoped versions. The result view supports medication use dates, recorded date, version and grant provenance. The gateway rechecks consent and anchors its encrypted receipt before the response attempt. The historical Python run matched QF01–QF04, with the ordered pair `P01/ms05`, `P01/ms04` in QF02. [T1 template][t1] · [Query result component][s62-query-view] · [Phase 6.1 O4 evidence][s62-o4] · [Historical Mode A][mode-a]

- **Allowed, ordered matching versions.** Under the three-version manual grant, T1 returned Azithromycin (`J01FA10`, `P01/ms05`) then Nitrofurantoin (`J01XE01`, `P01/ms04`, V1). Metformin (`P01/ms01`) was in scope and excluded from the answer. The operator saw a chain match at block **30** and one Verified Patient Activity entry. The interval was **[2025-12-12, 2026-12-12)** UTC. Canonical QF02 uses **[2025-12-01, 2026-12-01)** UTC. This supports the ordered result at the runtime interval. The 20 comparable live benchmark QF01 iterations checked sorted labels, while the exact Jena component run matched **4/4** T1 fixture orders and controlled HTTP matched **3/3** expressible QF01–QF03. Canonical QF04 uses **[2026-03-09, 2026-10-05)** UTC and is available at the existing controlled Jena boundary. [Manual Treatment and T1][s62-clinical] · [Jena tests][s62-jena] · [Controlled query HTTP][s62-query-http] · [QF oracles][s62-query-fixtures]
- **Source dates, version and status.** In the pinned synthetic source fixture, `P01/ms05` has a use period **2026-10-05T00:00:00Z–2026-10-10T00:00:00Z**, and the original `P01/ms04` has **2026-03-02T00:00:00Z–2026-03-09T23:59:59Z**. Both source records have `meta.lastUpdated` **2026-11-06T09:00:00Z**. These are fixture provenance values. The manual excerpt retains medication identity, order, interval and receipt, without preserving the rendered per-row dates and opaque version references for that original release. The live flows suite checks source-version agreement between UI and API and the displayed chain-time interval, and the manual V1/V2 sequence separately reports V2's corrected date. The exact Jena clinical fixture checks exclude entered-in-error `P01/ms06`. That version was outside the original manual grant. [Pinned P01 fixture][s62-p01] · [Flow assertions][s62-flows] · [Jena projection tests][s62-jena] · [Manual correction][s62-version]
- **Prescription-only and refused access.** N07 (`MedicationRequest`) matched the Java component `R01` field oracle for unsupported prescription-only input. The runtime evidence does not include a canonical live N07 import-to-query exclusion trace. The manual replay after revoke was refused and the live flows suite distinguishes authorised `NO_MATCH` from denied and unavailable. [O1 Java negatives][s62-o1] · [Manual direct denial][s62-revoke] · [Live flow controls][s62-flows]

**Delivery and closure.** Nominal demonstrated. The provisional assessment is `partial` and formal delivery is pending. **Ayset Mammadova / Bahattin Baran Serin** run exact authorised QF01–QF03 with `windowEnd` set to 1 December 2026 UTC, retain QF04 at its exact Jena boundary and correlate the candidate release where applicable. Preserve ordered versions, source dates, excluded/status controls and the N07 live rejection, projections, concurrent isolation and receipt evidence. Resolve the **IR-01/03** first-byte/receipt boundary with Hasan Samet Yurtbilir and Elif Naz Akdora. [Detailed query cases][s62-query-cases] · [Phase 6.1 O4][s62-o4]

### S7 — review active recorded conditions, active allergies and dated symptom or exercise observations

**Actor and intended benefit.** Clinicians — I can inspect a coherent permitted history without opening separate reports.

> Given grants covering the relevant record types, when I run each of the four remaining templates, then the results match the labelled fixtures and contain only permitted patient records; an empty match is distinguished from denial or a missing object.

**Implementation and earlier evidence.** The baseline enables T2–T5 in the same scoped Jena and receipt-gated workflow as T1. Its temporary dataset receives only the granted sources, binds patient and applicable time, returns predefined columns and closes after processing. Earlier A1 ran QF05–QF10 as Python reference fixtures. The 7 December backend workload and earlier live flows support narrower runtime behavior at their own pins. [Baseline query service][s62-query-service] · [Templates][s62-templates] · [Historical Mode A][mode-a] · [Historical backend results][s62-historical-backend]

| Template and approved feature | Actual Phase 5 evidence and limit |
| --- | --- |
| T2 · Active conditions | Jena and controlled HTTP match QF05's ordered `P01/c01, P01/c02` and QF06's authorised empty result. The benchmark adds 20 comparable QF05 sorted-label matches. |
| T3 · Active allergies | Jena and controlled HTTP match QF07's `P01/a01` and QF08's authorised empty scope exclusion. The benchmark adds 20 comparable QF07 sorted-label matches. The reported live flows include expiry/revoke denial and selected distinct T3 failure states. |
| T4 · Dated symptom observations | Exact Jena QF09 matches `P01/sym2, P01/sym1` newest first and checks the missing optional value/unit. The 20 benchmark iterations used the API's one-year window. |
| T5 · Exercise observations | Exact Jena QF10 matches `P01/ex3, P01/ex2, P01/ex1` and checks presence of value/unit fields. Candidate row-level proof of the original recorded quantities and units remains due. The 20 benchmark iterations used the API's one-year window. |

- **Nominal browser action and fixture timing.** The reported **82/82** live browser-shim flows include T2–T5 through UI and direct calls, comparing their outcome and source-version sets and checking the anchor. The two calls share the gateway and grant. This is workflow evidence for all four templates. Independently labelled comparisons are supplied by the Jena/controlled HTTP test cases above. For QF09/QF10 the canonical window is **[2026-10-01, 2026-12-01)** UTC. `windowEnd` sets a derived one-year interval (**[2025-12-01, 2026-12-01)** UTC for this end) and accepts no start. Both canonical shorter intervals can be exercised in Jena. The 40 non-comparable benchmark requests count toward latency and anchor evidence. [Flow runner][s62-flows] · [Confirmed timing and comparisons][s62-performance] · [O4 window mapping][s62-o4]
- **Permitted patient content and distinct outcomes.** Component Jena and controlled HTTP exercise authorised empty, no other patient, scope/column constraints and dataset disposal. The reported live runs add selected wrong-role/revoked and real unavailable controls and separate authorised empty observations. A full candidate concurrent cross-patient and out-of-scope test, including cleanup on failure and exact permitted fields for each template, remains due. [Query component tests][s62-jena] · [HTTP query tests][s62-query-http] · [Real IPFS outage][s62-outage]

**Delivery and closure.** Nominal demonstrated in the reported live browser-shim suite. The provisional assessment is `partial` and formal delivery is pending. **Ayset Mammadova / Bahattin Baran Serin** retain exact ordered QF05–QF08 and their grant and projection evidence on the real candidate, and preserve exact QF09/QF10 at the controlled Jena boundary while securing a reviewed disposition for production windows. Record planted cross-patient/out-of-scope, missing-object, denial and authorised empty cases with cleanup, receipt and applicable timing. Close **IR-01/03** release and receipt dependencies with Hasan Samet Yurtbilir and Elif Naz Akdora. [Detailed query cases][s62-query-cases] · [Open technical decisions][s62-decisions]

### S8 — inspect who received records through the gateway and when

**Actor and intended benefit.** Patients — I can review the application's sharing actions.

> Given an authorised release attempt, when I open its history entry, then I see the recipient, purpose, versions, time and a receipt commitment matching a confirmed chain event; the entry does not claim to prove later human viewing or onward sharing.

**Implementation and earlier evidence.** The baseline anchors a commitment to the exact encrypted receipt and exposes owner-scoped history. Activity independently hashes those bytes, compares the confirmed event and presents verification and delivery status independently. Historical receipt/browser and M1/M9 evidence includes exact-byte interoperability and nine Verified M9 Activity entries at the earlier pins. [Baseline receipt service][s62-receipt-service] · [Activity component][s62-history] · [Historical manual/browser records][s62-manual-frontend]

- **Visible details and confirmed commitment.** Manual T1 produced one Activity entry, **1 Verified, 0 Not verified, 0 failed**, matching block **30**, still visible after revoke. For the V1/V2 releases the operator reported release-to-grant joins and exact encrypted-receipt SHA-256 equality. The reported live **58/58** receipt suite includes a join of exact bytes, event, recipient, purpose, chain time and versions, other-patient/role refusal and controlled altered/missing/legacy and chain-unavailable variants. The **8/8** anchor checks include wallet-head lag and controlled mismatches, with process exit unresolved. The benchmark's **100/100** anchor references cover presence. A complete join of every successful release attempt to exact receipt bytes and confirmed commitment remains pending. [Manual history][s62-clinical] · [Version integrity][s62-version] · [Receipt and anchor suites][s62-runtime] · [Receipt runner][s62-receipts] · [O4 receipt reconciliation][s62-o4]
- **Meaning, privacy and interruption.** Activity's wording explains the gateway attempt and the limit on inferring actual reading. The reported receipt browser suite asserts that notice. An exact-byte match verifies the commitment and its linked attempt. Receipt evidence provides no observation of later viewing, onward sharing or confirmed recipient delivery. The live receipt runner reset its raw HTTP socket while the H07 anchor was pending. The eventual unchanged anchor and delivery-unconfirmed display support that boundary. Actual interruption after the first protected byte and actual Patient comprehension remain pending. [History wording][s62-history] · [Receipt runner][s62-receipts] · [Audit and history criteria][s62-audit-cases]

**Delivery and closure.** Nominal demonstrated. The provisional assessment is `partial` and formal delivery is pending. **Elif Naz Akdora / Enes Malik Çolak** capture the candidate Activity details, wording and TC-UI-001 devices and feedback. Bahattin Baran Serin and Hasan Samet Yurtbilir supply the H01–H08 run and per-success encrypted receipt/event join, including confirmed anchor before first protected byte, genuine post-start delivery uncertainty, owner isolation and negative/failure states. **IR-01/03** remain open. [Phase 5 findings][s62-findings] · [Second-member and participant gates][integration-gates]

### S9 — request a narrow dataset for a stated study purpose and test-credit fee

**Actor and intended benefit.** Researchers — the patient can make a separate informed sharing decision.

> Given no research grant exists, when I request an export with selected versions, requested fields, expiry and fee, then the patient sees those terms and can approve or refuse; a treatment grant cannot authorise this export.

**Implementation and earlier evidence.** The baseline researcher form funds a request and registers immutable terms bound to the approved patient and version scope. The patient review screen displays the proposed study, selected versions, requested fields, expiry and fee and offers separate Research approval or refusal. The gateway validates funded terms, purpose, scopes and field allowlist at export. Historical browser/manual records cover funding, an expired-refund path and earlier M9 separate approval/export on its pin. The funded-refusal browser row in the historical manual instructions remains pending there. Historical contract evidence covers refusal and escrow refund. [Request and terms service][s62-request-service] · [Patient Research review UI][s62-research-ui] · [Research projection source][s62-projection] · [Historical manual Research][s62-manual-frontend] · [Historical settlement contracts][components]

- **Selected terms and separate decision.** The reported manual request had one Nitrofurantoin V1 (`P01/ms04`), purpose **Synthetic medication-use study**, fields `medicationCodeableConcept` and `effectivePeriod`, **10** valueless credits and **7** days. Funding confirmed at block **32**, separate Research consent at **33** and release at **34**. The displayed export was one record with those two approved clinical fields and version/type metadata. The reported live flows verify visible requested purpose, fields and versions and a separate Research grant. The **12/12** fields suite checks pending/no export and approved field availability in a distinct sample. [Manual Research][s62-research] · [Live flows][s62-flows] · [Research fields suite][s62-fields]
- **Refuse or reject ineligible terms.** The reported live flows recorded HTTP 403 when a Treatment grant was supplied for Research export. The executed **14/14** Research HTTP suite exercises refusal, no patient decision, changed study purpose/additional field/foreign-patient variant assertions and scope mismatch using controlled dependencies. Its planted marker test inspects the response for one approved version under its own field selection. The live privacy artifact supports its separate ten-record projection and marker scan. The manual two-field display offers a different observation from a raw projection or planted-marker scan. A candidate funded refusal/refund and direct export/settlement denial with these original terms remains due. [Research HTTP tests][s62-research-http] · [Live privacy and projection evidence][s62-performance] · [Phase 6.1 R case mapping][s62-o5]

**Delivery and closure.** Nominal demonstrated. The provisional assessment is `partial` and formal delivery is pending. **Hasan Samet Yurtbilir / Enes Malik Çolak** reconcile original terms, grant and credit states. Bahattin Baran Serin captures actual projection and refusal, and Elif Naz Akdora captures the Patient terms screen and decision tasks. Complete the funded-refusal/refund lane, missing-decision and Treatment-only denial, and candidate TC-RES-002 purpose, extra-field, foreign-version and planted-marker controls with zero ineligible payment. **IR-01/03** apply to export/receipt and **IR-05** to the linked wallet/session controls. [Research acceptance cases][s62-research-cases] · [Phase 5 findings][s62-findings]

### S10 — receive the agreed test-credit fee once for an approved research release

**Actor and intended benefit.** Patients — the proposed compensation flow is transparent and checkable.

> Given an approved research grant and sufficient funded test credits, when the trusted gateway attests an authorised export release, then the contract credits the stated fee to my development account once and emits a settlement event; repeating the same release identifier cannot pay again.

**Implementation and earlier evidence.** The baseline orchestrates an eligible Research export and trusted-gateway settlement after a completed response write. The contract guards reuse of the release ID and an already-settled request. Reconciliation reads the existing chain state before retrying an uncertain result. Historical Foundry's canonical case mapping provides contract-level outcomes using its **150-credit** nominal fixture. Historical browser/manual records and the Phase 5 live flow suite include separate **50-credit** workflow evidence. [Release and settlement pipeline][s62-release] · [Baseline settlement contract][s62-settlement] · [Historical contract case ledger][components] · [Live flow suite][s62-flows]

- **Authorised, funded release and one settled credit.** The manual nominal chain recorded funding at **32**, separate Research approval at **33**, export anchor at **34** and one settlement at **35**. Researcher **1,000 → 990**, Patient **0 → 10**, final escrow **0**. The Patient gained exactly **10** valueless credits and the totals reconcile to **1,000**. The event and balance observations support the stated payment once. Human viewing or receipt by a downstream third party is outside the observation. [Manual Research settlement][s62-research]
- **Repeat-ID refusal and other cases.** The manual duplicate export returned **403** with zero added release, settlement, payment or block (**10/10** supplemental checks). This is a repeat-export control. The actual same-pair settlement-retry refusal has separate live Anvil adapter evidence at fee **10**, the earlier Foundry exact guard, and a controlled HTTP reconciliation test. The reported 50-credit flows similarly observed one event, one fee, duplicate export refusal and a settled retry. The Phase 6.1 R01–R10 ledger distinguishes these results from R09a (same pair), R09b (same release for another funded request) and R10 (new release for an already settled request). It keeps both independent expiry variants and R02/R03/R05–R08 evidence at their own levels. [Phase 6.1 R01–R10 ledger][s62-o5] · [Anvil adapter tests][s62-anvil] · [Research HTTP tests][s62-research-http]
- **Observed UI discrepancy.** At chain block **35** the export panel showed Paid, while the request list still showed Approved and an Export button, Waiting 1 and Settled 0. Export history showed No exports yet. The top-level block indicator read 35 and the page indicator 33. Refresh corrected the observed balance and request status and removed Export. The subsequent history and page-block display were outside the reported retest. The cause remains unverified and the direct refusal preserved the one observed payment. [Research dashboard finding][s62-sync]

**Delivery and closure.** Nominal demonstrated. The provisional assessment is `partial` and formal delivery is pending. **Hasan Samet Yurtbilir / Enes Malik Çolak** retain the agreed 10-credit case ledger with confirmed request/grant/release/event joins and pre/post balances. Bahattin Baran Serin tracks trusted attestation, repeat identity, missing/ineligible inputs and interruption/recovery. Elif Naz Akdora captures the correlated request, export, balance/history and chain refresh behavior from the candidate and verifies the Researcher UI outcome. Close independently the two R04 and two R09 subvariants, R10, remaining R01–R10 gaps and the agreed interrupted-Research evidence under **IR-01/03**. [Research cases][s62-research-cases] · [Open technical decisions][s62-decisions]

### S11 — create a corrected version without silently changing earlier records

**Actor and intended benefit.** Patients — the history remains traceable and old permissions do not silently expand.

> Given a registered version and a grant covering it, when I import a correction, then a new version with a fresh key and digest is created; the earlier commitment remains, and sharing the correction requires explicit inclusion in a new grant.

**Implementation and earlier evidence.** The baseline validates and stores one corrected version of the same resource type through the owner-bound import path, with predecessor linkage and an unchanged earlier manifest/commitment. The version UI distinguishes current, superseded and pending. PR #16 reported a newly registered linked correction and preservation of its predecessor. [Correction importer][s62-importer] · [Storage pipeline][s62-storage-source] · [PR #16][pr16]

**Manual Phase 5 sequence and assertions.** The Patient approved a grant containing Nitrofurantoin V1 at block **36**. A runtime correction changed its period end from **9 March** to **10 March 2026**. Registration at **37** made V2 current and preserved V1 as registered/superseded. The prior grant returned V1 at **38**. A new grant scoped only to V2 confirmed at **39**, and the query at **40** returned V2 with the corrected date. The operator reported **13/13** supplemental read-only assertions. [Manual version sequence][s62-version]

1. Both versions were registered.
2. Version identifiers differed.
3. V2 named V1 as predecessor.
4. Patient ownership matched.
5. Gateway and chain digests matched.
6. Ciphertext digests differed.
7. V1's original digest was preserved.
8. The old grant remained active.
9. The old scope commitment covered V1 only.
10. The new commitment covered V2 only.
11. Each release joined to its corresponding grant.
12. Exact encrypted receipt bytes matched the SHA-256 commitments.
13. The supplemental checks produced no state mutation.

- **Correction identity, cryptographic freshness and retained commitment.** The manual sequence demonstrates new ID, predecessor, distinct ciphertext digest and unchanged V1 digest. Manual DEK, nonce and object-reference freshness were unmeasured. The isolated storage artifact's repeat-import pair verifies six comparisons, including distinct data keys, nonces and object references for separate versions of an identical payload. It is distinct from this correction. Executed **7/7** storage correction component tests cover a fresh version ID/digest, distinct wrapped-key material, two pins and unchanged prior content using a test fixture. The live Gateway suite separately checks pending-to-registered correction and predecessor linkage. [Phase 5 storage and repeat artifact][s62-storage] · [Storage correction component tests][s62-correction-tests] · [Gateway suite][s62-gateway]
- **Explicit inclusion and refusal boundary.** The manual results prove separate whole-grant outputs for the two immutable scopes. The public API consumes the whole grant list, so these observations do not exercise an explicit request for V2 under V1's grant. The Java guard component has a correction-membership denial. Run the controlled version-membership refusal and link it to candidate release protection as required. [O3 matrix and scope boundary][s62-o3] · [Versioning case][s62-version-case]

**Delivery and closure.** Nominal demonstrated. The provisional assessment is `partial` and formal delivery is pending. **Bahattin Baran Serin / Hasan Samet Yurtbilir**, with Ayset Mammadova for source provenance and Elif Naz Akdora for version UI, record the protected same-pair DEK, nonce and object-reference comparisons, retained V1 bytes/commitment, explicit V2 denial under the old grant, and approved V2 result under its new grant. Attach **IR-01** protected-scope evidence and retain **IR-04** interrupted-import/registration recovery separately. [TC-VER-001][s62-version-case] · [Phase 5 findings][s62-findings]

### S12 — receive a clear failure message when a safe release cannot be completed

**Actor and intended benefit.** Patients — I can distinguish a system problem from an empty medical history.

> Given storage is missing or the chain cannot confirm the receipt, when a recipient asks for my records, then the gateway releases no clinical content, returns a distinct unavailable result and leaves the request eligible for a safe retry.

**Implementation and earlier evidence.** The baseline maps unavailable, integrity, denial and authorised empty to distinct gateway and UI states. It checks record/chain dependencies, consent and receipt confirmation before attempting the protected write, and reconciles settlement state for applicable retries. Historical PR #16 records unavailable gateway records. Earlier backend and frontend runs add failure components, a real Kubo outage and an on-chain anchor refusal, with their own runtime contexts. [Baseline release pipeline][s62-release] · [Query result and failure view][s62-query-view] · [Historical integration evidence][evidence]

| Required outcome or companion control | Phase 5 observation and limit |
| --- | --- |
| Storage unavailable and recoverable | Reported real outage **8/8**. In the isolated browser/gateway lane, both private Kubo nodes were stopped. The API returned **503** with no rows and the page showed Service unavailable and Try again, no record title or clinical row, and no added chain release. Service recovery returned a real anchored answer from Try again. The separate controlled HTTP harness covers missing object and unavailable reads with its own dependencies. |
| Chain cannot confirm receipt | The reported receipt suite exercised real rejected anchoring. The response was non-200 with no clinical rows and no new ReleaseRecorded event. The earlier documented live refusal was **503**, while the contract-refusal API oracle includes **403**. The controlled HTTP suite separately checks held confirmation/timeout as unavailable and controlled refusal. A real first-byte trace, confirmation timeout and a safe retry under uncertain anchoring are still due. |
| Envelope or key integrity failure | Hash-verified Phase 5 controls returned **409** for **20/20** tampered/wrong-key clinical variants with zero plaintext/key disclosure and no added receipt/transaction. The reported browser flows exercised distinct integrity wording through a controlled response. The F03 live failing-key-service unwrap observation remains separate from wrong-key authentication failure. |
| Denied | A confirmed revoke followed by authenticated replay returned **403** with no clinical rows or added release. The flow suite observes revoke/expiry denial visibility. In the controlled C20 test prepared output was discarded with no protected write. A real pre-final-check revoke with measured discard is pending. |
| Authorised empty | Controlled HTTP and live flows observe `NO_MATCH` for a valid scope without matches. The browser distinguishes the empty result from an unavailable service or a refusal. The agreed zero-row receipt policy still requires review. |
| Interrupted and safe retry | The receipt runner's socket reset occurred while the anchor was pending. It subsequently records a delivery-unconfirmed state and unchanged commitment after the failed write. The Research HTTP component uses a controlled post-start transmitter and observes withheld settlement. A live post-first-protected-byte interruption, stable release identity, candidate retry reconciliation and the actual interrupted-Research eligibility/payment oracle remain due. |

[Real outage runner][s62-outage] · [Receipt runner][s62-receipts] · [Controlled clinical HTTP][s62-query-http] · [Controlled Research HTTP][s62-research-http] · [Storage fault measurements][s62-storage] · [Manual revoke][s62-revoke] · [Integration oracles][s62-decisions]

**Delivery and closure.** Nominal safe failure workflow partially demonstrated. The provisional assessment is `partial` and formal delivery is pending. **Elif Naz Akdora / Enes Malik Çolak** capture distinguishable candidate outputs and TC-UI-002 role feedback. Bahattin Baran Serin and Hasan Samet Yurtbilir instrument **IR-01/03** with F03/F08, real held/rejected confirmation, C20 discard, first protected byte and zero clinical content/key/payment before release. Decide and observe repeat identity and recovery, with one receipt/settlement where eligible and zero duplicate effects. Execute separate pre-send and post-start clinical/Research interruption controls after the owners agree the oracle. **IR-04** remains a distinct import retry issue. [Fault and retry cases][s62-error-cases] · [Phase 5 findings][s62-findings]

### Prioritised closure actions

| Priority | Evidence required | Handoff |
| --- | --- | --- |
| 1 · Candidate and release observation | Nominate the candidate and record reproducible service/dependency/fixture pins. Agree first protected byte, authorised empty receipt, anchor rejection/timeout, retry identity and interrupted Research eligibility and recovery. Record the persisted-KEK provenance and review the existing setup and audit findings. | Enes coordinates. Baran and Hasan own gateway/chain controls. Ayset checks fixtures and Jena. Elif owns browser and transport. |
| 2 · Protection, consent and history | Prioritise C15a/C15b/C20, controlled delayed wallet verification, case-level confirmed linking and expiry/refusal, F03/F08, exact receipt reconciliation and H07 post-start observation. Inspect outputs, keys and side effects with healthy and denied controls. | Hasan and Baran lead IR-01/02 and chain timing. Elif and Baran lead IR-03/05 with Enes for the attributable UI/receipt evidence. |
| 3 · Story-specific provenance and Research | Close the corpus/negatives, manifest permissions, correction freshness and IR-04 retry. Record exact query fixtures, permitted fields and isolation. Complete original funded Research refusal, changed terms/marker, R01–R10 and post-settlement refresh evidence. | Ayset and Baran own S1/S6/S7 technical runs. Baran and Hasan own S2/S11. Hasan and Enes reconcile S9/S10 with Baran for gateway and Elif for display/role workflow. |
| 4 · Delivery gates | Collect per-case candidate results at the prescribed levels, actual device/role participant findings and a named independent second-member Mode C replay. Obtain human review and dispositions. Apply the original DoD in Phase 6.3 and transfer only authorised final story results. | Enes and Elif coordinate TC-UI-001/002, TC-REP-001/002 and the handoff. Each module lead supplies their evidence. The independent executor, reviewers and participants have separate attributable roles. |

The existing plan's first closure group is S1, S2, S3, S5, S8 and S10, followed by S9 funded refusal and S11 freshness/old-scope denial. S4 remains an additional route once real C20 and the UI explanation are reviewed. This is prioritisation for evidence collection. **Formal delivery remains 0/12.** [Case priorities and owner assignments][s62-plan] · [Independent replay][s62-replay] · [Candidate review gates][integration-gates]

[s62-proposal-doc]: ../../proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.md#stories
[s62-runtime]: runtime-validation-report.md
[s62-storage]: runtime-validation-report.md#5-semantic-contract-and-backend-validation
[s62-clinical]: runtime-validation-report.md#7-manual-clinical-workflow
[s62-revoke]: runtime-validation-report.md#8-revocation-and-direct-api-denial
[s62-research]: runtime-validation-report.md#9-research-export-and-settlement
[s62-version]: runtime-validation-report.md#10-record-versioning-and-integrity
[s62-performance]: runtime-validation-report.md#11-performance-and-privacy-evidence
[s62-findings]: runtime-validation-report.md#12-defects-limitations-and-open-risks
[s62-sync]: runtime-validation-report.md#research-dashboard-synchronization
[s62-phase4]: environment-setup-and-smoke-test-report.md
[s62-objectives]: objective-evaluation-record.md#8-phase-61-evidence-assessment--12-december-2026
[s62-o1]: objective-evaluation-record.md#o1--validate-and-map-the-planned-synthetic-evaluation-dataset
[s62-o2]: objective-evaluation-record.md#o2--verify-every-accepted-encrypted-version-and-reject-tampered-objects
[s62-o3]: objective-evaluation-record.md#o3--enforce-the-complete-consent-decision-matrix
[s62-o4]: objective-evaluation-record.md#o4--return-correct-permission-filtered-answers-and-reconcile-release-receipts
[s62-o5]: objective-evaluation-record.md#o5--settle-approved-research-sharing-once-per-release-identifier
[s62-historical-backend]: ../test-reports/README.md
[s62-frontend]: ../../frontend/docs/requirements-status.md
[s62-manual-frontend]: ../../frontend/docs/manual-acceptance.md
[s62-plan]: acceptance-execution-plan.md
[s62-acceptance-gates]: ../acceptance-test-plan.md#13-entry-and-exit-criteria
[s62-decisions]: integration-readiness-assessment.md#11-open-technical-decisions-and-team-dependencies
[s62-replay]: ../demo-script.md#second-member-reproduction
[s62-import-cases]: ../test-cases.md#fhir-import-validation-and-mapping
[s62-storage-cases]: ../test-cases.md#encryption-and-storage
[s62-consent-cases]: ../test-cases.md#consent-and-access-control
[s62-query-cases]: ../test-cases.md#clinical-queries
[s62-audit-cases]: ../test-cases.md#audit-and-receipt-verification
[s62-research-cases]: ../test-cases.md#research-and-settlement
[s62-version-case]: ../test-cases.md#tc-ver-001--create-a-correction-with-a-new-commitment-and-unchanged-original-grant-scope
[s62-error-cases]: ../test-cases.md#failure-handling-and-recovery
[s62-p01]: ../../semantic/fixtures/valid/p01.fhir.json
[s62-negatives]: ../../semantic/fixtures/invalid/manifest.json
[s62-templates]: ../../semantic/queries/README.md
[s62-query-fixtures]: ../../semantic/queries/fixtures/query-fixtures.json
[s62-importer]: ../../backend/src/main/java/com/careconsent/gateway/semantic/HealthRecordImporter.java
[s62-storage-source]: ../../backend/src/main/java/com/careconsent/gateway/storage/StoragePipeline.java
[s62-request-service]: ../../backend/src/main/java/com/careconsent/gateway/access/AccessRequestService.java
[s62-guard]: ../../backend/src/main/java/com/careconsent/gateway/access/ConsentGuard.java
[s62-query-service]: ../../backend/src/main/java/com/careconsent/gateway/semantic/QueryService.java
[s62-release]: ../../backend/src/main/java/com/careconsent/gateway/release/ReleasePipeline.java
[s62-receipt-service]: ../../backend/src/main/java/com/careconsent/gateway/release/ReceiptService.java
[s62-projection]: ../../backend/src/main/java/com/careconsent/gateway/release/ResearchProjection.java
[s62-settlement]: ../../contracts/src/ResearchSettlement.sol
[s62-revoke-ui]: ../../frontend/src/components/GrantList.tsx
[s62-sent]: ../../frontend/src/components/SentRequests.tsx
[s62-query-view]: ../../frontend/src/components/QueryResultView.tsx
[s62-history]: ../../frontend/src/components/AccessHistory.tsx
[s62-research-ui]: ../../frontend/src/components/ResearchRequests.tsx
[s62-import-tests]: ../../backend/src/test/java/com/careconsent/gateway/semantic/HealthRecordImporterTest.java
[s62-validator]: ../../backend/src/test/java/com/careconsent/gateway/semantic/FhirImportValidatorTest.java
[s62-access-http]: ../../backend/src/test/java/com/careconsent/gateway/access/AccessEndpointsTest.java
[s62-jena]: ../../backend/src/test/java/com/careconsent/gateway/semantic/QueryServiceTest.java
[s62-query-http]: ../../backend/src/test/java/com/careconsent/gateway/release/QueryReleaseEndpointsTest.java
[s62-research-http]: ../../backend/src/test/java/com/careconsent/gateway/release/ResearchExportEndpointsTest.java
[s62-anvil]: ../../backend/src/test/java/com/careconsent/gateway/chain/AnvilChainIntegrationTest.java
[s62-correction-tests]: ../../backend/src/test/java/com/careconsent/gateway/storage/StoragePipelineCorrectionTest.java
[s62-gateway]: ../../frontend/tests/gateway/run.mjs
[s62-flows]: ../../frontend/tests/gateway/flows.mjs
[s62-receipts]: ../../frontend/tests/gateway/receipts.mjs
[s62-outage]: ../../frontend/tests/gateway/outage.mjs
[s62-fields]: ../../frontend/tests/gateway/fields.mjs
[s62-e2e]: ../../frontend/tests/e2e/run.mjs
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

## 10. Phase 6.3 — Definition of Done verification · 12 December 2026

**CareConsent · SEN0401 Special Topics in Software Engineering · Responsible analyst Enes Malik Çolak · Europe/Istanbul.** This assessment covers all **72** intersections of the 12 approved stories and six original conditions. The reviewed Phase 6.1 and 6.2 records supply the evidence reconciliation. Committed documentation is `4ee8c034b8190e445a33e60f7702baef8fd3946b`, Phase 5 execution is `fc930c58fb96025db3e3bab7cf445e0034b2c21d`, and the application baseline is `be1d0389e9c68643072ed7f0c23369ad5304e01b`. The changes from the application baseline to the execution pin are documentation. Formal review is **Pending** for every row and formal delivery remains **0/12**. [Phase 6.1][s62-objectives] · [Phase 6.2](#9-phase-62-story-delivery-assessment--12-december-2026) · [Runtime provenance][s62-runtime] · [Final verification and sign-off][s63-submission]

### Approved conditions and assessment rules

| ID | Original condition |
| --- | --- |
| DoD1 | The story meets its specified nominal and refusal outcomes. |
| DoD2 | Authorisation is enforced at the gateway and contract boundary. |
| DoD3 | Stored and returned versions are traceable and verifiable. |
| DoD4 | Sensitive content stays out of public interfaces and routine logs. |
| DoD5 | The work is reproducible and within scope. |
| DoD6 | The feature has a named owner, peer review and usable screens. |

The approved Given/When/Then text and the applicable case links remain in Sections 3 and 9. Section 4 retains the six evidence requirements for sign-off. Use one technical classification per intersection. **S** means **Observed criterion supported** within the specified execution scope. **P** means **Partial supporting evidence** with material observations still due. **M** means **Not measured** at the story boundary. **F** means **Observed failure** of an applicable expectation. **A** means **Applicability requires review** for a particular boundary. Record the reason and leave approval pending. All five classifications describe evidence. The separate formal review column records candidate and reviewer disposition when available. [Structured proposal][proposal] · [Original proposal DoD][s63-proposal-dod] · [RTM story mappings][rtm] · [RTM DoD mappings][s63-rtm-dod] · [Acceptance evidence rules][s62-acceptance-gates]

### Evidence provenance and shared measurements

| Evidence named in the ledger | Revision, execution level and scope |
| --- | --- |
| Phase 5 manual and smoke | The operator's Chrome/MetaMask and direct API/chain results in the manual Phase 5 lane at `fc930c5` follow the Phase 4 setup at application baseline `be1d038`. Phase 4 records the initial blank-KEK failure, successful configured retest and 25 registrations. Phase 5 reports restart/readback. Absence of a process-level override and the origin of the additional directory DAG pin remain unverified. Manual supplementary counts **5/5**, **10/10** and **13/13** retain their reported scope and incomplete transcripts. [Phase 4][s62-phase4] · [Phase 5 clinical workflow][s62-clinical] · [Manual supplemental records][s63-inventory] |
| Phase 5 storage, privacy and benchmark | The isolated integrated HTTP/private-Kubo/Anvil artifacts pin `fc930c5`. They use test sessions/signers and selected observation/fault seams. All six private copies match the published lengths and SHA-256 digests and the retained generated copies. Storage records **1,000/1,000** authenticated readbacks with registry/manifest SHA-256 and owner checks, **20/20** specified faults and **3/3** registry controls. The benchmark records **100/100** anchored responses, p95 **503.4992 ms**, **60** comparable label matches and **40** non-comparable rows. The receipt references establish recorded anchor presence across the benchmark. The complete exact-byte commitment comparison remains due. [Storage and fault evidence][s62-storage] · [Benchmark and privacy][s62-performance] · [Artifact inventory][s63-inventory] |
| Phase 5 backend component and contract | The execution report attributes the lanes to `fc930c5`. Local Surefire suite metadata corroborates **451/451** tests, including controlled Java/Jena, guard and MockMvc assertions and a separate group with live Anvil adapter tests. MockMvc release tests use controlled chain, Kubo and transport dependencies. Foundry **76/76** is operator-reported with separate caller/time harnesses. Source inspection identifies the asserted boundaries. [Runtime backend suites][s62-storage] · [Controlled query HTTP][s62-query-http] · [Foundry consent source][s63-contracts-src] |
| Phase 5 browser tests | At `fc930c5`, the reported live Gateway **62/62**, flows **82/82**, receipts **58/58**, anchor **8/8**, outage **8/8** and fields **12/12** use wallet shims on isolated lanes. Selected responses are controlled. The synthetically configured browser E2E **278/278** is a separate lane. Automated axe and responsive checks cover stated scenarios and viewports. Flows exit 0 is reported. The anchor process exit and complete per-assertion browser transcripts are unavailable. [Frontend suite boundaries][s63-browser] · [Flow runner][s62-flows] · [Receipt runner][s62-receipts] |
| Scope, portable and historical | The approved proposal and RTM bind synthetic scope areas **A1–A5**, epics **E1–E6** and the assigned stories. The separate Mode A procedure uses steps A1–A6. The 7 December portable replay and Issue #8 retained evidence have their own revisions. The Phase 5 portable run used `fc930c5` after the A5 correction at `8434468`. Baran's 7 December full storage/privacy/performance evidence is at `b24a5a9`. Hasan's earlier caller and settlement evidence uses `03a7d89` and `d29d2c7`. PR #16 and Elif's later manual/browser records retain earlier pins. Proposal ownership, tracked application source at `be1d038` and documented peer/component review provide different evidence from final-candidate review. [Scope areas and epics][s63-scope] · [Phase 5 portable results][s63-portable] · [Earlier Mode A][mode-a] · [Earlier backend evidence][s62-historical-backend] · [Historical contract/gateway review][components] · [Earlier frontend records][s62-manual-frontend] |

**Privacy denominator.** The verified TC-SEC-001 artifact covers **10** marker classes across **eight** surfaces. These are chain calldata/events, contract state, both Kubo nodes' envelopes, gateway database, routine logs, unauthorised/error API responses, Research export API responses and the Patient's own API view. It reports **zero forbidden matches in 78 inspected cells**. The remaining **two** cells exclude wrapped keys and sealed object references in protected database fields. Positive controls found the planted marker in authorised stored plaintext and **25/25** expected P01 version IDs on chain. Browser rendering/storage, full concurrent cross-patient isolation, and exact raw Research projection for the manual one-version export require their own observations. Cross-references to this artifact describe the same scan. [Phase 5 TC-SEC-001][s63-privacy] · [Historical privacy scan][s63-old-privacy] · [Security and privacy cases][s63-security]

**Reproduction and scope.** The reviewed implementation follows local Anvil, private Kubo, synthetic fixtures and valueless credits. The module trace pairs semantic import A1/E1, encrypted storage A2/E2, consent A3/E3, bounded queries and patient history A4/E4–E5, and Research and evaluation A5/E6. The reviewed path needs no live health or wearable integrations, real patient records, public production chain, real payments or unrestricted query endpoint. A complete candidate feature-by-feature check against all proposal exclusions remains due. In Mode A, Phase 5 A4 was partial because WinError 1314 blocked the actual symlink probe. A5 originally exited **1** on a stale heading at `8434468`. Its separate corrected on-disk retest exited **0** and reported **47 requirements, 29 cases, 221 bidirectional links and 685 relationships**. A6's seven published file comparisons were corroborated. A named second member's clean integrated **Mode C** replay remains outstanding. The same replay will supply related story observations with distinct assertions and a single run attribution. [A5 and portable record][s63-portable] · [O6 scope and reproduction evidence][s63-o6] · [Proposal exclusions][s63-exclusions] · [Mode C and independent replay][s62-replay]

**Counting and human evidence.** The **1,267** selected successes combine several test levels and overlapping checks. The **29** formal case IDs retain the approved execution roster classifications. This ledger counts story–criterion assessments, with each shared test counted under its original run. Earlier team component reviews, internal manual demonstrations and Phase 6.1/6.2 document review retain their own scope. Each DoD6 row identifies the owning pair in its story heading, its observed screen evidence, and its outstanding named candidate peer review. Representative TC-UI-001/002 participants and independent TC-REP-002 execution still require attributable records. [Case counting][s62-plan] · [Independent review and participant gates][integration-gates] · [Submission evidence fields][checklist]

### DoD overview matrix

| Story | DoD1 | DoD2 | DoD3 | DoD4 | DoD5 | DoD6 |
| --- | --- | --- | --- | --- | --- | --- |
| S1 | P | P | P | P | P | P |
| S2 | S | P | S | P | P | P |
| S3 | P | P | P | P | P | P |
| S4 | P | P | P | P | P | P |
| S5 | S | P | A | P | P | P |
| S6 | P | P | P | P | P | P |
| S7 | P | P | P | P | P | P |
| S8 | P | P | P | P | P | P |
| S9 | P | P | P | P | P | P |
| S10 | P | P | P | P | P | F |
| S11 | P | P | P | M | P | P |
| S12 | P | P | P | P | P | P |

| Condition | Supported | Partial | Not measured | Observed failure | Applicability requires review | Total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| DoD1 | 2 | 10 | 0 | 0 | 0 | 12 |
| DoD2 | 0 | 12 | 0 | 0 | 0 | 12 |
| DoD3 | 1 | 10 | 0 | 0 | 1 | 12 |
| DoD4 | 0 | 11 | 1 | 0 | 0 | 12 |
| DoD5 | 0 | 12 | 0 | 0 | 0 | 12 |
| DoD6 | 0 | 11 | 0 | 1 | 0 | 12 |
| **Total** | **3** | **66** | **1** | **1** | **1** | **72** |

### Evidence ledger and story-specific closure

Ledger source links resolve to the Phase 5 run and earlier attribution above. Links to implementation/test source explain the exercised or missing boundary. The owner/deputy is the approved story pair. The lead column identifies the existing owner or supporting member who supplies the closure evidence. Enes coordinates candidate review, and the team must record the reviewer and disposition before any final approval.

#### S1 · Structured import

**Owner / deputy.** Ayset Mammadova / Bahattin Baran Serin. **Remaining story gate.** Make authenticated Java RDF provenance and live rejection before persistent writes independently reviewable.

| Intersection | Class | Evidence | Level | Observed result | Remaining gap and required action | Closure lead | Formal review |
| --- | --- | --- | --- | --- | --- | --- | --- |
| S1-DoD1 | P | [Storage][s62-storage], [Java tests][s62-import-tests], [Gateway][s62-gateway] | Live backend, Java component, live shim | **50** bundles and **1,000** registered accepted clinical versions. Java checked **20/20** exact rule/field pairs. Live N01 displayed its field error with unchanged API-visible versions. | Record TC-IMP-001/002/003 end to end, including all N01–N20 with exact API errors, zero manifest/pins/registrations and ownership and SHACL controls. | Ayset and Baran | Pending |
| S1-DoD2 | P | [Gateway][s62-gateway], [Storage][s62-storage], [Importer][s62-importer] | Live shim and backend with test sessions, source | Wrong-patient bundle refusal and owner checks on **1,000** registered versions. Import uses Patient wallet binding. Recipient/purpose release checks attach to subsequent release. | Record wrong-role/owner and binding cases, no key or persistent effect on denial and actual patient-owner registration. | Baran with Ayset and Hasan | Pending |
| S1-DoD3 | P | [Storage][s62-storage], [Java importer tests][s62-import-tests], [O1][s62-o1] | Live readback and Java component | **1,000/1,000** readbacks equal accepted FHIR input. Sampled Java RDF source and patient links passed. | Reconcile every approved source/patient/type field to Java RDF and its registered opaque version with engine-level SHACL. | Ayset and Baran | Pending |
| S1-DoD4 | P | [Privacy][s63-privacy], [Gateway][s62-gateway] | Live backend scan and live shim | Shared marker scan includes synthetic imports. N01 showed rule/field and the pending list had metadata checks. | Scan import errors, logs and candidate browser/persistence for planted fields and correlate with rejected-input inventory. | Baran with Ayset and Elif | Pending |
| S1-DoD5 | P | [Portable][s63-portable], [Phase 4][s62-phase4], [O6][s63-o6] | Reference, internal setup and scope inspection | Deterministic synthetic corpus under A1/E1, documented import and known first KEK failure with a configured retest. | Check clean setup and persisted-KEK readback, exercise IR-04 partial import and replay valid and malformed imports through the independent Mode C session. | Ayset and Baran with Enes | Pending |
| S1-DoD6 | P | [Gateway][s62-gateway], [Phase 4][s62-phase4] | Live browser shim and internal MetaMask | Assigned pair with browser success, field rejection and pending registration observations. | Review candidate import and error screens and applicable usability tasks. Retain named human peer disposition. | Ayset with Elif | Pending |

#### S2 · Encrypted storage

**Owner / deputy.** Bahattin Baran Serin / Hasan Samet Yurtbilir. **Remaining story gate.** Carry the strong storage observations onto the candidate and close manifest/key-role, privacy and replay evidence.

| Intersection | Class | Evidence | Level | Observed result | Remaining gap and required action | Closure lead | Formal review |
| --- | --- | --- | --- | --- | --- | --- | --- |
| S2-DoD1 | S | [Storage and faults][s62-storage], [Manual pins][s62-clinical] | Live backend with fault seams and manual Kubo/chain | **1,000/1,000** authenticated encrypted round trips, dual pins, committed digest and **20/20** required faults with zero plaintext release. **3/3** registry controls add support. | Attribute or repeat TC-STO-001/002 on the admitted candidate. Keep owner/key-role and adjacent recovery checks in their applicable cases. | Baran and Hasan | Pending |
| S2-DoD2 | P | [Storage and faults][s62-storage], [Contract report][components] | Live backend with test sessions, controlled faults and historical contract | **1,000/1,000** registered owner checks preceded unwrap/decrypt. Wrong owner stopped before either. | Complete TC-STO-003 manifest access, key denial and F03 observations across roles with no output or key disclosure. | Baran and Hasan | Pending |
| S2-DoD3 | S | [Storage][s62-storage], [O2][s62-o2] | Live HTTP, private Kubo and registry | All **1,000** accepted inputs map to verified stored versions, with exact manifest/registry SHA-256, owner and authenticated readback comparisons. | Retain an attributable candidate source/version and registration ledger with protected references. Reconcile the distinct correction case under S11. | Baran with Hasan and Ayset | Pending |
| S2-DoD4 | P | [Privacy][s63-privacy], [Storage][s62-storage] | Live backend artifact and storage faults | Shared **0/78** marker results cover chain, routine logs and envelopes. Fault responses contained no plaintext or keys. | Capture candidate protected manifest access, browser marker/persistence and role errors. Keep the two protected manifest exclusions explicit. | Baran with Hasan and Elif | Pending |
| S2-DoD5 | P | [Phase 4][s62-phase4], [Portable][s63-portable], [O6][s63-o6] | Internal setup, portable and scope | A2/E2 local encryption/registry, private dual Kubo and readback reproduced within existing operator lanes. | Record no-override KEK restart evidence, explain extra inventory pin and independently replay one registered readback and representative denial from clean setup. | Baran with Hasan and Enes | Pending |
| S2-DoD6 | P | [Gateway][s62-gateway], [Phase 4][s62-phase4] | Live shim and internal manual | Assigned pair. Pending/registered states and owner/digest confirmation are exercised. | Peer-review the candidate and verify the Patient can recognise successful readback, pending registration and integrity/unavailable outcomes as applicable. | Baran with Elif | Pending |

#### S3 · Scoped Treatment consent

**Owner / deputy.** Hasan Samet Yurtbilir / Bahattin Baran Serin. **Remaining story gate.** Connect the actual request, signed scope, confirmed decision and protected denial traces in one attributable candidate ledger.

| Intersection | Class | Evidence | Level | Observed result | Remaining gap and required action | Closure lead | Formal review |
| --- | --- | --- | --- | --- | --- | --- | --- |
| S3-DoD1 | P | [Manual approval][s62-clinical], [Flows][s62-flows], [O3][s62-o3] | Manual MetaMask, live shim and component | Block **29** approved three versions for **30 days**. Separate flows show reduced approval, link recovery and unrequested-version refusal. | Attach canonical C04 source IDs, held confirmation, link and expiry evidence and link direct wrong-recipient/additional-version denial to the same policy. | Hasan and Baran with Elif | Pending |
| S3-DoD2 | P | [Consent matrix][s62-o3], [Anvil][s62-anvil], [Foundry report][components] | Guard/HTTP, contract, live adapter and selected live denials | Confirmed role/recipient and Treatment scope, strict contract expiry, wrong-role/purpose and guard membership refusals. | Instrument C15a at final check and C15b at anchor execution, recompute the full sealed list, observe requested membership and collect protected-output/key and contract-caller controls. Resolve IR-01/02/05. | Hasan and Baran with Elif | Pending |
| S3-DoD3 | P | [Manual grants][s62-clinical], [Flows][s62-flows], [Versioning][s62-version] | Manual and live shim | Selected scopes bind to confirmed grants. Separate V1/V2 commitments and releases join to their grants. | Reconcile the reviewed list/version crosswalk, confirmed commitment, exact response version and encrypted release receipt for the candidate. | Hasan and Baran | Pending |
| S3-DoD4 | P | [Privacy][s63-privacy], [Flows][s62-flows] | Backend scan and live shim | Opaque request metadata and selected wrong-recipient/purpose refusal support protected sharing. | Add browser/network/storage marker checks for signed scope, wrong-role responses, stale sessions and exact case denials. | Baran and Elif with Hasan | Pending |
| S3-DoD5 | P | [Scope][s63-scope], [Manual Clinical][s62-clinical], [Replay][s62-replay] | Scope inspection and internal execution | A3/E3 links wallet consent to local Anvil and synthetic versions. | Independent executor reproduces request, reduced approval, confirmed linking and a relevant refusal from the pinned setup. | Hasan and Baran with Enes | Pending |
| S3-DoD6 | P | [Manual Clinical][s62-clinical], [Flows][s62-flows] | Internal Chrome/MetaMask and live shim | Assigned pair. Signed review flow, confirmation and link-retry states appear in technical checks. | Obtain named peer review and Patient approval walkthrough on smartphone and laptop. Capture understanding of recipient, purpose, versions and expiry. | Hasan with Elif and Enes | Pending |

#### S4 · Revocation

**Owner / deputy.** Hasan Samet Yurtbilir / Bahattin Baran Serin. **Remaining story gate.** Observe real confirmed revocation during preparation and record the interface explanation on the candidate.

| Intersection | Class | Evidence | Level | Observed result | Remaining gap and required action | Closure lead | Formal review |
| --- | --- | --- | --- | --- | --- | --- | --- |
| S4-DoD1 | P | [Manual revoke][s62-revoke], [HTTP C20][s62-query-http], [Browser assertions][s62-e2e] | Manual, controlled HTTP and synthetic browser | Confirmed block **31**, replay **403**, zero added release and retained receipt. Controlled C20 and automated earlier-copies wording support separate clauses. | Observe a real prepared response discarded after revoke. Pair replay/new-call denial with the actual revocation dialog. | Hasan and Baran with Elif | Pending |
| S4-DoD2 | P | [O3][s62-o3], [Contract callers][components], [Manual revoke][s62-revoke] | Contract, controlled components and live denial | Owner revoke, non-owner refusal and post-revoke contract denial are recorded. The manual denial has no key counters. | Capture C18/C19/C20 on candidate, with confirmed time and no pre-decrypt key use or protected transmission after preparation. | Hasan and Baran | Pending |
| S4-DoD3 | P | [Manual revoke][s62-revoke], [Manual T1][s62-clinical], [Receipt tests][s62-receipts] | Manual history and live receipt suite | Prior verified history persisted and replay made no release. The revoke operation does not create a stored record version. | Correlate previous release ID/receipt and revoke event, then confirm no new commitment or receipt during replay and C20. | Baran and Hasan with Elif | Pending |
| S4-DoD4 | P | [Manual revoke][s62-revoke], [Privacy][s63-privacy] | Manual and backend marker scan | Zero rows on manual replay and a separate scanned revoked response in the privacy lane. | Inspect candidate direct response, unwrap activity, browser cache/persistence and prior-history visibility with planted markers. | Baran and Elif | Pending |
| S4-DoD5 | P | [Scope][s63-scope], [Manual revoke][s62-revoke], [Replay][s62-replay] | Scope and internal demonstration | A3/E3 local owner revocation and retained history are documented and exercised. | Independent executor rehearses confirmed revoke, new-call refusal/replay and the trace under the nominated scope. | Hasan and Baran with Enes | Pending |
| S4-DoD6 | P | [Grant UI][s62-revoke-ui], [Browser assertions][s62-e2e] | Source and reported synthetic browser | Assigned pair. The revoke dialog's future-only effect and retained-copy warning have a browser assertion. | Obtain candidate peer review. Observe a genuine Patient performing revoke on the prescribed devices and explaining what happens to earlier copies. | Hasan with Elif and Enes | Pending |

#### S5 · Request status

**Owner / deputy.** Hasan Samet Yurtbilir / Bahattin Baran Serin. **Remaining story gate.** Correlate exact five-state transitions with sessions and confirmed grant state and review the narrow traceability applicability question.

| Intersection | Class | Evidence | Level | Observed result | Remaining gap and required action | Closure lead | Formal review |
| --- | --- | --- | --- | --- | --- | --- | --- |
| S5-DoD1 | S | [Flows][s62-flows], [Request HTTP][s62-access-http], [Manual Clinical][s62-clinical] | Live shim, controlled HTTP and internal manual | Live suite exercises Pending, Active, Refused, Expired and Revoked as distinct states, with metadata-only status. Manual evidence covers pending metadata, confirmed approval and revoked access. | Attach candidate per-state browser/API observations, including held confirmation and pre-permission output, at the prescribed levels. | Hasan and Elif with Baran | Pending |
| S5-DoD2 | P | [Flows][s62-flows], [Request HTTP][s62-access-http], [O3][s62-o3] | Live shim, controlled HTTP and scope/chain evidence | Request ownership, delayed confirmation, role refusal and expired query refusal have supporting execution. | Retain C01/C02/C03/C05 ineligible direct denials and no key/release, plus IR-05 delayed account/chain authentication and confirmed-state correlation. | Baran and Hasan with Elif | Pending |
| S5-DoD3 | A | [Sent requests source][s62-sent], [Flows][s62-flows], [RTM][rtm] | Source and live status interaction | The status view reads request metadata and linked grant state. The status operation creates no clinical version and returns no clinical content or release receipt. Flows check the linked scope counts. | Review applicability of ciphertext/receipt joins to the status-only interaction. Always retain request/linked grant ID, version-scope count and confirmed state. Any exception is limited to the status call and requires approval. | Hasan and Baran with Enes | Pending |
| S5-DoD4 | P | [Flows][s62-flows], [Request HTTP][s62-access-http], [Manual Clinical][s62-clinical] | Live shim, controlled HTTP and manual | Reported Sent requests excluded clinical titles. The manual pre-approval view showed opaque identifiers and registration dates. | Run marker and browser-cache checks across all status transitions, copied IDs and delayed session changes. | Elif and Baran | Pending |
| S5-DoD5 | P | [Scope][s63-scope], [Portable][s63-portable], [Flows][s62-flows] | Scope review, portable and internal isolated lane | A3/E3 trace and isolated role/session setup support reproducing status observations. | Independent executor records role and chain-state setup, all applicable transitions and linked metadata using the pinned demo/acceptance procedure. | Hasan and Baran with Enes | Pending |
| S5-DoD6 | P | [Flows][s62-flows], [Sent requests source][s62-sent] | Reported browser/axe checks and source | Assigned pair. All five labels, requested/approved counts and selected responsive/axe assertions are available at the test boundary. | Named peer review and a representative Clinician desktop session on status meaning, denied access and readability. | Hasan with Elif and Enes | Pending |

#### S6 · Antibiotic history

**Owner / deputy.** Ayset Mammadova / Bahattin Baran Serin. **Remaining story gate.** Retain exact candidate ordered results, source projection, denial/isolation and receipt boundaries alongside the distinct runtime-window demonstration.

| Intersection | Class | Evidence | Level | Observed result | Remaining gap and required action | Closure lead | Formal review |
| --- | --- | --- | --- | --- | --- | --- | --- |
| S6-DoD1 | P | [Manual T1][s62-clinical], [Jena][s62-jena], [Query HTTP][s62-query-http] | Manual, Java/Jena and controlled HTTP | Manual ordered Azithromycin/Nitrofurantoin at the 12 December runtime window. Exact Jena QF01–QF04 and controlled HTTP QF01–QF03. Component N07 rejects prescription-only input. | Execute live exact QF01–QF03, retain QF04 at controlled Jena boundary and attach live exclusion, source dates, N07 and empty/denied cases. | Ayset and Baran | Pending |
| S6-DoD2 | P | [O3][s62-o3], [Manual revoke][s62-revoke], [Query HTTP][s62-query-http] | Manual/selected live denials, controlled HTTP | Scoped Treatment T1 and subsequent revoked replay. Component confirms role and invalid-grant denial and includes guarded release checks. | Prove scope and final authorisation before protected output, with key counters and C15a/C15b/C20 where applicable. Use a controlled membership input for explicit exclusions. | Baran and Hasan with Ayset | Pending |
| S6-DoD3 | P | [Manual T1][s62-clinical], [Pinned source][s62-p01], [O4][s62-o4] | Manual, static fixture and component projection | Ordered source labels and block **30** anchor, with known fixture source periods. The original manual excerpt omits the rendered row dates and opaque IDs. | Preserve candidate source-date/version projection and same-release exact receipt/event and first-byte join. | Ayset and Baran with Hasan | Pending |
| S6-DoD4 | P | [Privacy][s63-privacy], [Jena scope tests][s62-jena], [Flows][s62-flows] | Backend scan, component and live shim | Scoped projections, selected rejection and shared marker evidence available. | Capture browser rendering and persistence, concurrent P01/P02 and excluded-version and forbidden-field controls, including dataset disposal. | Baran and Ayset with Elif | Pending |
| S6-DoD5 | P | [Scope][s63-scope], [Portable][s63-portable], [O4][s62-o4] | Scope, Python reference and live/controlled query evidence | A4/E4 predefined T1 has a pinned oracle with fixed and runtime window procedures. | Repeat clean integrated T1 allowed/empty/denied under independent execution, recording the exact fixed clock and controlled shorter interval. | Ayset and Baran with Enes | Pending |
| S6-DoD6 | P | [Flows][s62-flows], [Manual T1][s62-clinical] | Automated axe/viewport and internal Chrome | Assigned pair. Clinician result, dates/provenance affordances and selected states have technical checks. | Obtain candidate peer review and representative Clinician desktop evidence for interpreting permitted results and absence of access. | Ayset with Elif and Enes | Pending |

#### S7 · Other clinical queries

**Owner / deputy.** Ayset Mammadova / Bahattin Baran Serin. **Remaining story gate.** Reconcile live output with exact fixture windows and verify concurrent isolation, cleanup and result classes.

| Intersection | Class | Evidence | Level | Observed result | Remaining gap and required action | Closure lead | Formal review |
| --- | --- | --- | --- | --- | --- | --- | --- |
| S7-DoD1 | P | [Jena][s62-jena], [Query HTTP][s62-query-http], [Flows][s62-flows] | Jena component, controlled HTTP, live shim | T2 conditions, T3 allergies, T4 symptoms and T5 exercise ran in the live flow suite. Exact Jena QF05–QF10 passed. Controlled HTTP covers QF05–QF08 and selected distinct outcomes. | Run live exact QF05–QF08 and retain controlled exact QF09/QF10. Document the agreed shorter-window/production disposition and verify the exact projected values/units. | Ayset and Baran | Pending |
| S7-DoD2 | P | [O3][s62-o3], [Query HTTP][s62-query-http], [Flows][s62-flows] | Controlled guards/HTTP and live shim | Wrong-role and revoked/expired controls and authorised empty are distinct. Candidate end-to-end concurrent decision traces remain due. | Verify authentic roles, confirmed scopes, no out-of-scope decryption and final-check/anchor-before-byte with per-template and denial evidence. | Baran and Hasan with Ayset | Pending |
| S7-DoD3 | P | [O4][s62-o4], [Benchmark][s62-performance], [Jena][s62-jena] | Jena provenance, controlled HTTP, live benchmark | T2/T3 have comparable benchmark labels. T4/T5's **40** responses anchored using a different window. Dataset cleanup has component evidence. | Correlate exact source versions and projection with each scoped candidate response and its receipt hash/event. Capture cleanup after success and failure. | Ayset and Baran with Hasan | Pending |
| S7-DoD4 | P | [Privacy][s63-privacy], [Jena][s62-jena], [Outage runner][s62-outage] | Live backend, component and live browser | P02 exclusion and permitted fields have component support. Live scan and outage show selected safe outputs. | Capture concurrent two-patient requests with planted markers, out-of-scope versions, browser persistence and no cross-request contamination. | Baran and Ayset with Elif | Pending |
| S7-DoD5 | P | [Scope][s63-scope], [Portable][s63-portable], [O4][s62-o4] | Scope, reference and live/controlled | A4/E4 and five fixed templates trace to the approved artefacts and oracles. Local test results document the API's year window. | Record both canonical shorter-window and production-window observations in the replay instructions. Independently exercise scoped results and failure conditions. | Ayset and Baran with Enes | Pending |
| S7-DoD6 | P | [Flows][s62-flows], [Query view][s62-query-view] | Live browser automation and source | Assigned pair. UI/API agreement and responsive/axe evidence support the tested browser lane. | Named human peer review and representative Clinician desktop feedback on exact result interpretation and distinct empty, denied and unavailable states. | Ayset with Elif and Enes | Pending |

#### S8 · Sharing history

**Owner / deputy.** Elif Naz Akdora / Enes Malik Çolak. **Remaining story gate.** Reconcile every successful release in scope and observe actual H07 and Patient understanding of receipt semantics.

| Intersection | Class | Evidence | Level | Observed result | Remaining gap and required action | Closure lead | Formal review |
| --- | --- | --- | --- | --- | --- | --- | --- |
| S8-DoD1 | P | [Manual Clinical][s62-clinical], [Receipt runner][s62-receipts], [Browser report][s63-browser] | Manual Activity and reported live/controlled browser | A Verified Activity entry matched block **30**. **58/58** receipt checks include details, altered/missing and unauthorised controls. **8/8** anchor checks are reported with unresolved process exit. | Record all candidate H01–H08 observations and check wording for what the entry establishes about the gateway attempt. | Elif with Baran and Enes | Pending |
| S8-DoD2 | P | [Receipt runner][s62-receipts], [Contract report][components], [Query HTTP][s62-query-http] | Live owner-role, historical contract and controlled HTTP | Other accounts and unauthorised roles are tested at receipt access. Contract allowlisting gates creation, while opening history is an authenticated gateway read. | Verify same-release owner-only retrieval and contrast pre-send disclosure and caller/anchor restrictions with reading an existing record. Include stale session and protected output checks. | Baran and Hasan with Elif | Pending |
| S8-DoD3 | P | [Version integrity][s62-version], [Benchmark][s62-performance], [O4][s62-o4] | Manual exact-byte checks, live benchmark and receipt suite | Manual V1/V2 exact encrypted-receipt SHA-256 comparisons, per-suite receipt joins and **100/100** benchmark anchor references. | Join **every** successful release to exact receipt bytes, source versions and confirmed tuple, and capture first-byte order. H07 must show actual interruption after protected transmission starts. | Baran and Hasan with Elif | Pending |
| S8-DoD4 | P | [Privacy][s63-privacy], [Receipt runner][s62-receipts] | Live backend scan and live/controlled browser | Shared scan and other-patient/role receipt checks support selected privacy boundaries. The verified receipt shows an attempt, while viewing and onward sharing were not observed. | Inspect chain and logs plus owner/non-owner network responses, browser persistence and receipt detail redaction with planted markers. | Baran and Elif with Hasan | Pending |
| S8-DoD5 | P | [Scope][s63-scope], [Earlier manual evidence][s62-manual-frontend], [Replay][s62-replay] | Scope, internal walkthrough and documented setup | A4/E5 trace, local receipt infrastructure and repeated technical observations on distinct pins. | Independent executor repeats authorised release and owner verification with an attributable denial or uncertainty case on the candidate. | Enes and Elif with Baran | Pending |
| S8-DoD6 | P | [History view][s62-history], [Receipt runner][s62-receipts], [Manual Clinical][s62-clinical] | Source, automated browser and internal manual | Assigned pair. Verified UI and wording about proof of reading are exercised. The pending-anchor reset is a limited delivery-uncertainty observation. | Named peer review plus Patient smartphone/laptop feedback on recipient, purpose, versions, time and commitment, and the limits on delivery and viewing. | Elif and Enes | Pending |

#### S9 · Research request

**Owner / deputy.** Hasan Samet Yurtbilir / Enes Malik Çolak. **Remaining story gate.** Verify original terms through live funded refusal/refund and link exact raw projection to approved scope and marker exclusion.

| Intersection | Class | Evidence | Level | Observed result | Remaining gap and required action | Closure lead | Formal review |
| --- | --- | --- | --- | --- | --- | --- | --- |
| S9-DoD1 | P | [Manual Research][s62-research], [Flows][s62-flows], [Research HTTP][s62-research-http] | Manual, live shim and controlled HTTP | One Nitrofurantoin V1, specified study, two fields, seven days and 10 credits, with separate Research approval and shown projection. Funding/refund and refused paths have separate evidence. | Run an actual funded refusal/refund on canonical terms and attempt export after refusal and with a Treatment-only grant. Capture the review screen and state transitions. | Hasan and Baran with Elif | Pending |
| S9-DoD2 | P | [Flows][s62-flows], [Research HTTP][s62-research-http], [O5][s62-o5] | Live wrong-purpose denial and controlled HTTP/contract | Live 403 for Treatment export. HTTP tests show missing decision, changed terms, wrong owner/scope and additional-field denials. | Join reviewed funded scope to the Research grant and final confirmed release decision. For changed payload, caller and scope cases observe zero content, key, receipt/payment as applicable. | Hasan and Baran | Pending |
| S9-DoD3 | P | [Manual Research][s62-research], [Research HTTP][s62-research-http], [Receipt evidence][s62-receipts] | Manual and controlled HTTP, live browser | The nominal request, separate grant, release and one source version are observed. The displayed release is anchored. | Verify immutable terms and source version-to-projection correspondence with the exact encrypted receipt, confirmed release ID and observed response. | Baran and Hasan with Enes | Pending |
| S9-DoD4 | P | [Privacy][s63-privacy], [Research HTTP][s62-research-http], [Manual Research][s62-research] | Live backend artifact, controlled raw projection and manual display | Shared scan found no forbidden matches on the inspected cells, including its separate ten-record export. The manual two-field screen and component planted-marker case exercise different projections. | Retain raw candidate one-version export and permitted metadata, planted direct identifier, changed fields and unrelated patient controls, and browser/log observations. | Baran and Elif with Ayset | Pending |
| S9-DoD5 | P | [Scope][s63-scope], [Manual Research][s62-research], [Replay][s62-replay] | Scope and internal demonstration | A5/E6 uses one synthetic patient, local chain, private store and valueless fee under documented terms. | Independent executor reproduces funded request, study and scope review, refusal/refund and separately approved export under the same pins. | Hasan and Enes with Baran | Pending |
| S9-DoD6 | P | [Patient research screen][s62-research-ui], [Fields suite][s62-fields], [Flows][s62-flows] | Source and reported live browser/axe | Assigned pair. Pending, available fields, separate approval and approved export have screen evidence; funded Research refusal lacks a full live candidate screen record. | Named peer review, actual Patient/Researcher tasks and feedback showing original terms, approve/refuse affordance, and denial/failure meaning. | Hasan with Elif and Enes | Pending |

#### S10 · One-time Research settlement

**Owner / deputy.** Hasan Samet Yurtbilir / Enes Malik Çolak. **Remaining story gate.** Attribute canonical settlements and refusal/recovery variants and address the observed conflicting post-settlement views.

| Intersection | Class | Evidence | Level | Observed result | Remaining gap and required action | Closure lead | Formal review |
| --- | --- | --- | --- | --- | --- | --- | --- |
| S10-DoD1 | P | [Manual settlement][s62-research], [Anvil adapter][s62-anvil], [R01–R10 ledger][s62-o5] | Manual, live adapter and controlled/historical contract | Blocks **32–35**, one 10-credit event, Patient **0 → 10**, Researcher **1,000 → 990**, zero escrow. Manual duplicate export **403**. Same-ID settlement rejection has separate adapter and contract evidence. | Reconcile a canonical candidate R01–R10 ledger with both R04 and R09 subvariants, balances and IDs. Record separate R10 and interrupted/recovery observations. | Hasan and Baran with Enes | Pending |
| S10-DoD2 | P | [Settlement contract][s62-settlement], [Research HTTP][s62-research-http], [O5][s62-o5] | Historical contracts, live adapter and controlled HTTP | Eligible allowlisted settlement observed. Wrong-purpose, missing-attestation, ineligible scope and untrusted attester guards have separately attributed support. Settlement consumes a release attestation. The settlement call itself carries no clinical payload. | Prove request/grant expiry and caller at actual execution, upheld allowlisting and no ineligible payment. Trace final release verification before Research bytes. | Hasan and Baran | Pending |
| S10-DoD3 | P | [Manual settlement][s62-research], [O5][s62-o5], [Receipt evidence][s62-receipts] | Manual event/balance and separate receipt checks | Funding, approval, anchor and settlement order and balances reconcile. Historical and adapter checks cover separate event joins. | Attach exact candidate request/grant/release/receipt/event join and balance snapshots for eligible and denied/retried operations. Observe response attempt separately from credit. | Hasan and Baran with Enes | Pending |
| S10-DoD4 | P | [Privacy][s63-privacy], [Settlement source][s62-settlement], [Manual Research][s62-research] | Live backend, contract source and internal manual | Inspected chain surfaces had zero forbidden marker matches. Contract carries opaque settlement identifiers and valueless credits. Manual export display was constrained. | Inspect exact candidate payment/receipt and failed/duplicate exchanges, log and browser surfaces for unexpected study/clinical fields or keys. | Baran and Hasan with Elif | Pending |
| S10-DoD5 | P | [O6][s63-o6], [Manual settlement][s62-research], [Replay][s62-replay] | Scope, internal execution and runbook | A5/E6 approved local valueless ledger and reproducible terms/credit setup. | Independent executor repeats nominal one payment and a retry/refusal on the pinned stack, reconciling escrow, balances and exactly one event. | Hasan and Enes with Baran | Pending |
| S10-DoD6 | F | [Research UI finding][s62-sync], [Flows][s62-flows] | Internal Chrome/MetaMask observation and live shim | Assigned pair. At block **35** the export panel showed Paid while the request still appeared Approved with Export, Waiting 1, Settled 0 and no export history. Refresh corrected balance and request status. Recovery of history and page block indicator was not recorded. | Reproduce with correlated UI/RPC/gateway timing, review and verify accurate paid, pending and denied/retry states and history on the candidate. Obtain peer review and applicable Patient/Researcher usability observations. | Hasan with Elif, Baran and Enes | Pending |

#### S11 · Immutable correction

**Owner / deputy.** Bahattin Baran Serin / Hasan Samet Yurtbilir. **Remaining story gate.** Attach a same-pair freshness/marker and controlled old-grant membership trace to the verified manual correction sequence.

| Intersection | Class | Evidence | Level | Observed result | Remaining gap and required action | Closure lead | Formal review |
| --- | --- | --- | --- | --- | --- | --- | --- |
| S11-DoD1 | P | [Manual versioning][s62-version], [Storage correction tests][s62-correction-tests], [Repeat-import artifact][s62-storage] | Manual sequence, storage component and live repeat import | Blocks **36–40** show correction, V1 preservation and distinct old/new grant results. Freshness from repeat import has a separate input pair. | Measure V2 freshness on the actual correction against V1 and exercise refusal of V2 under V1's grant within TC-VER-001. | Baran with Hasan and Ayset | Pending |
| S11-DoD2 | P | [Manual versioning][s62-version], [Consent matrix][s62-o3], [HTTP query source][s62-query-http] | Manual whole-grant, guard component and controlled HTTP | Old/new scope commitments stayed V1-only and V2-only. Guard component denies correction membership. Whole-grant API results do not attempt explicit V2 membership under V1. | Observe owner-only correction and registration. Exercise exact V2 membership at the controlled guard/release seam and observe refusal and no key/output, then V2 release under the new grant. | Baran and Hasan | Pending |
| S11-DoD3 | P | [Manual version assertions][s62-version], [Correction tests][s62-correction-tests] | Manual 13/13 checks and component | Registered owner, predecessor, distinct digest, original commitment, grant/release joins and exact encrypted receipt commitments are reported for the manual pair. | Complete protected same-pair DEK, nonce and object-reference comparisons and verify both exact envelope and receipt/chain joins on the candidate. | Baran and Hasan with Ayset | Pending |
| S11-DoD4 | M | [Manual versioning][s62-version], [Privacy scope][s63-privacy] | Manual integrity checks and a separate live privacy run | The **13** manual assertions measured version integrity and scope. The shared privacy run did not correlate markers across the manual correction and its two releases. | Measure correction inputs, pending/registered browser states, old/new authorised and refused payloads, logs and chain/storage markers for the same pair. | Baran and Elif with Ayset | Pending |
| S11-DoD5 | P | [Scope][s63-scope], [Gateway][s62-gateway], [Replay][s62-replay] | Scope, live shim and internal demonstration | A2/E2 correction preserves synthetic pinned source and prior version. The reported live runner resumes pending registration. | Independently reproduce correction, resume and immutable scope, retaining explicit distinction between pending registration and IR-04 partial import retry. | Baran and Hasan with Enes | Pending |
| S11-DoD6 | P | [Manual versioning][s62-version], [Gateway][s62-gateway] | Internal Chrome/MetaMask and reported live shim | Assigned pair. Current/superseded labels and linked correction/pending registration are exercised. | Obtain a candidate peer review and applicable Patient screen walkthrough with visible predecessor, status and deliberate new-grant selection. | Baran with Elif and Enes | Pending |

#### S12 · Safe release failure

**Owner / deputy.** Elif Naz Akdora / Enes Malik Çolak. **Remaining story gate.** Observe the real pre-send/post-start boundary and validate safe retry under the agreed oracles.

| Intersection | Class | Evidence | Level | Observed result | Remaining gap and required action | Closure lead | Formal review |
| --- | --- | --- | --- | --- | --- | --- | --- |
| S12-DoD1 | P | [Outage runner][s62-outage], [Storage faults][s62-storage], [Receipt runner][s62-receipts] | Isolated real outage/recovery, live fault seams and real anchor refusal | Both Kubo nodes unavailable yielded **503**, zero clinical rows and no release, then one new anchor on retry. Integrity, deny and authorised empty are distinguishable in the relevant lanes. | Observe F03/F08 and real held/rejected anchors with no protected data, approved status, stable retry and the applicable no-payment assertion. | Baran and Hasan with Elif | Pending |
| S12-DoD2 | P | [Query HTTP][s62-query-http], [O3][s62-o3], [Manual revoke][s62-revoke] | Controlled component, contract and live denial | Controlled C20 discarded the prepared response. Manual revoked replay yielded 403. Integrity controls include zero key disclosure. | Observe real confirmed C20 and final-check/anchor timing in safe retry, including reauthorisation, zero protected bytes before confirmation and no key disclosure/payment on denial. | Baran and Hasan | Pending |
| S12-DoD3 | P | [Receipts][s62-receipts], [Outage][s62-outage], [O4][s62-o4] | Live browser/chain with controlled reset timing | Outage recovery produced one correlated release. Reset while anchoring was pending was followed by delivery-unconfirmed history with unchanged commitment. | Observe actual post-first-byte interruption, link failure and retry to original operation and receipts, verify cleanup and confirm safe retry/settlement reconciliation. | Baran and Hasan with Elif | Pending |
| S12-DoD4 | P | [Privacy][s63-privacy], [Storage faults][s62-storage], [Flows][s62-flows] | Live marker/fault scan and browser shims | Scanned outages, integrity and revoke controls support refusal without selected clinical fields or keys. Browser integrity wording uses a controlled fault response. | Inspect real protected transport, UI logs/storage, key-service counters, failed anchor/Research responses and pre-send/post-start boundaries using scoped markers. | Baran and Elif with Ayset | Pending |
| S12-DoD5 | P | [Scope][s63-scope], [Outage][s62-outage], [Replay][s62-replay] | Scope, isolated live fault and documented procedure | A4/E5 failure states and recorded local stack recovery, with separate backend and browser lanes. | Add the approved unconfirmable-anchor and interrupted-Research oracles to the candidate procedure. Independently reproduce the representative storage/chain failure and safe retry. | Enes and Elif with Baran | Pending |
| S12-DoD6 | P | [Outage][s62-outage], [Flows][s62-flows], [Query view][s62-query-view] | Live browser shim, selected controlled responses and source | Assigned pair. Observed unavailable/Try again and automated distinct integrity, denied and authorised empty states. | Obtain named candidate peer review and representative Clinician/Researcher desktop evidence for TC-UI-002, including U07 once actual post-start interruption can be observed. | Elif and Enes with Baran | Pending |

### Shared blockers, required decisions and coordinated runs

| Shared gap | Cases and observations to return | Owners and dependencies |
| --- | --- | --- |
| Candidate and setup admission | Nominate exact SHA, dependencies, ABI/bytecode, fixtures and isolated service/build pins. Check configured KEK restart, private pin inventory, clean allowed/denied controls and provenance. Finish TC-REP-001 feature/exclusion inventory. Preserve the original A4 and A5 outcome histories. Review the recorded dependency-audit scopes with the affected owners. | Team nomination coordinated by Enes. Baran and Hasan provide setup/storage/chain pins, Ayset fixtures and Elif browser setup. |
| Auth, link, time and protected transmission | Run TC-AUTH-001/002, TC-CON-001–003 including C15a/C15b/C20, TC-STO-003 and TC-ERR-001 including F03/F08. Instrument confirmed chain time, before/after grant states, key/unwrap counters, discard and first protected byte separately from header and full-body timing. Verify IR-02 signing/linking and the IR-05 stale wallet session on both browser and server. | Hasan and Baran supply confirmed time, contract state and gateway counters. Elif supports role, link and transport observation. |
| Exact receipts, privacy and recovery | Join each successful Clinical/Research attempt with source/version, confirmed tuple and exact encrypted-receipt SHA-256. Use TC-AUD-001/002 H01–H08, TC-ERR-002/003 and TC-SEC-001/002 to record actual post-start interruption, no early protected output, retry identity, marker privacy across browser and backend, and concurrent dataset isolation and cleanup. | Baran and Hasan instrument gateway/chain. Elif supplies browser observations and actual error/usability traces. Ayset supplies dataset and projection verification. |
| Corpus, correction and fixed query evidence | Run TC-IMP-001/002/003, TC-STO-001/002 and TC-VER-001 with source/RDF/version and immutable scope joins. Observe actual interrupted import for IR-04. Preserve canonical query clocks for TC-QRY-001–003, shorter QF04/QF09/QF10 boundaries and the TC-PERF-001 workload reconciliation at its approved level. | Ayset and Baran lead. Hasan confirms registration, grant and receipt boundaries; Elif captures relevant candidate screens. |
| Research including recovery | Run TC-RES-001/002 and applicable TC-ERR-002/003 with canonical original terms, funded refusal/refund, committed projection, exact expiry and retries, settlement join and balances. Correlate the block-35 dashboard discrepancy with UI, RPC and gateway telemetry and verify the reviewed disposition. | Hasan leads contract and credit evidence; Baran gateway projection/attestation, Elif UI and Enes reconciliation. |

Before the affected variants are scored, record the agreed first-protected-byte boundary, the `NO_MATCH` anchoring oracle, rejected-anchor 403/503 behavior, stable release identity and safe retry after uncertain anchoring, and interrupted Research eligibility and settlement recovery. Resolve QF09/QF10 production windows while preserving exact original fixtures. Keep the explicit guard/release seam for requested-version checks where the whole-grant API offers no selector. The setup, case and objective registers supply the approved requirements and take precedence over balancing a story count. [Existing oracle decisions][s62-decisions] · [Case catalogue][cases] · [Execution and ownership plan][s62-plan]

### Prioritised route to eight reviewed stories

The supported route keeps the plan's eight-story set and changes the working order. Start **S2**, whose core storage evidence is strongest, and bring **S11** forward while the team has the same storage, source and grant observers. **S1** can proceed in parallel on separate state because the corpus/no-write work is substantial and independent of Research decisions. Retain **S3/S5** as one consent and status batch, **S8** as the shared exact-receipt gate, and **S9** before **S10** so the required Research terms/refusal evidence is in place before settlement and retry are evaluated. The team may execute these batches in parallel where their setup and trace dependencies allow. [Original execution sequence][s62-plan] · [Current Phase 6.2 dashboard](#current-delivery-dashboard) · [Workbench check][s63-threshold]

| Order | Stories and reason | Evidence package needed for closure |
| --- | --- | --- |
| 1 | **S2 → S11**, with **S1** in parallel. Verified storage and the single V1/V2 correction have known denominators and trace points. The broader S1 provenance work can use its own isolated state. | Nominate/pin first. Reuse the storage and registry observers for integrity, owner/manifest restrictions, V1/V2 freshness and old-scope denial. Separately record the full Java crosswalk, malformed ledger and IR-04 recovery. |
| 2 | **S3 → S5** share request, confirmed grant and role state. Work **S4** in the same run if the real C20 trace is ready. | Capture C01–C05, C15a/C15b, selected controlled membership and the full denial evidence at prescribed levels. Record all five status labels and metadata plus IR-05 stale verification. For S4 retain real C20, replay and the copied-data wording on the applicable device. |
| 3 | **S8** has the live receipt and Activity foundation and unlocks stronger evidence for the Research release and failure branches. | Record a shared exact successful-release receipt ledger and H01–H08 with real first-byte and post-start timing, and exercise owner-only history. |
| 4 | **S9 → S10** share funded terms, separate consent, gate checks, exact Research receipt and balance/event joins. | Record the actual funded refusal, scoped planted-marker export and R01–R10 with all prescribed variants, then close the dashboard discrepancy and ensure replay does not duplicate release or credit. |
| 5 | Review the eight as individual stories. **S4** is an alternative or an additional story only after its own closure. | Complete the required human/device/replay evidence and approve each DoD intersection before counting the story. Leave S6/S7/S12 and any other incomplete story on the original acceptance plan with its actual status. |

The Workbench threshold of **60%** requires **8/12 = 66.67%**. Seven is **58.33%**. Every counted story needs its Original Given/When/Then outcomes, applicable DoD, attributable candidate case/evidence, role/device validation where prescribed, independent integrated replay and formal human disposition. The threshold leaves the broader 29-case and O1–O6 exit analysis in force. Additional performance exploration beyond the approved workload and optional predecessor retirement, if pursued, are outside the minimum evidence route. Preserve old commitments and immutable grant scope in every correction path. [Workbench and submission verification][s63-threshold] · [Acceptance entry and exit][s62-acceptance-gates] · [Approved technical decisions][s62-decisions]

### Owner handoff and human gates

| Responsible member or role | Evidence to deliver |
| --- | --- |
| **Ayset Mammadova** | Lead S1 and S6/S7 source/SHACL/Jena evidence, exact clocks, temporary dataset isolation and projection. Support correction/source comparability and fixture lineage. |
| **Bahattin Baran Serin** | Lead S2/S11 storage and correction observers and S12 gateway/fault traces. Supply manifest, key, role and output counters, receipt bytes, release/transport and retry observations, persisted-KEK setup and IR-04 ledger. |
| **Hasan Samet Yurtbilir** | Lead S3–S5 chain/caller/timing and S9–S10 contract and settlement evidence. Confirm exact expiry/revoke, anchor order, immutable scope and canonical balance/escrow/event assertions. |
| **Elif Naz Akdora** | Lead S8/S12 screen evidence and TC-UI-001/002 with Enes. Supply exact wallet/link/status, browser marker, history/first-byte observations and Research post-settlement refresh follow-up. |
| **Enes Malik Çolak** | Coordinate nomination, TC-REP-001 inventory, reviewed oracles, applicable participant recruitment, executable evidence ledger and distinct reviewer and independent executor records. Reconcile classification, original failures/retests and any requested applicability decision before authorised Workbench transfer. |
| **Actual representative participants** | The Patient performs prescribed consent and history tasks on smartphone and laptop. The Clinician and Researcher perform prescribed desktop tasks, with actual outcomes and their own feedback retained in consented, sanitised form. Internal demonstrations, axe checks and wallet shims retain their technical scope. |
| **Named independent second executor** | A team member distinct from the primary operator performs a clean candidate Mode C setup and replay for TC-REP-002. Capture authored commands, dependencies, data/chain pins and actual import/readback, consent/query/receipt, correction and Research settlement outcomes, including representative refusal/failure paths. |
| **Named human reviewer** | Review the exact nominated candidate, all applicable story criteria and DoD dispositions, cases, failures/retests, any narrow applicability decision, and the replay and participant records. Retain reviewer identity, date, scope, approval or remaining exceptions and sign-off. AI-assisted documentation checks provide source and consistency evidence. Human peer review remains pending. |

[Owner assignments and role cases][s62-plan] · [Stakeholder and usability plan][s63-usability] · [Second-member procedure][s62-replay] · [Final sign-off][s63-submission]

[s63-submission]: final-submission-checklist.md#6-final-verification-and-sign-off
[s63-threshold]: final-submission-checklist.md#final-stage-point-checks
[s63-proposal-dod]: ../../proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.md#definition-of-done
[s63-exclusions]: ../../proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.md#exclusions
[s63-rtm-dod]: ../requirements-traceability-matrix.md#definition-of-done
[s63-scope]: ../requirements-traceability-matrix.md#proposal-scope-areas
[s63-security]: ../test-cases.md#security-and-privacy
[s63-inventory]: runtime-validation-report.md#14-evidence-inventory-and-reproduction-references
[s63-browser]: runtime-validation-report.md#6-frontend-automated-regression-and-count-reconciliation
[s63-portable]: runtime-validation-report.md#4-portable-verification
[s63-privacy]: runtime-validation-report.md#tc-sec-001--backend-marker-scan
[s63-old-privacy]: ../test-reports/privacy-audit.md
[s63-contracts-src]: ../../contracts/test/ConsentManager.t.sol
[s63-o6]: objective-evaluation-record.md#o6--deliver-a-reproducible-prototype-without-crossing-the-agreed-scope-boundaries
[s63-usability]: ../acceptance-test-plan.md#12-usability-and-stakeholder-validation
