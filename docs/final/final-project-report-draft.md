# 1. CareConsent — Patient-Controlled Health Data and Auditable Sharing

- **Final Project Report · Draft**
- **Authors** — Bahattin Baran Serin, Elif Naz Akdora, Ayset Mammadova, Enes Malik Çolak, and Hasan Samet Yurtbilir
- **Course** — SEN0401, Special Topics: Blockchain · 2026–2027 Fall
- **Implementation and evidence snapshot** — 13 December 2026, Europe/Istanbul
- **Document status** — Supporting draft for final submission. Candidate nomination, evidence admission, human review and formal delivery remain pending.

## 2. Abstract

CareConsent investigates how patients could share selected chronic-care records under consent that specifies recipient, purpose, record versions and expiry. The integrated prototype maps synthetic FHIR R4 records to RDF/OWL and validates the mapped graphs with SHACL. It stores AES-256-GCM encrypted versions on two private IPFS nodes and uses Solidity contracts on local Anvil for record commitments, consent and test-credit settlement. A Spring Boot gateway authenticates roles, executes predefined SPARQL in Apache Jena and anchors release receipts. A React interface uses MetaMask for wallet authentication and signed actions.

Phase 5 exercised encrypted storage and authenticated readback for 1,000 registered versions, a protected antibiotic query and Patient receipt history, confirmed revocation and denied replay, version correction, and one separately authorised Research export and settlement. The local benchmark recorded 100 anchored responses and a nearest-rank p95 of 503.4992 ms. These observations support the exercised development workflows. Full receipt reconciliation, exact release timing, candidate-specific acceptance and stakeholder review remain open. All six formal objective decisions are Open. [Phase 5 report][runtime] · [Sanitised backend evidence][phase5] · [Candidate gates][nomination]

## 3. Introduction and problem definition

Patients who manage a chronic condition may assemble medication statements, allergies, conditions and observations across several encounters or services. A copy shared as a static report offers limited control over who can later retrieve it through an application. Recipients face a second problem when the source records use different structures, terms or date conventions. The project uses the question of recorded antibiotic use during the previous twelve months to connect these problems to a reproducible, bounded task. The input establishes what was recorded, with a source and date, and the result is limited to the record versions covered by the patient's grant. The proposal cites evidence of multiple portal use in the United States as context. Task frequency, burden and priorities for local users still require stakeholder validation. [Approved proposal][proposal] · [US patient portal data brief][portal]

The prototype addresses the point at which the application releases data. It represents records in a common semantic model and checks permission against a versioned scope before releasing an answer. The evaluation therefore examines both semantic correctness and the enforcement path from a confirmed grant to a result and its receipt. [Requirements](../requirements.md) · [Use cases](../use-cases.md)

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

At the proposed application baseline `be1d038`, the React/TypeScript browser uses MetaMask to sign challenges and user transactions. The Java 21 Spring Boot gateway verifies sessions and owns off-chain processing. It uses Web3j for confirmed chain reads and gateway transactions, Apache Jena for SHACL and SPARQL, and H2 for the protected manifest, scope lists and workflow state. Two private Kubo nodes store encrypted record envelopes. Solidity contracts on local Anvil hold registry commitments, consent and settlement state. The application source defines these boundaries. Section 18 identifies the parts exercised at each test level. [Backend build](../../backend/pom.xml) · [Design and trust boundaries](../backend-architecture.md) · [Private IPFS topology](../backend-ipfs-setup.md) · [Contract interface](../contract-interface.md)

### 8.1 Implemented architecture at the reviewed revisions

```mermaid
flowchart LR
    B["React and MetaMask"] -->|"Wallet-signed user transactions"| C["Local Anvil · Solidity contracts"]
    B -->|"Authenticated role APIs"| G["Spring Boot gateway"]
    G -->|"Confirmed reads and gateway transactions"| C
    G --> M["Protected H2 manifest, scopes and receipts"]
    G --> K["Gateway key service"]
    G -->|"Encrypted envelopes"| I["Two private Kubo nodes"]
    G --> J["Jena validation and temporary query datasets"]
```

The chain exposes enough state to check grants, commitments and settlement. The gateway retains the private version lists, clinical bytes and key operations. MetaMask supplies control of a development wallet, and the gateway maps its verified address to a prototype role. This role mapping carries no assurance of a clinical credential. [Wallet challenge source][auth] · [Consent and release sources][pipeline]

<a id="82-target-protected-release-architecture"></a>

### 8.2 Protected release architecture

```mermaid
flowchart LR
    R["Authenticated Clinical query or Research export"] --> A["Initial consent and scope check"]
    A --> P["Retrieve, verify and decrypt allowed versions"]
    P --> Q["Temporary Jena query or approved Research projection"]
    Q --> F["Final consent check on a fresh snapshot"]
    F --> C["Confirm encrypted-receipt commitment"]
    C --> D["Attempt authorised HTTP response"]
    D -->|"Completed eligible Research write"| S["Gateway settlement"]
```

The source implements this sequence. Before response transmission, a failed final consent check or unconfirmed anchor prevents release. The query service closes its temporary dataset. A response attempt and its delivery status are recorded separately from the receipt commitment. Phase 5 observed nominal completion in both release paths. Exact first-byte ordering, held and rejected anchors, and interruption after transmission starts still require the targeted observations in Section 21. [Release pipeline][pipeline] · [HTTP boundary][release-api] · [Runtime integration findings][runtime-findings]

## 9. Blockchain justification and trust model

