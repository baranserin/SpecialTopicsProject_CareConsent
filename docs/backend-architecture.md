# CareConsent Backend — Architecture Decisions

**Module:** Encrypted storage and record verification (Epic: *Protect and verify stored record versions*)
**Owner:** Bahattin Baran Serin · **Second member:** Hasan Samet Yurtbilir
**Related:** [`contract-interface.md`](contract-interface.md), [`requirements.md`](requirements.md),
[`../semantic/queries/README.md`](../semantic/queries/README.md), [`../backend/README.md`](../backend/README.md)

This document records the backend design decisions so that other modules (contracts, frontend,
semantic model) can build against them. Decisions marked **To confirm** still need agreement with
the named member before code depends on them.

## 1. Component boundaries

| Component | Responsibility | Trust |
|---|---|---|
| Browser (React + MetaMask) | Patient signs `registerVersion`, `grantAccess`, `revokeGrant` directly against the contracts; signs the sign-in challenge | Untrusted client |
| Gateway (Spring Boot) | Validation, encryption, storage, consent checks, scoped queries, release receipts | **Trusted** plaintext boundary |
| Key service (inside the gateway) | Generates per-version keys and wraps them with the KEK | **Trusted** plaintext boundary |
| Private IPFS (2 Kubo nodes) | Stores and pins encrypted envelopes only | Untrusted for confidentiality |
| Contracts on Anvil | Version commitments, grant state, release commitments, settlements | Shared, append-only history |

The gateway cannot create patient consent: it only reads confirmed grant state and anchors release
receipts with its allowlisted signer. The prototype does not claim trustless or end-to-end private
computation (requirements §5).

## 2. Decisions

