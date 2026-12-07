# 1. CareConsent — Patient-Controlled Health Data and Auditable Sharing

- **Final Project Report · First draft**
- **Authors** — Bahattin Baran Serin, Elif Naz Akdora, Ayset Mammadova, Enes Malik Çolak, and Hasan Samet Yurtbilir
- **Course** — SEN0401, Special Topics: Blockchain · 2026–2027 Fall
- **Implementation and evidence snapshot** — 7 December 2026
- **Document status** — Supporting report for the final submission. Integrated acceptance, peer review and final delivery evidence are pending.

## 2. Abstract

CareConsent investigates how patients could share selected chronic-care records under consent that specifies the recipient, purpose, record versions and expiry. The prototype combines structured FHIR R4 inputs and RDF with encrypted off-chain storage and a local Ethereum-compatible ledger for version integrity, grants and release commitments. The reviewed main revision contains the semantic reference and fixtures, encrypted storage and chain adapters, smart contracts, and a frontend that can exercise wallet-authenticated record workflows with a separate gateway revision. The latest gateway branch adds authenticated APIs, Jena-based import, immutable scope manifests, consent decisions and request metadata. Protected clinical query release, receipt interoperability and research export remain integration work. On 7 December 2026, six independently reproduced portable checks verified the reference outputs, permanent fixtures, traceability and historical evidence integrity. Component results and source inspection inform the delivery assessment. All six integrated acceptance objectives remain open.

## 3. Introduction and problem definition

Patients who manage a chronic condition may assemble medication statements, allergies, conditions and observations across several encounters or services. A copy shared as a static report offers limited control over who can later retrieve it through an application. Recipients face a second problem when the source records use different structures, terms or date conventions. The project uses the question of recorded antibiotic use during the previous twelve months to connect these problems to a reproducible, bounded task. The input establishes what was recorded, with a source and date, and the result is limited to the record versions covered by the patient's grant. The proposal cites evidence of multiple portal use in the United States as context. Task frequency, burden and priorities for local users still require stakeholder validation. [Approved proposal][proposal] · [US patient portal data brief][portal]

## 4. Project mission, scope and exclusions

The mission is to let a patient manage selected records, authorise or withdraw future access through the gateway, and understand the gateway's sharing actions. The approved scope covers five areas. A1 covers health-data import and the semantic model, A2 encrypted storage and integrity, A3 consent and access enforcement, A4 clinical queries and patient audit, and A5 research sharing and evaluation. The research workflow calls for a distinct patient decision, an export limited to one patient and approved fields, and compensation in valueless test credits. [Approved proposal][proposal] · [Requirements](../requirements.md)

The semester prototype uses synthetic records, a private development storage network and Anvil. Hospital, e-Nabız, insurer and wearable integration, real records and trials, deployment for medical decisions, treatment advice, public-chain production deployment, real-money transfers, unrestricted SPARQL, and general natural-language queries are outside scope. Previously downloaded copies and independently retained IPFS copies remain outside the gateway's control. The terminology catalogue is a limited demonstration asset. [Approved proposal][proposal] · [Repository scope](../../README.md#prototype-scope)

## 5. Project goals and measurable objectives

