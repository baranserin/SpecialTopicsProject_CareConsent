# CareConsent final presentation draft

**Evidence snapshot — 7 December 2026.** Proposed 20-slide content for SEN0401 Special Topics: Blockchain, 2026–2027 Fall. This draft is for team review. Speaker assignments, session duration, visuals from the application and final results are pending.

**Reviewed revisions.** Documentation base `b9784bd9d7185abf18378068789eefe56c019833` · application main `5d81803bc5ccd4290c48c882d51fe1011e0c21f9` · frontend PR #16 head `aadb6d2a32310b17680b4eab77fafe0952dabf57` · earlier tested gateway `c9938a0780d728f0fec3919d9a22884103c09456` · latest reviewed gateway `6a729498b3a2cc2a892d5f342f31c0c62278941c` (unmerged). [Structured proposal][proposal] · [Repository overview](../../README.md) · [Final report][report] · [Integration readiness][readiness]

## 01. CareConsent — Title and Team

**Main message.** CareConsent studies patient-controlled sharing and auditable release of selected synthetic health records. **Visual.** A title composition with a patient, recipient and record-version diagram.

- Patient-Controlled Health Data and Auditable Sharing
- SEN0401 Special Topics: Blockchain · 2026–2027 Fall
- Bahattin Baran Serin, Elif Naz Akdora, Ayset Mammadova, Enes Malik Çolak and Hasan Samet Yurtbilir

