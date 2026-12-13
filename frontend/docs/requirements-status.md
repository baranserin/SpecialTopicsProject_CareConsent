# CareConsent frontend — requirement status

Scope: the frontend module (E5, "Patient dashboard and access history", owner Elif Naz Akdora) and
what it needs from other modules. Sources: `proposal/…_proposal.json` (spec, S1–S12, DoD, modules),
`docs/requirements.md` (FR-01–FR-27, NFR-01–NFR-20), `docs/backend-api.md`, `docs/contract-interface.md`,
`docs/acceptance-test-plan.md`, `docs/final/integration-readiness-assessment.md`.

Status date: **2026-12-13**. The frontend work is in `main` through PR #28 (receipt verification, IR-03)
and PR #29 (scopes, clinical queries, access requests, research flow), on top of the gateway merged in
PR #19 (backend unchanged since `d29d2c7`). Two later frontend commits, `45b171d` (Activity keeps only its
newest load) and `d9c2606` (the receipt test follows each answer), are described in
[Receipt test instability](#receipt-test-instability-fixed-2026-12-11). Latest automated run with raw
output, after the acceptance-closure fixes (CC-13, IR-05) and new checks (CC-11, CC-12) on `main` `0e50e5d`:
[test-evidence/2026-12-13-8a724b8](test-evidence/2026-12-13-8a724b8/README.md) (690 / 690; the earlier 630 checks keep their names, see
[test-evidence/2026-12-13-1d37e2e](test-evidence/2026-12-13-1d37e2e/README.md) and
[test-evidence/2026-12-11-d9c2606](test-evidence/2026-12-11-d9c2606/README.md)). Closure-plan status: [acceptance-closure-frontend.md](acceptance-closure-frontend.md).

**Legend.** ✅ frontend part done and tested against the real gateway and chain · 🟡 frontend part done,
something listed in the row is still open · ⛔ blocked by another module · — not a frontend requirement
(shown for completeness).

Evidence (automated; real results of the run on **2026-12-13** at commit `8a724b8`, raw logs in
[test-evidence/2026-12-13-8a724b8](test-evidence/2026-12-13-8a724b8/README.md); the earlier suites gave the same counts at `1d37e2e` and `d9c2606`, except L, which has one new test):

| Key | Command | Checks | Runs against |
|---|---|---|---|
| **L** | `npm test` (logic + integration) | 122 / 122 | real sources, no chain or browser; gateway answers recorded in `tests/integration.test.mjs` |
| — | `npx tsc --noEmit`, `npm run build` | 0 errors, built | type check and production build |
| **E** | `npm run test:e2e` | 278 / 278 | synthetic setup, own Anvil (8546), synthetic-mode app, headless browser |
| **G** | `npm run test:gateway` | 62 / 62 | real gateway from `main` + IPFS + fresh Anvil, live-mode browser (needs a fresh stack: it expects P01 without treatment requests) |
| **R** | `npm run test:receipts` | 59 / 59 | same stack; receipts, IR-03, S8, header labels, and (new) two overlapping Activity loads. The earlier 49 / 58 on a reused stack is fixed: see [Receipt test instability](#receipt-test-instability-fixed-2026-12-11) (59 / 59 three times on a reused stack) |
| **F** | `npm run test:flows` | 82 / 82 | same stack; IR-02 scopes (also a declined and a failed signature after registration), T1–T5, requests C01–C05, duplicate warning, uncertain-send retry and double-submit guard, Requested/Approved counts, unrelated requests unchanged, research terms/approval/export/settlement, Treatment/Research tabs with waiting counts, funded summary, "Earlier research requests", terms draft storage and sign-out, a11y, 390/768/1024 px |
| **O** | `npm run test:outage` | 8 / 8 | same stack; a **real** outage: the test gateway's two IPFS nodes are shut down while T1 runs in the UI, then started again (refuses 8080/8545/5001/5002) |
| **A** | `npm run test:anchor` | 8 / 8 | same stack; the receipt check after a query with a wallet whose "latest" block lags behind (like MetaMask), plus fabricated answers (changed commitment, unknown release, block not reached) and "Check again" |
| **FD** | `npm run test:fields` | 12 / 12 | same stack; Medication (code) over two observations: the patient's warning, no Export before a real Research grant, one grant on approval, the export shows "—" (only `version` and `resourceType` from the gateway), receipt matches, fee settled once, second export 403 |
| **RS** | `npm run test:research-sync` | 15 / 15 | same stack; CC-13: panel, row, counters, history and header agree after export and settlement, with a frozen and an up-to-date wallet; no duplicate export or payment (7 / 15 before the fix) |
| **SR** | `npm run test:session-race` | 15 / 15 | same stack; CC-07 / IR-05: delayed verify answer during an account or chain change; abandoned session logged out and refused (11 / 15 before the fix) |
| **LK** | `npm run test:leak-check` | 16 / 16 | same stack; CC-11: planted synthetic markers in UI, storage and network for unauthorized roles and error answers, with a positive control |
| **ES** | `npm run test:evidence-shots` | 13 / 13 | same stack; CC-12: checked screenshots of terms, refusal, export and settlement |
| **P** | `node tests/gateway/perf.mjs` | indicative only | same stack; 100 sequential T1–T5 queries through the API, nearest-rank p95 (NFR-08, see the row) |

Total of the counted suites (L, E, G, R, F, O, A, FD, RS, SR, LK, ES): **690 / 690**. Accessibility and layout are part of
them: 27 axe-core WCAG 2.1 A/AA checks with 0 violations, 79 layout checks (390–1440 px, 200 % zoom)
and 7 keyboard checks. These are automated frontend checks, not the project's 29 acceptance test
cases (`docs/test-cases.md`).

The test stack is isolated from the manual setup: Anvil 8551, gateway 8083 (in-memory database, own key
file), its own IPFS pair 5011/5012, apps 5176/5177; the end-to-end run uses its own Anvil 8546 and app
5174. Chain 8545, gateway 8080 and their IPFS, database and key file were not touched. Manual runs by a
person are listed separately in [manual-acceptance.md](manual-acceptance.md) and **never** counted as
automated evidence: M1, M9 and M10 (all on 2026-12-08) are recorded there with what is still not run.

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
| FR-21 | Patient inspects receipts matching chain events | ✅ | IR-03 rule (L, R); manual runs M1 and M9 (Activity: 9 entries, 9 Verified) | — |
| FR-22 | Research request: purpose, versions, fields, expiry, fee | ✅ | Funding on chain + terms at the gateway; terms retry without funding again (F K3) | — |
| FR-23 | Separate research approval; no direct identifiers | ✅ | Separate Research grant, purpose 2, request's own commitment, no `/api/scopes` call (F S9); export rows refused if they hold any field outside the approved list (L) and contain no name/subject/identifier (F) | gateway projection ✅ |
| FR-24 | Funded credits + trusted attestation before payment | ✅ | Payment shown only after the gateway's settlement; patient balance +fee (F S10) | — |
| FR-25 | No duplicate settlement; traceable event | ✅ | One `ResearchSettled` per request; second export 403; settlement retry reports `settled` and pays nothing (F R10) | — |
| FR-26 | Fail closed on storage/key/integrity/chain failure | ✅ (UI) | Real IPFS outage on the test stack: "Service unavailable" with Try again, no row or title on the page, API 503 without rows, **no** `ReleaseRecorded`; after restart Try again answers with exactly one release (O). 409 → integrity, nothing shown (F U05); chain refusal → no rows (R). Key-service outage: not produced (gateway) | gateway |
| FR-27 | Distinguish empty, denied, unavailable; safe retry | ✅ | NO_MATCH ≠ denied ≠ revoked ≠ expired ≠ unavailable ≠ integrity, each with its own view; retry after an outage succeeds (F) | — |

## Non-functional requirements

| ID | Short | Status | Evidence / note |
|---|---|---|---|
| NFR-01 | AES-256-GCM | — | Gateway |
| NFR-02 | Access control at gateway and contracts | ✅ (UI) | UI never sends an owner field; role and recipient isolation shown as 403 (G, F) |
| NFR-03 | Nonce, domain, chain, expiry against replay | ✅ | G |
| NFR-04 | Keys in key service; no wallet private key | ✅ | MetaMask signs; token in memory only (G) |
| NFR-04/06 | No clinical text in persistent browser storage | ✅ | Nothing persistent (`localStorage` is never written; leftovers of older builds are removed). The gateway token and every clinical value live in memory only. One exception, by design: the researcher's own **unsent** terms draft (study purpose, field names, opaque version ids; no record content, no patient data) is kept in `sessionStorage` of that tab, under the researcher's address and the request id, only until the gateway has it; it is removed on sign-out, disconnect, account or network change and an expired session (L, F). This matches the README ("no clinical content in browser storage") and the proposal's NFR-04/06 wording, which concern clinical text and keys |
| NFR-05 | Nothing sensitive on chain | ✅ | Wallet sends only ids, digests and commitments |
| NFR-06 | No sensitive data in routine logs | ✅ (frontend) | No `console` logging in `src/` |
| NFR-07 | Only authorised records and fields | ✅ (UI) | Export parsing refuses unapproved fields (L); query rows = API rows (F). Enforcement is the gateway's |
| NFR-08 | p95 ≤ 3 s over 100 queries | 🟡 indicative | P, 100 sequential queries (T1–T5 × 20), all 200, isolated stack on one laptop, Anvil automine, gateway dev profile with in-memory database. 2026-12-08 on a fresh stack: p50 218 ms, **p95 448 ms**. 2026-12-11 after all other suites on the same stack: p50 647 ms, **p95 713 ms**, max 794 ms. Both within 3 s. This is **not** TC-PERF-001: the official run (p95 439 ms, `docs/test-reports/performance.md`) belongs to the gateway owner |
| NFR-09–12, 14 | Fixture and test-volume targets | — | Semantic, gateway, contracts |
| NFR-13 | Every release has a confirmed commitment | ✅ | R; F checks each UI answer's release on chain |
| NFR-15 | Responsive patient UI | ✅ | E (390–1024 px, 200 % zoom); new screens at 390/768/1024 px without overflow (F) |
| NFR-16 | Distinct states; consent screens show recipient, purpose, versions, expiry | ✅ | E, G, F; empty (dashed, neutral), denied (red), ended permission (amber: revoked/expired), unavailable (slate, Try again) and integrity each look different; axe-core WCAG 2.1 A/AA: 0 violations on every page of the three workspaces at 1440/1024/768/390 px (UI tour, below) and on the flow pages (F) |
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
| S3 grant to a named clinician | ✅ | only that recipient, purpose and version list: chain grant = kept version, clinician, Treatment, 30 days (F C04); different recipient denied (F, clinician #6 403); additional version: link refused 422, a new request is needed (F C04). Manual M10: partial approval of one of two requested versions, no other record could be added, block 53 | — |
| S4 revoke | ✅ | E; refusal of the next release (F U03) | — |
| S5 clinician sees request state | ✅ | Pending, Refused, Active, Expired, Revoked (F S5); no health field (F C01, S5). Manual M10: Pending, Refused, Active and Revoked (block 54) seen by the clinician | Expired not seen by hand (F C05) |
| S6 antibiotic query | ✅ (UI) | T1 from the UI: rows = API rows, interval shown, source versions and dates, receipt anchored (F). Manual M10: T1 answered No matching records with the receipt matching the chain (block 56). "exactly the permitted matching versions" and the entered-in-error rule are proven by the semantic fixtures (QF01–QF10), not by the frontend | fixture evidence: Ayset |
| S7 four templates | ✅ (UI) | T2–T5 from the UI = API rows (F); empty match ≠ denial (F U02 vs U03/C05). Manual M10: T2–T5 each No matching records | fixture evidence: Ayset; rows with data only automated |
| S8 receipts | ✅ | recipient, purpose, version ids, time, commitment verified on the encrypted bytes; no viewing claim (R, L); manual M1, M9 (Activity 9 entries, 9 Verified, 0 Not verified, 0 failed; the research receipt's version ids equal the export table's), M10 (8 / 8 Verified before the research run). Full mapping: [story-evidence-s8-s12.md](story-evidence-s8-s12.md) | the "no viewing claim" notice and the M1 treatment version ids not checked by hand (automated only) |
| S9 research request | ✅ | terms seen by the patient with own record names; approve or refuse; treatment grant cannot authorise the export (F). Manual M9/M10: funded block 62, purpose, records, fee and fields seen by the patient, field warning, approved in the Research tab block 65, exported block 66 with the receipt matching the chain | a refusal (M4 7) not run by hand |
| S10 fee once | ✅ | patient +fee once, one `ResearchSettled`; second export and settlement retry pay nothing (F). Manual M9/M10: settled block 67, "paid to the patient once" | a second export and the patient's Research payments panel not tried by hand |
| S11 correction | ✅ | G | — |
| S12 clear failure | 🟡 (frontend part ✅) | distinct unavailable view, no rows, retry succeeds (F, 503 simulated); **real IPFS outage** through the UI on the test stack: unavailable, no rows, no release, retry gives one release (O 8/8); rejected receipt anchor: 503 without rows, no `ReleaseRecorded` (R); integrity failure 409 shown distinctly, nothing shown (F U05). Full mapping: [story-evidence-s8-s12.md](story-evidence-s8-s12.md) | gateway side: key-service (unwrap) failure, temporary-dataset cleanup and the IR-01 closure record have no evidence the frontend can supply (Bahattin, Enes); manual M5 not run |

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
- Functional requirements with a frontend part (20 rows that are not "—"): **20 ✅** (FR-12, FR-26 for the
  interface; enforcement is the gateway's).
- User stories S1–S12: **12 ✅ for the frontend part, by automated evidence** (S12 🟡 overall because of the
  gateway-side gaps in its row). This is the frontend owner's assessment, not a team decision: a story is
  marked *delivered* in the proposal only after the team agrees (S6/S7 also need the semantic fixture
  evidence).
- NFR-08: indicative measurement only (🟡); the official run is outside the frontend.
- Manual acceptance (all on 2026-12-08, reported by the tester): M1 (receipts), M9 (research flow from
  funding to settlement, request tabs, Activity 9 / 9 Verified) and M10 (M2 treatment request with
  refusal, partial approval and revocation; M3 T1–T5 with empty results and a matching receipt; M7
  tabs and the receipt check; the research field warning and empty field values). Not run by hand: M5,
  M6, M3 revoked/expired and rows with data, M4 6–7 and the rows listed in
  [manual-acceptance.md](manual-acceptance.md#coverage-at-a-glance-status-of-2026-12-11). Apart from
  the M1, M9 and M10 notes, nothing above is a manual result.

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

**Real-stack run (R, 2026-12-07, 55/55, repeated; 56/56 on 2026-12-08 with the S8 version-id check; 59/59 on 2026-12-11 with the overlapping-load check):** gateway built from `main` `d29d2c7`, in-memory database,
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

## Final interface pass (2026-12-08)

Same logo, colours, Inter and components; no new feature and no change to the chain or gateway calls.

| Area | Change | Checked by |
|---|---|---|
| Clinician · Patient access | Two tabs, **Permissions** and **Sent requests**; the Sent requests tab shows how many requests wait for the patient; "See your requests" opens that tab (`?tab=requests`). Requests newest first, each with **Requested: n** and, once linked, **Approved: m**, a status badge and one sentence explaining it. The permission list shows 8 rows, then "Show all"; the time-left chart folds away when long | F, E |
| Approved count | Worked out from public facts only: the subset of the requested ids whose commitment equals the linked grant's on-chain `scopeCommitment` (`src/chain/scopeMatch.ts`); "not known" when nothing matches, never a guess | L, F (Requested 2, Approved 1) |
| Buttons | No "…" in Refuse, Review and approve, Stop sharing, Refund, Review and approve research | — |
| Text | Explanations 15 px (0.94rem) in a darker grey; notices 0.95rem; page descriptions 1rem | UI tour, axe |
| Patient · Review treatment request | Visible dialog titles; "The clinician asked for N days" as a highlighted note; the end date as a highlighted block; after creation the version checklist is hidden and the link result ("The request is approved…" or "Try linking again") sits **above** Done. Partial approval (untick versions) is unchanged | F C03/C04 |
| Shared with others | Active / Expired / Revoked as tabs with counts; one compact row per permission. Item names come back after sign-out **when they can be proven**: the versions of the treatment request the grant was linked to, or the research terms, are used only if they reproduce the grant's on-chain commitment. Nothing is stored. A grant made directly from My records keeps its names only for the session (gateway topic 9 in gateway-requests.md) | E, L |
| Clinical queries | Run sits under the question; the result scrolls into view and gets focus; the receipt check ("Receipt matches the chain") is visible without opening details; technical details in a tidy, folded list. Revoked/expired = amber, denied = red, unavailable = slate with Try again, no match = neutral dashed | F, O |
| Times | Header: "Chain · block N · chain time … UTC" and "Gateway · signed in · session ends HH:MM UTC" (the gateway session, not a permission). Request times say **gateway time** (the gateway stamps them with its own clock), permission and release times are chain time; all in UTC. The gateway mark turns to "not reachable" after a failed connection and to "session ended" after expiry, never "signed in" | R, G, F |
| Researcher | Credit cards say what each figure means (available, locked in escrow, paid, returned) and "No real money"; each open request says its state and the **next step** | E, F |

### "Receipt not found on the chain" right after a query (fixed)

Reported in the manual UI check: Active conditions answered with "Recorded in block 60", the page said
"Receipt not found on the chain", and the header showed block 59. Cause: the page read
`getRelease` at the wallet's **"latest"** block. MetaMask's block tracker polls, so right after the
gateway anchored the release in block 60 the wallet's "latest" was still 59, where the release did not
exist yet. Reproduced on the test stack with a wallet one block behind (wallet head 29, anchor block 30
→ "missing"), before the fix.

Now (`checkAnchor` in `src/chain/releases.ts`, used by Clinical queries and the research export):
the release is read **at the block the gateway names** (asked by number, so the node answers even when
the wallet's "latest" lags). If that block does not exist yet, the page waits up to 20 s for it and then
says **"Receipt not confirmed on the chain yet"** with **Check again**. "Not found" is said only when the
chain has that block and holds no such release; a different commitment is still "differs from the
chain". Nothing is shown as Verified without the matching chain record. Check again only reads the chain:
no new query, no new release (A). A result is only updated by the check started for it, so a newer run
is never overwritten by an older check. After the check the header reads the chain head again.

### Research request "Waiting for the patient" after the patient approved (investigated)

Reported in the manual MetaMask run: the researcher funded request `0xd1b2525a…f622d3` with 50 test
credits (block 62), the patient saw the purpose, Medication (code) and two records, "approved", the
chain moved to block 63, and the researcher still saw "Waiting for the patient" with no Export.

Read-only check of the manual chain (8545) and a copy of the manual gateway's log (nothing changed):

| Item | Found |
|---|---|
| Request `0xd1b2525a…` | Funded (status 1), researcher #4, patient P01, scope `0x833f233e…`, fee 50; terms fixed at the gateway (2 versions, 1 field) |
| Block 63, tx `0x10d11512…` | succeeded; `GrantCreated` **purpose 1 (Treatment)** to the **clinician**, scope `0x46503006…`; the gateway then linked it to **treatment** request `0x6893fc84…` |
| Block 64, tx `0x5211ad37…` | Treatment grant to the clinician, linked to treatment request `0x29c38024…` |
| Research grants (purpose 2) from P01 | **none** |

So the approval that was signed was a **treatment** approval; no research approval was sent. The
researcher's "Waiting for the patient" and the missing Export were correct: Export needs an Active
Research grant to the researcher with the request's owner and scope commitment, and none exists. No
stale state, no grant mismatch and no gateway connection problem were found. The likely cause is the
shared Requests page: treatment and research requests were on one long page with similar "Review and
approve" buttons. The request is still Funded and can be approved; nothing was funded twice.

The fields: "Medication (code)" (`medicationCodeableConcept`) does not exist on an Observation. The
gateway exports only the requested fields a record has, so Fatigue and Walking distance would be
exported with no field value, and the fee would still be paid. Checked against the real gateway (key
**FD**): the export rows carry only `version` and `resourceType`, the page shows "—".

Changes:

- Requests has **Treatment requests** and **Research requests** tabs, each with the number waiting for
  a decision (treatment from the gateway, research from the chain without an approval).
- A research request and its approval dialog warn when none (or some) of the requested records can hold
  the requested fields, naming the records. The decision stays the patient's; nothing is hidden.
- Closed research requests are under a collapsed "Earlier research requests".
- The research approval reads the next block's time and refuses to sign when the request ends in under
  two minutes (with a message), instead of failing without a word.
- The researcher's status badge follows the stage (Terms not sent, Waiting for the patient, Approved,
  Exported) with the next step below it; Export still appears only with a real Research grant.
- After funding, a summary with "View your request" replaces the form; the study purpose box looks like
  the other fields.

### Duplicate pending requests (investigated)

Two pending requests were seen on the manual setup on 2026-12-08 at about 16:09 UTC. The manual
gateway's log (read from a copy, nothing changed) shows two separate `POST /api/access-requests`, 27 s
apart (`0x50977c5d…` 16:09:23 UTC and `0x5642b378…` 16:09:50 UTC): two submissions, not a double click
and not a gateway duplicate. Both were linked correctly later (`0x50977c5d → 0x6f3522f5…`,
`0x5642b378 → 0x5933e3e3…`, one version). Approving or revoking one did not change the other.

Changes, so this cannot happen by accident while a deliberate new request stays possible:

- one send at a time (a synchronous guard; two submits in the same moment send one request — F);
- the same patient, versions and duration still **pending** → a warning with "See your requests" and
  "Send another request"; nothing is sent until confirmed (F);
- a send without a clear answer (timeout, 5xx, no connection) says "may or may not have been stored";
  Try again first reloads the clinician's requests and shows the one the gateway stored instead of
  sending again (F, with the gateway answer withheld in the browser).

## Receipt test instability (fixed 2026-12-11)

`test:receipts` once gave 49 / 58 on a reused stack: each controlled variant on Activity read the badge
of the previous one. Cause: Activity starts two loads when it opens (React StrictMode runs the effect
twice in the dev server) and did not discard an older load, so a slower, older answer could replace a
newer one. The same could happen in the app when another account signed in while a load was still
running. The test also waited a fixed 200 ms after Refresh.

- `45b171d` (app): each Activity load is numbered; only the newest one updates the page, and a load still
  running when the patient or mode changes is ignored.
- `d9c2606` (test): Refresh waits until the receipts answer of that refresh reached the page; the stub is
  fixed when the answer arrives. New check: two overlapping loads, the first held back 2.5 s and altered;
  the page must keep the newer result. No check was relaxed.
- Regression: the new check failed on the app without the fix (58 / 59, "2 loads, badge Verification
  failed"); with the fix 59 / 59 three times on a reused stack and in the final run. Logs:
  [test-evidence/2026-12-11-d9c2606/receipts-regression](test-evidence/2026-12-11-d9c2606/README.md#receipt-test-the-refresh-wait-instability-fixed).

The Overview page loads its own data with the same pattern (no load number); no wrong result was seen
there and it is left unchanged.

## Delivery

| Pull request | Content | State |
|---|---|---|
| #28 `fix(frontend): verify release receipts against the encrypted receipt bytes (IR-03)` | IR-03 receipt rule, S8 version ids, manual run M1 | merged into `main` (`643241f`) |
| #29 `feat(frontend): connect scopes, clinical queries, access requests and research flow to the gateway` | header labels, IR-02 scopes, T1–T5, treatment requests, research flow, terms draft, anchor check, request tabs, manual run M9, docs | merged into `main` (`261a627`) |
| final evidence (`45b171d`, `d9c2606`, `2d47938`, `2e7c72c`, merge of `main` `509d3ee`, the 2026-12-13 run and this documentation) | Activity load fix with regression check, receipt test fix, 2026-12-11 and 2026-12-13 test runs, manual run M10, S8/S12 evidence with H01–H08 and Definition of Done mapping | pull request open, to be merged with a merge commit |

## Known limitations

- Results of a clinical query or a research export are shown once: the gateway has no endpoint to read
  them again (gateway topic 2).
- A grant made directly from My records names its items only in the session in which it was shared
  (gateway topic 9); requests and research terms are named in every session.
- Unsent research terms live only in the researcher's tab (`sessionStorage`) until the gateway has them.
- A reload signs the person in again (the gateway token is kept in memory only, by design).
- The build has one JavaScript chunk above 500 kB (a warning, not an error).
- The timing figures are indicative; NFR-08 is measured officially by the gateway owner.
- Automated accessibility checks (axe-core) find a subset of WCAG issues; no screen-reader pass was done.
