# CareConsent frontend — requirement status

Scope: the frontend module (E5, "Patient dashboard and access history", owner Elif Naz Akdora) and
what it needs from other modules. Sources: `proposal/…_proposal.json` (spec, S1–S12, DoD, modules),
`docs/requirements.md` (FR-01–FR-27, NFR-01–NFR-20), `docs/backend-api.md`, `docs/contract-interface.md`,
`docs/acceptance-test-plan.md`, `docs/final/integration-readiness-assessment.md`.

Status date: **2026-12-08**, gateway from `origin/main` `d29d2c7` (unchanged). The frontend work is on
local, stacked branches that are **not pushed** (see [Branches](#branches-local-not-pushed)).

**Legend.** ✅ frontend part done and tested against the real gateway and chain · 🟡 frontend part done,
something listed in the row is still open · ⛔ blocked by another module · — not a frontend requirement
(shown for completeness).

Evidence (automated; real results of the last run on 2026-12-08):

| Key | Command | Checks | Runs against |
|---|---|---|---|
| **L** | `npm test` (logic + integration) | 117 / 117 | real sources, no chain or browser; gateway answers recorded in `tests/integration.test.mjs` |
| **E** | `npm run test:e2e` | 273 / 273 | synthetic setup, own Anvil, headless browser |
| **G** | `npm run test:gateway` | 62 / 62 | real gateway from `main` + IPFS + fresh Anvil, live-mode browser (needs a fresh stack: it expects P01 without treatment requests) |
| **R** | `npm run test:receipts` | 58 / 58 | same stack; receipts, IR-03, S8, header labels |
| **F** | `npm run test:flows` | 67 / 67 | same stack; IR-02 scopes (also a declined and a failed signature after registration), T1–T5, requests C01–C05, research terms/approval/export/settlement, terms draft storage and sign-out, a11y, 390/768/1024 px |

The test stack is isolated from the manual setup: Anvil 8551, gateway 8083 (in-memory database, own key
file), its own IPFS pair, app 5176. Chain 8545, gateway 8080 and their IPFS, database and key file were
not touched. Manual runs by a person are listed separately in [manual-acceptance.md](manual-acceptance.md)
and **never** counted as automated evidence; the manual scenarios for the new flows are written there
but **not yet run**.

## Functional requirements

| ID | Requirement (short) | Status | Frontend evidence | Depends on |
|---|---|---|---|---|
| FR-01 | Separate Patient, Clinician, Researcher roles | ✅ | Role from the gateway decides the workspace (G); patient session gets 403 on queries, clinician #6 gets 403 on another's grant (F) | — |
| FR-02 | Short-lived wallet challenge bound to session and chain | ✅ | G: replay, other chain, other signer, missing token, other origin, no-role wallet 403 | — |
| FR-03 | Import FHIR resources | ✅ | Import screen → `POST /api/records/import` (G) | — |
| FR-04 | Reject invalid records with specific errors | ✅ | Rule + field list, nothing stored (G) | — |
| FR-05 | Traceable RDF with source and version | ✅ | Source resource, opaque version id, predecessor per version | — |
| FR-06 | AES-256-GCM per version | — | Gateway | gateway |
| FR-07 | Private IPFS, protected CID manifest | — | Gateway; no CID reaches the browser (G, L) | gateway |
| FR-08 | Register digest + opaque id on chain | ✅ | Patient wallet `registerVersion`, gateway check (G) | — |
| FR-09 | Verify digest before decryption | ✅ | mismatch / integrity versions not shareable; 409 shown as integrity failure (G, F U05) | — |
| FR-10 | Clinicians request, patients approve/refuse | ✅ | C01 send from the UI, C02 refuse from the UI, C04 approve a subset → grant → link (F) | — |
| FR-11 | Grant: recipient, purpose, versions, expiry; scope commitment | ✅ | Version list registered with `POST /api/scopes` **before** signing; commitment on chain = registered list (F IR-02) | — |
| FR-12 | Deny absent/revoked/expired/other recipient/purpose/excluded | ✅ (UI) | Each refusal shown distinctly: revoked U03, expired C05, other clinician 403, research grant on a query 403, treatment grant on an export 403 (F). Enforcement is the gateway's | gateway ✅ |
| FR-13 | Revoke; later releases denied | ✅ | Revoke dialog (E); next query after revocation → "Permission revoked", no rows (F U03) | — |
| FR-14 | Pending, active, refused, expired, revoked without health fields | ✅ | Clinician "Requests you sent" shows all five; no titles/codes in the list or the API answer (F S5, C01) | — |
| FR-15 | Corrections as new versions | ✅ | G | — |
| FR-16 | Only five parameter-bound templates | ✅ | UI sends only `{grantId, patient}` (L); T1–T5 run from the UI (F) | — |
| FR-17 | Temporary consent-scoped dataset, permitted projection | — | Gateway/semantic. UI rows equal the API rows for T1–T5 (F) | semantic, gateway |
| FR-18 | Antibiotic template rules | — | Semantic. UI shows the T1 interval and rows (F) | semantic |
| FR-19 | Four remaining templates | — | Semantic. T2–T5 run from the UI (F) | semantic |
| FR-20 | Recheck consent, confirmed receipt before release | — | Gateway. UI checks each answer's release on chain (`getRelease`), anchor = match (F); R: no answer before the anchor is mined | gateway ✅ |
| FR-21 | Patient inspects receipts matching chain events | ✅ | IR-03 rule (L, R); manual run M1 | — |
| FR-22 | Research request: purpose, versions, fields, expiry, fee | ✅ | Funding on chain + terms at the gateway; terms retry without funding again (F K3) | — |
| FR-23 | Separate research approval; no direct identifiers | ✅ | Separate Research grant, purpose 2, request's own commitment, no `/api/scopes` call (F S9); export rows refused if they hold any field outside the approved list (L) and contain no name/subject/identifier (F) | gateway projection ✅ |
| FR-24 | Funded credits + trusted attestation before payment | ✅ | Payment shown only after the gateway's settlement; patient balance +fee (F S10) | — |
| FR-25 | No duplicate settlement; traceable event | ✅ | One `ResearchSettled` per request; second export 403; settlement retry reports `settled` and pays nothing (F R10) | — |
| FR-26 | Fail closed on storage/key/integrity/chain failure | 🟡 | UI: 503 → "unavailable", 409 → integrity, nothing shown, safe retry (F S12, U05); chain refusal → no rows (R). **Open:** a real storage (IPFS) outage has not been run through the UI — manual scenario M5 | — |
| FR-27 | Distinguish empty, denied, unavailable; safe retry | ✅ | NO_MATCH ≠ denied ≠ revoked ≠ expired ≠ unavailable ≠ integrity, each with its own view; retry after an outage succeeds (F) | — |

## Non-functional requirements

| ID | Short | Status | Evidence / note |
|---|---|---|---|
| NFR-01 | AES-256-GCM | — | Gateway |
| NFR-02 | Access control at gateway and contracts | ✅ (UI) | UI never sends an owner field; role and recipient isolation shown as 403 (G, F) |
| NFR-03 | Nonce, domain, chain, expiry against replay | ✅ | G |
| NFR-04 | Keys in key service; no wallet private key | ✅ | MetaMask signs; token in memory only (G) |
| NFR-04/06 | No clinical text in persistent browser storage | ✅ | Nothing persistent. Only the researcher's own unsent terms draft (study purpose, field names, opaque version ids) is kept in `sessionStorage` (this tab), under the researcher's address, until the gateway has it; removed on sign-out, disconnect, account or network change and an expired session (L, F) |
| NFR-05 | Nothing sensitive on chain | ✅ | Wallet sends only ids, digests and commitments |
| NFR-06 | No sensitive data in routine logs | ✅ (frontend) | No `console` logging in `src/` |
| NFR-07 | Only authorised records and fields | ✅ (UI) | Export parsing refuses unapproved fields (L); query rows = API rows (F). Enforcement is the gateway's |
| NFR-08 | p95 ≤ 3 s over 100 queries | ⛔ not measured | Not measured by the frontend; needs a load run against the gateway (Bahattin / Enes) |
| NFR-09–12, 14 | Fixture and test-volume targets | — | Semantic, gateway, contracts |
| NFR-13 | Every release has a confirmed commitment | ✅ | R; F checks each UI answer's release on chain |
| NFR-15 | Responsive patient UI | ✅ | E (390–1024 px, 200 % zoom); new screens at 390/768/1024 px without overflow (F) |
| NFR-16 | Distinct states; consent screens show recipient, purpose, versions, expiry | ✅ | E, G, F; axe-core WCAG 2.1 A/AA: 0 violations on the query result, query failure, request list, research form, research approval and research requests pages (F) |
| NFR-17 | Version control, owners | ✅ | Small commits on stacked branches |
| NFR-18 | Traceability, real evidence | ✅ | This file |
| NFR-19 | Reproducible by a second member | ✅ (frontend) | [live-mode-setup.md](live-mode-setup.md), README test section |
| NFR-20 | Synthetic data only | ✅ | Fixtures and dev accounts; valueless test credits |

## User stories

Each story's acceptance criterion from the proposal, split into parts, with the code and the evidence.

| Story | Frontend status | Criterion parts → evidence | Still open |
|---|---|---|---|
| S1 import | ✅ | G | — |
| S2 encrypted, verifiable versions | ✅ | G | — |
| S3 grant to a named clinician | ✅ | only that recipient, purpose and version list: chain grant = kept version, clinician, Treatment, 30 days (F C04); different recipient denied (F, clinician #6 403); additional version: link refused 422, a new request is needed (F C04) | manual M2 |
| S4 revoke | ✅ | E; refusal of the next release (F U03) | — |
| S5 clinician sees request state | ✅ | Pending, Refused, Active, Expired, Revoked (F S5); no health field (F C01, S5) | manual M2 |
| S6 antibiotic query | ✅ (UI) | T1 from the UI: rows = API rows, interval shown, source versions and dates, receipt anchored (F). "exactly the permitted matching versions" and the entered-in-error rule are proven by the semantic fixtures (QF01–QF10), not by the frontend | fixture check: Ayset; manual M3 |
| S7 four templates | ✅ (UI) | T2–T5 from the UI = API rows (F); empty match ≠ denial (F U02 vs U03/C05) | fixture check: Ayset; manual M3 |
| S8 receipts | ✅ | recipient, purpose, version ids, time, commitment verified on the encrypted bytes; no viewing claim (R, L); manual M1 | M1 version comparison not yet reported by the tester |
| S9 research request | ✅ | terms seen by the patient with own record names; approve or refuse; treatment grant cannot authorise the export (F) | manual M4 |
| S10 fee once | ✅ | patient +fee once, one `ResearchSettled`; second export and settlement retry pay nothing (F) | manual M4 |
| S11 correction | ✅ | G | — |
| S12 clear failure | 🟡 | distinct unavailable view, no rows, retry succeeds (F, gateway answer 503 simulated in the browser); real chain refusal: no rows (R) | a real storage outage through the UI: manual M5 |

## E5 module responsibilities (proposal `modules[4]`)

| Responsibility | Status |
|---|---|
| Wireframes, screen flow | ✅ |
| Patient dashboard: inspect records | ✅ |
| Approve/revoke selected versions with a duration | ✅ (scope registered before signing) |
| Review gateway release receipts | ✅ (IR-03, S8) |
| Clinicians/researchers request access | ✅ (treatment requests C01–C05; research funding + terms) |
| Use approved query/export flows | ✅ (T1–T5; research export and settlement) |
| MetaMask connection and signing | ✅ |
| Confirmed grant and audit event states | ✅ |
| Thirty-day clinician-access demo screens | ✅ |
| UI-to-API integration | ✅ 17 of the 19 endpoints in `docs/backend-api.md`. Not called: `GET /api/auth/session` (the token lives in memory, a reload signs in again) and `GET /api/health` (each call already reports its own outage) |

## Completion

- E5 responsibilities: **10 / 10** ✅.
- Functional requirements with a frontend part (20 rows that are not "—"): **19 ✅ + 1 🟡** (FR-26).
- User stories S1–S12: **11 ✅ + 1 🟡** (S12, real storage outage). S6 and S7 are complete for the
  interface; their result correctness is the semantic module's fixture evidence.
- Manual acceptance of the new flows: **not run yet** (scenarios M2–M6 in
  [manual-acceptance.md](manual-acceptance.md)). Nothing above is a manual result.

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

## Design decisions to note

- **Scope before signature (IR-02).** This is the order `docs/backend-api.md` gives for an approval
  (1. `POST /api/scopes`, 2. the wallet signs `grantAccess`, 3. link after confirmation); the plan's
  wording "after the grant is confirmed" applies to the linking step. The grant dialog registers it **before** MetaMask opens: if `POST /api/scopes` fails,
  nothing is signed and the step can be retried; no grant can exist on chain without its version
  list at the gateway. `/api/scopes` is idempotent, so a retry after a lost answer is safe.
  A research grant does not call `/api/scopes`: the terms endpoint already stored that manifest.
  A registered list on its own opens nothing: the gateway's consent guard first requires the grant on
  chain (exists, grantee, purpose, owner, not revoked or expired, `isAccessAuthorized`). F checks that a
  signature declined in the wallet, or a transaction that could not be sent, after registration leaves no
  grant (`getGrantStatus` = NotFound) and that a query under that grant id is refused (403, no rows).
- **Request linking after confirmation.** A treatment approval is signed first, then linked with
  `POST /api/access-requests/{id}/grant`. If linking fails, the dialog says the permission is on
  chain and offers "Try linking again"; the request stays pending until then (F IR-02, C03).
- **Results are shown once.** The gateway has no endpoint to read a past query result or a research
  export again, so the screens show them once and keep only chain facts (releases, settlement).
- **Terms after funding (K3).** Funding is a transaction, the terms a separate gateway call. If the
  call fails the request stays funded; the researcher sends the terms again (also after a reload in
  the same tab, from the unsent draft) without funding again. The draft is kept in `sessionStorage` under
  the researcher's address and removed when the session ends; in another tab or after sign-out it is
  gone, and the request can only be refunded after it expires. Until then the patient can refuse but not approve.

## Branches (local, not pushed)

Stacked in this order, each on the previous one; all from `origin/main` `d29d2c7`:

| # | Branch | Content |
|---|---|---|
| 1 | `fix/frontend-receipt-commitment` | IR-03 receipt rule, S8 version ids, manual run M1 |
| 2 | `fix/frontend-gateway-labels` | Activity/Overview show the live gateway session |
| 3 | `feat/frontend-scope-registration` | IR-02 `POST /api/scopes` before signing; test harness `test:flows` |
| 4 | `feat/frontend-clinical-queries` | T1–T5 from the UI, result and failure views (S6, S7, S12) |
| 5 | `feat/frontend-access-requests` | treatment requests C01–C05 (S3, S5) |
| 6 | `feat/frontend-research-flow` | research terms, approval, export, settlement (S9, S10); Overview request count |
| 7 | `docs/frontend-integration-status` | this file, gateway-requests, README, manual scenarios |

Nothing is pushed, no PR is open. Each needs the owner's go.
