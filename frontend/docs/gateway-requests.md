# Frontend → other modules: what is still needed

Owner of this list: Elif Naz Akdora (E5, frontend). Written 2026-12-06 against `origin/gateway_api`
at `c9938a0` and `origin/main` at `ac819eb`. The frontend does not change `backend/`, `contracts/`,
`semantic/` or shared docs; everything below is a request to the module owner.

## What the frontend already uses (live mode, `VITE_USE_MOCK=false`)

| Endpoint | Used for | Checked by |
|---|---|---|
| `POST /api/auth/challenge`, `POST /api/auth/verify` | Wallet sign-in; role from the gateway | `tests/gateway.test.mjs`, `tests/gateway/run.mjs` (A01, A04, A06, A07, A08, no-role 403, CORS) |
| `POST /api/auth/logout` | On account or network change, sign-out, expiry | `tests/gateway/run.mjs` (old token → 401) |
| `GET /api/records` | My records, registration state per version | both |
| `POST /api/records/import` | Import screen; rule/field errors; pending versions | both (N01, p02 refused, P01 × 25) |
| `POST /api/records/versions/{id}/corrections` | Correct a registered version | both |
| `GET /api/records/versions/{id}/registration` | Confirm owner and digest after each wallet registration | both |

`GET /api/auth/session` is not used: the token is kept in memory only, so after a reload the person
signs in again.

## Bugs and questions for the gateway (Bahattin)

1. **Bug: registration state depends on the computer's language.** `RecordsService.java:74` uses
   `name().toLowerCase()`. On a JVM with a Turkish default locale `REGISTERED` becomes `regıstered`
   (dotless ı), and the app correctly refuses the answer as unreadable, so My records shows
   "unavailable". Fix: `toLowerCase(Locale.ROOT)`. Workaround until then: start the gateway with
   `-Duser.language=en -Duser.country=US`. Found 2026-12-06 on a Windows machine with Turkish locale.
2. **Question: importing the same bundle twice** creates a second, unrelated record for every resource
   (new keys and ids). Is that intended, or should a resource that is already stored be refused (and
   changed only through the corrections endpoint)? The app shows what the gateway returns.
3. **Suggestion:** `summary` contains raw ISO timestamps (`2026-08-01T08:00:00Z`). A date-only form
   would read better; the app shows the text as received.

## Endpoints still missing (needed for the 2026-12-09 / 12-11 demo)

Each item lists what the frontend needs to show; names and shapes are proposals, the owner decides.
Until they exist, the matching buttons stay disabled and labelled "Gateway · feature not available yet".

### 1. Treatment access requests (FR-10, FR-14, S3, S5) — gateway

- Clinician: create a request `{ patient, purpose: "treatment", versionIds[], requestedDays }`.
- Patient: list requests addressed to them (requester, purpose, versions, requested duration, time).
- Patient: refuse a request. Approve = the patient signs `grantAccess` on chain, then tells the
  gateway `{ requestId, grantId }` so the request becomes linked to the grant.
- Clinician: list own requests with state `pending | refused | active | expired | revoked`, the last
  three derived from the linked grant on chain. **No health field before the grant is active.**
- Frontend today: patient inbox shows synthetic requests labelled "Demo data"; Send request disabled.

### 2. Clinical queries T1–T5 (FR-16–FR-20, FR-27, S6, S7, S12) — gateway + semantic (Ayset)

- `POST /api/queries/{templateId}` with `{ grantId, evaluationTime, interval }` (only parameters, never
  SPARQL text).
- Answer kinds that the UI must tell apart: rows / `NO_MATCH` (authorised, empty) / `DENIED` /
  `UNAVAILABLE`. Each row: versionId, the template's projected fields, source dates.
- With a successful release: `releaseId` and the receipt transaction or block, so the clinician screen
  can say the receipt was anchored before the data arrived.
- Frontend today: template picker with chain-time interval; Run question disabled.

### 3. Release receipts for the patient (FR-21, NFR-13, S8) — gateway

- **Agreed (IR-03, 2026-12-07):** `receiptCommitment = sha256(exact encrypted receipt bytes)`. The
  gateway sends those bytes as `encryptedReceipt` (standard base64) next to `details` and
  `deliveryStatus`, which are not hashed. Contract and rule: [requirements-status.md, Receipt
  verification](requirements-status.md#receipt-verification-ir-03).
- Frontend today: `GET /api/receipts` is read in live mode; a release is **Verified** only when the
  browser's own hash of the bytes equals the `ReleaseRecorded` commitment. Run against the gateway from
  `main` (`npm run test:receipts`, 55 checks).
- For the gateway owner: a refused anchor (gateway not allowlisted) answered 503 `UNAVAILABLE`, where
  `docs/backend-api.md` says 403 `DENIED`; and such an attempt is not listed in `GET /api/receipts`.

### 4. Research terms, approval, export and settlement (FR-22–FR-25, S9, S10) — gateway + contracts (Hasan)

- Researcher: attach terms to a funded request `{ requestId, studyPurpose, fields[], versionIds[], expiry }`
  (the request itself is funded on chain by the researcher's wallet, already working).
- Patient: read the terms of each research request, so approval can show purpose, fields, versions,
  fee and duration. Approve = the patient signs a separate **Research** grant; refuse already works on chain.
- Researcher: export endpoint returning only the approved projection (no direct identifiers), with
  `releaseId`; settlement status (`settled` once, or why not).
- Frontend today: funding, refusal, refund and ledger work on chain; approve is disabled and the
  study purpose/fields are labelled "not connected".

## Needed by the demo script (docs/demo-script.md, Mode C)

| Step | Needs | Status 2026-12-06 |
|---|---|---|
| 1–3 import, SHACL, encrypt, register | records endpoints + wallet registration | **Works** (tests/gateway/run.mjs) |
| 4 gateway authentication | auth endpoints | **Works** |
| 5–7 request, grant, gateway grant check | requests endpoint (§1) | Grant on chain works; request endpoint missing |
| 8–10 T1 query, receipt, history | §2 and §3 | Missing |
| 11 revocation | chain (works) + gateway refusal on next query (§2) | Chain part works |
| 12 expiry | chain (works) + §2 | Chain part works |
| Research 1–4 | §4 | Funding/refusal/refund work on chain; terms, approval, export, settlement missing |
