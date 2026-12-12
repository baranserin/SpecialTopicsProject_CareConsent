# CareConsent final presentation draft

**Evidence snapshot · 13 December 2026, Europe/Istanbul.** Proposed 20-slide content for SEN0401 Special Topics: Blockchain, 2026–2027 Fall. Coordinator Enes Malik Çolak. Presenter assignments, duration, candidate approval and rehearsal outcome remain **Pending**.

**Revision provenance.** Documentation base `884387d209b37b195f6f2de3aae41e3a91f244f5` · proposed application baseline `be1d0389e9c68643072ed7f0c23369ad5304e01b` · actual Phase 5 execution `fc930c58fb96025db3e3bab7cf445e0034b2c21d`. Phase 5 results retain their recorded scope. Team nomination and formal evidence admission are **Pending**. [Structured proposal][proposal] · [Repository overview](../../README.md) · [Final report][report] · [Nomination and pins][nomination]

## 01. CareConsent — Title and Team

**Main message.** CareConsent gives patients control over how selected synthetic health records are shared through the prototype.

- Patient-Controlled Health Data and Auditable Sharing
- SEN0401 Special Topics: Blockchain · 2026–2027 Fall
- Bahattin Baran Serin, Elif Naz Akdora, Ayset Mammadova, Enes Malik Çolak and Hasan Samet Yurtbilir
- Evidence snapshot · 13 December 2026

**Visual.** Simple title composition showing a Patient, selected record versions and a recipient.

**Speaker notes.** We built a local prototype to explore what patients can control at the point when an application shares a record. I’ll show what worked in the development environment and which checks still need a nominated candidate and human review.

**Proposed speaker.** Enes.

**Finalise.** Confirm the presenter order and carry forward the reviewed evidence date.

