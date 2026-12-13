# Frontend → other modules: what is used, what was observed, what is still open

Owner of this list: Elif Naz Akdora (E5, frontend). Updated 2026-12-13 against `main` `509d3ee` (no backend change since 2026-12-11; gateway merged in PR #19,
frontend in PR #28 and #29; backend unchanged since `d29d2c7`).
The frontend does not change `backend/`, `contracts/`, `semantic/` or shared docs; everything under
"Topics" is a request or a question to the module owner, not a change made here.

## Endpoints the frontend uses (live mode, `VITE_USE_MOCK=false`)

| Endpoint | Screen | Checked by |
|---|---|---|
| `POST /api/auth/challenge`, `/verify`, `/logout` | Sign-in, sign-out, account/network change | G, L |
| `GET /api/records`, `POST /api/records/import`, `…/corrections`, `…/registration` | My records, import, correction, registration | G |
| `POST /api/scopes` | Patient grant dialog, **before** MetaMask opens (IR-02) | F, L |
| `POST /api/access-requests` | Clinician · Request access | F C01, L |
| `GET /api/access-requests` | Patient · Requests (treatment and research terms); Clinician · Patient access ("Requests you sent"); Researcher · Research requests; patient Overview count | F, L |
| `POST /api/access-requests/{id}/refuse` | Patient · Requests, Refuse | F C02, L |
| `POST /api/access-requests/{id}/grant` | Patient · Requests, after the grant is confirmed; "Try linking again" | F C03/C04, L |
| `POST /api/research-requests/{id}/terms` | Researcher · New request after funding; "Send terms again" | F K3, L |
| `POST /api/queries/{T1..T5}` | Clinician · Clinical queries | F, L |
| `POST /api/research/exports` | Researcher · Research requests, Export | F S9, L |
| `POST /api/research/exports/{releaseId}/settlement` | Researcher · "Check payment" | F S10/R10, L |
| `GET /api/receipts` | Patient · Activity, Overview | R, L |

Not called: `GET /api/auth/session` (the token is in memory only; a reload signs in again) and
`GET /api/health`. Evidence keys are explained in [requirements-status.md](requirements-status.md).

## Topics for the gateway (Bahattin)

1. **Rejected anchor answers 503, the document says 403.** With the gateway not allowlisted, a query
   answered 503 `UNAVAILABLE` and released nothing (correct); `docs/backend-api.md` says a contract
   refusal is 403 `DENIED`. The UI shows "unavailable, try again" for it. Which is intended? If 403,
   the UI will say "refused" instead. Such an attempt is also not listed in `GET /api/receipts`.
2. **No way to read a past result again.** There is no `GET` for an earlier query answer or research
   export. The screens show each result once and then only chain facts. Intended (less data kept)?
   If a history endpoint is planned, the clinician and researcher pages can list it.
3. **Research terms are a separate step after funding (K3).** A funded request without terms cannot be
   approved. The frontend keeps the unsent terms in the researcher's tab (`sessionStorage`, per account, removed
   at sign-out) and offers "Send terms again" without funding again; from another tab, browser or after
   sign-out the researcher cannot send them. Would an
   endpoint to read a request's own terms state, or accepting terms before funding, be simpler?
4. **NO_MATCH answers are anchored (K4 open).** Every NO_MATCH answer records a release on chain and
   appears in the patient's Activity as a release with no rows. The UI words it "the permission allowed
   this question; none of the versions matched". Please confirm this is the agreed K4 outcome.
5. **Finding a research grant.** The export needs the patient's Research `grantId`; there is no link
   between a research request and its grant at the gateway. The researcher page finds it on chain
   (`GrantCreated` to the researcher, purpose 2, same owner and scope commitment). Works; a link like
   the treatment `…/grant` endpoint would make it explicit.
6. **Performance (NFR-08).** An indicative frontend-side run (`tests/gateway/perf.mjs`, isolated stack,
   100 sequential T1–T5 queries, Anvil automine) gave p95 448 ms on a fresh stack (2026-12-08) and p95
   713 ms after all other suites on the same stack (2026-12-11, [log](test-evidence/2026-12-11-d9c2606/11-perf-indicative.log)), all 200.
   It is not TC-PERF-001: your official run (p95 439 ms, `docs/test-reports/performance.md`) is the one to cite.
7. **Request times are stamped with the gateway clock.** `requestedAt` comes from `Instant.now(clock)`
   in `AccessRequestService` (server time), while the docs say every time comes from the chain. The UI
   now labels request times "gateway time" and permission/release times "chain time". Please confirm
   which is intended; if the chain time is wanted, the field would need the latest block time.
