# CareConsent Use Case Specification

## 1. Introduction and Purpose

This specification defines the intended operation of the CareConsent semester prototype for Issue #8. It describes what each actor may do, the conditions under which the system may release data, and the outcomes when a request fails. The approved project proposal governs scope, and the system requirements provide the baseline for functional and non-functional traceability. [Proposal](#ref-proposal) · [System requirements](#ref-requirements)

These use cases define expected behaviour for design and acceptance planning. Implementation and acceptance evidence are recorded separately. The frontend design identifies some screens and interaction patterns as implemented or mock-backed. Those annotations, including browser-side mock sign-in, do not establish gateway authentication, access enforcement, or integrated release behaviour. [Repository overview](#ref-readme) · [Frontend screen flow](#ref-frontend)

## 2. Scope and System Boundary

CareConsent accepts synthetic FHIR R4 data and supports patient-owned record versions, clinician treatment access, auditable gateway releases, and separately approved one-patient research exports. The prototype uses private IPFS and a local Ethereum-compatible development network. Research compensation uses valueless test credits. Live health-system integrations, real patient records, clinical decision support, unrestricted querying, public-chain production deployment, and real-money transactions are outside scope. [Proposal](#ref-proposal) · [Repository overview](#ref-readme)

The browser presents role-specific workspaces and delegates signing to the development wallet. The trusted gateway authenticates sessions, validates and maps imports, enforces access, and attests releases. The off-chain key service protects encryption keys. Private IPFS stores encrypted record envelopes, and the gateway uses temporary in-memory datasets for clinical queries. The local contracts register version commitments, maintain grant state, anchor receipt commitments, and account for test credits. The gateway can process plaintext within its trust boundary and cannot sign consent on behalf of the patient. [Proposal](#ref-proposal) · [Contract interface](#ref-contract)

### Source discrepancies and open decisions

| Topic | Specification boundary and outstanding decision |
| --- | --- |
| Research settlement and delivery | The proposal places the export response attempt after receipt confirmation and places eligible settlement after the response attempt. The contract interface describes settlement after receipt anchoring and leaves its relation to the response attempt unspecified. The integration must define what evidence the gateway needs to attest eligibility when transmission is interrupted and how it recovers when settlement fails or its outcome is uncertain after a response attempt. A confirmed anchor records an authorised gateway release attempt. The anchor alone establishes neither delivery nor eligibility for settlement. |
| Research request terms | The study purpose and approved fields are material to patient consent. The contract records a Research purpose code and a version-set commitment, while the funding call does not encode the study purpose or fields. The gateway must enforce the patient-approved terms. How these terms are durably associated with the funded request and grant, including coordination of request and grant expiry, remains an interface decision. |
| Empty query results | The proposal requires a distinct empty result and receipt anchoring before clinical content is released. The sources do not specify whether an authorised zero-row response requires its own receipt. The same consent and isolation checks apply even when there are no matching rows. |
| Query semantics | The proposal fixes the twelve-month T1 acceptance interval for a reference evaluation time. The query notes mark interval boundaries, counted medication statuses, observation status handling, and projection details for team confirmation. The shorter T1 fixture is a boundary test and does not authorise a general user-selected timeframe for the previous-twelve-month use case. |
| Historical receipt verification | The frontend mock computes SHA-256 over the UTF-8 bytes of canonical JSON. It uses `JSON.stringify` to serialise `versionIds`, `releasedAt`, and `outcome` in that order. The contract interface specifies SHA-256 over the exact encrypted receipt bytes. These formats can produce different digests for the same receipt. The frontend and backend owners must confirm the receipt representation and browser verification input before integration, including how the browser obtains the required bytes and how a later delivery outcome is shown while preserving the anchored bytes. Verification must distinguish a mismatch from an unconfirmed or unavailable check. [Frontend receipt digest](../frontend/src/chain/receipts.ts) · [Contract interface](#ref-contract) |
| Record retirement and incomplete registration | The contract interface and frontend design describe explicit retirement, while S11 specifies correction as a new version with its own grant scope. The effect of separately retiring a version on existing grants and the handling of an already-pinned envelope after an unconfirmed registration are open integration decisions. |
| Gateway interface and recovery | The frontend design leaves endpoint paths, payloads, authenticated role resolution, and error format open. The proposal requires safe retries, and the contract rejects duplicate release identifiers. The gateway's recovery and reconciliation protocol for uncertain transaction outcomes remains open. |

## 3. Actors and Related Personas

| Actor | Related persona | Responsibilities and limits |
| --- | --- | --- |
| Patient | UP-01 | Imports and corrects their own synthetic records, decides which versions to share, revokes grants, and reviews release and settlement history. |
| Clinician | UP-02 | Requests access for treatment and runs the five clinical templates over authorised versions belonging to the named patient. |
| Researcher | UP-03 | Requests a defined one-patient export, funds the agreed fee with test credits, and accesses the separately approved projection. |

The personas describe hypothetical users. The wallet, gateway, validator and mapper, key service, private IPFS, query engine, and local contracts are supporting components. [User personas](#ref-personas) · [Proposal](#ref-proposal)

## 4. Use Case Overview

| ID | Use case | Primary actor | Related stories |
| --- | --- | --- | --- |
| UC-01 | Wallet Authentication | Patient, Clinician, or Researcher | S3, S5, S9 |
| UC-02 | Import Health Records | Patient | S1 |
| UC-03 | Encrypt and Register Records | Patient | S2 |
| UC-04 | Request Clinical Access | Clinician | S3, S5 |
| UC-05 | Approve or Refuse Access | Patient | S3, S5 |
| UC-06 | Revoke Access | Patient | S4 |
| UC-07 | Check Access Status | Clinician | S5 |
| UC-08 | Run Antibiotic Query | Clinician | S6 |
| UC-09 | Run Other Clinical Queries | Clinician | S7 |
| UC-10 | Inspect Access History | Patient | S8 |
| UC-11 | Request Research Access | Researcher | S9 |
| UC-12 | Approve or Refuse Research Sharing | Patient | S9 |
| UC-13 | Release Research Export and Settle Credits | Researcher | S8, S9, S10, S12 |
| UC-14 | Correct a Health Record Version | Patient | S11 |
| UC-15 | Handle Failures and Safe Retries | Clinician or Researcher requesting release | S4, S7, S10, S12 |

## 5. Detailed Use Case Specifications

### UC-01 — Wallet Authentication

- **Primary actor.** Patient, Clinician, or Researcher.
- **Supporting actors or components.** Browser, development wallet, and access gateway.
- **Goal.** Establish a session for the verified account and its authorised role.
- **Trigger.** The actor chooses to sign in.
- **Preconditions.** A development wallet is available and the actor can connect an approved account on the local development chain.
- **Main success flow.**
  1. The gateway issues a short-lived, single-use signature challenge bound to the account, session, nonce, domain, and chain identifier.
  2. The actor reviews and signs the challenge in the wallet. This signature initiates no blockchain transaction.
  3. The gateway verifies the signature and challenge context, consumes the nonce, and establishes the session for the verified account and role.
  4. The workspace exposes only actions and data allowed for that role and account.
- **Alternative flows.** On account or chain change, the current session is invalidated and the actor signs in again with a fresh challenge. The actor may cancel the wallet prompt.
- **Exception and rejection flows.** Reject invalid, expired, replayed, or context-mismatched signatures and unauthorised accounts. A missing wallet, wrong chain, or unavailable gateway prevents sign-in. The application never collects the wallet private key.
- **Postconditions.** Successful sign-in establishes a role-bound session. A failed or cancelled sign-in establishes no session and changes no consent.
- **Related user stories.** S3, S5, S9 (authentication prerequisite).
- **Related requirements.** FR-01, FR-02. Applicable NFRs are NFR-02, NFR-03, NFR-04, and NFR-15.

### UC-02 — Import Health Records

- **Primary actor.** Patient.
- **Supporting actors or components.** Access gateway, FHIR validator, SHACL validation, and RDF mapper.
- **Goal.** Accept supported synthetic records with a traceable semantic representation.
- **Trigger.** The patient submits synthetic FHIR R4 input for their own profile.
- **Preconditions.** The patient has an authenticated session and the import references their synthetic patient profile.
- **Main success flow.**
  1. The gateway checks profile ownership and the project rules for Condition, MedicationStatement, AllergyIntolerance, and Observation resources.
  2. The validator checks required fields and links. The mapper derives RDF with source and version provenance, and the validation pipeline checks the applicable SHACL shapes.
  3. The accepted record is passed to UC-03 for encrypted storage and registration.
- **Alternative flows.** The patient may correct a field reported by validation and resubmit the synthetic input. A correction of an already registered record follows UC-14.
- **Exception and rejection flows.** Return specific validation errors for invalid inputs, including unsupported resource types or missing or invalid patient links. Rejected records are not registered. A request for another patient's profile is denied.
- **Postconditions.** An accepted record has a traceable representation eligible for UC-03. Acceptance at this step does not mean registration is confirmed.
- **Related user stories.** S1.
- **Related requirements.** FR-03, FR-04, FR-05. Applicable NFRs are NFR-02, NFR-06, NFR-09, and NFR-20.

### UC-03 — Encrypt and Register Records

- **Primary actor.** Patient.
- **Supporting actors or components.** Gateway, off-chain key service, private IPFS, protected storage manifest, development wallet, and RecordRegistry.
- **Goal.** Store an accepted version as authenticated ciphertext and register its integrity commitment.
- **Trigger.** Validation and semantic mapping accept an initial record or a correction.
- **Preconditions.** The patient owns the accepted version. The key service, private IPFS, and registry are available.
- **Main success flow.**
  1. The gateway assigns an opaque version identifier and uses a fresh key and nonce for AES-256-GCM encryption.
  2. It pins only the encrypted envelope to private IPFS and retains the CID in the protected off-chain manifest. The key service protects the key.
  3. It computes SHA-256 over the exact encrypted envelope bytes. The patient signs registration of the opaque version identifier and digest, including the opaque predecessor identifier for a correction.
  4. After confirmation, the gateway presents the version as registered.
- **Alternative flows.** Registration of a corrected version uses the same storage and commitment procedure with the predecessor link from UC-14.
- **Exception and rejection flows.** A storage, key-service, signature, or registry failure leaves the version unconfirmed. On later retrieval, the gateway compares the envelope digest with the registry before attempting authenticated decryption. A mismatch or a failed authentication check, including a wrong key, prevents any plaintext release.
- **Postconditions.** A registered version has a confirmed digest, an encrypted off-chain envelope, and protected references. No clinical content, raw CID, or encryption key is written on chain or to routine logs.
- **Related user stories.** S2.
- **Related requirements.** FR-06, FR-07, FR-08, FR-09. Applicable NFRs are NFR-01, NFR-04, NFR-05, NFR-06, and NFR-10.

### UC-04 — Request Clinical Access

- **Primary actor.** Clinician.
- **Supporting actors or components.** Patient, clinical workspace, patient inbox, and gateway.
- **Goal.** Submit a treatment request covering explicit record versions for one patient.
- **Trigger.** The clinician selects the request action in the clinical workspace.
- **Preconditions.** The clinician is authenticated and can identify the target patient and offered versions using references that disclose no unauthorised clinical fields.
- **Main success flow.**
  1. The clinician chooses one patient, the requested versions, and the requested duration for Treatment.
  2. The gateway validates the requester's role, patient, version references, and request terms.
  3. It records a Pending off-chain request and presents it to the named patient for a decision.
- **Alternative flows.** Following a refusal or expiry, the clinician may submit a new request for the required scope.
- **Exception and rejection flows.** Reject role violations, invalid terms, and versions outside the target patient's offered scope. If the gateway cannot accept the request, report unavailability and make no claim that it is pending.
- **Postconditions.** A valid request is available for patient review. The request itself confers no access.
- **Related user stories.** S3, S5.
- **Related requirements.** FR-01, FR-10, FR-14. Applicable NFRs are NFR-02, NFR-06, and NFR-16.

### UC-05 — Approve or Refuse Access

- **Primary actor.** Patient.
- **Supporting actors or components.** Requesting clinician, gateway, patient dashboard, development wallet, and ConsentManager.
- **Goal.** Make an informed decision on a treatment request for explicitly selected versions.
- **Trigger.** The patient reviews a pending treatment request.
- **Preconditions.** The authenticated patient owns the versions and is the subject of the pending request.
- **Main success flow.**
  1. The system presents the named clinician, Treatment purpose, requested versions, and proposed duration.
  2. The patient selects a non-empty list from the requested versions and chooses an expiry later than current chain time. The planned demonstration offers a 30-day expiry option.
  3. The patient signs the grant for the named recipient, purpose, immutable version-set commitment, and expiry. The protected off-chain scope manifest retains the explicit version list.
  4. The request becomes Active after grant confirmation. Before authorising later access, the gateway recomputes the scope commitment from the patient address and the complete immutable version list in the off-chain manifest, using the canonical ordering and compares it with the on-chain commitment. After they match, the gateway checks that each version requested for access is a member of the verified list.
- **Alternative flows.** The patient may remove versions from the request as long as at least one remains. Adding any unrequested version requires a new request. A treatment refusal is recorded off-chain and creates no grant.
- **Exception and rejection flows.** Invalid recipient, purpose, scope, or expiry prevents approval. A cancelled signature, rejected transaction, or missing confirmation leaves the grant inactive. Direct requests cannot bypass recipient, purpose, scope, revocation, or expiry checks.
- **Postconditions.** The request is Active only if its grant is confirmed, or Refused if the patient refused it. Requests at the exact expiry time are denied.
- **Related user stories.** S3, S5.
- **Related requirements.** FR-10, FR-11, FR-12, FR-14. Applicable NFRs are NFR-02, NFR-05, NFR-06, NFR-11, and NFR-16.

### UC-06 — Revoke Access

- **Primary actor.** Patient.
- **Supporting actors or components.** Patient dashboard, development wallet, gateway, and ConsentManager.
- **Goal.** Prevent future CareConsent releases under an existing grant.
- **Trigger.** The patient selects revocation for a grant they issued.
- **Preconditions.** The authenticated patient owns the active grant.
- **Main success flow.**
  1. The application identifies the grant and explains that previously downloaded copies cannot be recalled.
  2. The patient signs the revocation transaction.
  3. The system shows Revoked once the transaction is confirmed. Subsequent gateway release checks deny that grant, including any prepared response still awaiting its final check.
- **Alternative flows.** The patient may cancel without changing the grant. Earlier receipts remain available to the patient for inspection.
- **Exception and rejection flows.** A non-owner cannot revoke the grant. An expired or already revoked grant cannot be revoked again. An unconfirmed or failed transaction does not establish revocation. Races after the final release check remain a system boundary.
- **Postconditions.** Confirmed revocation stops future releases checked under the revoked grant. Previously downloaded copies are outside the system's control.
- **Related user stories.** S4.
- **Related requirements.** FR-12, FR-13, FR-14, FR-20. Applicable NFRs are NFR-02, NFR-07, NFR-11, and NFR-16.

### UC-07 — Check Access Status

- **Primary actor.** Clinician.
- **Supporting actors or components.** Clinical workspace, gateway, and ConsentManager.
- **Goal.** Determine the current state of a treatment access request without disclosing clinical fields.
- **Trigger.** The clinician opens the status of a request they submitted.
- **Preconditions.** The clinician is authenticated and is entitled to view the request metadata.
- **Main success flow.**
  1. The gateway reads its off-chain request state and, where applicable, the current confirmed grant state.
  2. The workspace displays Pending, Refused, Active, Expired, or Revoked. Pending and Refused are request states. For a confirmed grant, revocation takes precedence over expiry.
  3. The system uses confirmed chain time. A non-revoked grant expires when that time reaches the expiry, and any later clinical operation still requires its own gateway checks.
- **Alternative flows.** Pending or refused requests can be viewed without a confirmed grant. The clinician may open the clinical workspace for an active grant, subject to fresh authorisation for each operation.
- **Exception and rejection flows.** An unauthorised viewer receives no protected request details. If current grant state cannot be confirmed, report unavailability. The status view and its responses disclose no clinical fields.
- **Postconditions.** The actor sees the available request and grant state. Viewing it creates no permission and does not release any health record.
- **Related user stories.** S5.
- **Related requirements.** FR-01, FR-12, FR-14. Applicable NFRs are NFR-02, NFR-06, NFR-11, and NFR-16.

### UC-08 — Run Antibiotic Query

- **Primary actor.** Clinician.
- **Supporting actors or components.** Gateway, contract adapter, key service, private IPFS, temporary Jena dataset, and ConsentManager.
- **Goal.** Review permitted recorded antibiotic use overlapping the previous twelve months with traceable source versions.
- **Trigger.** The clinician runs template T1 for the authorised patient and grant.
- **Preconditions.** The clinician is authenticated and has a confirmed Treatment grant for the requested medication versions of the named patient.
- **Main success flow.**
  1. The gateway validates the template identifier and parameters, derives the twelve-month interval for the evaluation time, and verifies recipient, purpose, patient, scope commitment, expiry, and revocation before decryption.
  2. It checks the digest and authenticates decryption for each selected envelope, then creates a temporary dataset containing only permitted versions and the supporting terminology catalogue.
  3. It binds the patient and interval parameters to T1 and projects matching MedicationStatement results with source dates and versions. It excludes entered-in-error records and does not count a prescription alone as recorded use.
  4. It follows the release rules in Section 6, confirms the receipt commitment before returning clinical content, and closes and discards the dataset on success or failure.
- **Alternative flows.** A valid run with no permitted matches reports an explicit empty result.
- **Exception and rejection flows.** Reject arbitrary SPARQL, updates, federation, invalid parameters, and consent or scope failures. Dependency, integrity, and late permission failures follow UC-15 and return no partial result.
- **Postconditions.** A successful content release contains only the permitted projection, source information, and a receipt reference. No temporary dataset persists.
- **Related user stories.** S6.
- **Related requirements.** FR-09, FR-11, FR-12, FR-16, FR-17, FR-18, FR-20, FR-26, FR-27. Applicable NFRs are NFR-02, NFR-06, NFR-07, NFR-08, NFR-12, NFR-13, and NFR-16.

### UC-09 — Run Other Clinical Queries

- **Primary actor.** Clinician.
- **Supporting actors or components.** Gateway, contract adapter, key service, private IPFS, temporary Jena dataset, and ConsentManager.
- **Goal.** Retrieve a permission-filtered view of other recorded clinical information.
- **Trigger.** The clinician selects T2 (active conditions), T3 (active allergies), T4 (dated symptom observations), or T5 (dated exercise observations).
- **Preconditions.** The clinician is authenticated and has a confirmed Treatment grant for the requested versions of the named patient.
- **Main success flow.**
  1. The gateway validates the selected template, patient, grant, and date parameters where applicable. It verifies recipient, purpose, patient, scope commitment, expiry, and revocation before decryption.
  2. It verifies ciphertext integrity, authenticates decryption, and prepares a temporary dataset restricted to the authorised record versions and supporting terminology.
  3. It binds the patient parameter to every template and the validated date window to T4 or T5 as applicable. It projects only the allowed result fields and supporting source versions.
  4. It follows the release rules in Section 6, confirms the receipt commitment before returning clinical content, and closes and discards the dataset on success or failure.
- **Alternative flows.** A valid selection with no matches yields an explicit empty result, including when applicable record types are absent from the permitted dataset.
- **Exception and rejection flows.** Reject arbitrary SPARQL, updates, federation, invalid inputs, or ineffective consent. Missing objects, integrity failures, and unavailable dependencies follow UC-15. No cross-patient or unselected records are returned.
- **Postconditions.** Any released answer is traceable to permitted source versions and a confirmed receipt reference. No temporary dataset persists.
- **Related user stories.** S7.
- **Related requirements.** FR-09, FR-11, FR-12, FR-16, FR-17, FR-19, FR-20, FR-26, FR-27. Applicable NFRs are NFR-02, NFR-06, NFR-07, NFR-08, NFR-12, NFR-13, and NFR-16.

### UC-10 — Inspect Access History

- **Primary actor.** Patient.
- **Supporting actors or components.** Patient dashboard, gateway, private receipt storage, and ConsentManager.
- **Goal.** Review the details and verification outcome of the patient's gateway release attempts.
- **Trigger.** The patient opens their access history or a receipt entry.
- **Preconditions.** The patient is authenticated and entitled to view the history for the relevant records.
- **Main success flow.**
  1. The system retrieves the patient's private receipt details for the selected release.
  2. It displays the recipient, purpose, record versions, time, and recorded outcome.
  3. It reconciles the SHA-256 commitment to the exact encrypted receipt bytes with the confirmed ReleaseRecorded event for the same release and displays the verification result.
- **Alternative flows.** An empty history has its own state. A confirmed anchor followed by an interrupted response is shown as an attempted release with delivery unconfirmed. Historical entries remain visible after grant expiry or revocation.
- **Exception and rejection flows.** Deny access to another patient's history. Report a commitment mismatch, absent confirmed anchor, or unavailable chain or receipt store as distinct outcomes. Only matching confirmed records may be presented as verified.
- **Postconditions.** The patient can distinguish verification of an authorised gateway release attempt from evidence of delivery. The receipt cannot establish human viewing, subsequent use, or absence of onward sharing.
- **Related user stories.** S8.
- **Related requirements.** FR-20, FR-21. Applicable NFRs are NFR-02, NFR-05, NFR-06, NFR-13, NFR-15, and NFR-16.

### UC-11 — Request Research Access

- **Primary actor.** Researcher.
- **Supporting actors or components.** Named patient, gateway, development wallet, and ResearchSettlement.
- **Goal.** Present a specific, funded, one-patient export request for a separate patient decision.
- **Trigger.** The researcher submits the terms of a proposed research export.
- **Preconditions.** The researcher is authenticated and has sufficient valueless test credits to fund the agreed fee.
- **Main success flow.**
  1. The researcher identifies one patient and specifies the study purpose, versions, requested fields, expiry, and test-credit fee.
  2. The gateway validates the terms and protects the detailed request off-chain. The researcher signs funding of the fee into local escrow for the request's version scope.
  3. The system presents the request terms and confirmed funding state to the named patient for review.
- **Alternative flows.** The researcher may cancel before funding. An unused funded request that expires is eligible for a refund to the original researcher under the contract's expiry rules.
- **Exception and rejection flows.** Invalid scope, fee, expiry, or insufficient credits prevent confirmed funding. A failed, rejected, or unconfirmed transaction is not shown as funded. A treatment grant does not satisfy this request, and direct identifiers cannot be exported.
- **Postconditions.** A valid funded request awaits separate patient approval. Funding creates no grant and releases no data.
- **Related user stories.** S9.
- **Related requirements.** FR-01, FR-22, FR-23, FR-24. Applicable NFRs are NFR-02, NFR-05, NFR-06, NFR-14, NFR-16, and NFR-20.

### UC-12 — Approve or Refuse Research Sharing

- **Primary actor.** Patient.
- **Supporting actors or components.** Requesting researcher, gateway, development wallet, ConsentManager, and ResearchSettlement.
- **Goal.** Give or withhold separate consent to the stated research export and compensation terms.
- **Trigger.** The named patient reviews a funded research request.
- **Preconditions.** The patient is authenticated, owns the requested versions, and can review the unexpired funded request.
- **Main success flow.**
  1. The dashboard presents the named researcher, study purpose, versions, requested fields, exclusions, expiry, and funded fee.
  2. The patient approves the request and signs a separate Research grant for the named researcher and the same version-set commitment as the funded request.
  3. After confirmation, the system records the approved decision. Any export remains subject to matching the approved scope and projection, a valid grant, and an eligible funded request.
- **Alternative flows.** The patient may refuse instead. Confirmed research refusal creates no grant and refunds the escrowed fee to the researcher through the settlement contract.
- **Exception and rejection flows.** Treatment permission cannot substitute for research approval. A mismatched scope, invalid or expired request, unauthorised actor, or failed signature or transaction prevents the proposed approval or refusal from being shown as confirmed.
- **Postconditions.** The confirmed decision either permits a later eligible research release under the separate grant or closes the request by refusal. Approval alone releases no data and pays no credits.
- **Related user stories.** S9.
- **Related requirements.** FR-11, FR-12, FR-22, FR-23, FR-24. Applicable NFRs are NFR-02, NFR-05, NFR-06, NFR-07, NFR-14, and NFR-16.

### UC-13 — Release Research Export and Settle Credits

- **Primary actor.** Researcher.
- **Supporting actors or components.** Patient as credit beneficiary, trusted gateway, key service, private IPFS, ConsentManager, and ResearchSettlement.
- **Goal.** Release the approved one-patient projection and credit the agreed fee to the patient once.
- **Trigger.** The named researcher initiates the approved export.
- **Preconditions.** The researcher is authenticated. A separate confirmed Research grant and an unexpired funded request match the patient, researcher, and immutable version scope. The gateway can establish the approved study purpose and field projection.
- **Main success flow.**
  1. The gateway verifies the request and grant against the approved terms, checks ciphertext integrity, and authenticates decryption only for permitted versions.
  2. It prepares only the approved fields for the named patient and excludes direct identifiers.
  3. The gateway repeats the consent check immediately before release. If the check passes, the allowlisted gateway anchors the commitment to the encrypted receipt and waits for chain confirmation.
  4. After confirmation, the gateway attempts to transmit the approved export response.
  5. After the response attempt, the trusted gateway submits a release attestation for settlement only if the release is eligible. It uses the funded request and the same release identifier. The contract checks the attestation and current eligibility, credits the fee once, and emits a settlement event. Receipt and settlement references support inspection.
- **Alternative flows.** A repeat of a confirmed settlement reports the prior outcome without an additional transfer. An unused funded request may be refunded after expiry.
- **Exception and rejection flows.** Deny a treatment-only grant, unapproved fields or versions, incorrect patient or recipient, and missing, refused, revoked, expired, unfunded, or otherwise ineligible requests or grants. Reject an untrusted attester or missing release attestation. A failure before transmission blocks clinical content and settlement. An interruption after transmission begins is recorded as delivery unconfirmed. The receipt anchor alone cannot establish delivery or justify settlement for a failed release. Settlement eligibility and recovery after an interruption or an uncertain settlement outcome remain open as described in Section 2.
- **Postconditions.** A successful export exposes only permitted fields from authorised versions. A confirmed settlement credits the agreed valueless fee once for the release and funded request and is traceable to its event.
- **Related user stories.** S8, S9, S10, S12.
- **Related requirements.** FR-09, FR-11, FR-12, FR-20, FR-21, FR-22, FR-23, FR-24, FR-25, FR-26, FR-27. Applicable NFRs are NFR-02, NFR-05, NFR-06, NFR-07, NFR-13, NFR-14, NFR-16, and NFR-20.

### UC-14 — Correct a Health Record Version

- **Primary actor.** Patient.
- **Supporting actors or components.** Gateway, validator and mapper, key service, private IPFS, development wallet, and RecordRegistry.
- **Goal.** Preserve an immutable version history and prevent existing grants from expanding silently.
- **Trigger.** The patient submits a correction linked to one of their registered versions.
- **Preconditions.** The patient is authenticated and owns the predecessor version. The correction uses supported synthetic data.
- **Main success flow.**
  1. The gateway verifies the predecessor and validates and maps the corrected content as in UC-02.
  2. It follows UC-03 to produce a distinct encrypted envelope, CID, key, nonce, version identifier, and digest.
  3. The patient signs registration of the new version with its opaque predecessor reference. After confirmation, the system shows the new version and retains the earlier commitment.
  4. To share the correction, the patient must explicitly include the new version in a new grant.
- **Alternative flows.** The patient can keep the correction unshared. The old version remains traceable and the correction itself does not change earlier permissions.
- **Exception and rejection flows.** Reject a missing or foreign predecessor, invalid corrected data, or invalid registration. A failed or unconfirmed attempt leaves the previous version and its commitment intact.
- **Postconditions.** A confirmed correction is an immutable new version linked to its predecessor. No existing grant is extended to the correction.
- **Related user stories.** S11.
- **Related requirements.** FR-04, FR-05, FR-06, FR-07, FR-08, FR-11, FR-15. Applicable NFRs are NFR-01, NFR-02, NFR-05, NFR-06, NFR-10, and NFR-20.

### UC-15 — Handle Failures and Safe Retries

- **Primary actor.** Clinician or Researcher requesting a release.
- **Supporting actors or components.** Patient whose records are protected, gateway, key service, private IPFS, temporary dataset where used, and local contracts.
- **Goal.** Block unsafe transmissions or stop an interrupted response, report the known outcome, and support safe recovery without duplicate settlement.
- **Trigger.** A consent, integrity, dependency, or confirmation check fails during a query or export, or the actor retries an attempt with an uncertain outcome.
- **Preconditions.** There is a query or export attempt whose eligibility or outcome the gateway must evaluate.
- **Main success flow.**
  1. If a check fails before transmission begins, the gateway blocks the response, discards the prepared clinical content, and closes any temporary dataset. This path sends no clinical payload and triggers no settlement.
  2. If transmission has begun and the response is interrupted, the gateway stops sending, discards any remaining prepared content, closes any temporary dataset, and records delivery as unconfirmed. Some response bytes may already have reached the recipient. The receipt anchor alone does not establish delivery or justify settlement.
  3. The application distinguishes denial, integrity failure, service unavailability, delivery unconfirmed, and an authorised run with no matches. For a recoverable failure, the gateway reassesses current eligibility, integrity, and confirmation. Before retrying an operation with an uncertain outcome, it reconciles the receipt and any settlement against the recorded release identifier and, for research, the funded request. Recovery for interrupted delivery remains an open integration decision in Section 2.
  4. The gateway resumes only when all release conditions are satisfied. A confirmed settlement is reconciled with the existing record and is never repeated.
- **Alternative flows.** A revocation confirmed before the final check yields denial. An authorised zero-row result follows the empty path. The patient can inspect an anchored, interrupted response in access history with the delivery-unconfirmed status.
- **Exception and rejection flows.** Missing storage, failed key unwrap, stale or unreachable chain state, and unconfirmed audit anchoring block transmission. A digest mismatch or failed authenticated decryption produces an integrity failure before any clinical bytes are sent. A retry under an ineligible grant remains denied.
- **Postconditions.** The outcome is distinguishable without disclosing clinical data. Any repeated attempt remains subject to the full release controls and cannot create a duplicate settlement.
- **Related user stories.** S4, S7, S10, S12.
- **Related requirements.** FR-09, FR-12, FR-13, FR-17, FR-20, FR-25, FR-26, FR-27. Applicable NFRs are NFR-02, NFR-06, NFR-07, NFR-11, NFR-13, NFR-14, and NFR-16.

## 6. Cross-Cutting Security and Privacy Rules

1. **Identity and role.** Enforce authentication, ownership, and role at the gateway and caller checks at the relevant contract boundaries. Apply the same controls to direct API requests and browser flows. Wallet private keys remain in the wallet.
2. **Storage and disclosure.** Keep encrypted envelopes on private IPFS and key material, raw CIDs, detailed scope manifests, and private receipt data off-chain. Exclude clinical content, plaintext patient identifiers, raw CIDs, and encryption and wallet private keys from blockchain transactions, state, events, and routine logs. Verify the registered digest before authenticated decryption.
3. **Consent and time.** Bind the grant to its patient, named recipient, purpose, immutable record-version list via a scope commitment, and expiry. The gateway recomputes the commitment from the patient address and the complete immutable grant version list in canonical order. It verifies the result against the on-chain scope commitment and then checks that each version requested for release belongs to that verified list. Apply the confirmed local-chain time rule `now < expiresAt`. Confirmed revocation blocks subsequent checks, while recipients retain control of previously downloaded copies.
4. **Clinical query isolation.** Use only T1–T5 with validated, bound parameters and patient filtering. Reject arbitrary SPARQL, updates, and `SERVICE` federation. Decrypt only authorised versions and return only the applicable projection. Close and discard temporary consent-scoped datasets on success and failure. [Clinical SPARQL templates](#ref-queries)
5. **Release and receipt.** Check consent before decryption and again immediately before release. Obtain a confirmed receipt commitment before sending clinical content. The documented anchoring operation also validates the grant atomically on chain using the committed grant scope. Any membership check for particular versions remains the gateway's responsibility. Fail closed when a check or dependency cannot support a safe release. A receipt attests a gateway release attempt and provides no proof of human viewing or onward sharing. [Contract interface](#ref-contract)
6. **Research.** Require separate Research consent, a matching funded one-patient request, and an approved field projection that excludes direct identifiers. Settle valueless credits only on a valid trusted gateway attestation. Enforce the one-time payment constraint for both the release and the funded request.
7. **Outcome reporting.** Distinguish successful content, authorised empty results, denied requests, service unavailability, integrity failures, and delivery unconfirmed. Dependency or integrity failures detected before transmission block any clinical payload. An interruption during transmission leaves delivery unconfirmed. Every retry remains subject to release checks and duplicate-settlement protection.

## 7. User Story Coverage

Story identifiers follow the order of the proposal's stories and the labels in its acceptance tests. The mappings identify specified behaviour and do not constitute acceptance results. [Proposal](#ref-proposal)

| Story | Proposal intent | Use cases |
| --- | --- | --- |
| S1 | Validate a structured synthetic FHIR import and produce a traceable RDF representation. | UC-02 |
| S2 | Store an encrypted version, register its digest, and reject tampered envelopes or wrong keys. | UC-03 |
| S3 | Grant named, purpose-specific, version-scoped access until expiry. | UC-01, UC-04, UC-05 |
| S4 | Revoke future access and deny prepared releases that have yet to pass their final check. | UC-06, UC-15 |
| S5 | Show request and grant status without exposing clinical fields before permission is active. | UC-01, UC-04, UC-05, UC-07 |
| S6 | Return permitted recorded antibiotic use overlapping the previous twelve months, with source evidence. | UC-08 |
| S7 | Return the four other bounded clinical views and distinguish empty from denied or unavailable. | UC-09, UC-15 |
| S8 | Inspect and reconcile private receipt details with confirmed gateway release events. | UC-10, UC-13 |
| S9 | Present a narrow research request for a separate patient decision and enforce the approved projection. | UC-01, UC-11, UC-12, UC-13 |
| S10 | Credit the agreed fee once for an authorised research release and record the settlement. | UC-13, UC-15 |
| S11 | Create an immutable correction and require explicit consent to share the new version. | UC-14 |
| S12 | Fail closed and support safe retries on release failures. | UC-13, UC-15 |

Versioned artefacts and assigned ownership (NFR-17), traceability and acceptance evidence (NFR-18), and reproducible setup and demonstration (NFR-19) apply across the use cases. [System requirements](#ref-requirements)

## 8. References

- <a id="ref-proposal"></a>[CareConsent Project Proposal](../proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.json) — approved scope, user stories, acceptance cases, scenarios, and system models.
- <a id="ref-readme"></a>[Repository README](../README.md) — project status, planned modules, and prototype scope.
- <a id="ref-personas"></a>[CareConsent User Personas](user-personas.md) — role goals, access boundaries, and persona identifiers.
- <a id="ref-requirements"></a>[CareConsent System Requirements](requirements.md) — functional and non-functional requirement baseline.
- <a id="ref-contract"></a>[Contract-to-Gateway Interface Specification](contract-interface.md) — commitment formats, expiry, caller constraints, and settlement.
- <a id="ref-frontend"></a>[Frontend Screen Flow](design/frontend-screen-flow.md) — intended interactions, UI state rules, and provisional interface decisions.
- <a id="ref-queries"></a>[Clinical SPARQL Templates](../semantic/queries/README.md) — template parameters, scope isolation, and labelled query fixtures.