**Evidence.** [Proposal][proposal] · [Team and responsibilities](../../README.md#team-and-responsibilities) · [Final report][report]

## 02. Problem Definition

**Main message.** Fragmented records make it harder to answer a clinical question and control what is shared.

- Chronic-care history can span providers and encounters
- Records vary in format, terminology and dates
- A sharing decision needs a recipient, purpose, version scope and expiry

**Visual.** Three synthetic record cards converging on one Patient sharing decision.

**Speaker notes.** Imagine a clinician checking recorded antibiotic use before an appointment. They need the dates and the source of each result, while the patient needs to know which versions the clinician can access. A forwarded copy can persist after access through the application ends. The scenario comes from the proposal. Local user needs still require representative validation.

**Proposed speaker.** Enes.

**Finalise.** Add stakeholder context only after an attributable session or actual customer contact.

**Evidence.** [Problem and mission][proposal] · [Stakeholder plan][stakeholders] · [Stakeholder session kit][session-kit]

## 03. Project Mission and Scope

**Main message.** The project tests patient-directed sharing and auditable release in a bounded local prototype.

- A1 · Health data and semantic model
- A2 · Encrypted storage and integrity
- A3 · Consent and access enforcement
- A4 · Clinical queries and patient audit
- A5 · Research sharing and evaluation

**Visual.** Five scope bands with a caption for synthetic records, local Anvil, private Kubo and valueless test credits.

**Speaker notes.** Our semester scope is synthetic records on private development infrastructure. The proposal excludes live hospital, e-Nabız, insurer and wearable integrations, real records and trials, deployment for medical decisions, diagnosis, treatment and automated allergy or drug-interaction advice. It also excludes public-chain production deployment, real money or a marketplace, guaranteed deletion or recall, free-text questions or unrestricted SPARQL, a separate athlete app, production wallet recovery and a complete SNOMED CT distribution.

**Proposed speaker.** Enes.

**Finalise.** Review the candidate scope inventory and its exclusion decisions.

**Evidence.** [Approved scope][proposal] · [System requirements](../requirements.md) · [Candidate scope inventory][nomination]

## 04. Related Work

**Main message.** Prior work motivates separating consent history, clinical storage and the checks that govern release.

- MedRec (2016) · permissions alongside provider-held records
- FHIRChain (2018) · FHIR exchange with encrypted references
- ConsentChain (2021) · dynamic consent for genomic sharing
- Phuyal et al. (2026) · limited evidence of off-chain withdrawal enforcement

**Visual.** Four-row comparison with columns for consent and data location or enforcement.

**Speaker notes.** These projects shaped where we drew the system boundaries. Phuyal and colleagues reviewed 55 studies and reported limited evidence of withdrawal enforcement outside the ledger. In CareConsent we therefore observe the revocation transaction and the subsequent gateway decision separately. Phase 5 exercised a confirmed revoke and denied replay. The exact in-flight revocation case is still open.

**Proposed speaker.** Enes.

**Finalise.** Keep the literature citations on the presentation visual.

**Evidence.** [MedRec](https://ieeexplore.ieee.org/document/7573685) · [MedRec conference paper PDF](https://sites.pitt.edu/~babay/courses/cs3551/papers/MedRec.pdf) · [FHIRChain](https://pubmed.ncbi.nlm.nih.gov/30108685/) · [ConsentChain publisher full text](https://medinform.jmir.org/2021/11/e27816) · [Systematic review](https://medinform.jmir.org/2026/1/e88536) · [Related work](../related-work.md)

## 05. Why Blockchain?

**Main message.** A contract-backed ledger makes signed grants and commitments checkable in the local prototype.

- Contract state records grants, version digests, release anchors and settlement
- A signed central audit database is viable under a trusted operator
- Both designs rely on the gateway to enforce off-chain access
- Local Anvil runs under one development operator

**Visual.** Two-column comparison covering operator trust, signed actions, audit verification and deployment cost.

**Speaker notes.** If one organisation is already trusted, a signed database can provide a simpler operational model. Contracts let us test wallet-signed decisions and shared rules for consent and settlement. They also add confirmation and deployment costs. The team controls the Anvil node and can reset it, so the experiment demonstrates contract behavior under local control. Production decentralisation is outside the experiment.

**Proposed speaker.** Baran with Hasan.

**Finalise.** Align the deployment claim with the admitted candidate and operating environment.

**Evidence.** [Blockchain justification][blockchain] · [Contract interface][interface]

## 06. Users and Use Cases

**Main message.** Three approved personas use different workflows within one permission boundary.

- Patient · import, correct, approve or revoke, and inspect history
- Clinician · request selected versions and ask a bounded clinical question
- Researcher · request a field-limited export under separate consent
- Development wallet roles identify prototype sessions

**Visual.** Three role swimlanes with UC-02, UC-05/06, UC-08, UC-10 and UC-11–13 labels.

**Speaker notes.** UP-01 represents an adult managing a chronic condition. UP-02 is a clinician reviewing recorded history. UP-03 requests selected fields for a stated study. These personas informed the screens and tasks. Development wallet roles support the evaluation, while representative user sessions are still pending.

**Proposed speaker.** Enes.

**Finalise.** Review the planned role and device coverage before sessions begin.

**Evidence.** [Personas](../user-personas.md) · [Use cases][use-cases] · [Traceability](../requirements-traceability-matrix.md) · [Session kit][session-kit]

## 07. System Architecture

**Main message.** The integrated gateway connects wallet-authenticated workflows to protected storage, scoped queries and local contracts.

- React and MetaMask · role APIs and wallet-signed transactions
- Spring Boot · authentication, consent checks and release coordination
- Apache Jena · graph validation and scoped queries
- Protected H2 and key service · manifest, scope and key operations
- Private Kubo ciphertext · local Anvil contract state

**Visual.** Integrated source architecture at `be1d038`. Use the edge labels to distinguish API traffic, wallet-signed actions and gateway chain traffic.

```mermaid
flowchart LR
    B["React and MetaMask"] -->|"Authenticated gateway API calls"| G["Spring Boot gateway"]
    B -->|"Wallet-signed user transactions"| C["Local Anvil and Solidity contracts"]
    G -->|"Confirmed reads, anchor and settlement transactions"| C
    G --> J["Apache Jena"]
    G --> H["Protected H2 manifest and scope state"]
    G --> K["Gateway key service"]
    G -->|"Ciphertext envelopes"| I["Two private Kubo nodes"]
```

**Speaker notes.** There are two paths out of the browser. MetaMask signs user transactions, such as grants and version registration. The browser also sends authenticated API requests to the gateway. The gateway processes authorised plaintext inside its trust boundary, reads confirmed state and submits receipt and settlement transactions with its own signer. Kubo receives encrypted envelopes and H2 holds protected metadata. This is the implemented architecture. The next slides describe the specific flows we observed.

**Proposed speaker.** Baran.

**Finalise.** Label the diagram with the admitted build and deployment when approved.

**Evidence.** [Backend architecture][architecture] · [Integrated architecture][report-architecture] · [Implemented release pipeline][pipeline] · [Candidate gates][nomination]

## 08. Semantic Data Processing

**Main message.** Java and Jena turn supported FHIR data into a validated graph that can answer bounded questions.

- FHIR R4 bundles carry a Patient and four supported clinical types
- Java checks project rules and binds the record owner
- RDF/OWL express relationships and source provenance
- Jena SHACL checks the graph before storage
- Predefined SPARQL runs over allowed versions

**Visual.** Two labelled lanes. Show FHIR → Java validation → RDF/OWL → Jena SHACL → encrypted version, then authorised RDF → temporary Jena dataset → T1–T5. Use a separate Python reference lane.

**Speaker notes.** FHIR provides the exchange format. RDF gives us explicit relationships and OWL supplies the vocabulary. SHACL checks the supported graph. SPARQL answers fixed questions across Condition, MedicationStatement, AllergyIntolerance and Observation data. The Python reference checks the labelled fixtures independently. The Java component evidence includes 20 exact malformed rule and field matches and ten exact Jena query fixtures. The complete live RDF provenance and no-write ledger are still due.

**Proposed speaker.** Ayset.

**Finalise.** Select a sanitised Java/Jena example with its exact fixture and test level.

**Evidence.** [Mapping][mapping] · [Ontology](../../semantic/ontology/careconsent.ttl) · [SHACL](../../semantic/shapes/careconsent-shapes.ttl) · [Query specifications][queries] · [Objective measurements][objectives]

## 09. Encrypted Storage and Record Integrity

**Main message.** The registry commits to exact encrypted bytes while protected data and keys stay off-chain.

- Fresh AES-256-GCM key and nonce per version
- Protected manifest holds wrapped keys and sealed object references
- Two private Kubo nodes hold encrypted envelopes
- Verify SHA-256 and registry owner before key unwrap and decryption
- 1,000/1,000 round trips · V2 preserves V1’s commitment

**Visual.** Draw on-chain and off-chain lanes. Show ciphertext retrieval → digest and owner checks → unwrap and decrypt, with an inset for V1 → V2.

**Speaker notes.** Every observed round trip recovered the accepted payload after checking the manifest and confirmed registry. In the manual correction, V2 registered with a new commitment while V1 remained intact. The existing grant still returned V1. A separate grant returned V2. Bulk tests measured key and nonce freshness. Those checks are separate from the manual V1/V2 pair.

**Proposed speaker.** Baran.

**Finalise.** Capture a sanitised candidate version and digest trace after the required retest.

**Evidence.** [Storage source][storage] · [Private IPFS setup](../backend-ipfs-setup.md) · [Contract interface][interface] · [Published storage summary][storage-data] · [Manual V1/V2 evidence][versioning]

## 10. Smart Contracts

**Main message.** Three Solidity contracts enforce different parts of the local workflow.

- RecordRegistry · owner, version digest and predecessor
- ConsentManager · grants, revocation and release anchors
- ResearchSettlement · escrow, refund and duplicate protection
- 76 Foundry checks reported in the contract harness

**Visual.** Three contract boxes with Patient, Researcher and allowlisted gateway actions labelled.

**Speaker notes.** Patients sign their own registrations, grants and revocations. The Researcher can fund a request. The gateway anchors authorised release attempts and can submit settlement under its allowlisted role. The 76 Foundry checks are operator-reported and cover contract behavior with controlled callers and time. Integrated testing observes the surrounding gateway and response behavior.

**Proposed speaker.** Hasan.

**Finalise.** Pin the candidate ABI and deployed bytecode and link the reviewed caller and time controls.

**Evidence.** [Contract interface][interface] · [Historical contract tests][contracts] · [Phase 5 backend and contracts][runtime-backend]

## 11. Consent and Access Control

**Main message.** The gateway uses confirmed consent and the immutable version list to decide whether a release can proceed.

- Request pending → confirmed grant or refusal
- Grant binds recipient, purpose, scope and expiry
- Eligibility requires confirmed time before expiry
- Observed 30-day Treatment grant, revocation and HTTP 403 replay

**Visual.** Consent lifecycle from Pending to Refused or Active, with separate Revoked and Expired transitions. Label the scope check and final recheck.

**Speaker notes.** The gateway recomputes the commitment over the full version list before any membership check. The Patient approved three versions for Treatment for 30 days. After revocation was confirmed, the same protected query returned HTTP 403, with no clinical rows or extra release. C15a and C15b still need exact expiry evidence at the final check and anchor execution. C20 still needs live evidence that prepared content is discarded when revocation is confirmed before the final check.

**Proposed speaker.** Hasan.

**Finalise.** Record the candidate exact-time, scope and prepared-response controls.

**Evidence.** [Pinned guard source][pinned-guard] · [Earlier guard review][guard] · [Consent use cases][use-cases] · [Manual revocation][revocation] · [Consolidated cases][acceptance]

## 12. Clinical Queries and Audit Receipts

**Main message.** The gateway runs a predefined Clinical query and confirms the encrypted receipt anchor before sending protected results.

- T1–T5 cover antibiotics, conditions, allergies, symptoms and exercise
- Temporary Jena dataset uses only authorised versions
- Manual T1 · Azithromycin, then Nitrofurantoin
- Final consent → confirmed receipt anchor → response attempt

**Visual.** Sequence diagram with Clinician, Gateway/Jena, Anvil and Patient Activity. Place dataset cleanup before the final release boundary and show the receipt verification path.

**Speaker notes.** The manual run produced the QF02 pair in order at [12 December 2025, 12 December 2026). Canonical QF02 uses [1 December 2025, 1 December 2026). Patient Activity showed Verified history and selected V1/V2 releases had matching hashes over the exact encrypted receipt bytes. The implemented path rechecks consent, confirms the anchor, then attempts the response. Live first-protected-byte timing and interruption after transmission starts remain unmeasured. The anchor records an attempt. Delivery and human viewing remain unverified.

**Proposed speaker.** Ayset with Baran for the receipt boundary.

**Finalise.** Use attributable screenshots and record full exact-byte receipt reconciliation and live transport timing separately.

**Evidence.** [Query templates][queries] · [Clinical demo][clinical-demo] · [Manual T1 and history][manual-clinical] · [Browser receipt verifier][receipt-source] · [Phase 5 receipt limits][runtime-findings]

## 13. Research Sharing and Settlement

**Main message.** A separate Research grant authorises a limited export and a single eligible test-credit settlement.

- Fund one Patient’s request with fixed study terms
- Patient confirms separate Research consent
- Gateway exports only approved fields after confirmed anchoring
- Observed one 10-credit settlement event · duplicate export returned 403
- All credits are valueless development units

**Visual.** Funding → separate approval → two-field export → eligible settlement. Add refusal/refund as a separate branch and show the duplicate attempt alongside the unchanged balance.

**Speaker notes.** Funding reserves credits. Research approval supplies the permission for the export. The nominal request allowed medicationCodeableConcept and effectivePeriod. The gateway attempts eligible settlement after a completed response write. Phase 5 recorded one payment of 10 credits at block 35, with no additional payment on duplicate export. Contract checks reject reuse of the request or release. Canonical R01–R10 and recovery after interrupted or uncertain Research delivery are still open.

**Proposed speaker.** Hasan.

**Finalise.** Attach reviewed candidate projection, settlement and retry evidence, and keep unresolved interrupted-recovery decisions visible.

**Evidence.** [Settlement interface][interface] · [Research demo][research-demo] · [Manual export and settlement][manual-research] · [Closure plan][closure]

## 14. Frontend and User Experience

**Main message.** The connected role workspaces show decisions and results, with a remaining Research dashboard synchronization defect.

- Patient · import, register, correct, decide, revoke and inspect history
- Clinician · request access, track status and run scoped queries
- Researcher · fund, check terms, export and inspect settlement
- Labelled preview and authenticated live modes

**Visual.** Three screen placeholders labelled Patient, Clinician and Researcher. Replace them with sanitised screenshots from the admitted candidate, labelled by mode, revision and device.

**Speaker notes.** The internal Chrome/MetaMask walkthrough exercised the connected workflows. After the Research settlement at block 35, the export panel showed Paid while the request and history still looked stale. Refresh corrected reported balances and request status and removed the Export button. History and the page block indicator after refresh were unreported. The cause and candidate retest are pending. Browser checks and this internal walkthrough are technical evidence.

**Proposed speaker.** Elif.

**Finalise.** Collect actual candidate screenshots and the correlated Research dashboard retest.

**Evidence.** [Frontend README](../../frontend/README.md) · [Live setup](../../frontend/docs/live-mode-setup.md) · [Dashboard observation][dashboard] · [Stakeholder plan][stakeholders]

## 15. Security, Privacy and Ethics

**Main message.** Encryption, scoped consent and minimal projection limit exposure at the tested boundaries.

- Clinical envelopes and keys stay off-chain
- Gateway releases only the consent-scoped projection
- Privacy scan · zero forbidden matches in 78 measured cells
- Two protected database exclusions · browser and concurrent coverage open

**Visual.** Trust-boundary diagram marking authorised plaintext in the gateway, ciphertext in Kubo, restricted key access and limited metadata on the ledger.

**Speaker notes.** The backend marker scan covered chain, storage, log and API surfaces. The two excluded database cells correspond to protected manifest fields. Browser rendering and persistence and concurrent patient isolation still require evidence. Wallet roles are development identities, and the ledger still exposes some metadata. The evaluation uses synthetic records and local credits. Clinical and legal validity would require separate assessment.

**Proposed speaker.** Enes with Baran for technical boundaries.

**Finalise.** Record applicable browser marker and concurrent isolation observations, and use consented sanitised usability evidence.

**Evidence.** [Ethics and privacy](../ethics-and-privacy.md) · [Acceptance plan][plan] · [Published privacy matrix][privacy-data]

## 16. Testing Methodology

**Main message.** Each finding is tied to what actually ran and the dependencies that were real in that run.

- Mode A · Python reference, fixtures and evidence integrity
- Mode B · component checks, including real Kubo or Anvil where stated
- Mode C · protected role workflows on the real gateway
- Separate headless wallet-shim and internal Chrome/MetaMask observations
- 29 approved parent acceptance cases

**Visual.** Three-level evidence ladder with separate tags for controlled components, real dependencies, browser shim and manual walkthrough.

**Speaker notes.** Phase 5 includes Python, Foundry and Java/Jena or MockMvc checks, plus opt-in Kubo and Anvil tests. The separate integrated backend suite used real HTTP, private Kubo and Anvil with selected test seams. Synthetic browser E2E and live browser-shim suites differ from the internal Chrome/MetaMask walkthrough. A4 stayed partial because Windows blocked symlink creation (WinError 1314). A5 first exited 1 at 8434468 on a stale heading, then exited 0 in the corrected retest at fc930c5. The portable result leaves independent full Mode C pending.

**Proposed speaker.** Enes.

**Finalise.** Pin candidate fixtures, executors and dependency modes, preserving the failure and retest records.

**Evidence.** [Acceptance plan][plan] · [Case catalogue](../test-cases.md) · [Fixtures](../acceptance-test-fixtures.md) · [7 December Mode A record](integration-readiness-assessment.md#independently-reproduced-mode-a-on-7-december) · [Issue #8 evidence](../evidence/issue-8/README.md) · [Phase 5 portable checks][portable] · [Execution plan][execution]

## 17. Verification Results

**Main message.** Phase 5 measured full-corpus storage and local anchored query latency within the tested scope.

- 1,267 overlapping selected successful technical checks
- 451 Maven tests across 57 retained XML reports
- 1,000/1,000 round trips · 20/20 faults · 3/3 registry controls
- 100/100 completed anchored benchmark responses
- p95 503.4992 ms · threshold 3,000 ms

**Visual.** Use two horizontal bars with a shared zero baseline and a 3,000 ms scale. Keep the exact labels. The sketch rounds bar lengths to 100 ms.

```text
Observed p95  █████                            503.4992 ms
Threshold     ██████████████████████████████  3,000 ms
```

**Speaker notes.** The 1,267 comes from overlapping semantic, contract, Maven, frontend and supplemental API/chain checks. Formal results use the 29 distinct parent case IDs and remain pending. The benchmark measured 100 sequential local HTTP responses to body completion, excluding setup and five warm-ups. Sixty rows matched comparable sorted labels. Forty used non-comparable windows and carry timing and anchor observations only. The p95 is the 95th sorted sample. Complete original Foundry, browser and manual transcripts are unavailable. The reported anchor suite was 8/8, with the process exit unconfirmed.

**Proposed speaker.** Enes, with module leads available for details.

**Finalise.** Keep the performance bar tied to the published sample and attach distinct reviewed candidate verdicts after execution.

**Evidence.** [Published evidence package][phase5] · [Surefire summary][surefire] · [Ordered timing samples][timing-data] · [Phase 5 counting][runtime-counts] · [Historical PR #16](https://github.com/baranserin/SpecialTopicsProject_CareConsent/pull/16) · [Historical evidence reconciliation][evidence]

## 18. Objective and Story Evaluation

**Main message.** Phase 5 supplies scoped results for the six approved objectives. Formal decisions remain open.

- O1–O6 · all formal decisions Open
- S1–S12 · all provisionally partial
- 29-case roster · 5 historical, 19 partial, 2 additional, 3 blocked
- All 29 candidate verdicts Pending

**Visual.** Use a six-row objective strip with short observations and an Open marker for each. Show the roster as a small labelled bar. Use the notes table for the exact targets.

**Speaker notes.** Storage met the numerical target within its measured scope. Local p95 met the latency subtarget. The complete objective judgments still need attributable candidate evidence and review. The roster is 5 Historical evidence verified, 19 Partially verified, 2 Additional execution required and 3 Blocked. The 72 Definition of Done intersections include 3 Supported, 66 Partial, 1 Not measured, 1 Observed failure and 1 Applicability requires review. Formal story delivery remains pending.

**Speaker notes reference · approved targets and scoped observations**

| Objective | Approved target | Scoped Phase 5 or preparation evidence |
| --- | --- | --- |
| O1 · Import and mapping | Map 50 synthetic patient profiles and 1,000 valid clinical resources. Reject all 20 deliberately malformed fixtures with a specific reason. | 50 bundles and 1,000 registered versions, 250 per type. Java matched 20/20 exact negatives. Full RDF provenance and live no-write evidence are incomplete. |
| O2 · Storage integrity | Complete 1,000 successful round trips, reject 20/20 tampered or wrong-key cases and find zero plaintext clinical fields in inspected chain and application logs. | 1,000/1,000 round trips, 20/20 fault outcomes and 3/3 registry controls. Zero forbidden matches in the 78 measured privacy cells. Two protected database exclusions. |
| O3 · Consent | Withhold clinical results and decryption keys in 100% of specified denials. Every specified valid case succeeds when dependencies are available. | 27 approved rows with mixed contract, guard, API and UI coverage. Manual revoke and denied replay observed. Exact timing and discard controls remain open. |
| O4 · Queries and receipts | Match 10/10 fixtures exactly, with zero cross-patient or out-of-scope results, 100% event commitment matches for successful release attempts and local p95 at most 3 seconds. | 10/10 exact Jena and 7/7 exact controlled HTTP results. 100 anchored responses, 60 comparable matches and 40 non-comparable windows. p95 503.4992 ms. Full live correctness and receipt joins remain open. |
| O5 · Research settlement | Match all ten scenarios. Credit the agreed fee exactly once for an eligible approved export. Denied and unfunded requests transfer nothing. | One nominal 10-credit payment and one event at block 35. Duplicate export returned 403 with zero added payment. Canonical suite and interruption recovery incomplete. |
| O6 · Scope and reproduction | Trace every merged feature to a planned epic. Use synthetic acceptance fixtures and require zero excluded integrations or real-money features. | Proposed inventory has 20 entries across five scope areas, six epics, seven modules and 12 stories, with seven reviewed exclusions. Independent Mode C and named review pending. |

**Proposed speaker.** Enes.

**Finalise.** Replace the scoped observations with reviewed outcomes only when admission and formal review are complete.

**Evidence.** [Approved proposal][proposal] · [Objective evaluation][objectives] · [Story and DoD assessment][stories] · [Case roster][acceptance] · [Workbench checklist][submission]

## 19. Live Demonstration

**Main message.** The live demonstration follows the approved sequence after the candidate and the relevant workflow gates are cleared.

- Synthetic import → encrypted storage → registration
- 30-day Treatment grant → antibiotic query → audit receipt
- Automatic expiry · separate time-controlled demonstration
- Complementary flows · revoked replay, V1/V2 correction and Research
- Fallback · Mode A reference or Mode B components

**Visual.** One clinical route with a gated expiry step. Add separate branches for confirmed revoke and denied replay, V1/V2 comparison, and funded Research export and settlement.

**Speaker notes.** Phase 5 demonstrated the nominal Clinical and Research paths, revocation and correction. Automatic expiry was outside the manual observation. Show denial at expiry on a fresh grant only with the admitted time-control setup. Before live steps, confirm the nominated build, isolated services, role bindings, receipt instrumentation and the prerequisites for each cue. If a dependency fails or we reach the cutoff, switch to labelled QF02 reference output or attributable storage, consent or escrow component evidence. Keep the independent replay separate from our timed rehearsal.

**Proposed speaker.** Elif operates with Baran, Ayset and Hasan on their boundaries. Enes narrates the evidence status.

**Finalise.** Agree the admitted sequence, timing, fallback and operator cues with the team.

**Evidence.** [Demo runbook](../demo-script.md) · [Clinical workflow][clinical-demo] · [Research workflow][research-demo] · [Mode A fallback][mode-a] · [Mode B fallback][mode-b] · [Execution gates][execution] · [Rehearsal plan][rehearsal] · [Independent replay kit][replay]

## 20. Limitations and Conclusion

**Main message.** The local prototype demonstrated protected sharing. Final candidate acceptance remains open.

- Integrated storage, Clinical release, receipt history and nominal Research settlement observed
- Candidate nomination, evidence admission and five retests pending
- Exact expiry, first protected byte and receipt reconciliation open
- Browser privacy and Research dashboard retest pending
- Representative sessions, independent Mode C and human review pending

**Visual.** Three columns showing implemented workflows, observed evidence and remaining verification. Mark the dashboard as an observed UI defect.

**Speaker notes.** The Research dashboard mismatch is an observed defect with an unverified cause. Interrupted import and delayed wallet verification remain source-inspected risks. Exact C15a/C15b/C20 transitions, live post-start interruption, complete receipt reconciliation and concurrent browser privacy still need evidence. The required candidate retests are TC-AUTH-002, TC-STO-001, TC-STO-002, TC-CON-003 and TC-PERF-001. All eight Workbench fields, customer contact, formal delivery and the approved release remain pending.

**Proposed speaker.** Enes.

**Finalise.** Review the final status, release decision and supporting evidence after the candidate work and human review.

**Evidence.** [Final report][report] · [Integration readiness][readiness] · [Mandatory retests][retests] · [Closure plan][closure] · [Stakeholder session kit][session-kit] · [Submission checklist][submission]

## Proposed timing and handoffs

The instructor’s duration and any separate Q&A allocation are **Pending**. Count the demonstration and handoffs within the selected budget.

| Slide block | 10 min | 15 min | 20 min |
| --- | ---: | ---: | ---: |
| 01–06 · problem, scope, related work and users | 2 | 3 | 4 |
| 07–15 · architecture, workflows and ethics | 3 | 5 | 7 |
| 16–18 · methods, measurements and formal status | 2 | 3 | 4 |
| 19 · demonstration | 2 | 3 | 4 |
| 20 · limits and close | 1 | 1 | 1 |
| **Total** | **10** | **15** | **20** |

For **10 minutes**, present one shared cue for 04–05 and another for 10–11. Keep each slide’s main point and use the admitted demo cue or fallback. For **15 minutes**, use the architecture diagram and the performance comparison, then an admitted short protected-workflow segment. For **20 minutes**, include the consent, Clinical and Research diagrams and the longer admitted cue. The cutoff applies to all three options.

Enes introduces the problem and hands off to Baran for architecture and Ayset for semantics. Baran takes storage, Hasan takes contracts and consent, Ayset and Baran share Clinical queries and receipts, and Hasan takes Research. Elif connects the role screens to the demo. Enes presents the evidence and closes. For slide 19, use **Ready**, **Hold** and **Fallback** with the recorded gate decision. Record the internal rehearsal separately from the named second member’s independent Mode C execution. [Proposal module roster](../../README.md#modules-and-features) · [Rehearsal timing and cues][rehearsal] · [Independent replay kit][replay]

## Anticipated examiner questions

| Question | Evidence-grounded answer |
| --- | --- |
| Why use blockchain? | Contracts make wallet-signed consent, version commitments and settlement state checkable under the prototype’s rules. Anvil is local and controlled by the development operator. [Justification][blockchain] |
| Why use it instead of a conventional database? | A signed central audit database can be simpler when one operator is trusted. A contract-backed ledger lets us evaluate shared commitments and verified state transitions with the trade-offs of confirmation and deployment. Both need off-chain enforcement. [Trade-offs][blockchain] |
| Why IPFS and off-chain encryption? | Private Kubo stores and replicates encrypted envelopes. Protected H2 and the gateway key service handle retrieval metadata and keys. The chain carries limited commitments and state. [Architecture][architecture] · [Storage][storage] |
| What does SHA-256 prove here? | It verifies equality with the committed bytes when the digests match. For record retrieval the gateway also checks the registry owner before unwrap. Medical accuracy and data provenance are separate checks. [Storage source][storage] |
| Why RDF, SHACL and SPARQL? | FHIR gives us a structured input. RDF/OWL express relationships and source provenance, SHACL checks the supported graph, and predefined SPARQL restricts the clinical questions and projections. [Mapping][mapping] · [Queries][queries] |
| How do expiry and revocation work? | The guard reads confirmed state, checks strict `now < expiresAt` and denies revoked grants. The release path rechecks consent and waits for a confirmed anchor. Phase 5 observed confirmed revocation and HTTP 403 replay. Exact expiry and prepared-response timing remain open. [Contract interface][interface] · [Pinned guard][pinned-guard] · [Revoke and replay][revocation] |
| Can previously downloaded data be recalled? | Previously downloaded copies are outside gateway control. Confirmed revocation prevents future releases through that grant when the gateway rechecks it. [Revocation use case][use-cases] · [Manual denial][revocation] |
| How is a receipt verified? | Patient Activity hashes the exact encrypted receipt bytes with SHA-256 and compares the digest with the confirmed chain commitment. Phase 5 reported a Verified history entry and selected exact-byte V1/V2 matches. Full reconciliation is pending. [Clinical walkthrough][clinical-demo] · [Browser verifier][receipt-source] · [Version evidence][versioning] |
| Does an anchor prove successful delivery? | It records a gateway release attempt with a confirmed commitment. Delivery status is recorded separately, and viewing and onward sharing remain unknown. The real post-start interruption observation is still due. [Receipt and transport limits][runtime-findings] |
| What prevents cross-patient disclosure? | The guard verifies recipient, purpose, patient and immutable scope. Jena loads authorised versions into a temporary dataset, binds the Patient filter and closes the dataset after the query. Full concurrent isolation and browser coverage remain open. [Pinned guard][pinned-guard] · [Acceptance plan][plan] |
| How is duplicate Research settlement prevented? | An allowlisted caller must supply an eligible recorded release for the matching funded request and active separate Research grant. The contract checks reuse of both request and release. The nominal export produced one 10-credit event. The duplicate export returned 403 without extra payment. Canonical duplicate and interruption controls remain incomplete. [Settlement interface][interface] · [Phase 5 Research][manual-research] |
| How are the six objectives measured? | We use corpus counts, round trips and negative storage outcomes, consent rows, matched queries and receipts plus p95, settlement balances and events, and scope and reproducibility review. The original methods and targets remain in force. [Objective evaluation][objectives] |
| What exactly was measured? | The Phase 5 total is 1,267 overlapping technical successes, including 451 Maven tests across 57 retained reports. Examples include 1,000 encrypted round trips and 100 complete anchored requests at p95 503.4992 ms. Distinct parent case verdicts remain pending. [Phase 5 counts][runtime-counts] · [Sanitised evidence][phase5] |
| Which tests remain incomplete? | After nomination, repeat the five mandatory candidate cases and close exact timing, receipt and query reconciliation, retry and Research recovery, browser privacy and isolation, and the dashboard retest. IR-04 and IR-05 still need runtime observations. Representative sessions, independent replay and human review remain pending. [Retests][retests] · [Consolidated cases][acceptance] · [Closure plan][closure] |
| What did each member contribute? | Ayset owns import, semantics and clinical queries. Baran owns encrypted storage and supports gateway integration. Hasan owns consent contracts and Research settlement. Elif owns the Patient dashboard and access history and leads the UI walkthrough. Enes coordinates requirements, acceptance, documentation and the demo package. The work log records individual work. [Module roster](../../README.md#modules-and-features) · [Contribution evidence][submission] |

## Finalisation checklist

All 29 candidate verdicts, formal story delivery, customer contact, participant sessions, independent Mode C, final release and team approval remain **Pending**. O1–O6 remain **Open**. The eight Workbench fields remain **Pending** for `storyDelivery`, `objectiveResults`, `testsRun`, `testsPassed`, `testReport`, `release`, `validations` and `lessons`. [Formal case status][acceptance] · [Workbench register][transfer]

- [ ] Record nomination, the admitted build, dependencies, fixtures, environment and live demo gates.
- [ ] Attach reviewed candidate case, objective and story dispositions when available.
- [ ] Collect sanitised screenshots from actual candidate workflows. Include the mode and revision.
- [ ] Record actual customer contact, participant sessions and their limits, separately from internal checks.
- [ ] Record independent replay, named human review and the authorised release decision.
- [ ] Confirm duration, Q&A and presenter assignments, and complete the timed rehearsal with fallback cues. [Execution plan][execution] · [Submission checklist][submission]

[proposal]: ../../proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.json
[report]: final-project-report-draft.md
[readiness]: integration-readiness-assessment.md
[submission]: final-submission-checklist.md
[objectives]: objective-evaluation-record.md
[execution]: acceptance-execution-plan.md
[stakeholders]: stakeholder-validation-plan.md
[use-cases]: ../use-cases.md
[blockchain]: ../blockchain-justification.md
[architecture]: ../backend-architecture.md
[interface]: ../contract-interface.md
[mapping]: ../../semantic/mappings/fhir-to-rdf.md
[queries]: ../../semantic/queries/README.md
[storage]: ../../backend/src/main/java/com/careconsent/gateway/storage/StoragePipeline.java
[guard]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/6a729498b3a2cc2a892d5f342f31c0c62278941c/backend/src/main/java/com/careconsent/gateway/access/ConsentGuard.java#L73
[contracts]: ../contracts-test-report.md
[plan]: ../acceptance-test-plan.md
[clinical-demo]: ../demo-script.md#mode-c--integrated-clinical-walkthrough
[research-demo]: ../demo-script.md#mode-c--separate-research-walkthrough
[evidence]: integration-readiness-assessment.md#6-verification-evidence-reconciliation
[nomination]: candidate-nomination-record.md
[session-kit]: stakeholder-session-kit.md
[report-architecture]: final-project-report-draft.md#8-system-architecture-and-technology-stack
[pipeline]: ../../backend/src/main/java/com/careconsent/gateway/release/ReleasePipeline.java
[pinned-guard]: ../../backend/src/main/java/com/careconsent/gateway/access/ConsentGuard.java
[receipt-source]: ../../frontend/src/chain/receipts.ts
[versioning]: runtime-validation-report.md#10-record-versioning-and-integrity
[runtime-backend]: runtime-validation-report.md#5-semantic-contract-and-backend-validation
[revocation]: runtime-validation-report.md#8-revocation-and-direct-api-denial
[manual-clinical]: runtime-validation-report.md#7-manual-clinical-workflow
[runtime-findings]: runtime-validation-report.md#12-defects-limitations-and-open-risks
[manual-research]: runtime-validation-report.md#9-research-export-and-settlement
[dashboard]: runtime-validation-report.md#research-dashboard-synchronization
[portable]: runtime-validation-report.md#4-portable-verification
[runtime-counts]: runtime-validation-report.md#6-frontend-automated-regression-and-count-reconciliation
[phase5]: ../evidence/acceptance/be1d038/20261212-phase5-enes-01/README.md
[storage-data]: ../evidence/acceptance/be1d038/20261212-phase5-enes-01/tc-sto-001-01-summary.json
[privacy-data]: ../evidence/acceptance/be1d038/20261212-phase5-enes-01/tc-sec-001-01-marker-matrix.json
[timing-data]: ../evidence/acceptance/be1d038/20261212-phase5-enes-01/tc-perf-001-01-timings.json
[surefire]: ../evidence/acceptance/be1d038/20261212-phase5-enes-01/maven-surefire-01-summary.json
[acceptance]: consolidated-acceptance-report.md
[transfer]: consolidated-acceptance-report.md#10-workbench-delivery-register
[stories]: story-delivery-assessment.md
[closure]: acceptance-closure-plan.md
[retests]: candidate-nomination-record.md#required-candidate-retests
[mode-a]: ../demo-script.md#mode-a--reference-and-fixture-verification
[mode-b]: ../demo-script.md#mode-b--frontend-contract-and-backend-components
[rehearsal]: demo-rehearsal-plan.md
[replay]: independent-replay-kit.md
