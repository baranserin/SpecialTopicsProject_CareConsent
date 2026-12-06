# CareConsent Gateway — HTTP API

Base URL in development: `http://localhost:8080`. All bodies are JSON (`Content-Type: application/json`).
This document grows with each backend phase; it currently covers health, wallet sign-in, the
patient's records, and access requests with consent scopes.

- [Conventions](#conventions)
- [Health](#health)
- [Wallet sign-in](#wallet-sign-in)
- [Records](#records)
- [Access requests and consent](#access-requests-and-consent)
- [Connecting the frontend](#connecting-the-frontend)

## Conventions

### Authentication

Except for the health check and the two sign-in calls, every endpoint needs a session token:

```
Authorization: Bearer <token>
```

The token comes from `POST /api/auth/verify` and lasts 30 minutes. It is not renewed: sign in again
after it expires. The gateway keeps sessions in memory, so a restart also ends them.

### Errors

Every failure has the same body. `message` is a fixed, human-readable text. It never contains
exception details, stored content, CIDs or other users' identifiers.

```json
{ "code": "UNAUTHENTICATED", "message": "sign in with your wallet to use this endpoint" }
```

| HTTP | `code` | Meaning |
|---|---|---|
| 401 | `UNAUTHENTICATED` | No token, unknown or expired token, or the sign-in attempt failed |
| 403 | `DENIED` | Signed in, but this role may not do this; or the wallet has no role on the gateway; or a contract refused |
| 422 | `VALIDATION_FAILED` | Missing or malformed input (the message names the field); a rejected FHIR import also lists `errors` |
| 409 | `INTEGRITY_FAILURE` | Stored data failed an integrity check; nothing was released |
| 503 | `UNAVAILABLE` | A dependency (IPFS, key service, database, chain) is unavailable, or too many sign-ins are pending |
| 200 | `NO_MATCH` | (Query endpoints, later phase) the request was allowed but nothing matched |

### CORS

Browsers may call the API only from the origins in `CC_CORS_ALLOWED_ORIGINS` (default
`http://localhost:5173`, the Vite dev server). Requests from other origins are refused with 403 before
reaching the gateway logic. Allowed methods: `GET`, `POST`; allowed headers: `Authorization`,
`Content-Type`. No cookies are used.

## Health

### `GET /api/health` — public

```json
{ "status": "UP" }
```

Says only that the gateway is running. It does not report on IPFS, the chain or the key service.

## Wallet sign-in

Requirements: FR-01, FR-02, NFR-03. Tests: TC-AUTH-001, TC-AUTH-002 (variants A01–A08).

```
Browser                         Gateway                               MetaMask
  │ POST /api/auth/challenge ──▶ │ new nonce, challengeToken
  │ ◀── message, nonce, … ────── │
  │ personal_sign(message) ─────────────────────────────────────────▶ │
  │ ◀──────────────────────────────────────────────── signature ───── │
  │ POST /api/auth/verify ─────▶ │ checks nonce (spent), token, text,
  │                              │ expiry, origin, signer, role
  │ ◀── token, role, expiresAt ─ │
```

The wallet's private key never leaves MetaMask. The gateway sees only the public message and the
signature.

### `POST /api/auth/challenge` — public

Request:

```json
{ "address": "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC", "chainId": 31337 }
```

| Field | Rule |
|---|---|
| `address` | `0x` + 40 hex digits; any letter case |
| `chainId` | Must be `31337` (Anvil). Anything else → 422 `VALIDATION_FAILED` |

Response `200`:

```json
{
  "message": "localhost:5173 wants you to sign in with your Ethereum account:\n0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC\n\nSign in to CareConsent. This signature only proves that you control this wallet. It does not send a transaction, grant access or share any health data.\n\nURI: http://localhost:5173\nVersion: 1\nChain ID: 31337\nNonce: 9f2c4e…(32 hex)\nIssued At: 2026-12-05T20:30:00.000Z\nExpiration Time: 2026-12-05T20:35:00.000Z",
  "nonce": "9f2c4e…(32 hex)",
  "domain": "localhost:5173",
  "uri": "http://localhost:5173",
  "address": "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC",
  "chainId": 31337,
  "issuedAt": "2026-12-05T20:30:00.000Z",
  "expiresAt": "2026-12-05T20:35:00.000Z",
  "challengeToken": "kX3v…(43 base64url characters)"
}
```

- `message` is exactly what `buildChallengeMessage` in `frontend/src/wallet/wallet.ts` produces for the
  same inputs (EIP-4361 style). `ChallengeMessageTest` checks this character for character against
  output of the frontend function. **Sign `message` as received; do not rebuild it.**
- `domain` and `uri` come from the request's `Origin` header (it must be an allowed origin). Without an
  `Origin` header (scripts, curl) the gateway uses `CC_AUTH_DEFAULT_ORIGIN`.
- `address` is returned in EIP-55 checksum form.
- `issuedAt`/`expiresAt` use JavaScript's `Date.toISOString()` format. The challenge is valid for 5 minutes.
- `challengeToken` is a secret for this browser tab. It is **not** part of the signed text. Keep it in
  memory and send it back to `/verify`. It ties the signed challenge to the client that requested it
  (A08).

### `POST /api/auth/verify` — public

Request:

```json
{
  "nonce": "9f2c4e…",
  "message": "<message from /challenge, unchanged>",
  "signature": "0x…(65 bytes: r ‖ s ‖ v)",
  "challengeToken": "kX3v…"
}
```

Response `200`:

```json
{
  "token": "Qm9i…(43 base64url characters)",
  "tokenType": "Bearer",
  "address": "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC",
  "role": "patient",
  "chainId": 31337,
  "signedInAt": "2026-12-05T20:31:02.118Z",
  "expiresAt": "2026-12-05T21:01:02.118Z"
}
```

`role` is `patient`, `clinician` or `researcher`, the same names as `Role` in the frontend.

The nonce is spent on the first attempt, **whether it succeeds or not**. After any failure, request a
new challenge.

| Situation (TC-AUTH-002) | Result |
|---|---|
| A01 valid signature over the current challenge | 200, session |
| A02 altered signature bytes | 401 `UNAUTHENTICATED` |
| A03 submitted at or after `expiresAt` | 401 `UNAUTHENTICATED` |
| A04 nonce already used (also after a failed attempt) | 401 `UNAUTHENTICATED` |
| A05 message edited for another domain, or `/verify` called from a different origin than `/challenge` | 401 `UNAUTHENTICATED` |
| A06 message edited for another chain | 401 `UNAUTHENTICATED` (and `/challenge` refuses other chains with 422) |
| A07 signed by a different account than the challenged one | 401 `UNAUTHENTICATED` |
| A08 `challengeToken` from another challenge, or missing | 401 `UNAUTHENTICATED` (missing → 422) |
| Genuine signature, but the wallet has no role on this gateway | 403 `DENIED`, no session |
| Missing field | 422 `VALIDATION_FAILED` |

### `GET /api/auth/session` — any signed-in role

Returns the current session without the token, e.g. to restore the UI after a page reload:

```json
{ "address": "0x3C44…93BC", "role": "patient", "chainId": 31337,
  "signedInAt": "2026-12-05T20:31:02.118Z", "expiresAt": "2026-12-05T21:01:02.118Z" }
```

### `POST /api/auth/logout` — any signed-in role

Ends the session. `204 No Content`; the token stops working immediately.

### Roles

The wallet → role mapping is configuration (`careconsent.auth.roles`). With no profile, it is empty
and no wallet can sign in. The `dev` profile maps the synthetic Anvil accounts:

| Anvil account | Address | Role |
|---|---|---|
| #2 | `0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC` | `patient` |
| #3 | `0x90F79bf6EB2c4f870365E785982E1f101E93b906` | `clinician` |
| #4 | `0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65` | `researcher` |

Account #0 (contract admin) and #1 (gateway signer) cannot sign in. Endpoints in later phases are
restricted per role; calling one with the wrong role returns 403 `DENIED`.

## Records

Package `records/` (HTTP) and `semantic/` (validation and mapping). Patients only (`ROLE_PATIENT`), and
always the signed-in wallet's own data: no endpoint takes an owner field.

### Import pipeline

An import follows `semantic/mappings/fhir-to-rdf.md` §Pipeline. Every check runs before anything is stored,
so a rejected bundle causes no pin and no manifest row (TC-IMP-002):

1. The body must be a FHIR R4 `Bundle` with an `entry` array.
2. Layer 1 rules R01–R13 (`FhirImportValidator`, a line-by-line port of `semantic/tools/semref.py`,
   evaluated with today's UTC date). Parity: N01–N20 each give exactly their expected `(rule, field)`, and
   p01–p03 plus the 50 acceptance bundles give none.
3. Exactly one `Patient` and at least one clinical resource.
4. Every clinical resource is mapped to RDF (`FhirRdfMapper`, mapping `careconsent-fhir-rdf:0.2`) and the
   whole graph is checked with Apache Jena SHACL against `semantic/shapes/careconsent-shapes.ttl` and the
   terminology catalogue (`ShapesCheck`). The mapper's output is isomorphic with
   `semantic/fixtures/mapped/p01–p03.ttl`. A code outside the catalogue fails here.
5. The bundle's patient must be the wallet's patient (TC-IMP-003). A wallet is bound to one synthetic
   patient id: from `careconsent.records.patient-bindings` (dev: Anvil #2 → `P01`), or else by its first
   accepted import. The binding is stored with the patient id encrypted; a patient id bound to one wallet
   cannot be imported by another.
6. Each clinical resource becomes its own encrypted version through the storage pipeline. The encrypted
   payload is UTF-8 JSON:

```json
{ "mappingVersion": "careconsent-fhir-rdf:0.2",
  "fhirResource": { "resourceType": "MedicationStatement", "id": "ms02", "...": "..." },
  "rdfTurtle": "<urn:careconsent:this-version> a cc:MedicationExposure ; cc:subject <https://careconsent.example/id/patient/P01> ; ..." }
```

The record node is named `urn:careconsent:this-version` because the versionId is assigned while storing;
a reader replaces it with `https://careconsent.example/id/version/<versionId hex>`. The payload carries no
birth date, name or gender.

### `POST /api/records/import` — patient

Body: the FHIR Bundle (e.g. `semantic/fixtures/valid/p01.fhir.json`). Response 200: one entry per clinical
resource, with the arguments the patient's wallet passes to `VersionRegistry.registerVersion`:

```json
[ { "versionId": "0x…", "ciphertextDigest": "0x…", "replacesVersionId": "0x0000000000000000000000000000000000000000000000000000000000000000",
    "resourceType": "MedicationStatement", "sourceResource": "MedicationStatement/ms02" } ]
```

Until the wallet registers a version, it is listed as `pending` and is never released.

Rejected bundle, 422:

```json
{ "code": "VALIDATION_FAILED", "message": "the bundle failed import validation; nothing was stored",
  "errors": [ { "rule": "R10", "field": "Observation.valueQuantity.value",
                "message": "quantity value is not numeric" } ] }
```

`rule` is `R01`…`R13`, or `SHACL` with `field` = `<NodeShape> <path>` (e.g. `VersionShape cc:subject`).
Other answers: 422 without `errors` for a body that is not a Bundle, has no or several Patients, or no
clinical resources; 403 `DENIED` for another patient's bundle; 503 `UNAVAILABLE` if IPFS, the key service
or the database is down.

### `POST /api/records/versions/{versionId}/corrections` — patient

Body: a Bundle with the Patient and exactly one clinical resource of the same type as `versionId`.
The same checks run; the result is a new version with `replacesVersionId = versionId` (S11, FR-15). The
earlier version is not changed. An unknown predecessor, another patient's version or another resource
type is `VALIDATION_FAILED`.

### `GET /api/records` — patient

The wallet's records in the shape of `HealthRecord[]` from `frontend/src/types/models.ts`:

```json
[ { "recordKey": "0x…", "resourceType": "MedicationStatement", "title": "Ciprofloxacin",
    "versions": [ { "versionId": "0x…", "owner": "0x3c44…93bc", "ciphertextDigest": "0x…",
                    "replacesVersionId": "0x0000000000000000000000000000000000000000000000000000000000000000", "registeredAt": 1764000000, "retired": false,
                    "resourceType": "MedicationStatement", "recordedAt": "2025-12-01T00:00:00Z",
                    "status": "completed",
                    "summary": "Ciprofloxacin, 2025-11-24T00:00:00Z → 2025-12-01T00:00:00Z.",
                    "source": "Imported FHIR bundle (MedicationStatement/ms02)",
                    "registration": "registered" } ] } ]
```

- `recordKey` is the first versionId of a correction chain; corrections are listed under it, oldest first.
- `title` is the catalogue label of the record's code.
- Clinical fields come only from a version loaded with full verification (manifest digest, registered on
  chain by this wallet with the same digest). `registration` is `registered`, `pending` (not yet
  registered), `mismatch` (registered with another owner or digest) or `integrity-failure` (stored bytes
  failed verification). For the last three, `summary` is empty and `recordedAt` / `status` are null.
- No CID, key or nonce is ever returned.

### `GET /api/records/versions/{versionId}/registration` — patient

Compares the chain with the gateway's manifest for one of the wallet's versions:

```json
{ "versionId": "0x…", "resourceType": "Condition", "ciphertextDigest": "0x…", "replacesVersionId": "0x0000000000000000000000000000000000000000000000000000000000000000",
  "registered": true, "ownerMatches": true, "digestMatches": true, "retired": false, "registeredAt": 1764000000 }
```

An unknown versionId and another patient's versionId get the same 403 `DENIED`. A malformed or zero
versionId is 422.

## Access requests and consent

A request is never a grant, and no endpoint in this section returns a health field (FR-14). Clinical
data leaves the gateway only through the release path (phase 9), after the consent check below.

### Flow

**Treatment** requests live off-chain at the gateway:

1. The clinician sends `POST /api/access-requests` → `pending`.
2. The patient either refuses it (`POST /api/access-requests/{id}/refuse` → `refused`) or approves it:
   1. `POST /api/scopes` with the versions to share. These may be fewer than were requested, but never
      others. The response gives the `scopeCommitment`.
   2. The wallet signs `ConsentManager.grantAccess(grantId, clinician, Treatment, scopeCommitment, expiresAt)`.
   3. After confirmation, `POST /api/access-requests/{id}/grant` with `{ grantId }`.
3. From then on, the request's status is the grant's on-chain status: `active`, `expired` or `revoked`.

**Research** requests live on chain:

1. The researcher funds the request with their own wallet (`fundResearchRequest`).
2. The researcher fixes the terms with `POST /api/research-requests/{requestId}/terms`.
3. The patient refuses on chain (`refuseResearchRequest`), or approves by signing a separate Research
   grant over the same `scopeCommitment`.

The gateway never signs either of these patient or researcher transactions.

### `POST /api/scopes` — patient

```json
{ "versionIds": ["0x…", "0x…"] }
```
→ 200
```json
{ "scopeCommitment": "0x…", "patient": "0x3c44…93bc", "versionIds": ["0x…", "0x…"] }
```

- `scopeCommitment = keccak256(abi.encode(patient, sortedVersionIds))`. This is the same value the
  frontend's `computeScopeCommitment` produces.
- `versionIds` in the response are sorted the way they are committed.
- Every version must be the wallet's own, registered on chain by the wallet with the stored digest, and
  not retired.
  - An unknown version or another patient's version → 403 `DENIED`.
  - A version that is unregistered, has a mismatched digest or is retired → 422.
- The gateway stores the list sealed under the KEK and never changes it. Registering the same list
  again returns the same commitment.

### `POST /api/access-requests` — clinician

```json
{ "patient": "0x3C44…93BC", "purpose": "treatment", "versionIds": ["0x…"], "requestedDays": 30 }
```
→ 201 with the request (shape below).

- `purpose` may be omitted. It must not be research: research requests are funded on chain.
- `patient` must be a patient account on this gateway.
- `versionIds` must have 1–256 distinct, non-zero entries.
- `requestedDays` must be 1–365.
- Version ownership is not checked here, so a request reveals nothing about which versions exist.

### `GET /api/access-requests` — any signed-in role

Returns the caller's own requests:
- **Patient:** treatment requests addressed to them, and research requests about them that have terms.
- **Clinician:** the requests they made.
- **Researcher:** their research requests that have terms.

Each item extends `AccessRequestItem` from `frontend/src/api/requests.ts`:

```json
{ "requestId": "0x…", "kind": "treatment", "requester": "0x90f7…b906", "requesterLabel": "Clinician 0x90f7…b906",
  "patient": "0x3c44…93bc", "purpose": 1, "versionIds": ["0x…"], "requestedAt": 1800000000,
  "requestedDays": 30, "status": "pending", "grantId": null,
  "scopeCommitment": null, "studyPurpose": null, "fields": null, "expiresAt": null, "fee": null }
```

| `kind` | `status` values | Extra fields |
|---|---|---|
| `treatment` | `pending`, `refused`, then the linked grant's `active`, `expired` or `revoked` | `requestedDays`, `grantId` |
| `research` | The chain's `funded`, `refused`, `settled`, `refunded` or `expired` | `scopeCommitment`, `studyPurpose`, `fields`, `expiresAt`, `fee` (test credits, as a string) |

Every time comes from the chain, never from the server clock. If the chain cannot be read, the response
is 503.

### `POST /api/access-requests/{requestId}/refuse` — patient

Refuses one of the patient's own pending treatment requests and returns it as `refused`.
- Another patient's request and an unknown request get the same 403 `DENIED`.
- A request that is no longer pending → 422.

### `POST /api/access-requests/{requestId}/grant` — patient

Body: `{ "grantId": "0x…" }`. Links a confirmed grant to a pending request and returns the request with
`status: "active"`.

The grant must:
- belong to this patient;
- be a Treatment grant to the requesting clinician;
- be active at the latest block;
- have its scope registered at `/api/scopes`;
- name only versions from the request.

A grant can be linked to one request only. Any other case → 422.

### `POST /api/research-requests/{requestId}/terms` — researcher

```json
{ "studyPurpose": "Synthetic medication-use study",
  "fields": ["medicationCodeableConcept", "effectivePeriod"],
  "versionIds": ["0x…"] }
```
→ 200 with the research item.

This implements decision K3: the gateway binds the terms to the funded `requestId`.
- The request must already be funded on chain by the caller and still be `funded`.
- `scopeCommitment(patient, versionIds)` must equal the commitment the request was funded with. The list
  then becomes that commitment's scope manifest.
- `fields` must come from the research allowlist: `medicationCodeableConcept`, `effectivePeriod`,
  `status`, `code`, `category`, `clinicalStatus`, `verificationStatus`, `onsetDateTime`,
  `abatementDateTime`, `effectiveDateTime`, `valueQuantity`, `interpretation`, `criticality`.
  Direct identifiers (`subject`, `identifier`, names, notes) are never allowed.
- Terms cannot change once stored. Sending the same terms again is a no-op. Different terms → 403
  `DENIED`.
- Another researcher's request and an unknown request → 403 `DENIED`.

### Consent check (gateway internal, used by the release path)

`ConsentGuard.check(grantId, caller, purpose, patient, versionIds)` reads one chain snapshot. It stops
at the first failing step:
1. The request names at least one version and no version twice.
2. The grant exists.
3. The grantee is the caller.
4. The purpose matches.
5. The owner is the patient being asked about.
6. The grant is neither revoked nor expired. The rule is `now < expiresAt`, with `now` taken from the
   block.
7. The stored scope recomputes to the grant's commitment over the **full** list.
8. `isAccessAuthorized` agrees.
9. Every requested version is in the list.
10. Every requested version is still registered by the patient with the stored digest, and not retired.

It reads no key and decrypts nothing. If the chain is unavailable, it throws and the call fails closed
with 503. The TC-CON-002 rows are covered in `ConsentDecisionMatrixTest`:
- C06–C21 are tested at the guard.
- C22–C23 are tested over HTTP in `AccessEndpointsTest`.
- C15a, C15b and C20's transmission boundary need the release path (phase 9).

## Connecting the frontend

`gatewayChallengeService` in `frontend/src/wallet/wallet.ts` can call these endpoints when
`VITE_USE_MOCK=false`:

1. `requestChallenge(address, chainId)` → `POST /api/auth/challenge` with
   `{ address, chainId: Number(chainId) }`. Map the response to `WalletChallenge`
   (`chainId: BigInt(r.chainId)`, `issuedAt: new Date(r.issuedAt)`, `expiresAt: new Date(r.expiresAt)`),
   and keep `challengeToken` next to it.
   Before signing, check that `r.address` is the selected account, that `r.domain === window.location.host`
   and that `r.chainId` matches the wallet's chain.
2. `signInWithWallet` already signs `challenge.message`; no change needed.
3. `verify(challenge, signature)` → `POST /api/auth/verify` with
   `{ nonce, message, signature, challengeToken }`. Map the response to `WalletSession`
   (`verifiedBy: "gateway"`) and keep `token` in memory (not in `localStorage`).
4. Send `Authorization: Bearer <token>` on every other API call. On 401, sign in again.
5. When MetaMask reports `accountsChanged` or `chainChanged`, call `POST /api/auth/logout` and drop the
   token. The gateway cannot see wallet changes itself (TC-AUTH-001 step 3).

Quick manual check with curl (no browser, so the default origin is used):

```bash
curl -s -X POST http://localhost:8080/api/auth/challenge \
     -H 'Content-Type: application/json' \
     -d '{"address":"0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC","chainId":31337}'
```
