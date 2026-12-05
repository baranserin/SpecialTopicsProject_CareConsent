# CareConsent Gateway — HTTP API

Base URL in development: `http://localhost:8080`. All bodies are JSON (`Content-Type: application/json`).
This document grows with each backend phase; it currently covers health and wallet sign-in.

- [Conventions](#conventions)
- [Health](#health)
- [Wallet sign-in](#wallet-sign-in)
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
| 422 | `VALIDATION_FAILED` | Missing or malformed input (the message names the field) |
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