**Speaker notes.** Introduce the five authors and the local, synthetic prototype. The evaluation snapshot is 7 December 2026. **Proposed speaker.** Enes. **Finalise.** Confirm presenter order and update the evidence date when final results are available. [Proposal][proposal] · [Team and responsibilities](../../README.md#team-and-responsibilities)

## 02. Problem Definition

**Main message.** The project addresses fragmented records and the need to share selected information under explicit patient permissions. **Visual.** Three source cards feed one patient-controlled sharing decision. Use synthetic labels.

- Chronic-care history can span providers and encounters
- Clinical records can vary in format, terminology and dates
- Sharing decisions need an explicit recipient, purpose and duration
- Research access requires its own patient decision

**Speaker notes.** Use the example of a clinician reviewing recorded antibiotic use before an appointment. Explain why a static forwarded copy gives limited control over later application access. Local user needs still require stakeholder validation. **Proposed speaker.** Enes. **Finalise.** Add actual stakeholder context if obtained. [Problem and mission][proposal] · [Stakeholder validation plan][stakeholders]

## 03. Project Mission and Scope

**Main message.** Test whether patient-directed access and verifiable release evidence can work within a bounded local prototype. **Visual.** Five labelled scope bands beneath the mission. Add a small caption for synthetic data and local infrastructure.

- A1 · Health data and semantic model
- A2 · Encrypted storage and integrity
- A3 · Consent and access enforcement
- A4 · Clinical queries and patient audit
- A5 · Research sharing and evaluation

**Speaker notes.** Exclusions include live hospital, e-Nabız, insurer or wearable integration, real health records, clinical trials, deployment for medical decisions, diagnosis, treatment or automated allergy and drug-interaction advice, production public-chain deployment, real money, a marketplace, guaranteed deletion or recall, free-text questions or unrestricted SPARQL, a separate athlete app, production wallet recovery and a complete SNOMED CT distribution. **Proposed speaker.** Enes. **Finalise.** Confirm the candidate scope review before updating the delivery claim. [Approved scope][proposal] · [System requirements](../requirements.md)

## 04. Related Work

**Main message.** Earlier work motivates the separation of permission history, clinical storage and off-chain enforcement. **Visual.** Comparison table with rows for data representation, consent and release enforcement.

- MedRec (2016) · permissions alongside provider-held records
- FHIRChain (2018) · FHIR-based exchange with encrypted references
- ConsentChain (2021) · dynamic consent for genomic sharing
- Phuyal et al. (2026) · limited evidence of withdrawal enforcement beyond the ledger

**Speaker notes.** Phuyal et al. reviewed 55 studies and identified limited evidence of off-chain withdrawal enforcement. This motivates the final gateway check and the planned revocation and usability evidence. **Proposed speaker.** Enes. **Finalise.** Retain source attribution on the visual. [MedRec](https://ieeexplore.ieee.org/document/7573685) · [MedRec conference paper PDF](https://sites.pitt.edu/~babay/courses/cs3551/papers/MedRec.pdf) · [FHIRChain](https://pubmed.ncbi.nlm.nih.gov/30108685/) · [ConsentChain publisher full text](https://medinform.jmir.org/2021/11/e27816) · [Systematic review](https://medinform.jmir.org/2026/1/e88536) · [Related work](../related-work.md)

## 05. Why Blockchain?

**Main message.** The experiment uses contract state to make permissions and release commitments independently checkable within the development environment. **Visual.** Side-by-side comparison of a signed central audit log and contract-backed verification, with operator trust, cost and evidence boundaries.

- Ledger anchors version digests, grants, release commitments and settlement events
- Patient signatures bind consent choices to confirmed state transitions
- Signed central audit database is a viable alternative under a trusted operator
- Single-operator Anvil demonstrates semantics and timing under local control

**Speaker notes.** Explain the alternative fairly. Both approaches depend on an enforcement service. The team operates and can reset local Anvil, so this setup supplies no evidence of production decentralisation or resistance to a malicious operator. **Proposed speaker.** Baran with Hasan. **Finalise.** Align the scope of the claim with the deployed candidate. [Blockchain justification][blockchain]

## 06. Users and Use Cases

**Main message.** Three approved personas share an explicit permission boundary. **Visual.** Three role swimlanes with UC-02, UC-05/06, UC-08, UC-10 and UC-11–13 called out.

- Patient · import, correct, approve or revoke, inspect history
- Clinician · request selected versions and ask a bounded clinical question
- Researcher · request a narrow field-limited export under separate consent
- Development wallet roles support prototype authentication

**Speaker notes.** UP-01 is an adult managing a chronic condition. UP-02 is a clinician reviewing recorded history. UP-03 requests specified fields for a stated study. These are hypothetical design personas. **Proposed speaker.** Enes. **Finalise.** Include stakeholder observations only after actual, attributable sessions. [Personas](../user-personas.md) · [Use cases][use-cases] · [Traceability](../requirements-traceability-matrix.md)

## 07. System Architecture

**Main message.** The reviewed components support record workflows across two revisions. The protected release path is target architecture.

- React browser and MetaMask on merged main
- Authentication and record APIs on the separate gateway branch
- Encrypted Kubo storage and H2 manifest, Anvil contracts and adapter on main
- Target adds scoped query/export, final consent, receipt and transmission coordination

**Visual.** Two panels with visually distinct legends. **Implemented cross-module** uses the following connections. Solid arrows indicate supported code interfaces across the named revisions.

```mermaid
flowchart LR
    B["React and MetaMask · main"] -->|"Wallet-signed writes"| C["Anvil contracts · main"]
    B -->|"Live auth and record client"| G["Auth and record API · gateway branch"]
    G --> S["Storage pipeline and H2 manifest · main components"]
    S --> K["Two private Kubo nodes"]
    G -->|"Registry verification"| C
```

**Visual continuation.** **Target protected release** uses a dashed path from authenticated recipient request to initial guard, verified retrieval, scoped Jena dataset or Research projection, final consent, confirmed receipt anchor and protected first byte. Branch from the response attempt to settlement only for eligible Research.\
**Speaker notes.** Explain that the gateway is a trusted processing boundary. Sealed scope, request and guard code are branch-only. Main's frontend record client depends on the gateway APIs. A component connection in the diagram gives no end-to-end release claim. **Proposed speaker.** Baran. **Finalise.** Update both panels from the actual candidate and keep incomplete interfaces labelled. [Backend architecture][architecture] · [Reviewed architecture and revisions][readiness]

## 08. Semantic Data Processing

**Main message.** The semantic layer supports validation, provenance and bounded queries over a supported FHIR subset. **Visual.** FHIR JSON → import rules and patient binding → RDF graph using CareConsent vocabulary and demo catalogue → Jena SHACL → versioned payload. Show an invalid-input exit before storage. Add a dashed branch from verified RDF to the target SPARQL service.

- FHIR R4 bundles include Patient and four supported clinical resource types
- Project import rules check values and references
- RDF/OWL represent concepts and immutable record versions
- The gateway branch maps FHIR to RDF and validates it with Apache Jena SHACL
- Five predefined SPARQL templates describe the planned clinical query service

**Speaker notes.** The four clinical types are Condition, MedicationStatement, AllergyIntolerance and Observation. FHIR R4 provides the exchange format, RDF and OWL express relationships and provenance, SHACL checks graph constraints, and SPARQL expresses bounded questions. Main's Python reference and the branch's Java/Jena path have separate evidence. **Proposed speaker.** Ayset. **Finalise.** Replace reference examples with candidate Jena outputs only after comparable execution. [Mapping][mapping] · [Ontology](../../semantic/ontology/careconsent.ttl) · [SHACL](../../semantic/shapes/careconsent-shapes.ttl) · [Query specifications][queries]

## 09. Encrypted Storage and Record Integrity

**Main message.** The registry binds a version to its encrypted envelope while clinical data and keys remain off-chain. **Visual.** Split chain and off-chain lanes. Show encrypted bytes going to Kubo, the manifest holding protected retrieval/key metadata, and only the version ID, digest and applicable registry metadata going to the contract. Draw the retrieval arrow through digest and owner verification before key unwrap.

- AES-256-GCM with a fresh per-version key and nonce
- Wrapped keys and sealed CID in a protected off-chain manifest
- Two private Kubo nodes hold encrypted envelopes
- Opaque version ID and SHA-256 of exact envelope bytes on-chain
- Corrections append a new version and preserve the predecessor commitment

**Speaker notes.** The digest checks byte integrity. A protected off-chain key-encryption key wraps each data key. The patient's wallet signs registration, and existing scopes continue to name their original versions. **Proposed speaker.** Baran. **Finalise.** Attach a redacted candidate version/registry trace after the qualifying run. [Storage source][storage] · [Private IPFS setup](../backend-ipfs-setup.md) · [Contract interface][interface]

## 10. Smart Contracts

**Main message.** Three Solidity contracts separate version integrity, consent state and payment. **Visual.** Three contract boxes with the patient wallet, gateway signer and researcher as actors. Add arrows from settlement to its grant and release checks.

- `RecordRegistry` · owner, version commitments and predecessor link
- `ConsentManager` · grants, revocation and allowlisted release anchoring
- `ResearchSettlement` · escrow, refusal/refund and settlement checks
- Foundry controls caller, time and duplicate cases on a development chain

**Speaker notes.** Patient and researcher transactions use development wallets. The gateway signer can write only within its role. Contract tests exercise on-chain conditions and leave the gateway-to-recipient release to integrated tests. **Proposed speaker.** Hasan. **Finalise.** Record candidate ABI/deployment and the actual retest evidence. [Contract interface][interface] · [Contract test report][contracts]

## 11. Consent and Access Control

**Main message.** A release depends on the current confirmed permission and the exact approved version scope. **Visual.** Consent lifecycle with request pending, refusal, and confirmed active, expired and revoked states. Mark sealed scope and confirmed linking as branch/API components and the live UI and protected final check as pending integration.

- Grant names recipient, purpose, immutable version commitment and expiry
- Gateway branch seals the complete list and verifies its commitment before subset checks
- Validity requires `now < expiresAt` and no confirmed revocation
- Initial and final gateway checks protect different release boundaries

**Speaker notes.** Distinguish a pending request from a confirmed grant. The guard uses a confirmed snapshot and checks recipient, purpose, patient, scope, expiry and revocation before record-key unwrap. A revocation confirmed before the target final check blocks a prepared response. Earlier downloaded copies remain outside gateway control. **Proposed speaker.** Hasan. **Finalise.** Link observed UI scope/confirmation, exact expiry and protected revocation controls. [Guard source][guard] · [Consent use cases][use-cases] · [Integration findings][readiness]

## 12. Clinical Queries and Audit Receipts

**Main message.** The target service releases only permitted query results after a matching receipt commitment is confirmed. **Visual.** Target sequence with Clinician, Gateway/Jena, Chain and Patient Activity. Show request and initial check, verified retrieval, query/project, final check, encrypted receipt anchor and confirmation, then response and owner-scoped history. Show dataset cleanup on success and failure.

- T1–T5 cover recorded antibiotics, conditions, allergies, symptoms and exercise
- Authorised versions only in a temporary scoped Jena dataset
- Confirm the receipt anchor before sending protected content
- Patient history verifies the encrypted receipt against the event

**Speaker notes.** T1 answers a bounded twelve-month recorded-use question. A prescription alone does not establish use. The present UI has templates and chain events. The browser's canonical JSON digest and the specified SHA-256 over exact encrypted receipt bytes still need interoperability. An anchor attests an attempted release and supplies no proof of human delivery or viewing. **Proposed speaker.** Ayset with Baran for the receipt boundary. **Finalise.** Insert only actual matched Jena results, receipt reconciliation and first-byte evidence. [Query templates][queries] · [Clinical demo][clinical-demo] · [Receipt findings][readiness]

## 13. Research Sharing and Settlement

**Main message.** Separate Research consent is intended to authorize a field-limited export and exactly one eligible test-credit payment. **Visual.** Target sequence from researcher funding and terms to patient Research approval, verified projection and confirmed receipt, response attempt, eligibility check and one settlement event. Show refusal and refund as separate branches. Mark escrow and contract guards as implemented.

- Funded request commits to one patient's version scope
- Immutable study terms and approved field allowlist in the gateway branch
- Separate patient Research approval and limited export are integration work
- Trusted eligible attestation credits the agreed fee once
- All credits are valueless development units

**Speaker notes.** Funding alone and Treatment consent cannot authorize an export. Settlement requires the eligible release, matching funded request and grant, and a trusted gateway caller. The contract guards against reuse of a settled request or release. The reported demonstration covers funding, refusal and refund. **Proposed speaker.** Hasan. **Finalise.** Capture an actual approved export, the agreed fee credited once and applicable denial and duplicate outcomes. [Settlement specification][interface] · [Research demo][research-demo] · [Implementation readiness][readiness]

## 14. Frontend and User Experience

**Main message.** Role-specific screens make permission, confirmation and failure states visible. **Visual.** After candidate verification, capture real patient record/recovery, clinician workspace and researcher status screens. Label each capture with mode and revision. Use a workflow diagram until captures exist.

- React and TypeScript with MetaMask wallet signing
- Patient view covers records, pending registration and correction
- Clinician and Researcher workspaces present role-specific actions
- Labelled preview and live gateway modes with different capabilities
- Denied, unavailable, empty and unverified states remain distinct where implemented

**Speaker notes.** The merged frontend has the live auth/record client, separate from the gateway server. Query and other unwired actions remain disabled or unavailable. Show only the actions that actually run on the selected setup. **Proposed speaker.** Elif. **Finalise.** Capture real screens and document the observed walkthrough and device context. [Frontend README](../../frontend/README.md) · [Live setup](../../frontend/docs/live-mode-setup.md) · [Stakeholder plan][stakeholders]

## 15. Security, Privacy and Ethics

**Main message.** Data minimisation and fail-closed boundaries constrain what the prototype can disclose. **Visual.** Trust-boundary diagram of browser, gateway and key service, private Kubo, ledger and recipient. Mark where plaintext is handled and where residual metadata is visible.

- Synthetic records, development wallets and no real-money payments
- Clinical content, key material and private CIDs remain off-chain
- Scoped projection and temporary dataset cleanup in the target workflow
- Ledger metadata and privileged gateway/key access remain risks
- Technical permission is distinct from legal consent and clinical approval

**Speaker notes.** Encryption and private peering do not establish anonymity or compliance. Discuss participant voluntariness and sanitised evidence for usability sessions. Assess the actual candidate using synthetic marker inspections and retain limitations. **Proposed speaker.** Enes with Baran for technical boundaries. **Finalise.** Add only attributable inspections and actual stakeholder observations. [Ethics and privacy](../ethics-and-privacy.md) · [Acceptance plan][plan]

## 16. Testing Methodology

**Main message.** Evidence is grouped by verification level and pinned to the environment actually used. **Visual.** Evidence ladder with example artifact per level.

- Reference and fixtures · portable Mode A checks
- Component runs · frontend, contracts and backend with named dependencies
- Source inspection · assertions and implementation at the reviewed commit
- Integrated acceptance · actual results against the 29-case catalogue
- Separate human review, usability and second-member replay

**Speaker notes.** On 7 December, all six Mode A checks exited 0. A1 ran 39 reference checks, including ten Python query cases. A2 verified 52 permanent files. A3 audited 49 pinned blobs, 50 bundles and 1,000 reference-mapped resources. A4 reproduced fixture bytes and exercised generator negatives, including simulated inputs. Windows blocked the symbolic-link probe (WinError 1314). A5 checked the RTM against the 29-case catalogue. A6 checked seven published evidence files by bytes and SHA-256. **Proposed speaker.** Enes. **Finalise.** Add the candidate's exact fixture, dependency and evidence pins once agreed. [Acceptance plan][plan] · [Cases](../test-cases.md) · [Fixtures](../acceptance-test-fixtures.md) · [Mode A record](integration-readiness-assessment.md#independently-reproduced-mode-a-on-7-december) · [Issue #8 evidence](../evidence/issue-8/README.md) · [Execution plan][execution]

## 17. Verification Results

**Main message.** The current evidence is attributable at reference and component scope, with integrated acceptance pending. **Visual.** One result row per suite, with scope, revision and provenance. Keep the integrated row marked Pending.

- Independently reproduced · six portable Mode A checks
- PR #16 reports 76/76 logic and 273/273 synthetic browser E2E checks
- PR #16 reports 62/62 cross-branch gateway and 14/14 chain harness checks
- Manual report · 26 registered versions across 25 records
- Later guard and request assertions · source-inspected

**Speaker notes.** PR #16 reports synthetic E2E in headless Edge with a wallet shim and a separate manual MetaMask demonstration. The 62/62 gateway run covered auth, records, recovery and correction at `c9938a0780d728f0fec3919d9a22884103c09456`. Later C06–C23 and TC-SEC-002 assertions were inspected in source. Two successful older-frontend reruns leave **262/262 versus 245/262** open. **101/116 versus 116/116** also remains open. Report suite totals individually and keep the manual demonstration separate. **Proposed speaker.** Enes, with module leads available for details. **Finalise.** Attach qualifying candidate runs and preserve historical provenance. [PR #16](https://github.com/baranserin/SpecialTopicsProject_CareConsent/pull/16) · [Evidence reconciliation][evidence] · [Contract test report][contracts]

## 18. Objective and Story Evaluation

**Main message.** All six objectives remain open and the story totals are provisional.

- 0 delivered, 10 partial, 2 not delivered
- S6 and S7 await the live clinical query/release path
- Compare actual candidate values with the original methods and targets

**Visual.** Six-row objective result table and a small story-status strip. Use Pending text for unavailable measurements.

| Objective | Approved target | Final integrated result |
| --- | --- | --- |
| O1 | 50 synthetic patient profiles and 1,000 valid clinical resources mapped; all 20 deliberately malformed fixtures rejected with a specific reason. | **Open · Pending** |
| O2 | 1,000 successful round trips for valid versions, 20 of 20 tampered or wrong-key cases rejected, and no plaintext clinical fields found in the inspected chain and application logs. | **Open · Pending** |
| O3 | 100% of specified denial cases return no clinical result or decryption key, and every specified valid case succeeds when dependencies are available. | **Open · Pending** |
| O4 | 10 of 10 fixtures match exactly, no cross-patient or out-of-scope result appears, 100% of successful release attempts have a matching event commitment, and local p95 response time is at most 3 seconds. | **Open · Pending** |
| O5 | All ten cases match their expected outcomes; an approved export credits its stated fee exactly once, while denied and unfunded requests transfer nothing. | **Open · Pending** |
| O6 | Every merged feature traces to a planned epic, all acceptance fixtures are synthetic, and zero excluded integrations or real-money features are required by the release. | **Open · Pending** |

**Speaker notes.** O1/O2 count corpus and fault outcomes. O3 requires at least 20 access cases. O4 joins results and receipts and measures nearest-rank p95 across 100 authorised requests, excluding initial import. O5 reconciles events and balances. O6 checks scope and named second-member replay. Final story decisions require human review and sign-off. **Proposed speaker.** Enes. **Finalise.** Enter attributable actuals and reviewed story dispositions from the registers. [Objective evaluation][objectives] · [Story delivery](story-delivery-assessment.md) · [Workbench checklist][submission]

## 19. Live Demonstration

**Main message.** Start with the supported evidence and add the protected workflow only after its preflight passes. **Visual.** One handoff path. Use separate labels for previously reported components, steps admitted at rehearsal and pending Mode C steps.

- Mode A · reference, fixture and evidence verification
- Mode B · labelled component demonstrations
- Mode C · synthetic import → encrypted storage and registration → 30-day clinician grant
- Target continuation · antibiotic query → audit receipt → automatic expiry
- Separate Research approval, export and settlement where ready

**Speaker notes.** Transition from the Mode A reference output for QF02 (P01/ms05, then P01/ms04) to the isolated demo workspace. On the controlled cross-branch setup, show only the supported import, registration and correction path. Wallet signing, chain expiry/revocation and escrow/refund can be component steps. Demonstrate live query, receipt, automatic expiry enforcement and eligible Research settlement only once the relevant gates pass. Use the runbook for operator procedures and fallback. **Proposed speaker.** Elif operates with Baran, Ayset and Hasan on their boundaries. Enes narrates the evidence status. **Finalise.** Agree roles, candidate, admitted steps and rehearsal. [Demo runbook](../demo-script.md) · [Clinical workflow][clinical-demo] · [Research workflow][research-demo] · [Execution gates][execution]

## 20. Limitations and Conclusion

**Main message.** CareConsent establishes a versioned synthetic prototype and a reproducible evidence base. Integrated protected sharing remains the completion gate. **Visual.** Three columns for implemented components, qualifying evidence today and remaining integrated evidence.

- Open integration work · protected release, request linking and receipt interoperability
- Source-inspected risks · interrupted import retry and delayed wallet authentication
- Local Anvil and development roles limit generalisation
- Integrated acceptance, human review and stakeholder observations pending

**Speaker notes.** Close on the distinction between consent state, actual gateway enforcement and user understanding. Highlight the remaining measured runs and independent replay as prerequisites for final claims. Keep the source-inspected risks separate from confirmed runtime findings. **Proposed speaker.** Enes. **Finalise.** Update the conclusion with actual outcomes, remaining limitations and the approved release link when available. [Final report][report] · [Integration readiness][readiness] · [Submission checklist][submission]

## Proposed timing and handoffs

These are presentation lengths for team agreement. Any Q&A is separate and its allocation is pending. Rehearse transitions and count the live demonstration within the presentation budget.

| Slide block | 10 min | 15 min | 20 min |
| --- | ---: | ---: | ---: |
| 01–06 · problem, scope, related work and users | 2 | 3 | 4 |
| 07–15 · design, implementation boundaries and ethics | 3 | 5 | 7 |
| 16–18 · methods, actual evidence and pending objectives | 2 | 3 | 4 |
| 19 · demonstration | 2 | 3 | 4 |
| 20 · limits and close | 1 | 1 | 1 |
| **Total** | **10** | **15** | **20** |

For 10 minutes, combine 04–05 and 10–11, and move the detailed semantic/storage diagrams and Research sequence into an appendix while retaining their main messages. For 15 minutes, present one diagram per design block and reserve the raw result counts and additional sequences for questions. For 20 minutes, use the separate architecture, consent, clinical and Research visuals as evidence permits. Enes frames the problem and closes. Baran, Ayset and Hasan lead their design slides, and Elif presents the frontend and leads the demonstration handoff. [Proposal module roster](../../README.md#modules-and-features)

## Anticipated examiner questions

| Question | Evidence-grounded answer |
| --- | --- |
| Why does CareConsent need blockchain? | Contracts give the prototype a checkable state history for signed grants, version commitments and settlement. That is the design hypothesis. A single-operator Anvil node demonstrates contract behaviour within that operator's trust boundary. [Justification][blockchain] |
| Why not use only a conventional database? | A signed central audit log could serve a trusted operator and simplify deletion and operations. The prototype evaluates patient-signed on-chain state and common commitments as an alternative. [Trade-offs][blockchain] |
| Why store clinical data off-chain? | Clinical content, keys and private CIDs require restricted access. The chain holds limited commitments and metadata. Private Kubo stores encrypted envelopes. [Architecture][architecture] |
| What does the record digest prove? | It checks whether the exact retrieved encrypted envelope matches the committed bytes. Gateway verification also checks ownership before unwrap. Medical accuracy is outside this proof. [Storage source][storage] |
| Why RDF and SPARQL rather than only FHIR JSON? | FHIR supplies the exchange shape. RDF and the ontology make provenance and relationships explicit across record types. SHACL checks the supported graph and fixed SPARQL templates constrain questions. [Mapping][mapping] · [Queries][queries] |
| How are expiry and revocation enforced? | Contract and guard checks compare confirmed chain time with expiry and reject revoked grants. The target workflow rechecks before releasing prepared data and requires a confirmed anchor. The protected boundary still needs integrated evidence. [Contract interface][interface] · [Guard][guard] |
| Can an earlier downloaded copy be revoked? | No. In the intended protected release workflow, confirmed revocation prevents subsequent gateway releases after the required consent checks. Contract and guard evidence supports the relevant decision rules, but integrated enforcement still requires verification. Copies already delivered remain outside gateway control. [Revocation use case][use-cases] |
| How is a receipt verified? | The approved method recomputes SHA-256 over the exact encrypted receipt bytes and compares it to the confirmed release event. Browser digest interoperability remains open. [Clinical walkthrough][clinical-demo] |
| What prevents cross-patient disclosure? | The guard checks the patient, recipient, purpose and immutable scope. The target release path restricts dataset contents, template binding and projection to authorised versions and closes the dataset. Actual byte-level isolation remains unverified. [Guard][guard] · [Acceptance plan][plan] |
| What prevents duplicate Research payment? | The contract checks the allowlisted caller, funded request, matching Research grant and recorded release. Duplicate guards cover both release and request. Live eligible settlement remains to be measured. [Settlement interface][interface] |
| How are the six objectives measured? | Use corpus counts, round-trip and fault counts, consent cases, exact query results and receipts plus p95, settlement events and balances, and the scope/reproduction review. The original measures and targets stay fixed. [Measurement register][objectives] |
| What has actually been tested? | Six Mode A checks were independently reproduced. PR #16 reports the four component totals and manual registration. Contract/backend reports have separate scope. Later guard and request assertions were inspected in source. [Evidence reconciliation][evidence] |
| What remains incomplete? | Integrated query and export release, frontend scope/request linking, receipt format, settlement orchestration, acceptance measurements and independent replay. IR-04 and IR-05 await runtime reproduction. [Integration assessment][readiness] |
| What did each member contribute? | Ayset owns import, semantics and clinical queries. Baran owns storage and gateway integration. Hasan owns the consent contracts and Research settlement. Elif owns the frontend and Activity. Enes leads requirements, acceptance, documentation and demo coordination. The work log records individual work. [Module roster](../../README.md#modules-and-features) · [Contribution evidence][submission] |

## Finalisation checklist

- [ ] Pin and record the final candidate, dependency versions and fixture set.
- [ ] Insert observed integrated acceptance results, final objective values and reviewed story statuses.
- [ ] Capture sanitised screenshots of actual candidate workflows, labelled by mode and revision.
- [ ] Add attributable stakeholder observations if obtained or record the limitation.
- [ ] Record named human review, independent reproduction and the approved release link.
- [ ] Confirm presentation duration, optional Q&A and speaker allocation with the team.
- [ ] Complete rehearsal and record which demo steps passed entry gates. [Execution plan][execution] · [Submission checklist][submission]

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