The registry, consent manager and settlement contract give participants a common record of version commitments, permission changes and eligible payment events. This can reduce reliance on mutable application database history if independent parties share the ledger and its governance. Anvil makes caller and time-boundary tests repeatable, while the development node operator retains control over local state. A signed append-only database would be a simpler alternative under a single trusted operator. [Blockchain justification](../blockchain-justification.md) · [Contract interface](../contract-interface.md)

The chain carries opaque identifiers and commitments and the addresses, purpose codes, state and timing needed for contract checks. Clinical data, raw CIDs, record decryption keys, version lists and private receipt details stay off-chain. The gateway and its key service are trusted with authorised plaintext processing, and the recipient controls copies after release. A matching digest establishes agreement with the committed bytes. A confirmed release event records a gateway release attempt, and does not establish medical accuracy, successful receipt by a person or later use. [Contract privacy invariants](../contract-interface.md#2-privacy-invariants-on-chain-vs-off-chain) · [Trust assessment](../blockchain-justification.md#7-security-properties-and-trust-assumptions)

## 10. Semantic data model and FHIR-to-RDF processing

The input is a synthetic FHIR R4 `Bundle` with one `Patient` and supported `Condition`, `MedicationStatement`, `AllergyIntolerance` and `Observation` entries. Project rules R01–R13 constrain resource types, patient references, dates, statuses and recorded values. The mapping creates a version graph with source linkage and typed values, including `xsd:decimal` observation quantities. The project uses a small versioned catalogue with explicitly labelled local concepts and selected ATC medication codes. The mapping and SHACL profiles define the supported subset. Full FHIR conformance and broader terminology coverage require separate validation. [FHIR R4 RDF][fhir] · [SHACL][shacl] · [Mapping](../../semantic/mappings/fhir-to-rdf.md) · [Ontology](../../semantic/ontology/careconsent.ttl) · [Shapes](../../semantic/shapes/careconsent-shapes.ttl)

The Java importer validates FHIR input, enforces wallet-to-patient binding, maps supported resources to source-linked RDF, and checks the graphs against Jena SHACL before writing encrypted versions. The stored payload includes the FHIR resource, RDF Turtle and mapping provenance. Phase 5 registered and recovered the full 1,000-version corpus. Java component evidence includes exact malformed rule and field matches and sampled RDF correspondence. Complete Java RDF, source and version reconciliation and the live no-write record for all malformed fixtures remain under O1. [Python reference](../../semantic/tools/semref.py) · [Java importer][importer] · [Java mapper tests][rdf-tests] · [Objective evaluation][objectives]

## 11. Encrypted storage, key management and record integrity

The storage pipeline creates a fresh data-encryption key and nonce for each AES-256-GCM envelope and authenticates the version identifier as associated data. The key service wraps the data key under a key-encryption key (KEK). The protected manifest binds the version, owner and SHA-256 digest to a sealed object reference and wrapped key. Both private Kubo nodes pin the encrypted envelope. The Patient wallet registers the opaque version identifier, digest and any predecessor reference. On anchored retrieval the gateway checks the retrieved envelope against the manifest and confirmed registry digest and owner before unwrapping and authenticated decryption. [Storage implementation](../../backend/src/main/java/com/careconsent/gateway/storage/StoragePipeline.java) · [Key service](../../backend/src/main/java/com/careconsent/gateway/keys/KeyService.java) · [Registry](../../contracts/src/RecordRegistry.sol)

The owner-scoped records service exposes pending registration and confirmed version state. A pending registration can resume from the existing encrypted version. Phase 5 recorded 1,000 successful authenticated readbacks and observed a correction create V2 while preserving V1's commitment. The old V1 grant returned V1 under its original scope, and a separately confirmed V2 grant returned the correction. The Clinical query API consumes the whole grant scope. Explicit requested-version denial belongs at the prescribed guard or release boundary. The bulk freshness and repeat-input checks apply to their own lane. Direct freshness observations on the manual V1/V2 pair and a persisted-KEK restart without a process override remain due. [Records service][records] · [Manual versioning][versioning] · [Storage counters][storage-data]

## 12. Patient consent and clinical access control

The gateway authenticates development wallets with short-lived, single-use signed challenges bound to the expected origin, chain and request context. The verified signer maps to a configured role and receives an expiring, role-bound session. The browser keeps its bearer token in memory and responds to disconnects, account permission loss, chain changes and session expiry. Normal wallet and session operation has live evidence. Delayed verification across account or chain changes still needs paired browser and server observations. [Challenge service][auth] · [Browser wallet state](../../frontend/src/wallet/useWallet.ts) · [Integration findings][runtime-findings]

A Treatment grant identifies the Patient, recipient, purpose, expiry and immutable version commitment. The Patient approves the final scope and the gateway links the confirmed grant to the request. The protected scope manifest contains the canonical list. The commitment is Keccak-256 of the ABI-encoded Patient address and ordered version identifiers. The role-restricted HTTP endpoint passes the authenticated caller to the release pipeline. At a confirmed chain snapshot, the guard checks that the caller is the grantee and verifies purpose, patient, revocation and `now < expiresAt`. It recomputes the full-list commitment before requested membership checks and verifies registry ownership, digest and retirement status. A rejection at this stage occurs before key unwrap or plaintext retrieval. [ConsentManager](../../contracts/src/ConsentManager.sol) · [Scope manifest][scopes] · [Consent guard][guard] · [Request and link service][access-service]

In the internal walkthrough the Patient confirmed a 30-day Treatment grant over three registered versions. After confirmed revocation, an authenticated replay received HTTP 403, with zero clinical rows and no additional release. Reduced scope, held linking and the exact C15a/C15b/C20 transitions still need evidence at their prescribed levels. [Manual Treatment][manual] · [Revocation replay][manual-revoke] · [Case records][acceptance-report]

## 13. Clinical queries and audit receipts

The Clinical API accepts a predefined template and bound parameters under a Treatment grant. T1 covers recorded antibiotic use, T2 active conditions, T3 active allergies, T4 symptom observations and T5 exercise observations. The service verifies and decrypts the permitted versions, builds a fresh Jena dataset containing those versions and the terminology catalogue, binds the patient and applicable dates, and returns only the template projection with source provenance. The dataset closes on success or failure. The interface accepts predefined query identifiers and excludes arbitrary SPARQL, updates and federation. [Query service][query-service] · [Template specifications](../../semantic/queries/README.md) · [SPARQL 1.1][sparql] · [Clinical API][release-api]

The clinical evaluation interval and the consent chain clock serve different purposes. For windowed templates, the API accepts `windowEnd` and derives a one-year start. QF04, QF09 and QF10 use shorter canonical windows supported in controlled Jena evaluation. The manual T1 run used [12 December 2025, 12 December 2026), compared with the canonical QF02 interval [1 December 2025, 1 December 2026). It returned the expected pair `P01/ms05`, then `P01/ms04`, in that order. The non-antibiotic `P01/ms01` was in the grant scope and excluded from the result. Section 20 distinguishes exact fixture comparisons from measured responses at different windows. [Fixture oracles](../acceptance-test-fixtures.md#8-clinical-query-fixtures) · [Manual workflow][manual] · [Performance limits][performance]

The gateway rechecks consent on a fresh snapshot, encrypts the private receipt and confirms its SHA-256 commitment through `ConsentManager.recordRelease` before attempting the response. The Patient's authenticated history exposes receipt details and the exact encrypted bytes for verification. The browser decodes and hashes those bytes and compares the digest with the confirmed commitment. Delivery status is tracked separately. Phase 5 reported a Verified Treatment history entry and exact-byte matches for selected V1/V2 releases. The full successful-attempt receipt denominator and first-byte sequence remain open. [Receipt service][receipt-service] · [Browser verifier](../../frontend/src/chain/receipts.ts) · [Receipt evidence][objectives]

## 14. Research sharing and test-credit settlement

The Research workflow funds a one-patient request with fixed study purpose, versions, permitted fields, expiry and fee. The Patient reviews these terms and confirms a separate Research grant. The gateway checks the funded request, active grant, matching scope and terms, then projects only approved fields. Treatment consent cannot authorise this export. The gateway rechecks permission and confirms an encrypted receipt anchor before attempting the response. The current implementation attempts settlement after a completed response write, withholding it on the recorded failed-write path. The contract checks eligibility and prevents reuse of a settled request or release. This source behaviour and the nominal result leave actual interrupted-export eligibility and recovery open. [Research terms service][access-service] · [Projection][research-projection] · [Release and settlement implementation][pipeline] · [ResearchSettlement](../../contracts/src/ResearchSettlement.sol)

In Phase 5 the operator recorded one Research request for a synthetic version, separate Patient approval and a display limited to `medicationCodeableConcept` and `effectivePeriod` plus required version/type metadata. One settlement event at block **35** transferred **10 valueless test credits**. Researcher available balance changed from 1,000 to 990, Patient balance from zero to 10, and escrow ended at zero. A direct duplicate export returned HTTP 403 with zero additional release, payment or settlement. The nominal observation and the separate projection controls support parts of the canonical R01–R10 suite. The post-settlement UI discrepancy is retained in Section 21. [Manual Research workflow][manual-research] · [Research case definitions](../test-cases.md#research-and-settlement)

## 15. Frontend and user workflows

The React interface has a labelled synthetic preview and separate Patient, Clinician and Researcher workspaces. Connected Patient workflows cover sign-in, import, field feedback, pending registration, correction, Treatment and Research decisions, revocation and history. Clinicians can request a defined scope, check its status and submit the predefined queries. Researchers can fund and review a request and run an approved export. The interface represents empty, denied, unavailable and integrity-failure outcomes. Browser-shim suites exercised selected controlled responses as well as live gateway flows. The internal Chrome/MetaMask session demonstrated the nominal workflows. Responsive and accessibility observations remain technical evidence. Representative-user comprehension and the affected Research dashboard observations are still due. [Clinician query screen][clinician-ui] · [Research export screen][research-ui] · [Frontend runtime lanes][runtime-browser] · [Stakeholder kit][stakeholder]

## 16. Security, privacy and ethical considerations

The design applies purpose limitation, immutable version scope, permitted-field projection, application-layer encryption and fail-closed release checks. The Phase 5 backend marker scan recorded zero forbidden matches across 78 measured cells spanning chain, storage, logs and API surfaces, with two protected database exclusions. Browser storage and rendering and concurrent end-to-end patient isolation remain to be measured. Ledger metadata can still expose relationships and timing. The gateway, key custodian, development-chain operator and authorised recipients remain trust boundaries. A private swarm narrows exposure and leaves availability, backup and copies beyond the gateway as operational limitations. [Trust assumptions](../requirements.md#5-system-constraints-and-trust-assumptions) · [Marker matrix][privacy-data] · [Ethics and privacy assessment](../ethics-and-privacy.md)

A signed technical grant is evidence of a prototype permission. Legal validity, professional credential assurance, institutional approval and compliance in a real deployment require their own assessment. The existing assessment discusses GDPR and Turkish KVKK considerations, metadata persistence, revocation and research participation. Valueless local credits allow the settlement mechanism to be tested while financial incentives, equity and voluntariness in real research remain unanswered. [Privacy risks and real-data conditions](../ethics-and-privacy.md#12-conditions-for-any-future-real-data-deployment)

## 17. Testing methodology and synthetic evaluation dataset

The evaluation progresses from reference and fixture verification (Mode A), through component runs (Mode B), to an isolated integrated Clinical and Research walkthrough with negative controls (Mode C). The execution record identifies source and fixture revisions, real or controlled dependencies, roles, environment, expected and observed outcomes, and sanitised evidence. The approved catalogue has **29 parent acceptance cases across 13 categories**. Its **27 consent matrix rows** and **10 settlement parent scenarios** belong to their applicable acceptance cases. C08 retains omitted and unknown grant alternatives. C15a/C15b distinguish the final consent check and anchor execution at expiry. R04a/R04b separate request and Research-grant expiry. R09a/R09b separate retry of the original pair and reuse of its release identifier. These variants preserve the approved denominators. [Acceptance strategy](../acceptance-test-plan.md) · [Case catalogue](../test-cases.md) · [Demo runbook](../demo-script.md)

The permanent Design 1.1 corpus has 52 files, comprising 50 synthetic bundles and two manifests. It contains 1,000 clinical resources and 1,050 total FHIR entries, with 250 resources of each supported clinical type. P01–P03 are smoke inputs. Prescribed tests include N01–N20 malformed imports, ST-X01–ST-X20 storage faults, QF01–QF10 labelled query fixtures and a 100-request ordered benchmark. The benchmark measures full HTTP body completion on a monotonic client clock. Import, registration, grant setup and the five warm-ups are outside the measured sample. Failures and timeouts remain visible. [Fixture specification](../acceptance-test-fixtures.md) · [Dataset manifest](../../acceptance/fixtures/manifest.json) · [Storage fault manifest](../../acceptance/fixtures/storage-negative-manifest.json) · [Benchmark method][performance]

## 18. Current verification evidence and implementation readiness

<a id="181-revision-snapshot-on-7-december-2026"></a>

### 18.1 Current and historical revision provenance

| Role | Revision and evidence boundary |
| --- | --- |
| Proposed application baseline | `be1d0389e9c68643072ed7f0c23369ad5304e01b`. Source for the integrated architecture. Team nomination remains pending. |
| Phase 5 execution | `fc930c58fb96025db3e3bab7cf445e0034b2c21d` on 12 December 2026, Europe/Istanbul. Git records five documentation-only changes from the application baseline. |
| Report preparation | `94d0b741f6f3c6153bd71ed9b10ba309978ce453` on `docs/final-acceptance-validation`, the 13 December documentation base. |
| Earlier implementation and execution | The 7 December review used main `5d81803` and inspected the then-unmerged gateway `6a72949`. PR #16 cross-branch checks used frontend `aadb6d2` and gateway `c9938a0`. The 7 December backend run at `b24a5a9` and the Phase 4 smoke on `be78646` retain their separate attributions. |

[Nomination and pins][nomination] · [Phase 5 provenance][runtime] · [Phase 4 smoke][smoke] · [Historical main][main] · [Historical gateway][gateway] · [PR #16][pr16]

<a id="182-team-reported-component-results"></a>

### 18.2 Phase 5 execution lanes

The integrated backend artifacts record Windows 10 amd64, four logical processors, a 2,036 MiB maximum JVM heap, Eclipse Adoptium Java 21.0.13.1, Anvil 1.10.0 on chain 31337 and Kubo 0.43.1. That isolated harness used real HTTP, private Kubo and Anvil, temporary H2/KEK, server-side test sessions and selected observations or fault seams. The internal Chrome/MetaMask walkthrough ran on a separate manual stack. [Environment and isolation][runtime-environment]

| Lane | Selected successes | Evidence scope |
| --- | ---: | --- |
| Python semantics | **69** | 39 reference and 30 unit checks. The A1 result is included once. Fixture and reference evidence has its own execution level. |
| Foundry | **76** | Operator-reported contract checks including controlled callers and time. |
| Default Maven Java/Jena and MockMvc | **431** | Unit and component suites, including controlled chain, release or storage dependencies. |
| Real private IPFS and real Anvil | **15** | Six private-Kubo checks and nine Anvil checks. The IPFS pipeline uses a registry double. The Anvil pipeline uses fake Kubo. |
| Integrated backend acceptance | **5** | Live HTTP, Anvil and private Kubo with the documented seams. Six retained backend artifacts provide measurements. |
| Frontend logic and chain persistence | **135** | 121 Node checks with stubs and 14 separate real Anvil persistence checks. |
| Synthetic browser E2E | **278** | Headless browser with a wallet shim, synthetic mode and isolated Anvil. |
| Live browser-shim suites | **230** | 62 gateway, 82 flows, 58 receipts, 8 outage, 8 anchor and 12 field checks. Includes controlled variants. The reported anchor 8/8 process exit is unresolved. |
| Supplemental manual-environment API and chain assertions | **28** | The operator reported five revoked-replay, ten duplicate Research export and 13 version-integrity checks as read-only checks. The Chrome/MetaMask walkthrough itself provides separate observations. |
| **Total** | **1,267** | Overlapping selected technical checks across the above lanes. Formal acceptance is recorded by distinct parent case. |

The **57** Surefire XML reports corroborate **451** Maven tests with zero failures, errors or skips in the retained set. The published package includes separately hashed sanitised derivatives of the six retained backend artifacts and the Surefire summary. Foundry, browser and manual observations without complete original transcripts retain their operator attribution. [Backend suites][runtime-backend] · [Frontend suites][runtime-browser] · [Published evidence][phase5] · [Surefire summary][surefire]

### 18.3 Source-inspected gateway scenarios

The pinned source implements release and receipt handling. Test source identifies what can be observed at the controlled guard, Jena, MockMvc, Anvil and browser boundaries. For example, guard tests exercise expiry and membership while controlled HTTP checks final consent, anchoring and response order. The manually confirmed revoke/replay and Verified history provide separate live observations. Exact first-byte timing, interruption after transmission begins and concurrent browser isolation remain unmeasured at the required level. Earlier frontend discrepancies, including 262/262 versus 245/262 and 101/116 versus 116/116, stay attributable to their own executions. [Release implementation][pipeline] · [Phase 5 integration findings][runtime-findings] · [Historical RTM evidence](../requirements-traceability-matrix.md#evidence-and-status)

### 18.4 Independently reproduced portable Mode A

A separate 7 December replay checked Python reference results, all 52 fixture files, the corpus audit, generator negative controls, the RTM and seven published file comparisons. Issue #8 documents earlier pinned evidence. During Phase 5, A4 remained partial because Windows blocked actual symbolic-link creation with WinError 1314. A5 first exited **1** at `8434468` on a stale heading. The corrected run at `fc930c5` exited **0**, reporting 47 requirements, 29 cases, 221 bidirectional links and 685 relationships. A6's seven comparisons were corroborated. These portable runs verify reference and fixture integrity. The independent integrated Mode C run remains pending. [7 December Mode A record][historical-modea] · [Phase 5 portable record][portable] · [Issue #8](../evidence/issue-8/README.md)

## 19. Story delivery assessment

All 12 approved stories are provisionally **partial**, including S6 and S7, which were classified as undelivered in the 7 December snapshot. Formal delivery remains **Pending** for every story. The approved rubric requires at least **60%** delivered, or **8 of 12** (66.67%) with review and evidence. The delivery tally awaits those dispositions. [Story and DoD assessment][stories] · [Original stories and DoD][proposal] · [Course rubric][rubric]

| Story | Phase 5 support | Principal remaining evidence |
| --- | --- | --- |
| S1 Import structured records | Live corpus import and registration and 20 exact Java negative matches. | Full RDF/source/version correspondence and live no-write ledger. |
| S2 Store encrypted records | 1,000 anchored readbacks and 20 fault plus three registry controls. | Candidate retests, manifest/key authorisation and linked privacy checks. |
| S3 Grant scoped Treatment access | Confirmed three-version grant and selected reduced-scope evidence. | Attributable grant-linking and direct-denial variants. |
| S4 Revoke future access | Confirmed revoke, denied replay and retained history. | Real C20 prepared-content discard and representative UI review. |
| S5 Show request and grant status | Manual pending and confirmed states plus browser-shim status controls. | Candidate chain/API and metadata correlation, with delayed wallet checks. |
| S6 Query recorded antibiotic use | Ordered manual T1 output, anchor and controlled fixture results. | Exact live window/provenance joins and canonical QF04 comparison at its prescribed level. |
| S7 Query other clinical history | Four templates in reported live flows and exact Jena support. | Canonical window decisions, isolated projection, cleanup and result classes. |
| S8 Inspect and verify release receipts | Verified Activity and selected exact encrypted-byte matches. | Complete successful-attempt joins, actual post-start interruption and comprehension. |
| S9 Request a scoped Research export | Funded request, separate approval and nominal two-field export. | Funded refusal/refund, changed terms and candidate planted-marker controls. |
| S10 Settle approved Research once | One payment and duplicate-export refusal without further payment. | Canonical R01–R10, interrupted-release recovery and dashboard retest. |
| S11 Create a corrected version | Manual V1/V2 and two distinct grant scopes. | Same-pair freshness and prescribed explicit V2 membership denial. |
| S12 Fail closed and retry safely | Real outage/recovery and selected controlled refusal/integrity checks. | First-byte, key and anchor-timeout, retry identity and interruption evidence. |

The assessment records **72 Definition of Done intersections**. Its evidence classifications are **3 Supported**, **66 Partial**, **1 Not measured**, **1 Observed failure**, and **1 Applicability requires review**. All await formal disposition. The acceptance roster remains **5 Historical evidence verified, 19 Partially verified, 2 Additional execution required and 3 Blocked** across 29 parent cases. All candidate verdicts remain **Pending**. [DoD totals][dod] · [Consolidated case records][acceptance-report]

## 20. Objective results and evaluation framework

The baseline, method and target columns retain the approved proposal measurements. The observations describe the execution levels recorded in Phase 5 and the scope inventory. Formal decisions remain **Open** for all six objectives. [Structured proposal][proposal] · [Acceptance targets](../acceptance-test-plan.md#7-acceptance-targets-o1o6) · [Measurement and review record][objectives]

| Objective and direction | Original measurement method | Original proposal baseline | Original target | Observed result and remaining evidence |
| --- | --- | --- | --- | --- |
| O1 Validate and map the planned synthetic evaluation dataset · Counted, increase | Count accepted resources, linked patient profiles, mapped types and rejected negatives. Compare expected IDs before and after mapping. | Zero imported or mapped prototype records. No validation run had been performed. | Map 50 synthetic patient profiles and 1,000 valid clinical resources. Reject all 20 malformed fixtures with a specific reason. | **Open.** 50 synthetic bundles and 1,000 accepted and registered clinical versions, 250 per clinical type. Java component checks match 20/20 exact rule and field pairs. Full Java RDF/source/version provenance and the authenticated live no-write ledger remain incomplete. [Storage evidence][storage-data] · [O1 evaluation][objectives] |
| O2 Verify every accepted encrypted version and reject tampered objects · Derived, increase | Compare SHA-256 of all 1,000 retrieved encrypted envelopes with registry commitments and attempt authenticated decryption. Repeat the 20 altered-envelope or wrong-key checks. Inspect chain and logs for disclosure. | Zero verified prototype versions. Integrity and encryption checks were unimplemented. | Complete 1,000 successful round trips, reject 20/20 storage fault cases, and find zero plaintext clinical fields in the inspected chain and application logs. | **Open.** 1,000/1,000 authenticated round trips, 20/20 prescribed faults and 3/3 supplemental registry controls. Fresh keys and nonces were observed in bulk, and all six repeat-input flags held. The privacy scan found zero forbidden matches in 78 measured cells with two protected database exclusions. The numerical target was observed within scope. Candidate retests, broader privacy checks and review remain due. [Storage][storage-data] · [Faults][fault-data] · [Repeat-input flags][repeat-data] · [Marker matrix][privacy-data] |
| O3 Enforce the complete consent decision matrix · Derived, increase | Execute at least 20 controls across valid grants, wrong recipient or purpose, missing grant, excluded version, expiry, revocation, replay and concurrent revoke-before-release. Inspect responses and key-service calls. | Zero implemented or executed access-control cases. | Every specified denial withholds clinical results and decryption keys. Every specified valid case succeeds when dependencies are available. | **Open.** The 27 approved rows have mixed contract, guard, API and UI support. A confirmed revoke and live replay denial with zero clinical rows were observed. Exact final-check and anchor expiry, prepared-response discard and complete row-specific no-key observations remain due. [Consent ledger][consent-evaluation] |
| O4 Return correct permission-filtered answers and reconcile release receipts · Derived, increase | Compare five templates against ten manually labelled fixtures. Join all successful attempts to event commitments. Time 100 authorised local requests on a documented machine, excluding initial import. | Zero verified query fixtures or reconciled release receipts. Latency was unmeasured. | Match 10/10 exactly, with zero cross-patient or out-of-scope results, 100% receipt reconciliation for successful releases, and local p95 ≤ 3 seconds. | **Open.** 10/10 exact Jena results and 7/7 exact controlled HTTP results. The benchmark recorded 100/100 complete anchored responses, 60 comparable sorted-label matches and 40 non-comparable window observations. Nearest-rank p95 was **503.4992 ms** at rank 95, below **3,000 ms**. Exact live correctness, isolation and the complete receipt join remain open. [Ordered timings][timing-data] · [O4 evaluation][query-evaluation] |
| O5 Settle approved research sharing once per release identifier · Derived, increase | Execute ten settlement cases covering eligible funded export, refusal, expiry, insufficient funds, an untrusted attester and duplicate retries. Reconcile patient balances and settlement events. | Zero approved exports. Zero settlement cases implemented or executed. | Match all ten outcomes. Credit the agreed fee exactly once for an approved eligible release and transfer nothing for denied or unfunded requests. | **Open.** The manual stack recorded one 10-credit payment and one settlement event at block 35. Duplicate export returned HTTP 403 with zero incremental payment. Canonical R01–R10 coverage, recovery and the dashboard synchronization disposition are incomplete. [Manual Research workflow][manual-research] · [Settlement ledger][settlement-evaluation] |
| O6 Deliver a reproducible prototype without crossing the agreed scope boundaries · Counted, hold | Review merged features against A1–A5 and E1–E6. Inspect fixtures, configuration and demo for real records, public deployment, real-money transfers and unplanned integrations. | Zero implementation artefacts reviewed. The project was at proposal stage. | Trace every merged feature to a planned epic, use synthetic acceptance data and require zero excluded integrations or real-money features. The acceptance plan also requires a named second-member reproduction. | **Open.** The proposed scope inventory records 20 feature and tooling entries across five areas, six epics, seven modules, 12 stories and seven reviewed exclusions. Portable verification supports the documented inputs. Candidate scope admission, named independent Mode C and human review remain due. [Scope inventory][nomination] · [Replay kit][replay] |

### 20.1 Workbench Delivery and evidence fields

The Workbench register keeps `storyDelivery`, `objectiveResults`, `testsRun`, `testsPassed`, `testReport`, `release`, `validations` and `lessons` **Pending**. For the final candidate, `testsRun` counts distinct parent cases with completed, reviewed Passed or Failed verdicts at the prescribed level. `testsPassed` counts the Passed subset. The consolidated report already records current evidence and pending verdicts. The authorised final report link, tagged release and transfer require review. The saved structured proposal remains at the Proposal stage. [Workbench export][workbench] · [Pending transfer register][transfer] · [Submission checklist][rubric]

## 21. Known limitations and outstanding integration issues

| Finding and evidence type | Current boundary and remaining work |
| --- | --- |
| Candidate and environment · pending review | Nomination and evidence admission are pending. Tie the effective build, deployments, bytecode/ABI, role bindings and dependencies to the tested candidate. Phase 4's first import failed with a blank KEK setting before a successful configured retest. The Phase 5 restart/readback observation leaves the absence of a process-level KEK override unverified. The extra Kubo directory DAG pin remains of unconfirmed origin. |
| IR-01 · integrated path with unmeasured boundaries | Nominal protected Clinical and Research releases ran. Complete C15a expiry at the final check, C15b expiry at anchor execution and C20 discard after revocation is confirmed between preparation and the final consent check. Capture held/rejected anchors, confirmation and the first protected byte, and real interruption after protected transmission begins. |
| IR-02 · integrated grants with remaining variant checks | The nominal manual request and confirmed link used three registered versions. Complete reduced-scope, wrong or unrequested version, pending/refused/expired and held or failed linking controls at their prescribed levels. Explicit membership checks use the controlled guard or release boundary. |
| IR-03 · exact-byte compatibility with incomplete denominator | The browser verifies encrypted bytes and selected manual release joins matched. Complete H01–H08 and reconcile every successful release in the evaluated scope with the exact encrypted bytes and confirmed event. The live H07 reset happened while anchoring was pending. A true post-start observation is still due. |
| IR-04 and IR-05 · source-inspected risks | Pending registration and a deliberate repeat import cover different paths from a partial multi-version write. Reconcile pending, duplicate and orphan state after that controlled interruption. Reproduce delayed wallet verification during account or chain changes and observe both client rejection and server invalidation before recovery. |
| Query, anchor and retry decisions · pending evidence/oracles | Preserve canonical QF04/QF09/QF10 windows and label actual HTTP intervals. Resolve authorised `NO_MATCH` anchoring, the rejected-anchor 403/503 disposition and live confirmation timeout. Define stable retry identity and Research reconciliation after uncertain anchoring, interrupted transmission or incomplete settlement. |
| Research dashboard · observed defect | After settlement at block 35 the export panel showed Paid. The request view still showed an Export action, history was stale and the page block indicator lagged. Refresh corrected the reported balances and request state. History and page-block recovery were unreported. Capture browser/gateway/chain timing and a linked retest. The defect's cause is unverified. |
| Privacy and dependencies · scoped results | Backend marker results cover the measured surfaces. Browser rendering/persistence and full concurrent cross-patient isolation remain due. Historical full audit findings were six (two moderate, four high) and production-only findings were four (one moderate, three high). Review package/advisory paths and disposition against the candidate lockfile. |
| Reproduction and people · pending | Preserve the A4 symlink limitation and both A5 outcomes. Obtain representative Patient smartphone and laptop, Clinician and Researcher desktop observations, named peer review and an independent clean Mode C replay. |

The five mandatory candidate retests remain **TC-AUTH-002**, **TC-STO-001**, **TC-STO-002**, **TC-CON-003** and **TC-PERF-001**. Review the remaining evidence at its original level and target the missing variants. [Runtime findings][runtime-findings] · [Required retests][retests] · [Closure plan][closure] · [Candidate gates][nomination]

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

The coordination lead maintains the evidence index, candidate and fixture pins, and defect/retest records with the module owners. The owner/deputy assignments above remain as approved. CC-14 and CC-15 now have fillable execution kits. A team member distinct from the primary Phase 5 operator must reproduce the integrated demonstration from a clean pinned setup, record commands, environment and outcomes, and disclose deviations. Mode A and component evidence support the setup. The reviewed independent Mode C outcome remains pending. The proposal's 11 December demo, 18 December acceptance and possible stakeholder walkthroughs, and 22 December 2026 final submission are planning milestones. [Team roster](../../README.md#modules-and-features) · [Proposal plan][proposal] · [Independent replay kit][replay] · [Second-member runbook](../demo-script.md#second-member-reproduction)

## 23. End-user validation plan and lessons learned

The stakeholder kit separates prospective customer contact, participant consent, task prompts, moderator observations and the DEL-07 transfer. It preserves P1–P8 for Patient smartphone and laptop sessions, C1–C5 for Clinician desktop, and R1–R5 for Researcher desktop. It captures comprehension of scope, expiry, revocation, receipts, outcome wording and test credits alongside basic accessibility observations. The activities use synthetic records and permission-based recording. No completed customer contact or representative participant session is recorded in the current evidence. Internal walkthroughs and proxy feedback retain their own classifications. [Stakeholder session kit][stakeholder] · [Validation protocol](../acceptance-test-plan.md#12-usability-and-stakeholder-validation) · [Approved UI cases](../test-cases.md#usability-and-interfaces)

**Preliminary technical lessons.** The first Phase 4 import and subsequent retest showed that effective KEK configuration is part of reproducibility. A restart record must identify which configuration supplied the key to reproduce the readback. The benchmark exposed how an API-derived window can make 40 responses unsuitable for exact fixture comparisons even when all 100 responses contribute valid timing measurements. Receipt tests showed the value of fixing the hashed byte representation across gateway and browser. The dashboard observation showed that a confirmed payment and a coherent request/history display require distinct assertions. These lessons come from engineering observations. The final Workbench entry remains pending review and actual participant evidence. [Phase 4 smoke][smoke] · [Benchmark evidence][performance] · [Receipt and UI findings][runtime-findings]

## 24. Conclusion and future work

CareConsent integrates a FHIR R4 and RDF/OWL pipeline, encrypted private IPFS storage, local Anvil commitments and consent, role-specific browser workflows, Jena queries and separately authorised Research settlement. Within the isolated evaluation, the strongest measurements were 1,000 authenticated readbacks, all 20 prescribed storage-fault outcomes, and 100 anchored requests with a 503.4992 ms p95. The internal walkthrough adds confirmed revoke/replay, one Research payment and version-correction evidence. The prototype uses synthetic records and valueless development credits on private infrastructure.

Formal acceptance depends on candidate nomination, build and deployment attribution, targeted timing, receipt, privacy and settlement evidence, and the named human reviews. Representative validation and an independent Mode C replay remain pending. The consolidated acceptance report and sanitised artifacts preserve the observed results and their scope for that work. [Evidence package][phase5] · [Consolidated acceptance report][acceptance-report] · [Closure plan][closure]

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
| Acceptance and fixtures | [Acceptance test plan](../acceptance-test-plan.md) · [Detailed cases](../test-cases.md) · [Fixture specification](../acceptance-test-fixtures.md) · [Demo script](../demo-script.md) · [Issue #8 evidence](../evidence/issue-8/README.md) |
| Current execution and review | [Phase 4 smoke][smoke] · [Phase 5 runtime report][runtime] · [Candidate nomination][nomination] · [Consolidated acceptance report][acceptance-report] · [Objective evaluation][objectives] · [Story and DoD assessment][stories] · [Closure plan][closure] |
| Published Phase 5 artifacts | [Session index][phase5] · [Storage counters][storage-data] · [Fault outcomes][fault-data] · [Repeat-input flags][repeat-data] · [Privacy matrix][privacy-data] · [Ordered timings][timing-data] · [Surefire summary][surefire] |
| Validation and reproduction materials | [Stakeholder session kit][stakeholder] · [Independent replay kit][replay] · [Submission rubric and checklist][rubric] |
| Historical component evidence | [Contract tests](../contracts-test-report.md) · [Frontend status history](../../frontend/docs/requirements-status.md) · [PR #16][pr16] · [Historical gateway source][gateway] |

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
[auth]: ../../backend/src/main/java/com/careconsent/gateway/auth/ChallengeService.java
[importer]: ../../backend/src/main/java/com/careconsent/gateway/semantic/HealthRecordImporter.java
[records]: ../../backend/src/main/java/com/careconsent/gateway/records/RecordsService.java
[scopes]: ../../backend/src/main/java/com/careconsent/gateway/access/ScopeManifest.java
[guard]: ../../backend/src/main/java/com/careconsent/gateway/access/ConsentGuard.java
[access-service]: ../../backend/src/main/java/com/careconsent/gateway/access/AccessRequestService.java
[rdf-tests]: ../../backend/src/test/java/com/careconsent/gateway/semantic/FhirRdfMapperTest.java
[query-service]: ../../backend/src/main/java/com/careconsent/gateway/semantic/QueryService.java
[pipeline]: ../../backend/src/main/java/com/careconsent/gateway/release/ReleasePipeline.java
[release-api]: ../../backend/src/main/java/com/careconsent/gateway/release/ReleaseController.java
[receipt-service]: ../../backend/src/main/java/com/careconsent/gateway/release/ReceiptService.java
[research-projection]: ../../backend/src/main/java/com/careconsent/gateway/release/ResearchProjection.java
[clinician-ui]: ../../frontend/src/pages/clinician/Queries.tsx
[research-ui]: ../../frontend/src/components/ResearchExport.tsx
[smoke]: environment-setup-and-smoke-test-report.md
[runtime]: runtime-validation-report.md
[runtime-environment]: runtime-validation-report.md#3-environment-and-isolation
[runtime-backend]: runtime-validation-report.md#5-semantic-contract-and-backend-validation
[runtime-browser]: runtime-validation-report.md#6-frontend-automated-regression-and-count-reconciliation
[runtime-findings]: runtime-validation-report.md#12-defects-limitations-and-open-risks
[manual]: runtime-validation-report.md#7-manual-clinical-workflow
[manual-revoke]: runtime-validation-report.md#8-revocation-and-direct-api-denial
[manual-research]: runtime-validation-report.md#9-research-export-and-settlement
[versioning]: runtime-validation-report.md#10-record-versioning-and-integrity
[performance]: runtime-validation-report.md#11-performance-and-privacy-evidence
[portable]: runtime-validation-report.md#4-portable-verification
[historical-modea]: integration-readiness-assessment.md#independently-reproduced-mode-a-on-7-december
[nomination]: candidate-nomination-record.md
[retests]: candidate-nomination-record.md#required-candidate-retests
[acceptance-report]: consolidated-acceptance-report.md
[transfer]: consolidated-acceptance-report.md#10-workbench-delivery-register
[objectives]: objective-evaluation-record.md#8-phase-61-evidence-assessment--12-december-2026
[consent-evaluation]: objective-evaluation-record.md#o3--enforce-the-complete-consent-decision-matrix
[query-evaluation]: objective-evaluation-record.md#o4--return-correct-permission-filtered-answers-and-reconcile-release-receipts
[settlement-evaluation]: objective-evaluation-record.md#o5--settle-approved-research-sharing-once-per-release-identifier
[stories]: story-delivery-assessment.md#9-phase-62-story-delivery-assessment--12-december-2026
[dod]: story-delivery-assessment.md#dod-overview-matrix
[closure]: acceptance-closure-plan.md
[stakeholder]: stakeholder-session-kit.md
[replay]: independent-replay-kit.md
[rubric]: final-submission-checklist.md#1-course-rubric-provenance
[phase5]: ../evidence/acceptance/be1d038/20261212-phase5-enes-01/README.md
[storage-data]: ../evidence/acceptance/be1d038/20261212-phase5-enes-01/tc-sto-001-01-summary.json
[fault-data]: ../evidence/acceptance/be1d038/20261212-phase5-enes-01/tc-sto-002-01-fault-results.json
[repeat-data]: ../evidence/acceptance/be1d038/20261212-phase5-enes-01/tc-sto-001-repeat-pair-01-comparisons.json
[privacy-data]: ../evidence/acceptance/be1d038/20261212-phase5-enes-01/tc-sec-001-01-marker-matrix.json
[timing-data]: ../evidence/acceptance/be1d038/20261212-phase5-enes-01/tc-perf-001-01-timings.json
[surefire]: ../evidence/acceptance/be1d038/20261212-phase5-enes-01/maven-surefire-01-summary.json