| # | Topic | Decision | Reason |
|---|---|---|---|
| D1 | Runtime | Java 21, Spring Boot 4.1.2, Maven wrapper (Maven 3.10.0) | Current LTS Java; Boot 4.1.x is the maintained line. The proposal names Java/Spring Boot. Pinned versions had been published for at least two weeks when chosen. |
| D2 | Package | `com.careconsent.gateway`, one sub-package per component (`crypto`, `keys`, `storage`, `manifest`, `chain`, `semantic`, `access`, `release`, `auth`, `api`) | Keeps the trust boundaries visible in the code layout. |
| D3 | Envelope format | `"CCE1"` magic (4 bytes) · format version `0x01` · 12-byte nonce · ciphertext ‖ 16-byte GCM tag | Self-describing, versioned, and rejectable before decryption. |
| D4 | Encryption | AES-256-GCM, fresh random 256-bit key and 96-bit nonce per record version, **AAD = versionId (32 bytes)** | FR-06/FR-15, NFR-01. Binding the versionId as AAD stops an envelope from being replayed under another version. |
| D5 | Digest | `ciphertextDigest = SHA-256(exact envelope bytes)` | `contract-interface.md` §3.1; independent of RDF serialisation order. |
| D6 | Verification order | Retrieve → compare digest with manifest **and** with the on-chain registration (`RecordRegistry.getVersion`: registered, same owner as the manifest, same digest) → only then decrypt | FR-09: no partial plaintext from a modified object. `getVersion` gives digest and owner in one read at one block, which is stricter than `verifyDigest` alone. |
| D7 | Identifiers | `versionId = sha256("CareConsent:Version:v1:" ‖ uuid)`; same scheme for release and request IDs | `contract-interface.md` §3.1; matches `semantic/tools/semref.py`. |
| D8 | Key management | Per-version data key (DEK) wrapped with a key-encryption key (KEK) using AES-GCM; KEK file path from `CC_KEK_PATH`, outside the repository; DEKs are zeroed after use. Wrapped key (`wrappedKeyRef`, 65 bytes): `"CCK1"` · `0x01` · 12-byte nonce · wrapped DEK ‖ tag, **AAD = versionId**. The KEK is loaded on first use; without it every key operation fails closed | NFR-04. A dev KEK is generated only in the `dev` profile. Binding the wrap to the versionId stops a wrapped key from being moved to another version's manifest entry. |
| D9 | Storage manifest | H2 table `storage_manifest` (file in `dev`, in-memory in tests) with `versionId, owner, resourceType, replacesVersionId, encrypted CID, wrappedKeyRef, ciphertextDigest, mappingVersion, createdAt, retired`. The CID is sealed with AES-GCM under the KEK, AAD = `"CareConsent:ManifestField:v1:cid:"` ‖ versionId (nonce ‖ ciphertext ‖ tag). Rows are append-only except `retired`, and `replacesVersionId` is a foreign key to an existing row | Class model: CIDs and wrapped keys are not public data. The API never returns a CID. Binding the sealed CID to its row stops one row's CID from being moved into another. |
| D10 | IPFS | Two Kubo nodes on a private network (swarm key, no public bootstrap); every envelope pinned on both | Proposal risk mitigation: availability and no public exposure. |
| D11 | Chain access | web3j 6.1 against Anvil (`chainId 31337`, verified before the first call); ABIs read from `contracts/abi/` via the classpath and checked at startup; reads go through a snapshot pinned to the latest block, whose timestamp is "now"; authorisation requires `now < expiresAt` | `contract-interface.md` §3.3; avoids clock skew between browser, gateway and chain, and never mixes two chain states in one decision. |
| D12 | scopeCommitment | `keccak256(abi.encode(address, bytes32[] sorted ascending))`, duplicates and zero entries rejected | Must equal the frontend's `models.ts` encoding byte for byte; checked with shared test vectors. |
| D13 | Sign-in | EIP-4361-style challenge with the exact message format of `frontend/src/wallet/wallet.ts` (checked against the frontend function's output); 128-bit single-use nonce, spent on the first attempt even if it fails; 5-minute expiry (`now < expiresAt`, server clock); domain and URI taken from the allowed request `Origin`; chain 31337 only; a separate `challengeToken`, not part of the signed text, must accompany the signature. Signer recovered with web3j (EIP-191, low-s only). Roles from configuration (`careconsent.auth.roles`); a genuine wallet without a role gets no session. Session = 30-minute opaque bearer token (32 random bytes), stored only as its SHA-256, not renewed | FR-01, FR-02, NFR-03, TC-AUTH-002 A01–A08. The challenge token binds the signature to the client that asked for it. Hashed tokens keep the session store harmless if dumped. Expiry uses the server clock because sign-in involves no chain state. |
| D14 | API results | `VALIDATION_FAILED` 422 · `DENIED` 403 · `NO_MATCH` 200 with empty rows · `INTEGRITY_FAILURE` 409 · `UNAVAILABLE` 503 · `UNAUTHENTICATED` 401 | FR-27, NFR-16: empty, denied and unavailable stay distinguishable. |
| D15 | Logging | Code logs only shortened identifiers; a Logback converter masks CIDs and truncates 32-byte hex values in every message; error responses never carry exception text | NFR-06 safety net. |
| D16 | HTTP security | No local accounts, no HTTP Basic or form login, no cookies or HTTP session. Public: `/api/health`, `POST /api/auth/challenge`, `POST /api/auth/verify`; everything else needs a bearer session, and endpoints restrict roles with `@PreAuthorize`. JSON 401 `UNAUTHENTICATED` / 403 `DENIED`. CORS limited to the frontend origin | NFR-02: fail closed. |
| D17 | Encrypted payload | JSON `{ "mappingVersion": "careconsent-fhir-rdf:0.2", "fhirResource", "rdfTurtle" }` per record version, one version per clinical resource; the record node is `urn:careconsent:this-version` and the patient profile carries no birth date (agreed in `semantic/mappings/fhir-to-rdf.md`) | Lets the query path load RDF without re-mapping while keeping the FHIR source for display. |
| D18 | Java port of validation/mapping | Backend: `FhirImportValidator` (R01–R13), `FhirRdfMapper`, `ShapesCheck` (Jena SHACL with the catalogue), `HealthRecordImporter`. Shapes, catalogue and queries are read in place from `semantic/` at build time, never copied. Parity tests: N01–N20 exact `(rule, field)`, p01–p03 isomorphic with `fixtures/mapped/`, all 50 acceptance bundles valid and conformant | `semref.py` states the production code is Java + Jena in `backend/`; the Python reference stays the oracle. |
| D19 | Store order and corrections | Validate → wrap a fresh DEK (key-service failures stop the store before IPFS) → encrypt → digest → pin on both nodes → insert the manifest row (on failure, unpin). A correction must name a predecessor of the same owner and resource type, and it receives a fresh versionId, DEK, nonce, digest and CID. An unknown predecessor and another owner's version get the same `VALIDATION_FAILED` answer | FR-15/S11: earlier records never change silently. The identical answer means a caller cannot probe for other patients' versionIds. |
| D23 | Import order and patient binding | Shape → R01–R13 → one Patient → map + SHACL → wallet/patient binding → store each resource. A wallet speaks for one synthetic patient id: from `careconsent.records.patient-bindings`, else bound by its first accepted import; a patient id bound to one wallet cannot be imported by another. Bindings keep the patient id sealed with the KEK and look it up by a SHA-256 key | TC-IMP-002 (no pin on rejection), TC-IMP-003 (another patient's data is denied). Binding only after all checks means a rejected bundle binds nobody. |
| D20 | Development endpoint | `POST /api/dev/storage/roundtrip` exists only in the `dev` profile, has its own filter chain that admits only loopback callers, and returns the registration payload plus a match flag, never a CID, key or content | Demonstrates the encrypted IPFS round-trip milestone without opening a path in any other profile. |
| D21 | Gateway transactions | Only `recordRelease` and `settleResearch`, signed with the allowlisted gateway key from `CC_GATEWAY_PRIVATE_KEY`. Simulate with `eth_call` first; sign locally (EIP-155, chain 31337); confirmed only by a mined receipt with status 1 within the receipt timeout; one transaction at a time so nonces never race. A timeout is `UNAVAILABLE` with an unknown outcome | FR-12, FR-20: nothing is reported as recorded before the chain confirms it. Wallet transactions never pass through the gateway. |
| D22 | Contract errors | Reverts are decoded to the custom error name using the error selectors of all three ABIs; arguments are dropped. `DENIED` 403 for refusals, `UNAVAILABLE` 503 for a gateway that is not allowlisted | Distinguishable failures without echoing ids or addresses. |

## 3. Release state machine (`ReleasePipeline` + `ResponseTransmitter`)

`Requested → Checked → Prepared → Rechecked → ReceiptConfirmed → ResponseAttempted`

1. **Checked (`ConsentGuard`):** Evaluates one fresh chain snapshot (`now < expiresAt`, not revoked, matching patient/grantee/purpose, immutable scope commitment, registered non-retired versions). For research exports, `checkResearch` reads the funded request and Research grant at the same block. `ReleasePipeline` compares the requested study purpose, fields and versions with the fixed terms and asks `ReleaseRepository` about previous use of that grant for another request. The initial check precedes key access. The grant signature covers the version scope. It cannot distinguish two studies with the same parties and scope. The lookup and receipt insertion are separate operations, so concurrent first use is outside the sequential guarantee.
2. **Prepared (`StoragePipeline` + `QueryService` / `ResearchProjection`):** Each scoped version is fetched from private Kubo, verified against both manifest and on-chain `RecordRegistry` digest and owner before key unwrap and AES-256-GCM decryption. Clinical queries execute on a fresh in-memory Apache Jena `Dataset` closed in a `finally` block on both success and failure (`datasetsOpened == datasetsClosed`). Research exports project only allowlisted fields and strip identifiers/references.
3. **Rechecked:** Repeats the exact consent check (and per-request grant check for research) against a fresh block snapshot. Revocation or expiry between checks discards the prepared response with zero bytes sent and zero on-chain release.
4. **ReceiptConfirmed:** Seals the private `ReleaseReceipt` JSON under the KEK (AAD = `releaseId`), computes `receiptCommitment = SHA-256(encryptedReceipt)`, persists it to `release_receipt`, and waits for a mined `ConsentManager.recordRelease` transaction (status 1). A contract revert marks the row `REJECTED` (`403 DENIED`, or `503` for `UnauthorizedGateway`); an RPC error or timeout marks it `UNCONFIRMED` (`503 UNAVAILABLE`). Nothing is transmitted unless anchoring confirms.
5. **ResponseAttempted (`ReleaseController` + `ResponseTransmitter`):** Writes and flushes the HTTP response body only after `ReceiptConfirmed`. If writing succeeds, `delivery_status` becomes `RELEASED`. If writing fails after transmission starts (`IOException`), `delivery_status` becomes `DELIVERY_UNCONFIRMED` (the on-chain commitment remains valid and verifiable; the gateway does not claim zero bytes reached the recipient).
6. **Post-response research settlement (decision K4):** For `Kind.RESEARCH`, `ResearchSettlement.settleResearch(requestId, releaseId)` runs **only after** a completed HTTP write (`delivery_status = RELEASED`). Interrupted deliveries set `settlement_state = WITHHELD` and pay nothing. Safe settlement retry (`POST /api/research/exports/{releaseId}/settlement`) checks `isReleaseSettled(releaseId)` on chain first so an already-settled release reconciles idempotently without sending a second transaction.

Any failed identity, scope, purpose, integrity or dependency check before `ResponseAttempted` ends in `403 DENIED`, `409 INTEGRITY_FAILURE`, or `503 UNAVAILABLE` with no clinical content released. Races after the final `recordRelease` confirmation remain an explicit boundary (requirements §5).

## 4. Out of scope for the backend

Live hospital integrations, real patient data, public-chain deployment, real-money payments,
arbitrary SPARQL, and any guarantee that copies already downloaded can be recalled.