8. **The clinician cannot see how many versions were approved.** `GET /api/access-requests` gives the
   requested `versionIds` and the `grantId`, not the approved list. The UI works it out exactly (the
   subset of requested ids that reproduces the grant's on-chain commitment), so nothing is needed now;
   an `approvedVersionCount` field would make it explicit.
9. **Item names of a grant after sign-out.** The chain keeps only the commitment. Names come back when
    the grant answers a treatment request or a research request (their version lists are checked
    against the commitment). A grant made directly from My records has no such list after the session:
    an owner-only `GET /api/scopes/{scopeCommitment}` (the version ids the patient registered) would let
    "Shared with others" name its items in every session, without storing anything in the browser.
10. **Duplicate requests.** On the manual setup two identical requests (27 s apart, two POSTs) were both
    stored. The UI now warns before sending a duplicate and makes retries safe; the gateway accepts
    identical pending requests, which is fine for deliberate repeats. An idempotency key on
    `POST /api/access-requests` would make a retry after a lost answer safe on the server side too.
11. Earlier items (2026-12-06). Registration state lower-cased without `Locale.ROOT` (Turkish locale →
   `regıstered`): **fixed in the code on `main`** (no bare `toLowerCase()` left in `backend/src/main`;
   checked by reading the code, not by a run on a Turkish locale). Not rechecked: importing the same
   bundle twice creates new records; `summary` holds raw ISO timestamps.
12. **S12 needs a key-service failure result.** The story's test data lists a failed key unwrap next to
   the storage outage and the rejected anchor. The frontend shows the gateway's 503 as "unavailable" for
   any of them (checked with a real IPFS outage and a rejected anchor), but it cannot cause a key-service
   failure. A gateway-side test or run (no plaintext released, 503, retry) would close it, together
   with the temporary-dataset cleanup observation.

## Topics for semantic (Ayset)

- The UI shows exactly what the gateway returns for T1–T5 (rows equal the API rows in F). Whether those
  rows are right — entered-in-error excluded, overlap with the twelve-month interval, "a prescription
  alone is not presented as confirmed use" — is proven by your fixtures QF01–QF10. Please confirm they
  pass on `main`, so S6/S7 can cite them next to the UI evidence.

## Topics for contracts (Hasan)

- Nothing new is needed. Used: `grantAccess`, `revokeGrant`, `getGrant`, `getGrantStatus`, `getRelease`,
  `GrantCreated`, `ReleaseRecorded`, `fundResearchRequest`, `refuseResearchRequest`,
  `refundExpiredRequest`, `creditBalances`, `getRequestStatus`, `ResearchSettled`. The test confirmed
  one `ResearchSettled` per request and no second payment.

## Topics for integration (Enes)

- Which acceptance cases (`docs/acceptance-test-plan.md`) count the frontend runs as evidence: F covers
  TC-CON-001 C01–C05, TC-RES (terms, approval, export, one settlement, no duplicate), TC-ERR-002
  (settlement retry), S12 through a simulated 503; O covers S12/U04 with a real IPFS outage on the test
  stack; R covers TC-AUD-001/002. Latest run, raw logs: [test-evidence/2026-12-13-8a724b8](test-evidence/2026-12-13-8a724b8/README.md) (690 / 690, 2026-12-13 at `8a724b8` on `main` `0e50e5d`; the earlier 630 checks unchanged).
- IR-02 and IR-03 are done for the frontend: merged in PR #29 (scope before signature) and PR #28 (receipt
  rule on the encrypted bytes). IR-01 (protected release path) is exercised by every query, export and
  receipt suite against the gateway on `main`; its closure record in
  `docs/final/integration-readiness-assessment.md` is yours to write.
- Manual runs: M1, M9 and M10 (2026-12-08) are recorded in [manual-acceptance.md](manual-acceptance.md),
  with a table of what was not run by hand (M5, M6, revoked/expired queries, M4 6–7).
- S8 and S12, criterion by criterion: [story-evidence-s8-s12.md](story-evidence-s8-s12.md).

## Demo script (docs/demo-script.md, Mode C)

| Step | Status in the interface (automated, F/G/R) |
|---|---|
| 1–4 import, validation, encryption, registration, sign-in | works (G) |
| 5–7 request, grant, gateway grant check | works (F C01–C04, IR-02) |
| 8–10 T1 query, receipt, history | works (F T1, R) |
| 11 revocation | works (F U03) |
| 12 expiry | works (F C05; on the test chain time is advanced, on the manual chain it takes the real duration) |
| Research 1–4 | works (F: terms, approval, export, one payment) |
