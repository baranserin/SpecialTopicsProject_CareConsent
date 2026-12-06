# CareConsent frontend — requirement status

Scope: the frontend module (E5, "Patient dashboard and access history", owner Elif Naz Akdora) and
what it needs from other modules. Sources: `proposal/…_proposal.json` (spec, S1–S12, DoD, modules),
`docs/requirements.md` (FR-01–FR-27, NFR-01–NFR-20), `docs/demo-script.md`.
Status date: **2026-12-06**, branch `feat/frontend-gateway`, gateway `origin/gateway_api` `c9938a0`.

**Legend.** ✅ done in the frontend and tested · 🟡 partly done · ❌ not done (frontend work) ·
⛔ blocked: needs another module first · — not a frontend requirement (shown for completeness).

Evidence: **L** = `npm run test:logic` (68), **E** = `npm run test:e2e` (262, synthetic setup on
Anvil 8546), **G** = `npm run test:gateway` (44, real gateway + IPFS + Anvil 8549).

## Functional requirements

| ID | Requirement (short) | Status | Frontend evidence / what is missing | Depends on |
|---|---|---|---|---|
| FR-01 | Separate Patient, Clinician, Researcher roles | ✅ | Role from the gateway decides the workspace; role routes and redirects (E, G) | — |
| FR-02 | Short-lived wallet challenge bound to session and chain | ✅ | Gateway challenge/verify; browser signs only for its own site/account/chain; logout on change (L, G A01–A08) | — |
| FR-03 | Import FHIR Condition, MedicationStatement, AllergyIntolerance, Observation | ✅ | Import screen (file or paste) → `POST /api/records/import` (G: P01, 25 resources) | gateway ✅ |
| FR-04 | Reject invalid records with specific errors before registration | ✅ | Rule + field list, nothing stored (G: N01 → R02 · Condition.subject; p02 refused) | gateway ✅ |
| FR-05 | Traceable RDF with source and version | 🟡 | Source resource and version id shown; RDF is gateway-internal and not displayed | gateway ✅ |
| FR-06 | AES-256-GCM, fresh key and nonce per version | — | Gateway. UI shows a correction gets a new id and digest (G) | gateway ✅ |
| FR-07 | Private IPFS, protected CID manifest | — | Gateway. No CID ever reaches the browser (G, L) | gateway ✅ |
| FR-08 | Register SHA-256 of the envelope + opaque id on chain | ✅ | Patient wallet calls `registerVersion`; gateway check confirms owner and digest (G: 25 + 1) | contracts ✅ |
| FR-09 | Verify digest before decryption | 🟡 | UI shows `mismatch` / `integrity-failure` versions without clinical text, not shareable (L); check itself is gateway | gateway ✅ |
| FR-10 | Clinicians request, patients approve/refuse | 🟡 | Patient grants on chain ✅ (E); clinician Send request disabled; patient inbox synthetic | ⛔ gateway requests API |
| FR-11 | Grant: recipient, purpose, version list, expiry; scope commitment | ✅ | Three-step dialog, scope commitment, chain-time expiry (E, L); gateway-side scope check not yet exposed | gateway check ⛔ |
| FR-12 | Deny absent/revoked/expired/other recipient/purpose/excluded | — | Contract + gateway. UI shows Active/Expired/Revoked from chain (E) | contracts ✅, gateway ⛔ |
| FR-13 | Revoke; later releases denied | ✅ | Revoke dialog with "copies already released cannot be recalled" (E) | gateway refusal ⛔ |
| FR-14 | Show pending, active, refused, expired, revoked without health fields | 🟡 | Active/Expired/Revoked ✅ for clinician and patient (E); Pending/Refused need requests | ⛔ gateway requests API |
| FR-15 | Corrections as new versions; old grants do not expand | ✅ | Correct → new version, linked, Current/Superseded, note about permissions (G) | gateway ✅ |
| FR-16 | Only five parameter-bound templates | 🟡 | T1–T5 picker with chain-time interval (E, L); Run disabled | ⛔ gateway + semantic query API |
| FR-17 | Temporary consent-scoped dataset, permitted projection | — | Gateway/semantic | ⛔ |
| FR-18 | Antibiotic template rules | — | Semantic (fixtures QF01–QF10 exist) | ⛔ query API |
| FR-19 | Four remaining templates | — | Semantic | ⛔ query API |
| FR-20 | Recheck consent, confirmed receipt before release | — | Gateway | ⛔ |
| FR-21 | Patient inspects receipts matching confirmed chain events | 🟡 | Activity lists real `ReleaseRecorded` events; "Verified" only when the recomputed commitment matches (L, E) | ⛔ gateway receipts API + agreed commitment rule |
| FR-22 | Research request: purpose, versions, fields, expiry, fee | 🟡 | Versions, expiry, fee, funding on chain ✅ (E; live mode lists really registered versions); purpose/fields not sent | ⛔ gateway research terms |
| FR-23 | Separate research approval; no direct identifiers | 🟡 | Separate research section; refuse on chain ✅; approve disabled until terms are readable | ⛔ gateway research terms/export |
| FR-24 | Funded credits + trusted attestation before payment | 🟡 | Ledger, escrow, settled state shown from chain (E) | contracts ✅, gateway attestation ⛔ |
| FR-25 | No duplicate settlement; traceable event | 🟡 | Settlement event shown once (E); duplicate rule is contract | contracts ✅ |
| FR-26 | Fail closed on storage/key/integrity/chain/audit failure | 🟡 | Unavailable ≠ empty on every gateway page (G); release path is gateway | ⛔ release API |
| FR-27 | Distinguish empty, denied, unavailable; safe retry | 🟡 | Records: empty / signed-out / unavailable / rejected (G, E); query results pending | ⛔ query API |

