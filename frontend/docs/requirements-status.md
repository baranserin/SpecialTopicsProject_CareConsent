# CareConsent frontend — requirement status

Scope: the frontend module (E5, "Patient dashboard and access history", owner Elif Naz Akdora) and
what it needs from other modules. Sources: `proposal/…_proposal.json` (spec, S1–S12, DoD, modules),
`docs/requirements.md` (FR-01–FR-27, NFR-01–NFR-20), `docs/demo-script.md`.
Status date: **2026-12-06 (evening)**, branch `feat/frontend-gateway`, gateway `origin/gateway_api` `c9938a0`,
checked against `origin/main` `7cd565e` (no conflicts).

**Legend.** ✅ frontend part done and tested · 🟡 frontend part done, the feature still needs another
module · ⛔ cannot start before another module provides an endpoint or contract function ·
— not a frontend requirement (shown for completeness). There is no ❌ row: no frontend-only work is left.

Update **2026-12-07**, branch `fix/frontend-receipt-commitment` from `origin/main` `d29d2c7`: receipt
verification follows the contract rule (IR-03), see [Receipt verification](#receipt-verification-ir-03).

Evidence: **L** = `npm run test:logic` (93 since IR-03; 76 before), **E** = `npm run test:e2e` (273, synthetic setup on
Anvil 8546), **G** = `npm run test:gateway` (62, real gateway + IPFS + Anvil 8549), **R** = `npm run test:receipts`
(56, real gateway from `main` + IPFS + chain + live browser, IR-03). Manual runs by a person are listed
separately in [manual-acceptance.md](manual-acceptance.md) and never counted as automated evidence.

## Functional requirements

| ID | Requirement (short) | Status | Frontend evidence / what is missing | Depends on |
|---|---|---|---|---|
| FR-01 | Separate Patient, Clinician, Researcher roles | ✅ | Role from the gateway decides the workspace; role routes and redirects (E, G) | — |
| FR-02 | Short-lived wallet challenge bound to session and chain | ✅ | Gateway challenge/verify; browser signs only for its own site/account/chain; logout on change (L, G A01–A08). A gateway without the sign-in API (main before `gateway_api`) is named as such and nothing is signed; real rejections keep their own wording (L) | — |
| FR-03 | Import FHIR Condition, MedicationStatement, AllergyIntolerance, Observation | ✅ | Import screen (file or paste) → `POST /api/records/import` (G: P01, 25 resources) | gateway ✅ |
| FR-04 | Reject invalid records with specific errors before registration | ✅ | Rule + field list, nothing stored (G: N01 → R02 · Condition.subject; p02 refused) | gateway ✅ |
| FR-05 | Traceable RDF with source and version | ✅ | Each version shows its source resource, opaque version id and predecessor; the RDF itself stays in the gateway | gateway ✅ |
| FR-06 | AES-256-GCM, fresh key and nonce per version | — | Gateway. UI shows a correction gets a new id and digest (G) | gateway ✅ |
| FR-07 | Private IPFS, protected CID manifest | — | Gateway. No CID ever reaches the browser (G, L) | gateway ✅ |
| FR-08 | Register SHA-256 of the envelope + opaque id on chain | ✅ | Patient wallet calls `registerVersion`; gateway check confirms owner and digest (G: 25 + 1). Stopped after 5, continued with "Register pending records": each version registered once, one registered elsewhere skipped (G) | contracts ✅ |
| FR-09 | Verify digest before decryption | ✅ | `mismatch` / `integrity-failure` versions shown without clinical text and not shareable; 409 shown as integrity failure (L); the check itself is gateway | gateway ✅ |
| FR-10 | Clinicians request, patients approve/refuse | 🟡 | Patient grants on chain ✅ (E). Requests are not on chain (ConsentManager has no request function), so they need the gateway | ⛔ gateway requests API |
| FR-11 | Grant: recipient, purpose, version list, expiry; scope commitment | ✅ | Three-step dialog, scope commitment over the **signed-in** patient's address, chain-time expiry (E, L) | — |
| FR-12 | Deny absent/revoked/expired/other recipient/purpose/excluded | — | Contract + gateway. UI shows Active/Expired/Revoked from chain (E) | contracts ✅, gateway ⛔ |
| FR-13 | Revoke; later releases denied | ✅ | Revoke dialog with "copies already released cannot be recalled" (E) | gateway refusal ⛔ |
| FR-14 | Show pending, active, refused, expired, revoked without health fields | 🟡 | Active/Expired/Revoked ✅ for clinician and patient (E); Pending/Refused exist only as gateway request data | ⛔ gateway requests API |
| FR-15 | Corrections as new versions; old grants do not expand | ✅ | Correct → new version, linked, Current/Superseded, note about permissions (G) | gateway ✅ |
| FR-16 | Only five parameter-bound templates | 🟡 | T1–T5 picker with chain-time interval (E, L); Run disabled. The result shape is not agreed, so no result view is invented | ⛔ gateway + semantic query API |
| FR-17 | Temporary consent-scoped dataset, permitted projection | — | Gateway/semantic | ⛔ |
| FR-18 | Antibiotic template rules | — | Semantic (fixtures QF01–QF10 exist) | ⛔ query API |
| FR-19 | Four remaining templates | — | Semantic | ⛔ query API |
| FR-20 | Recheck consent, confirmed receipt before release | — | Gateway | ⛔ |
| FR-21 | Patient inspects receipts matching confirmed chain events | ✅ | Activity and Overview read `GET /api/receipts`; "Verified" only when `sha256(encrypted receipt bytes)` equals the chain commitment; run against the real gateway, chain and IPFS (L, E, R; IR-03) | — |
| FR-22 | Research request: purpose, versions, fields, expiry, fee | 🟡 | Versions, expiry, fee, funding on chain ✅ (E). `fundResearchRequest` has no field for purpose or fields, so they must be stored by the gateway | ⛔ gateway research terms |
| FR-23 | Separate research approval; no direct identifiers | 🟡 | Separate research section; refuse on chain ✅; approve disabled until the terms are readable | ⛔ gateway research terms/export |
| FR-24 | Funded credits + trusted attestation before payment | 🟡 | Ledger, escrow, settled state from chain (E); `settleResearch` is called by the gateway | contracts ✅, gateway ⛔ |
| FR-25 | No duplicate settlement; traceable event | 🟡 | Researcher and **patient** see the `ResearchSettled` event once, with request and release ids; a request paid twice would be flagged (L, E). Duplicate rule is contract | contracts ✅, gateway ⛔ |
| FR-26 | Fail closed on storage/key/integrity/chain/audit failure | 🟡 | Unavailable ≠ empty ≠ denied ≠ not offered on every gateway page (G); the release path is gateway | ⛔ release API |
| FR-27 | Distinguish empty, denied, unavailable; safe retry | 🟡 | Records: empty / denied / signed out / unavailable / rejected (G, E); query results pending | ⛔ query API |

## Non-functional requirements

| ID | Short | Status | Evidence / note |
|---|---|---|---|
| NFR-01 | AES-256-GCM | — | Gateway |
| NFR-02 | Access control at gateway and contracts | 🟡 | UI never sends an owner field; clinician/researcher get 403 on patient records (G). Request/query enforcement ⛔ |
| NFR-03 | Nonce, domain, chain, expiry against replay | ✅ | G: replay 401, other chain 422, other signer 401, missing token 422, other origin 403; browser checks domain/account/chain before signing (L) |
| NFR-04 | Keys in key service; no wallet private key | ✅ | MetaMask signs; token in memory only, never in storage (G) |
| NFR-04/06 | No clinical text in persistent browser storage | ✅ (fixed 2026-12-06) | Shared item lists are opaque version ids in memory only, cleared on sign-out, account/network change and reload; titles come from the session's records; titles stored by older builds are removed on start (L: 3 privacy tests, E: 4 privacy checks). `localStorage`/`sessionStorage` are no longer used by `src/` |
| NFR-05 | No clinical text, identifiers, keys, CIDs on chain | ✅ | Wallet sends only versionId, digest, predecessor; grants carry a commitment |
| NFR-06 | No sensitive data in routine logs | ✅ (frontend) | No `console` logging in `src/`; server error text never shown (L). Gateway logs: gateway owner |
| NFR-07 | Only authorised records and fields | ⛔ | Query/export API |
| NFR-08 | p95 ≤ 3 s over 100 queries | ⛔ | Query API |
| NFR-09 | 50 profiles / 1,000 resources / 20 negatives | — | Semantic + gateway |
| NFR-10 | 1,000 round trips, 20 tamper cases | — | Gateway |
| NFR-11 | ≥ 20 access-control cases | — | Contracts (76 Foundry tests) + gateway |
| NFR-12 | 10 query fixtures | — | Semantic |
| NFR-13 | Every release has a confirmed commitment | ✅ | Gateway-enforced; R shows every release of the run with its confirmed event and no answer before the anchor is mined (TC-AUD-001) |
| NFR-14 | 10 settlement cases | — | Contracts |
| NFR-15 | Responsive patient UI, desktop workspaces | ✅ | 390/768/820/1024 px and 200 % zoom (E); import/records screens at 390/768 px (G) |
| NFR-16 | Success/empty/denied/unavailable distinct; consent screens show recipient, purpose, versions, expiry | ✅ | E, G. With the gateway connected, clinician and researcher pages say a missing feature is "not available yet", never "not connected" (G, fixed 2026-12-06) |
| NFR-17 | Version control, owners | ✅ | Branch + PRs, module owner in README |
| NFR-18 | Traceability to epics/stories, real evidence | ✅ | This table; test output in the PR |
| NFR-19 | Second member can reproduce | ✅ (frontend) | `npm start` (synthetic), [live-mode-setup.md](live-mode-setup.md) (real gateway, step by step) |
| NFR-20 | Synthetic data only | ✅ | Fixtures and dev accounts only; credits valueless |

## User stories

| Story | Frontend status | Remaining (all in other modules) |
|---|---|---|
| S1 import | ✅ | — |
| S2 encrypted, verifiable versions | ✅ | — |
| S3 grant to named clinician | 🟡 grant ✅; request flow | gateway requests API |
| S4 revoke | ✅ | gateway refusal is tested once queries exist |
| S5 clinician sees request state | 🟡 Active/Expired/Revoked | Pending/Refused need the requests API |
| S6 antibiotic query | 🟡 UI ready, disabled | query API |
| S7 four templates | 🟡 UI ready, disabled | query API |
| S8 receipts | ✅ recipient, purpose, released version ids, time, commitment verified on the encrypted bytes (IR-03, R); manual run M1 | — |
| S9 research request | 🟡 funding/refusal | research terms |
| S10 fee once | 🟡 researcher ledger + patient payments (balance, `ResearchSettled` history, paid-once check) from chain | gateway attestation and `settleResearch` call |
| S11 correction | ✅ | — |
| S12 clear failure | 🟡 records ✅; release | release API |

## E5 module responsibilities (proposal `modules[4]`)

| Responsibility | Status |
|---|---|
| Wireframes, screen flow | ✅ (`docs/design/frontend-screen-flow.md`, merged PR #3) |
| Patient dashboard: inspect records | ✅ (live gateway records, Overview counts from the gateway) |
| Approve/revoke selected versions with a duration | ✅ |
| Review gateway release receipts | ✅ (chain events and gateway receipts, verified on the encrypted bytes; IR-03, R) |
| Clinicians/researchers request access | 🟡 (research funding ✅; clinician request ⛔) |
| Use approved query/export flows | ⛔ (no gateway endpoint yet) |
| MetaMask connection and signing | ✅ |
| Confirmed grant and audit event states | ✅ |
| Thirty-day clinician-access demo screens | ✅ (30-day option, chain-time expiry) |
| UI-to-API integration | 🟡 (connected: auth, records, receipts; requests, queries and research not yet connected in the frontend) |

## Completion

**Independent frontend tasks: 21 / 21 = 100 %.** These are the tasks that need nobody else:

| # | Task | Status |
|---|---|---|
| 1 | Role-based sign-in and three workspaces | ✅ |
| 2 | Gateway challenge sign-in, in-memory session, logout on change, 401 handling | ✅ |
| 3 | Import screen with rule/field errors | ✅ |
| 4 | Version list: source, id, predecessor, registration state | ✅ |
| 5 | Wallet registration of imported versions + gateway check | ✅ |
| 6 | Correction flow | ✅ |
| 7 | Grant dialog (recipient, purpose, versions, expiry, scope commitment) | ✅ |
| 8 | Scope and grants use the signed-in patient's address (fixed 2026-12-06) | ✅ |
| 9 | Revocation with what it does and does not do | ✅ |
| 10 | Active / Expired / Revoked for patient and clinician (chain time) | ✅ |
| 11 | Activity from chain events with the receipt verification rule | ✅ |
| 12 | T1–T5 template picker with chain-time interval (run disabled) | ✅ |
| 13 | Research funding, refusal, refund, ledger on chain | ✅ |
| 14 | Distinct states: loading, empty, denied, unavailable, signed out, not offered yet | ✅ |
| 15 | Live Overview counts from the gateway | ✅ |
| 16 | Patient research payments: balance and settlement history from the chain (S10) | ✅ |
| 17 | Responsive layouts and accessibility checks | ✅ |
| 18 | Nothing sensitive on chain, in browser storage or in logs from the frontend (storage fix 2026-12-06) | ✅ |
| 19 | Logic, end-to-end and real-gateway tests | ✅ |
| 20 | Documentation: README, this table, gateway requests, live-mode setup | ✅ |
| 21 | Screen flow and wireframes | ✅ |

Not counted because they are your own actions, not work: push and PR (after your go), the work-log
entry through the Proposal Workbench.

**Overall E5: about 76 %** (75 % before IR-03). Counted three ways (✅ = 1, 🟡 = ½, ⛔ = 0):

- E5 responsibilities above: 7 ✅ + 2 🟡 + 1 ⛔ → 8 / 10 = **80 %**
- Functional requirements with a frontend part (20 rows that are not "—"): 11 ✅ + 9 🟡 → 15.5 / 20 = **78 %**
- User stories S1–S12: 5 ✅ + 7 🟡 → 8.5 / 12 = **71 %**

The remaining 25 % are the four gateway feature groups in [gateway-requests.md](gateway-requests.md).

## Receipt verification (IR-03)

Recorded by Enes as IR-03 in `docs/final/integration-readiness-assessment.md`: the browser used to hash
`JSON.stringify({versionIds, releasedAt, outcome})`, while `docs/contract-interface.md` §3.1 defines
`receiptCommitment = sha256(exactEncryptedReleaseReceiptBytes)`. Every real receipt would have shown
"Verification failed / chain-mismatch".

Now (`src/chain/receipts.ts`): the browser decodes the gateway's `encryptedReceipt` (standard, padded
base64), takes SHA-256 of those bytes and compares it with the `ReleaseRecorded.receiptCommitment` on
chain (case-insensitive). It cannot decrypt the bytes and does not try; the check proves only that the
receipt the gateway holds is the one anchored on chain. In order:

1. bytes present but their hash differs from the receipt's own `receiptCommitment`, or not canonical padded base64 (wrong or missing padding, whitespace, URL-safe letters, non-zero unused bits) → **failed / receipt-altered**
2. no chain event → **unverified / no-chain-event**
3. no receipt, or no `encryptedReceipt` → **unverified / no-details**
4. hash differs from the chain commitment → **failed / chain-mismatch**
5. otherwise → **verified**

`GET /api/receipts` (patient session, Bearer token; only the signed-in patient's receipts; 404 → "not
offered"): an array of `{ releaseId, grantId, gateway, grantee, purpose (1 Treatment, 2 Research),
receiptCommitment, recordedAt, encryptedReceipt, details: { versionIds, releasedAt }, deliveryStatus }`.
`details` (decrypted by the gateway, for reading) and `deliveryStatus` (`released`,
`delivery-unconfirmed`, `not-sent`) are **not** hashed: the receipt is anchored before the response is
sent, so a later delivery outcome never changes the result. The gateway on `origin/main` (`d29d2c7`)
also sends `verification`, `settlement` and `notice`; the browser ignores its `verification` and checks
for itself. `details`, `recordedAt` and `gateway` may be `null` there; they stay `null` (never a 1970 date
or a zero address) and the page says "Not available".

Demo (`/demo/...`, synthetic setup only): the receipts are stand-in bytes and are checked against
**made-up demo commitments** (`demoChainEvidence()` in `src/api/receipts.ts`), never a chain and never the
gateway. So the demo shows Verified (including the delivery-unconfirmed example), not verified, altered
and mismatching receipts, every row labelled "Demo data" and worded "No chain is read".

Tests: fixed vector `AQID` (bytes 01 02 03) →
`0x039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81`; verified, chain-mismatch,
receipt-altered, malformed base64, no-details, no-chain-event; same result for `released` and
`delivery-unconfirmed`; the old JSON hash no longer verifies; the API mapping, null fields, malformed
answers and 404 (L).

**Real-stack run (R, 2026-12-07, 55/55, repeated; 56/56 on 2026-12-08 with the S8 version-id check):** gateway built from `main` `d29d2c7`, in-memory database,
its own private IPFS pair, a fresh Anvil and a live-mode browser, all separate from the manual setup
(chain 8545, gateway 8080 and their IPFS and database were not touched). `tests/gateway/receipts.mjs`:

| Case | Result |
|---|---|
| TC-AUD-001 held confirmation | with mining paused the anchor waits in the mempool and no answer is sent until it is mined; the answer names that block |
| TC-AUD-001 rejected anchor | gateway not allowlisted: no answer with rows (503 `UNAVAILABLE`), no `ReleaseRecorded` event |
| TC-AUD-001 step 3 / H01 | for every anchored receipt: SHA-256 of the exact encrypted bytes = gateway commitment = event commitment = `verifyReceiptCommitment`; recipient (two clinicians), purpose, gateway, time and linked versions (scope commitment) match the chain. Activity and Overview show Verified |
| H02 | one byte changed → Verification failed (receipt altered) |
| H03 | bytes removed, or receipt missing → Not verified |
| H04 | receipt with no chain event (null gateway and time) → Not verified, "Not available", no demo label |
| H05 | chain unreachable → "could not be read from the chain", nothing Verified on Activity or Overview |
| H06 | P02 (second patient) and P01 see only their own receipts; researcher and clinician 403, no session 401 |
| H07 | connection reset after the anchor → `delivery-unconfirmed`, same commitment, still Verified, "delivery was not confirmed" |
| H08 | the old JSON-of-details digest does not equal the anchored commitment |
| Receipt compatibility | same bytes with `deliveryStatus` changed → same result; chain mismatch, 503 and 404 answers handled; six non-canonical base64 forms of a real padded receipt refused |

Two observations for the gateway owner (not frontend changes): the rejected anchor answered 503
`UNAVAILABLE`, where `docs/backend-api.md` says a contract refusal is 403 `DENIED`; and that attempt is
not listed in `GET /api/receipts` (it stopped before the chain step), so H04 was exercised with a
receipt that has no chain event in the page rather than with a gateway-listed one.

## Is every remaining item really blocked? (checked 2026-12-06)

| Remaining item | Why the frontend cannot finish it alone |
|---|---|
| Clinician request, Pending/Refused (FR-10, FR-14, S3, S5) | `ConsentManager` has only `grantAccess`, `revokeGrant`, `recordRelease`: no request on chain. Requests must be stored by the gateway; no endpoint or shape exists |
| Query results T1–T5 (FR-16–FR-19, FR-27, S6, S7) | Results come from decrypting records inside the gateway; the browser never holds the data or keys. No endpoint or response shape exists |
| Receipt details and Verified (FR-21, NFR-13, S8) | Done for the frontend (IR-03): rule implemented and run against the real gateway and chain (TC-AUD-001/002, R) |
| Research purpose, fields, approval, export (FR-22, FR-23, S9) | `fundResearchRequest(requestId, patient, scopeCommitment, fee, expiresAt)` has no purpose or field list, so the terms must live in the gateway; the export is a gateway release |
| Settlement (FR-24, FR-25, S10) | `settleResearch` is called by the allowlisted gateway with a release id; the frontend already shows the resulting state |
| Fail-closed release (FR-20, FR-26, S12 release part) | Happens inside the gateway's release path |

Collecting study purpose or requested fields in the form without an endpoint would show something
that is never sent or enforced, so the form keeps labelling them "not connected" instead.

## Acceptance criteria still open (checked again after S10)

Every open criterion of S3, S5–S10 and S12 needs data that only the gateway holds or an action only the
gateway may take (requests, query results, receipt details, research terms, the release and the
`settleResearch` call). Contract reads the frontend could still use were checked: `ConsentManager`
(grants, releases) and `ResearchSettlement` (requests, balances, settlements) are all shown already.
No further criterion can be completed in the frontend alone.

## Remaining tasks

1. Your go: push `feat/frontend-gateway` and open the PR (after `gateway_api` is merged, or note the dependency).
2. Send the short list (gateway-requests.md / WhatsApp text) to Bahattin, Ayset and Hasan.
3. When an endpoint lands: requests → queries → receipts → research, each behind its disabled button today.
4. Demo: Mode C steps 1–4 can be shown live now; the rest stays "Blocked" in the demo record.