The six goals are to represent records consistently, detect changes to encrypted versions, enforce patient-controlled sharing, return accurate scoped answers with auditable releases, settle eligible research once, and deliver a reproducible prototype within the approved boundaries. O1–O6 operationalise those goals through corpus counts, exact fixture comparisons, recorded negative outcomes, receipt reconciliation, latency and scope review. Section 20 retains the original measurement methods, proposal-stage baselines, targets and directions. [Approved proposal][proposal] · [Acceptance test plan](../acceptance-test-plan.md#7-acceptance-targets-o1o6)

## 6. Related work

MedRec uses Ethereum contracts to coordinate record permissions while providers retain clinical records in external databases. This supports the separation of permission history from clinical storage and exposes the role of the system that actually serves data. FHIRChain applies FHIR and encrypted references to clinical exchange and illustrates that a common exchange format still leaves semantic alignment and legacy integration work. ConsentChain models dynamic genomic consent with machine-readable terms and highlights the need to establish real user identities and roles for deployment. [MedRec][medrec] · [FHIRChain][fhirchain] · [ConsentChain][consentchain]

Phuyal et al.'s synthesis of 55 studies reports widespread use of hybrid architectures and limited evidence of withdrawal being enforced by off-chain systems. CareConsent therefore treats a confirmed revocation, a subsequent gateway decision and an attempted response as distinct observations. Its proposed evaluation joins the recorded grant, exact version scope, result provenance and receipt at the point of release. The comparison draws on a targeted set of sources and does not evaluate clinical benefit or relative performance. [Systematic review][review] · [Related-work analysis](../related-work.md)

## 7. Personas, requirements and use cases

| Persona | Main need | Representative use cases |
| --- | --- | --- |
| UP-01 Patient managing a chronic condition | Import and correct records, understand selected versions and consent terms, revoke a grant, and inspect access history. | UC-02, UC-03, UC-05, UC-06, UC-10, UC-12, UC-14 |
| UP-02 Clinician | Request a bounded scope, see the request state and read a permitted answer with source versions. | UC-04, UC-07, UC-08, UC-09 |
| UP-03 Researcher | Specify the purpose, data and fee for a one-patient export and understand funding and release state. | UC-11, UC-12, UC-13 |

UC-01 covers wallet authentication and UC-15 covers controlled failures and retries across roles. The 27 functional and 20 non-functional requirements cover the role boundary, provenance, retrieval, privacy, performance and reproducibility. The RTM links the 12 stories, 15 use cases and 29 detailed acceptance cases to the approved goals and validation evidence. The personas are design hypotheses. [Personas](../user-personas.md) · [Requirements](../requirements.md) · [Use cases](../use-cases.md) · [RTM](../requirements-traceability-matrix.md)

## 8. System architecture and technology stack

The browser uses React, TypeScript and MetaMask. The Java 21 Spring Boot backend uses Web3j for chain access and H2 for the protected manifest. The gateway branch adds Apache Jena for RDF/SHACL import. Semantic artifacts include the CareConsent ontology, terminology catalogue, RDF mappings, SHACL and five SPARQL templates. Solidity contracts and Foundry tests run against an Ethereum-compatible development environment. Two private Kubo nodes hold authenticated encrypted envelopes. [Backend build](../../backend/pom.xml) · [Gateway build][gateway-pom] · [Architecture](../backend-architecture.md) · [Private IPFS topology](../backend-ipfs-setup.md)

### 8.1 Implemented architecture at the reviewed revisions

```mermaid
flowchart LR
    B["React and MetaMask · main"] -->|"Patient-signed transactions"| C["Anvil contracts · main"]
    B -->|"Live auth and record API client"| G["Auth, import and record API · gateway branch"]
    G --> S["Encrypted storage and manifest · main component"]
    S --> I["Two private Kubo nodes"]
    S -->|"Registry reads"| C
    A["Request APIs, sealed scopes and guard · gateway branch"] -->|"Confirmed chain reads"| C
```

The diagram shows connections supported by the reviewed code across the two revisions. On main alone the backend offers health and the development round trip. The browser's live sign-in requires the gateway API. The branch's request and scope APIs still need frontend callers. [Frontend wallet client](../../frontend/src/wallet/wallet.ts) · [Main development controller](../../backend/src/main/java/com/careconsent/gateway/api/DevStorageController.java) · [Gateway request controller][access-controller]

### 8.2 Target protected release architecture

```mermaid
flowchart LR
    R["Authenticated clinical query or research export"] --> A["Initial consent and scope verification"]
    A --> P["Verify and decrypt authorised versions"]
    P --> Q["Temporary dataset or approved projection"]
    Q --> F["Final consent check"]
    F --> C["Confirm encrypted-receipt commitment"]
    C --> D["Attempt authorised response"]
    D -->|"Eligible research only"| S["Trusted attestation and settlement"]
```

This is the planned release sequence. Failures before transmission must withhold clinical content, and temporary data must be discarded after success or failure. The gateway guard and chain operations exist as components. Their orchestration and runtime tests remain open. [Backend release design](../backend-architecture.md#3-release-state-machine-implemented-in-a-later-phase) · [Integrated walkthrough](../demo-script.md#mode-c--integrated-clinical-walkthrough)

## 9. Blockchain justification and trust model

The registry, consent manager and settlement contract give participants a common record of version commitments, permission changes and eligible payment events. This can reduce reliance on mutable application database history if independent parties share the ledger and its governance. Anvil makes caller and time-boundary tests repeatable, while the development node operator retains control over local state. A signed append-only database would be a simpler alternative under a single trusted operator. [Blockchain justification](../blockchain-justification.md) · [Contract interface](../contract-interface.md)

The chain carries opaque identifiers and commitments and the addresses, purpose codes, state and timing needed for contract checks. Clinical data, raw CIDs, record decryption keys, version lists and private receipt details stay off-chain. The gateway and its key service are trusted with authorised plaintext processing, and the recipient controls copies after release. A matching digest establishes agreement with the committed bytes. A confirmed release event records a gateway release attempt, and does not establish medical accuracy, successful receipt by a person or later use. [Contract privacy invariants](../contract-interface.md#2-privacy-invariants-on-chain-vs-off-chain) · [Trust assessment](../blockchain-justification.md#7-security-properties-and-trust-assumptions)

## 10. Semantic data model and FHIR-to-RDF processing

The input is a synthetic FHIR R4 `Bundle` with one `Patient` and supported `Condition`, `MedicationStatement`, `AllergyIntolerance` and `Observation` entries. Project rules R01–R13 constrain resource types, patient references, dates, statuses and recorded values. The mapping creates a version graph with source linkage and typed values, including `xsd:decimal` observation quantities. The project uses a small versioned catalogue with explicitly labelled local concepts and selected ATC medication codes. The mapping and SHACL profiles define the supported subset. Full FHIR conformance and broader terminology coverage require separate validation. [FHIR R4 RDF][fhir] · [SHACL][shacl] · [Mapping](../../semantic/mappings/fhir-to-rdf.md) · [Ontology](../../semantic/ontology/careconsent.ttl) · [Shapes](../../semantic/shapes/careconsent-shapes.ttl)

Main contains the Python reference, shapes and fixtures. On the gateway branch the importer validates the bundle, maps it with Jena, evaluates SHACL and enforces wallet-to-patient binding before storage. It stores each version with a mapping version, its FHIR resource and RDF Turtle. The storage manifest and registry retain the predecessor relationship for corrections. Java test source asserts mapping parity on smoke fixtures, SHACL conformance across the 50-bundle corpus and exact malformed rule/field pairs. A full authenticated corpus run remains due. [Reference implementation](../../semantic/tools/semref.py) · [Java importer][importer] · [Java RDF tests][rdf-tests] · [Importer tests][import-tests]

## 11. Encrypted storage, key management and record integrity

The merged storage pipeline creates a fresh data-encryption key and nonce for each AES-256-GCM envelope. The version identifier is authenticated as associated data. The key service wraps the data key under a key-encryption key, and the protected manifest stores the wrapped key, sealed CID, owner and digest. Both private Kubo nodes pin the encrypted envelope. The patient's wallet registers the opaque version ID, SHA-256 of the exact envelope and predecessor reference where applicable. On anchored retrieval the pipeline checks the envelope against the manifest digest and confirmed registry owner and digest before unwrapping the data key and decrypting. The development round trip exercises an unanchored storage path with manifest integrity verification. [Storage implementation](../../backend/src/main/java/com/careconsent/gateway/storage/StoragePipeline.java) · [Key service](../../backend/src/main/java/com/careconsent/gateway/keys/KeyService.java) · [Registry](../../contracts/src/RecordRegistry.sol) · [Storage operations](../backend-ipfs-setup.md)

The gateway branch lists pending versions without clinical summaries and exposes a registration check for the patient's own versions. Main's pending registration flow checks existing chain state before issuing each wallet transaction and can resume stored versions without resubmitting the FHIR bundle. A correction creates and registers a fresh version with a predecessor link. Superseding a version preserves the earlier commitment and the exact version membership of existing grants. The integrated old-grant release and retirement behaviour remain to be exercised. [Gateway records service][records] · [Frontend import and recovery](../../frontend/src/components/ImportRecords.tsx) · [Correction acceptance case](../test-cases.md#tc-ver-001--create-a-correction-with-a-new-commitment-and-unchanged-original-grant-scope)

## 12. Patient consent and clinical access control

The local gateway branch uses short-lived single-use wallet challenges, bound to the request context, expected origin and chain, then issues role-bound expiring bearer sessions. The merged browser retains the session token in memory and responds to wallet disconnection, loss of account permission, chain change and session expiry. Its wallet behaviour preserves a signed-in account that remains permitted when the provider merely reorders its accounts. [Gateway challenge service][auth] · [Browser wallet state](../../frontend/src/wallet/useWallet.ts)

A Treatment grant specifies one recipient, patient, purpose, version commitment and expiry. The commitment is Keccak-256 of the ABI-encoded patient address and canonically ordered version IDs. The gateway branch seals the full list and uses one confirmed chain snapshot for the grant, time and permission checks. It checks recipient, purpose, owner, revocation and `now < expiresAt`, recomputes the complete list commitment before checking requested membership, and checks each version's storage and registry binding and retirement. A denied guard decision precedes retrieval of clinical content and unwrapping of record keys. The request API supports creation, role-scoped listing, refusal and linking a confirmed grant over an approved subset. The browser still needs to call the scope and grant-link endpoints. [ConsentManager](../../contracts/src/ConsentManager.sol) · [Scope manifest][scopes] · [ConsentGuard][guard] · [Treatment request service][access-service]

## 13. Clinical queries and audit receipts

Main contains T1 for recorded antibiotic use, T2 for active conditions, T3 for active allergies, T4 for symptom observations and T5 for exercise observations. The planned gateway accepts a template ID and bound parameters, assembles a temporary dataset from authorised versions, filters by patient and returns a limited projection with provenance. Arbitrary SPARQL, updates and federation are outside the interface. The T1 fixture uses a fixed clinical evaluation instant and interval, independently of the chain clock for consent. QF02 expects `P01/ms05` followed by `P01/ms04` from a three-version permitted scope. The Python oracle reproduced that result. Integrated Jena SPARQL and response release remain unavailable. [Template specifications](../../semantic/queries/README.md) · [SPARQL 1.1][sparql] · [Fixture oracles](../acceptance-test-fixtures.md#8-clinical-query-fixtures) · [Frontend query client](../../frontend/src/api/clinicalQueries.ts)

The target records a private encrypted receipt and confirms its commitment through `ConsentManager.recordRelease` before clinical bytes cross the transmission boundary. Patient Activity can currently show chain events and mark entries with absent details as unverified. Its verifier hashes canonical JSON details, whereas the acceptance oracle hashes the exact encrypted receipt bytes. The owners must agree the representation and evidence transport, including how delivery uncertainty is displayed while the anchored bytes remain fixed. [Browser verifier](../../frontend/src/chain/receipts.ts) · [Activity component](../../frontend/src/components/AccessHistory.tsx) · [Receipt tests and oracle](../acceptance-test-plan.md#10-integration-and-end-to-end-testing)

## 14. Research sharing and test-credit settlement

The intended research transaction identifies one patient, requested versions, study purpose, fields, expiry and test-credit fee. The contract reserves escrow and supports refusal and expiry refunds. Settlement requires a matching eligible release, an active Research grant and an authorised caller, and prevents reuse of a settled request or release. Main can show escrow, credit balances and settlement events. The gateway branch binds immutable study purpose and allowed field names to a funded request and its version commitment. That binding supports later patient review and projection. [ResearchSettlement](../../contracts/src/ResearchSettlement.sol) · [Gateway research terms][access-service] · [Patient payments](../../frontend/src/components/ResearchPayments.tsx)

Separate patient Research approval, field-limited export, gateway release and eligible settlement orchestration remain to be completed. The acceptance evidence must show that Treatment permission cannot authorise research, direct identifiers are excluded, denied or unfunded requests transfer nothing, and an eligible export credits exactly the agreed amount once. Interrupted transmission requires explicit eligibility and reconciliation rules. [Research acceptance cases](../test-cases.md#research-and-settlement) · [Integrated research walkthrough](../demo-script.md#mode-c--separate-research-walkthrough)

## 15. Frontend and user workflows

The frontend exposes a labelled synthetic preview and role-specific workspaces. With the gateway configured, the patient workflow includes wallet sign-in, Overview counts, import, field-specific rejection, pending registration, correction, record status and chain-backed payment history. The browser stores the bearer token and remembered version selections in memory and removes legacy persisted grant metadata. It distinguishes signed-out, empty, denied, unavailable and record-integrity states. Clinical request submission and query execution are disabled, and research terms, approval and verified receipt details still require integration. [Frontend requirement status](../../frontend/docs/requirements-status.md) · [Live setup](../../frontend/docs/live-mode-setup.md) · [Frontend dependencies](../../frontend/docs/gateway-requests.md) · [Records page](../../frontend/src/pages/PatientRecords.tsx) · [Grant memory](../../frontend/src/chain/grantMemory.ts)

## 16. Security, privacy and ethical considerations

The design applies purpose limitation, minimisation by immutable version scope and permitted fields, application-layer encryption, role enforcement and fail-closed release checks. Verification must inspect chain calldata, events, routine logs, responses and stored objects using controlled synthetic markers. Ledger metadata can still expose relationships and timing. The gateway, key custodian, development-chain operator and authorised recipients remain trust boundaries. A private swarm narrows exposure and gives the team a controlled test topology. It leaves availability, backup, operational security and copies beyond the team as limitations. [Root trust assumptions](../requirements.md#5-system-constraints-and-trust-assumptions) · [Ethics and privacy assessment](../ethics-and-privacy.md)

A signed technical grant is evidence of a prototype permission. Legal validity, professional credential assurance, institutional approval and compliance in a real deployment require their own assessment. The existing assessment discusses GDPR and Turkish KVKK considerations, metadata persistence, revocation and research participation. Valueless local credits allow the settlement mechanism to be tested while financial incentives, equity and voluntariness in real research remain unanswered. [Privacy risks and real-data conditions](../ethics-and-privacy.md#12-conditions-for-any-future-real-data-deployment)

## 17. Testing methodology and synthetic evaluation dataset

The evaluation progresses from reference and fixture verification (Mode A), to component demonstrations and tests (Mode B), to a pinned, integrated clinical and research walkthrough with negative controls (Mode C). Test levels include unit, component, contract, API, integration, browser, privacy and performance. The execution record identifies the candidate and fixture revisions, environment, roles, mocks, exact procedures, expected and observed outcomes, and sanitised evidence. For O4, collect complete-response timings for the 100 authorised requests using a monotonic client clock and report the 95th sorted time, with failures and timeouts visible. [Acceptance strategy and entry criteria](../acceptance-test-plan.md) · [Test catalogue](../test-cases.md) · [Demo runbook](../demo-script.md)

The permanent Design 1.1 corpus has 52 files, comprising 50 synthetic bundles and two manifests. It contains 1,000 clinical resources and 1,050 FHIR entries, with 250 resources of each of the four clinical types. P01–P03 are smoke inputs. The evaluation also prescribes N01–N20 malformed imports, ST-X01–ST-X20 storage faults, C01–C27 consent rows with expiry subvariants, QF01–QF10 labelled query outcomes, the ordered 100-request performance workload, and R01–R10 settlement scenarios with documented subvariants. Temporary mutations and platform simulations use disposable copies. [Fixture specification](../acceptance-test-fixtures.md) · [Dataset manifest](../../acceptance/fixtures/manifest.json) · [Storage fault manifest](../../acceptance/fixtures/storage-negative-manifest.json) · [Issue #8 evidence](../evidence/issue-8/README.md)

## 18. Current verification evidence and implementation readiness

### 18.1 Revision snapshot on 7 December 2026

| Role | Revision | Readiness |
| --- | --- | --- |
| Merged main and report branch base | `5d81803bc5ccd4290c48c882d51fe1011e0c21f9` | Contains contracts, storage, EVM adapter, semantic reference and the PR #16 frontend. The main backend lacks the live auth and records endpoints. |
| PR #16 frontend head | `aadb6d2a32310b17680b4eab77fafe0952dabf57` | Merged at `da96e42d5dbd45e4f50cb8f2ba5f28fade0e0bc8`. Component evidence is attributable to this frontend head. |
| Earlier gateway used by PR #16 | `c9938a0780d728f0fec3919d9a22884103c09456` | The live setup pin for authentication and record-flow checks. |
| Latest reviewed gateway | `6a729498b3a2cc2a892d5f342f31c0c62278941c` | Unmerged. Adds sealed scopes, guard decisions, treatment requests and terms APIs beyond the earlier pin. |

The live GitHub main, gateway and PR #16 head refs matched these pins at draft preparation. Planned Mode C steps remain blocked by the gaps in Section 21. [Main revision][main] · [PR #16][pr16] · [Earlier live setup](../../frontend/docs/live-mode-setup.md) · [Gateway revision][gateway]

### 18.2 Team-reported component results

| Evidence | Reported outcome and scope |
| --- | --- |
| PR #16 frontend logic | **76/76** logic tests. |
| PR #16 synthetic browser E2E | **273/273** checks using a wallet shim with isolated Anvil and Vite. The PR reports repeated normal and CPU-throttled runs. |
| PR #16 cross-branch gateway checks | **62/62** checks with the earlier gateway pin `c9938a0780d728f0fec3919d9a22884103c09456`, an in-memory database, private Kubo nodes and isolated Anvil. Covers selected authentication and record workflows. The later guard and request suites were outside this run. |
| PR #16 chain harness | **14/14** checks for persistence, restart, crash and clock catch-up. |
| PR #16 manual demonstration | **26 unique registered record versions** across 25 records with real MetaMask, including resumed registration and a correction. The research example exercised funding, refusal and refund. |
| PR #16 earlier-frontend reruns | **262/262 twice** on the earlier frontend at `7cd565ebb1060494b96d21b9c18a4a13737ff4bd`. |
| Earlier contracts and backend reports | **76/76** Foundry tests, **199/199** default backend tests and **9/9** live Anvil adapter/storage tests. The chain-anchored storage tests in that report used fake Kubo. |

The 262-check reruns show that the earlier frontend source can complete the suite under the reported setup. The **262/262 versus 245/262** discrepancy remains open pending matched environment details and assertion-level logs for the 17 unsuccessful checks. The separate **101/116 versus 116/116** historical discrepancy also remains open. The later Overview readiness wait and DevTools diagnostics provide leads for a replay. The published totals remain tied to their individual suites and environments. [PR #16 report][pr16] · [Gateway browser runner](../../frontend/tests/gateway/run.mjs) · [Contract and backend verification](../contracts-test-report.md) · [RTM evidence history](../requirements-traceability-matrix.md#evidence-and-status)

### 18.3 Source-inspected gateway scenarios

| Scope | Test boundary and outstanding acceptance evidence |
| --- | --- |
| TC-CON-002 C06–C14 | Direct guard checks permit the full scope and a verified subset, and reject invalid grant, recipient, purpose, patient, version, contract decision and manifest cases. C13 uses a controlled chain double. C14 exercises tampered scope recomputation before membership. |
| TC-CON-002 C15–C21 | The guard checks T−1, T and T+1, revocation, repeated decisions and mixed-patient scope. C19 repeats a guard call. C20 shows a changed decision after revocation. C15a/C15b and C20 still require final-check, anchor and transmission evidence with prepared content. |
| TC-CON-002 C22–C23 | Spring MockMvc covers absent or wrong-role sessions at implemented access request, scope and terms operations. The specified clinical-query role check awaits that endpoint. |
| TC-SEC-002 | Guard tests submit 20 concurrent decisions per patient, assert disjoint allowed versions, deny copied grant/version identifiers and check no record-key unwrap on denial. HTTP tests reject another patient's copied request ID for refusal and linking. Concurrent query datasets, response markers, receipt history and export boundaries remain due. |

These assertions were inspected at the latest gateway revision. They support partial scenario coverage and do not add execution results to the PR #16 report. [Consent matrix source][matrix-tests] · [Request HTTP test source][access-tests] · [Acceptance matrix](../test-cases.md#tc-con-002--enforce-the-direct-access-decision-matrix-and-exact-expiry)

### 18.4 Independently reproduced portable Mode A

The table records a summary of the prior 7 December integration review, which ran the six commands documented in the demo runbook using Windows, Anaconda Python 3.14.6 and Git 2.56.1.windows.1 at the main revision in Section 18.1. A separate transcript for that execution is not currently published. The historical Issue #8 artifacts document earlier runs and retain their original execution dates and revisions. [Mode A commands](../demo-script.md#mode-a--reference-and-fixture-verification) · [Historical provenance](../evidence/issue-8/README.md)

| Check | Exit | Observation |
| --- | --- | --- |
| A1 Python semantic reference | 0 | 39 PASS lines. All 20 malformed rule/field pairs and ten Python query outcomes matched, including QF02 ordering. |
| A2 Permanent generator verification | 0 | All 52 files matched the pinned dataset. |
| A3 Independent fixture audit | 0 | 49 pinned blobs, 50 validated bundles, 1,000 reference-mapped clinical resources and 1,050 FHIR entries. Checked 20 storage fault definitions, ten query oracles and 100 ordered workload requests. |
| A4 Generator negative verification | 0 | 18 PASS lines. Two actual temporary generations matched all 52 permanent files. Tampering, inventory, overwrite, traversal and junction controls were rejected. Seven source/input checks were simulated. Windows refused symbolic-link creation with WinError 1314, so that negative probe was blocked. |
| A5 RTM validation | 0 | 47 requirements, 221 bidirectional requirement-to-case links and 685 explicit relationships. Protected mappings, acceptance statuses and historical evidence digests matched. |
| A6 Published evidence verification | 0 | Seven published files verified by byte length and SHA-256 against pinned commit `29d0c3461a17547eb8d9dcc503992a528a54e683` and the checkout. |

Mode A exercises the Python reference and fixture and evidence integrity. It supplies no Java/Jena execution, real SPARQL results, private Kubo runtime fault outcomes, browser or wallet results, live release receipts or integrated performance measurements. [Evidence manifest](../evidence/issue-8/evidence-manifest.json) · [Verification boundary](../evidence/issue-8/README.md#acceptance-boundary)

## 19. Story delivery assessment

These proposals for the Workbench's Delivery fields use **Partly delivered** where relevant application behaviour exists, and **Not delivered** where the intended end-user action remains unavailable. Templates, test oracles and UI placeholders can still provide design evidence. No story has final delivery sign-off at this snapshot. [Proposal stories and Definition of Done][proposal] · [Story traceability](../requirements-traceability-matrix.md#user-stories)

| Story | Provisional delivery status | Existing evidence | Remaining work and acceptance conditions |
| --- | --- | --- | --- |
| S1 Import structured records | Partly delivered | Merged UI and branch importer support project validation, RDF/SHACL and field feedback. PR #16 reports live smoke coverage. | Execute the authenticated corpus and N01–N20, verify ownership, mapped provenance and rejection before storage or registration. TC-IMP-001–003. |
| S2 Store encrypted records | Partly delivered | Main storage and registry components, with live registration and owner/digest smoke evidence reported. | Establish 1,000 anchored round trips, 20 storage fault outcomes, fresh encryption and no clinical plaintext in inspected logs or chain. TC-STO-001–003, TC-SEC-001. |
| S3 Grant scoped Treatment access | Partly delivered | Main signs scoped grants. Branch scope/guard and request-link logic have source coverage. | Wire request and manifest registration, confirm grant linking, and exercise wrong recipient, purpose and additional-version denial on the real path. TC-CON-001–003. |
| S4 Revoke future access | Partly delivered | Main signs and observes revocation. Guard source covers post-revocation decisions. | Validate new requests, replay and prepared responses after confirmed revocation, with no subsequent clinical bytes. TC-CON-002, TC-AUD-001. |
| S5 Show request and grant status | Partly delivered | Chain-backed grant states on main, branch request metadata and linked status. | Wire Pending, Active, Refused, Expired and Revoked across roles and verify disclosure boundaries before permission. TC-CON-001, TC-UI-001–002. |
| S6 Query recorded antibiotic use | Not delivered | T1 template, QF01–QF04 labelled outcomes and portable Python evidence. | Execute the allowed twelve-month query in Jena with provenance, exact permitted rows, status filtering and protected release. TC-QRY-001–003. |
| S7 Query other clinical history | Not delivered | T2–T5 templates and QF05–QF10 reference evidence. | Execute scoped Jena queries, confirm exact projected results, dataset cleanup and distinct empty, denied and unavailable outcomes. TC-QRY-001–003. |
| S8 Inspect and verify release receipts | Partly delivered | Patient Activity reads chain events and marks missing details unverified. Contract receipt checks exist. | Make authorised receipt details available and reconcile exact encrypted bytes, outcome and confirmed event in the browser. TC-AUD-001–002. |
| S9 Request a scoped research export | Partly delivered | Main can fund and show escrow. The branch binds immutable funded terms and allowlisted fields. | Connect terms and separate consent, show the full terms to the patient, and enforce the approved projection with no direct identifiers. TC-RES-001–002. |
| S10 Settle approved research once | Partly delivered | Settlement contract and duplicate guards, chain-backed payment history, and a reported refusal/refund demonstration. | Execute eligible gateway attestation after the approved export and reconcile exactly one fee credit, no payment on denial and duplicate controls. TC-RES-001, TC-ERR-002–003. |
| S11 Create a corrected version | Partly delivered | PR #16 reports a fresh linked version, preserved predecessor and owner/digest agreement. | Capture key/nonce freshness and verify that the original grant covers only its original version, including runtime correction and retirement controls. TC-VER-001. |
| S12 Fail closed and retry safely | Partly delivered | Storage denies integrity failures, the UI distinguishes availability and integrity states, and the branch guard fails closed on unavailable chain state. | Run controlled storage, consent and anchor faults, observe transmission boundaries, and reconcile uncertain delivery and retries without duplicate effects. TC-ERR-001–003. |

## 20. Objective results and evaluation framework

The baseline column records the proposal's *Now* state at the time of submission. The latest evidence is in the final column. An achieved value requires a qualifying run against each objective's original measurement. [Structured proposal objectives][proposal] · [Acceptance target matrix](../acceptance-test-plan.md#7-acceptance-targets-o1o6)

| Objective and direction | Original measurement method | Original proposal baseline | Original target | Current result |
| --- | --- | --- | --- | --- |
| O1 Validate and map the corpus · Counted, increase | Count accepted resources, linked patient profiles, mapped resource types and rejected negatives in a reproducible run. Compare expected resource identifiers before and after mapping. | Zero imported or mapped prototype records. No validation run had been performed. | Map 50 synthetic patient profiles and 1,000 valid clinical resources. Reject all 20 malformed fixtures with a specific reason. | **Open.** Mode A verifies the corpus and reference counts. Java test source adds mapping, SHACL and rejection coverage. Full authenticated import evidence is pending. |
| O2 Verify encrypted versions · Derived, increase | Compare SHA-256 of each of the 1,000 retrieved encrypted envelopes with its registry commitment and attempt authenticated decryption. Repeat for the 20 tampered-envelope or wrong-key scenarios. Inspect the chain and logs. | Zero verified prototype versions. Integrity and encryption checks were unimplemented. | Complete 1,000 successful round trips, reject 20/20 storage fault cases, and find zero plaintext clinical fields in the inspected chain and application logs. | **Open.** Storage and registry evidence is component-level. The instrumented workload and storage-negative run remain due. |
| O3 Enforce the decision matrix · Derived, increase | Execute at least 20 cases across valid permissions, wrong recipient or purpose, missing grant, excluded version, expiry, revocation, replay and concurrent revocation before release. Inspect responses and key-service calls. | Zero implemented or executed access-control cases. | Every specified denial withholds clinical results and decryption keys. Every specified valid case succeeds when dependencies are available. The detailed plan identifies 27 primary cases. | **Open.** Guard, API and contract components cover parts of the matrix. The final release and transmission boundary controls remain due. |
| O4 Return correct scoped answers and reconcile release receipts · Derived, increase | Compare five templates with ten manually labelled query fixtures and join every successful release attempt to its event commitment. Measure 100 authorised local requests on a documented machine, excluding initial import. | Zero verified query fixtures or reconciled release receipts. Latency was unmeasured. | Match 10/10 exactly, with zero cross-patient or out-of-scope results, 100% receipt reconciliation for successful releases, and local p95 ≤ 3 seconds. | **Open.** Ten reference outcomes reproduced. Integrated Jena release, receipt and latency evidence remain pending. |
| O5 Settle an approved export once · Derived, increase | Execute ten settlement cases spanning funded/approved export, refusal, expiry, insufficient funds, an untrusted attester and duplicate retries. Reconcile patient balance changes and settlement events. | Zero approved exports. Zero settlement cases implemented or executed. | Match all ten outcomes. Credit the agreed fee exactly once for an approved eligible release and transfer nothing for denied or unfunded requests. | **Open.** Escrow, refund and duplicate guards have component evidence. The integrated suite awaits export and settlement orchestration. |
| O6 Deliver a reproducible in-scope prototype · Counted, hold | Review each merged feature against A1–A5 and E1–E6. Inspect fixtures, configuration and the demo for real records, public deployment, real-money transfers and unplanned integrations. | Zero implementation artefacts reviewed. The project was at proposal stage. | Trace every merged feature to a planned epic, use synthetic acceptance data and require zero excluded integrations or real-money features. The acceptance plan also requires a named second-member reproduction. | **Open.** Portable reproduction and traceability are available. Final feature review and independent integrated demonstration remain due. |

### 20.1 Workbench Delivery and evidence fields

| Field or sign-off | Status at this snapshot |
| --- | --- |
| Final tests run and passed | Pending attributable final-candidate execution. Component suites retain their own totals. |
| Consolidated test report link | Pending publication of the final-candidate run record and evidence. |
| Tagged GitHub release | Pending candidate selection and release approval. |
| Actual end-user validation | Pending participant confirmation and recorded tasks, dates and findings if sessions take place. |
| Final lessons learned | Pending integrated execution, review and any observed end-user evidence. |
| Human peer review | Pending a documented reviewer and disposition for the final candidate. |
| Second-member reproduction | Pending a named team member's clean replay of the integrated synthetic demonstration. |

For Final submission the team must update the existing proposal in the Proposal Workbench to reflect what was built, retain the original objective baselines and targets, and complete Delivery and evidence with the attributable achieved values. This separate Markdown report is supporting documentation. The structured proposal is still at the Proposal stage. [Proposal Workbench export][workbench] · [Current structured proposal][proposal]

## 21. Known limitations and outstanding integration issues

| Finding | Evidence and effect | Closure needed |
| --- | --- | --- |
| 1. Missing protected release path | Both reviewed revisions lack the complete scoped-query or export-to-response pipeline. The guard and transaction adapter are available components. | Integrate temporary data handling, final consent verification, confirmed anchoring, transmission and settlement eligibility. Exercise the timing and failure controls. [Release design](../backend-architecture.md#3-release-state-machine-implemented-in-a-later-phase) |
| 2. Missing frontend scope registration and grant/request linking | Main signs grants, while the latest gateway requires a registered manifest and a confirmed grant link for its request flow. Live terms submission is also unwired. | Connect scope creation, request actions and confirmed grant linking, then verify the displayed and authorised selection. [Grant client](../../frontend/src/chain/grants.ts) · [Gateway request service][access-service] |
| 3. Receipt digest interoperability mismatch | The browser hashes canonical JSON details. The acceptance specification commits to exact encrypted receipt bytes. | Agree and implement the owner-scoped receipt interface and verifier input. Check matching, altered and missing receipts and delivery uncertainty. [Browser digest](../../frontend/src/chain/receipts.ts) · [Receipt compatibility](../acceptance-test-plan.md#17-risks-blockers-and-unresolved-integration-decisions) |
| 4. Potential interrupted-import retry and duplicate-version issue | **Source-inspected risk, runtime reproduction pending.** The branch stores each resource separately after validation. A failure after earlier writes could leave pending versions while the UI says a repeat is safe. | Bound the failure on a controlled candidate, inspect stored versions and verify safe reconciliation or retry semantics. [Import loop][importer] · [Frontend import message](../../frontend/src/components/ImportRecords.tsx) |
| 5. Potential delayed authentication response during wallet changes | **Source-inspected risk, runtime reproduction pending.** The frontend installs the returned token before the wallet hook validates the latest account and chain. Normal client logout is best effort at the server. | Exercise delayed verification across a wallet change and verify that an abandoned token is cleared and invalidated, alongside ordinary logout and network changes. [Wallet client](../../frontend/src/wallet/wallet.ts) · [Wallet hook](../../frontend/src/wallet/useWallet.ts) |

The remaining release decisions cover authorised empty responses, the residual time window at final verification, history after confirmed revocation, retirement and incomplete registration, and retries after uncertain transport or settlement. Full-stack performance, stakeholder validation, production identity assurance and independent runtime reproduction remain outside the present evidence. [Open design decisions](../use-cases.md#source-discrepancies-and-open-decisions)

## 22. Project coordination, module ownership and reproducibility

| Module | Responsible member | Second member |
| --- | --- | --- |
| Health record import and semantic model | Ayset Mammadova | Bahattin Baran Serin |
| Encrypted storage and record verification | Bahattin Baran Serin | Hasan Samet Yurtbilir |
| Consent contracts and gateway interface | Hasan Samet Yurtbilir | Bahattin Baran Serin |
| Clinical query workspace | Ayset Mammadova | Bahattin Baran Serin |
| Patient dashboard and access history | Elif Naz Akdora | Enes Malik Çolak |
| Research sharing and test-credit settlement | Hasan Samet Yurtbilir | Enes Malik Çolak |
| Project coordination, acceptance and demo | Enes Malik Çolak | Elif Naz Akdora |

The coordination lead maintains the evidence index, pins the candidate and fixture revisions, and records defects and retests with the responsible module owners. The contract owner supplies versioned ABIs and local deployment tooling, while the gateway owner aligns adapter calls and confirms service boundaries. The demo uses isolated development dependencies and a recorded operator sequence. A second member must replay the synthetic demonstration from the published setup and record the revision, commands, dependency versions, outcomes and approved evidence. The proposal schedules the integrated demo for 11 December, acceptance and possible stakeholder walkthroughs for 18 December, and final submission for 22 December 2026. These are planning milestones. [Team roster](../../README.md#modules-and-features) · [Proposal plan][proposal] · [Second-member runbook](../demo-script.md#second-member-reproduction)

## 23. End-user validation plan and lessons learned

If participants can be secured, the patient walkthrough will cover import, consent review, revocation and history on smartphone-sized and laptop layouts. Clinicians will locate status, run a permitted question and distinguish an authorised empty result from unavailable or denied states. Researchers will review study terms and fees, distinguish refusal from refund and explain the limits of test credits. The facilitator will record the participant role, date, build, device, task completion, comprehension errors and agreed feedback using synthetic fixtures. Observe keyboard navigation and focus as well as understanding of recipient, purpose, version scope, expiry and the limits of receipts and revocation. If recruitment is unsuccessful, report that limitation in the Workbench. Persona-based walkthrough design and reported accessibility checks are available to guide the sessions. Actual end-user observations remain pending. [Validation plan](../acceptance-test-plan.md#12-usability-and-stakeholder-validation) · [Patient and recipient workflow cases](../test-cases.md#usability-and-interfaces)

Preliminary engineering lessons concern three interfaces. Deterministic fixtures made expected clinical results and scope discrepancies easier to review. Digest interoperability requires agreement on the exact bytes at both ends of the interface. Repeatable browser totals require pinned runtime conditions and per-assertion logs, especially for asynchronous state and layout checks. The final lessons entry should incorporate actual integration results, defect retests and stakeholder observations where available.

## 24. Conclusion and future work

CareConsent has established a reproducible synthetic evaluation corpus, merged storage and contract components, and a frontend with a reported gateway-backed import, registration and correction demonstration. The latest unmerged gateway supplies the policy mechanisms and request metadata needed for the next integration step. The priority is to connect those controls to the recipient workflows, execute the protected query and research release sequence, and verify receipts and settlement using the original acceptance measurements. The completed report and Workbench Delivery section will depend on those runs, scope and privacy inspection, human review and independent reproduction.

## 25. References and evidence index

### 25.1 Literature and standards

1. Azaria, A., Ekblaw, A., Vieira, T., and Lippman, A. (2016). *MedRec: Using Blockchain for Medical Data Access and Permission Management*. 2nd International Conference on Open and Big Data, 25–30. [DOI 10.1109/OBD.2016.11][medrec] · [Conference paper PDF](https://sites.pitt.edu/~babay/courses/cs3551/papers/MedRec.pdf)
2. Zhang, P., White, J., Schmidt, D. C., Lenz, G., and Rosenbloom, S. T. (2018). *FHIRChain: Applying Blockchain to Securely and Scalably Share Clinical Data*. Computational and Structural Biotechnology Journal, 16, 267–278. [DOI 10.1016/j.csbj.2018.07.004][fhirchain]
3. Albalwy, F., Brass, A., and Davies, A. (2021). *A Blockchain-Based Dynamic Consent Architecture to Support Clinical Genomic Data Sharing (ConsentChain): Proof-of-Concept Study*. JMIR Medical Informatics, 9(11), e27816. [DOI 10.2196/27816][consentchain] · [Publisher full text](https://medinform.jmir.org/2021/11/e27816)
4. Phuyal, S., Bhandari, M., Bista, R., and Ferreira, J. C. (2026). *Blockchain-Based Dynamic and Revocable Consent for Secondary Health Data Use: Systematic Review*. JMIR Medical Informatics, 14, e88536. [DOI 10.2196/88536][review]
5. ASTP/ONC (2025). *Individuals' Access and Use of Patient Portals and Smartphone Health Apps, 2024*. Data Brief No. 77. [Data brief][portal]
6. HL7 International. *FHIR R4 (4.0.1)*. [RDF representation][fhir] · [Security](https://hl7.org/fhir/R4/security.html) · [Consent resource](https://hl7.org/fhir/R4/consent.html)
7. World Wide Web Consortium. *SPARQL 1.1 Query Language* (2013), *Shapes Constraint Language* (2017) and *PROV-O* (2013). [SPARQL][sparql] · [SHACL][shacl] · [PROV-O](https://www.w3.org/TR/prov-o/)

### 25.2 Repository evidence

| Evidence area | Repository sources |
| --- | --- |
| Approved scope, delivery schema and ownership | [Structured proposal][proposal] · [Proposal Workbench][workbench] · [Root README](../../README.md) |
| Requirements and design | [Personas](../user-personas.md) · [Requirements](../requirements.md) · [Use cases](../use-cases.md) · [RTM](../requirements-traceability-matrix.md) · [Screen flow](../design/frontend-screen-flow.md) |
| Architecture and risk | [Related work](../related-work.md) · [Blockchain justification](../blockchain-justification.md) · [Ethics and privacy](../ethics-and-privacy.md) · [Backend architecture](../backend-architecture.md) · [Private IPFS setup](../backend-ipfs-setup.md) · [Contract interface](../contract-interface.md) |
| Acceptance and fixtures | [Acceptance test plan](../acceptance-test-plan.md) · [Detailed cases](../test-cases.md) · [Fixture specification](../acceptance-test-fixtures.md) · [Demo script](../demo-script.md) · [Issue #8 published evidence and provenance](../evidence/issue-8/README.md) |
| Component and implementation snapshots | [Contract test report](../contracts-test-report.md) · [Frontend requirements status](../../frontend/docs/requirements-status.md) · [Live setup](../../frontend/docs/live-mode-setup.md) · [Frontend gateway dependencies](../../frontend/docs/gateway-requests.md) · [PR #16][pr16] · [Gateway source at reviewed revision][gateway] |

[proposal]: ../../proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.json
[workbench]: ../../proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.html
[medrec]: https://doi.org/10.1109/OBD.2016.11
[fhirchain]: https://doi.org/10.1016/j.csbj.2018.07.004
[consentchain]: https://doi.org/10.2196/27816
[review]: https://doi.org/10.2196/88536
[portal]: https://healthit.gov/data/data-briefs/individuals-access-and-use-patient-portals-and-smartphone-health-apps-2024/
[fhir]: https://hl7.org/fhir/R4/rdf.html
[sparql]: https://www.w3.org/TR/sparql11-query/
[shacl]: https://www.w3.org/TR/shacl/
[main]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/tree/5d81803bc5ccd4290c48c882d51fe1011e0c21f9
[pr16]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/pull/16
[gateway]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/tree/6a729498b3a2cc2a892d5f342f31c0c62278941c
[gateway-pom]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/6a729498b3a2cc2a892d5f342f31c0c62278941c/backend/pom.xml
[auth]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/6a729498b3a2cc2a892d5f342f31c0c62278941c/backend/src/main/java/com/careconsent/gateway/auth/ChallengeService.java#L100
[importer]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/6a729498b3a2cc2a892d5f342f31c0c62278941c/backend/src/main/java/com/careconsent/gateway/semantic/HealthRecordImporter.java#L97
[records]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/6a729498b3a2cc2a892d5f342f31c0c62278941c/backend/src/main/java/com/careconsent/gateway/records/RecordsService.java#L92
[scopes]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/6a729498b3a2cc2a892d5f342f31c0c62278941c/backend/src/main/java/com/careconsent/gateway/access/ScopeManifest.java#L85
[guard]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/6a729498b3a2cc2a892d5f342f31c0c62278941c/backend/src/main/java/com/careconsent/gateway/access/ConsentGuard.java#L73
[access-controller]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/6a729498b3a2cc2a892d5f342f31c0c62278941c/backend/src/main/java/com/careconsent/gateway/access/AccessRequestController.java#L43
[access-service]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/6a729498b3a2cc2a892d5f342f31c0c62278941c/backend/src/main/java/com/careconsent/gateway/access/AccessRequestService.java#L110
[rdf-tests]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/6a729498b3a2cc2a892d5f342f31c0c62278941c/backend/src/test/java/com/careconsent/gateway/semantic/FhirRdfMapperTest.java#L59
[import-tests]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/6a729498b3a2cc2a892d5f342f31c0c62278941c/backend/src/test/java/com/careconsent/gateway/semantic/HealthRecordImporterTest.java#L110
[matrix-tests]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/6a729498b3a2cc2a892d5f342f31c0c62278941c/backend/src/test/java/com/careconsent/gateway/access/ConsentDecisionMatrixTest.java#L135
[access-tests]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/6a729498b3a2cc2a892d5f342f31c0c62278941c/backend/src/test/java/com/careconsent/gateway/access/AccessEndpointsTest.java#L360