## Non-functional requirements

| ID | Short | Status | Evidence / note |
|---|---|---|---|
| NFR-01 | AES-256-GCM | — | Gateway |
| NFR-02 | Access control at gateway and contracts | 🟡 | UI never sends an owner field; clinician/researcher get 403 on patient records (G). Request/query enforcement ⛔ |
| NFR-03 | Nonce, domain, chain, expiry against replay | ✅ | G: replay 401, other chain 422, other signer 401, missing token 422, other origin 403; browser checks domain/account/chain before signing (L) |
| NFR-04 | Keys in key service; no wallet private key | ✅ | MetaMask signs; token in memory only, never in storage (G) |
| NFR-05 | No clinical text, identifiers, keys, CIDs on chain | ✅ | Wallet sends only versionId, digest, predecessor; grants carry a commitment |
| NFR-06 | No sensitive data in routine logs | 🟡 | Frontend logs nothing clinical; server error text never shown (L). Gateway logs: gateway owner |
| NFR-07 | Only authorised records and fields | ⛔ | Query/export API |
| NFR-08 | p95 ≤ 3 s over 100 queries | ⛔ | Query API |
| NFR-09 | 50 profiles / 1,000 resources / 20 negatives | — | Semantic + gateway (A-mode evidence) |
| NFR-10 | 1,000 round trips, 20 tamper cases | — | Gateway |
| NFR-11 | ≥ 20 access-control cases | — | Contracts (76 Foundry tests) + gateway |
| NFR-12 | 10 query fixtures | — | Semantic |
| NFR-13 | Every release has a confirmed commitment | ⛔ | Receipts API |
| NFR-14 | 10 settlement cases | — | Contracts |
| NFR-15 | Responsive patient UI, desktop workspaces | ✅ | 390/768/820/1024 px and 200 % zoom (E); new import/records screens at 390/768 px (G) |
| NFR-16 | Success/empty/denied/unavailable distinct; consent screens show recipient, purpose, versions, expiry | ✅ | E, G |
| NFR-17 | Version control, owners | ✅ | Branch + PRs, module owner in README |
| NFR-18 | Traceability to epics/stories, real evidence | ✅ | This table; test output in the PR |
| NFR-19 | Second member can reproduce | 🟡 | `npm start`, README; live mode needs the gateway setup from `gateway_api` |
| NFR-20 | Synthetic data only | ✅ | Fixtures and dev accounts only; credits valueless |

## User stories

| Story | Frontend status | Remaining |
|---|---|---|
| S1 import | ✅ | — |
| S2 encrypted, verifiable versions | ✅ (registration + gateway check) | — |
| S3 grant to named clinician | ✅ chain; 🟡 request flow | gateway requests API |
| S4 revoke | ✅ | gateway refusal is tested once queries exist |
| S5 clinician sees request state | 🟡 Active/Expired/Revoked | Pending/Refused need requests API |
| S6 antibiotic query | 🟡 UI ready, disabled | query API |
| S7 four templates | 🟡 UI ready, disabled | query API |
| S8 receipts | 🟡 events + verification rule | receipts API + commitment rule |
| S9 research request | 🟡 funding/refusal | research terms |
| S10 fee once | 🟡 display | gateway attestation/settlement |
| S11 correction | ✅ | — |
| S12 clear failure | ✅ records; 🟡 release | release API |

## E5 module responsibilities (proposal `modules[4]`)

| Responsibility | Status |
|---|---|
| Wireframes, screen flow | ✅ (`docs/design/frontend-screen-flow.md`, merged PR #3) |
| Patient dashboard: inspect records | ✅ (live gateway records) |
| Approve/revoke selected versions with a duration | ✅ |
| Review gateway release receipts | 🟡 (chain events; details ⛔) |
| Clinicians/researchers request access | 🟡 (research funding ✅; clinician request ⛔) |
| Use approved query/export flows | ⛔ (no gateway endpoint yet) |
| MetaMask connection and signing | ✅ |
| Confirmed grant and audit event states | ✅ |
| Thirty-day clinician-access demo screens | ✅ (30-day grant option, chain-time expiry) |
| UI-to-API integration | ✅ for every endpoint that exists (auth, records); see `docs/gateway-requests.md` |

## Remaining tasks (priority for 2026-12-09)

1. ✅ Gateway sign-in, records, import, registration, correction — done on `feat/frontend-gateway`.
2. Open the PR after review (needs your go); note the dependency on `gateway_api` being merged.
3. Send `docs/gateway-requests.md` to Bahattin (bug + endpoints §1–§3), Ayset (§2), Hasan (§4).
4. As soon as an endpoint lands: requests (§1) → enable Send request and the patient inbox;
   queries (§2) → enable Run question with the four result states; receipts (§3) → Verified receipts;
   research (§4) → approval and export.
5. Demo: Mode C steps 1–4 can be shown live now; steps 5–12 and Research 1–4 stay "Blocked" in the
   demo record until their endpoints exist.
