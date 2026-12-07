# Manual acceptance runs (frontend)

Manual runs are done by a person in a browser with MetaMask, on the persistent manual setup. Their
results are **reported by the tester**. They are kept apart from the automated runs (`npm test`,
`npm run test:e2e`, `npm run test:gateway`, `npm run test:receipts`), which never count as manual tests.
An automated run never fills in a row of this file.

Each run says which steps were done **in the user interface** and which were done **outside it** (a
helper script calling the gateway API). A step done outside the interface proves the gateway and the
chain, not the screen that should offer it.

## Run M1 — 2026-12-08, receipts and S8 (IR-03)

- **Tester:** Elif Naz Akdora (frontend owner). Results below are as she reported them.
- **Frontend:** branch `fix/frontend-receipt-commitment` (receipt verification on the encrypted bytes,
  version ids in Activity, present in the working copy during the run and committed afterwards as
  `f7d9390`), live mode,
  `http://localhost:5173`.
- **Gateway:** built from `main` `d29d2c7`, port 8080, the manual file database and key file.
- **Chain:** the manual Anvil on 8545 (state kept between sessions); **IPFS:** the manual private pair
  (API 5001/5002).
- **Backup before switching to the main gateway:** chain state, database, key file, IPFS data and gateway
  settings copied and checked file by file with SHA-256 (3,315 files, all equal).
- **Accounts:** Anvil development accounts #2 patient (P01), #3 clinician, #4 researcher (public test keys).

### Steps done in the interface

| Step | Reported result |
|---|---|
| Patient, clinician and researcher sign in with MetaMask (wallet challenge) | works for all three roles |
| Patient corrects a record (new version, wallet registration, gateway check) | works |
| Patient shares selected versions with the clinician for 1 day | grant shown after confirmation; expiry 24 h after the chain time |
| Activity and Overview show the release (created by the helper, below) | **Verified** on both pages |
| Patient revokes the grant | Revoked after confirmation |
| The earlier receipt after revocation | still listed and Verified (history kept) |
| Researcher funds a research request; refund of an expired request | works (credits are valueless test credits) |

### Steps done outside the interface (helper script, not a UI flow)

The interface could not yet do these, so a script (not part of the repository) called the gateway API
with the development accounts, signing in with `personal_sign` on the local Anvil:

1. `POST /api/scopes` as the patient: registered the grant's version list with the gateway (the grant
   dialog did not call it yet; IR-02).
2. `POST /api/queries/T1` as the clinician: the query that produced the release and its receipt (the
   Run button was disabled).

These steps are replaced by interface flows on the later branches (scope registration and clinical
queries); see [requirements-status.md](requirements-status.md).

### S8 acceptance criterion

"Given an authorised release attempt, when I open its history entry, then I see the recipient, purpose,
versions, time and a receipt commitment matching a confirmed chain event; the entry does not claim to
prove later human viewing or onward sharing."

| Part | Where in the code | Automated evidence | Manual M1 |
|---|---|---|---|
| Recipient | `AccessHistory.tsx` title "Released to …" | R H01 (two clinicians) | reported |
| Purpose | `AccessHistory.tsx` Purpose row | R H01 | reported |
| Versions (ids) | `AccessHistory.tsx` Versions row, `.version-ids` list | R "S8 Activity lists the released record version ids" | shown during M1; the tester has not yet reported comparing them with the shared versions |
| Time (chain block time, never invented) | Time row, "Not available" when unknown | R H01, H04 | reported |
| Commitment matching a confirmed chain event | `chain/receipts.ts` `verifyRelease` | L (fixed vector), R H01–H08 | Verified reported on Activity and Overview |
| No claim of viewing or onward sharing | notice in `AccessHistory.tsx` | R "a release does not mean anyone read the data" | to be checked |

Not exercised manually (automated evidence only): an altered receipt, a delivery-unconfirmed release,
a chain mismatch and an unreachable chain. They cannot be produced safely on the manual setup.
