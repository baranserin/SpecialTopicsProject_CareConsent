# Manual acceptance runs (frontend)

Manual runs are done by a person in a browser with MetaMask, on the persistent manual setup. Their
results are **reported by the tester**. They are kept apart from the automated runs (`npm test`,
`npm run test:e2e`, `npm run test:gateway`, `npm run test:receipts`, `npm run test:flows`), which never count as manual tests.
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

## Run M9 — 2026-12-08, final MetaMask run (receipt check, research flow, request tabs)

- **Tester:** Elif Naz Akdora (frontend owner). Results below are **as she reported them**; nothing was
  added from the automated runs.
- **Frontend:** branch `feat/frontend-gateway-integration` at `393cc36` (working tree clean), live mode,
  `http://localhost:5173`.
- **Gateway:** built from `main` `d29d2c7`, port 8080, the manual file database and key file.
- **Chain:** the manual Anvil on 8545; **IPFS:** the manual private pair (API 5001/5002).
- **Accounts:** Anvil development accounts #2 patient (P01), #3 clinician, #4 researcher.
- All steps were done **in the interface**; no helper script was used.

| Step | Reported result | Block |
|---|---|---|
| Clinician runs a clinical query; the page checks its receipt against the chain (M7 4a) | receipt check successful | 61 |
| Researcher funds the research request `0xd1b2525a…` (M4 1) | successful | 62 |
| Patient: the new Treatment and Research tabs on Requests (M8 1) | work correctly | — |
| Patient approves the research request (M4 3, M8 3) | successful | 65 |
| Researcher exports (M4 4, M8 4) | successful; the research receipt commitment matches the chain | 66 |
| Settlement (M4 5) | successful; the fee was paid to the patient | 67 |
| Patient: Activity | 9 entries: 9 Verified, 0 Not verified, 0 failed | — |
| Research receipt versions | its two version ids equal the ids in the export table | — |

Blocks 63 and 64 of the same session are two **treatment** approvals (Treatment grants to the clinician,
linked to treatment requests `0x6893fc84…` and `0x29c38024…`), read from the chain; see the
investigation in [requirements-status.md](requirements-status.md).

Not reported in M9, so **not run** as far as this file is concerned: M8 2 (the field warning on the
request), M8 5 (the funded summary), M8 6 ("Earlier research requests"), the "Approved, waiting for the
export" label (M4 3), the export's field values (M4 4), the Research payments panel (M4 6), a refused
research request (M4 7), M2, M3, M5, M6 and M7 rows other than 4a.

## Scenarios M2–M6 — written 2026-12-08; M4 partly run in M9, the rest **not run yet**

These cover the flows connected after M1. Every step is done **in the interface**; no helper script is
needed any more. Run them on the manual setup (chain 8545, gateway from `main` on 8080, app on 5173)
with the frontend from `feat/frontend-gateway-integration` (or `main` once both PRs are merged). Nothing here may
reset the chain, the database, IPFS or the key file. Record each result as reported by the tester,
with the date; a row left empty is **not run**.

Accounts: #2 patient P01, #3 clinician, #4 researcher. Use the patient's current (registered) versions.

### M2 — treatment request (S3, S5, FR-10, FR-14)

| # | Role | Step | Expected | Result |
|---|---|---|---|---|
| 1 | Clinician | Request access → "Use patient P01" → tick two versions → 30 days → Send request | "Request sent", state Pending; no record title shown to the clinician | |
| 2 | Clinician | "See your requests" (opens Patient access → Sent requests) | the request is **Pending**, newest first, "Requested: 2"; the tab shows 1 waiting | |
| 2a | Clinician | New request → the same patient, versions and duration → Send request | a warning "You already have the same request waiting"; nothing is sent; Cancel | |
| 3 | Patient | Requests | the request lists the two versions by their record names, 30 days | |
| 4 | Patient | Refuse → Refuse request | moves to Earlier requests as **Refused**; nothing signed | |
| 5 | Clinician | send a second request (two versions) | Pending | |
| 6 | Patient | Review and approve → untick one → Continue → Confirm in MetaMask | dialog titled "Review treatment request", "The clinician asked for 30 days" highlighted, the end date highlighted; then "Permission created" with "The request is approved…" **above** Done | |
| 7 | Clinician | Sent requests; Permissions | second request **Active**, "Requested: 2 · Approved: 1"; the first stays **Refused** | |
| 8 | Patient | Shared with others → revoke that permission | after confirmation, the clinician's request reads **Revoked** | |

### M3 — clinical queries (S6, S7, S12, FR-16, FR-27)

| # | Role | Step | Expected | Result |
|---|---|---|---|---|
| 1 | Patient | share medication + allergy versions with the clinician (1 day) | Permission created | |
| 2 | Clinician | Clinical queries → the permission → T1 → Run question | the page scrolls to the result: rows with source version and dates, the interval, "Receipt matches the chain" next to the title | |
| 3 | Clinician | T3 (allergies) and T2/T4/T5 | rows, or "No matching records" (not a denial) | |
| 4 | Patient | Activity | each answered question appears as a release, Verified | |
| 5 | Patient | revoke the permission; Clinician runs T1 again | "Permission revoked", no rows | |
| 6 | Clinician | (expiry) after the 1-day permission ends by chain time, run again | "Permission expired", no rows | |

### M4 — research (S9, S10, FR-22–FR-25)

| # | Role | Step | Expected | Result |
|---|---|---|---|---|
| 1 | Researcher | New request → P01 → two medication versions → study purpose → two fields → Fund in MetaMask | "Request funded" and "Terms fixed at the gateway" | M9: funded, block 62 (two observations and one field, Medication (code), not the versions and fields named here) |
| 2 | Patient | Requests → **Research requests** tab (not Treatment requests) | purpose, fields and the versions by record name; fee in test credits; the tab shows how many wait for a decision | Reported earlier the same day, before the tabs existed: purpose, Medication (code) and two records seen. In the tab: the tabs work (M9) |
| 3 | Patient | Review and approve research → Approve in MetaMask | "Research sharing approved"; the request then reads "Approved, waiting for the export" with no second approve button | M9: approved, block 65; the labels were not reported |
| 4 | Researcher | Research requests → Export | only the two fields, no name or identifier; "Verified" in Receipt and chain check | M9: export block 66, commitment matches the chain, the two version ids match the export table; field values not reported |
| 5 | Researcher | Check payment (if not yet paid) | "Paid to the patient"; the export button is gone | M9: settled, block 67, fee paid to the patient |
| 6 | Patient | Research payments | the fee received once | |
| 7 | Researcher | a second request refused by the patient | credits returned | |

### M5 — failure that is not an empty history (S12, FR-26)

Already covered automatically with a **real** IPFS outage on the isolated test stack (`npm run
test:outage`, 2026-12-08, see requirements-status.md, key O). As a manual run, do it **only on the test
stack** (gateway 8083, IPFS 5011/5012), never on the manual setup's 5001/5002:

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Stop the gateway's private IPFS node(s); Clinician runs T1 | "The gateway could not answer", no rows, not "No matching records" | |
| 2 | Start IPFS again; Try again | the answer arrives | |

### M6 — layout and keyboard

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | The pages above at phone (390 px), tablet (768 px) and desktop width | nothing cut off; tables become stacked rows | |
| 2 | Keyboard only through Request access, the approval dialogs and Export | visible focus, Escape closes dialogs, focus returns | |

### Items to confirm with Enes before the demo

- Which TC rows the automated F, R and G runs count for, and which need M2–M5.
- M5 is shown on the test stack only (decided: the manual setup's IPFS is not stopped).
- K4 wording for NO_MATCH releases in Activity, and the 503-vs-403 answer for a refused anchor.

### M7 — final interface pass (2026-12-08); only row 4a run (M9), the rest **not run yet**

| # | Role | Step | Expected | Result |
|---|---|---|---|---|
| 1 | All | read the explanations on Overview, Requests, Patient access, Research requests | body-size text, dark enough; no button ends with "…" | |
| 2 | Patient | Shared with others → the Active / Expired / Revoked tabs | counts on the tabs, one compact row each; after signing out and in again the items of a grant that answered a request are still named | |
| 3 | Clinician | Patient access with more than 8 permissions | 8 rows, then "Show all" | |
| 4 | Clinician | Clinical queries: a revoked or expired permission (run), then a NO_MATCH | revoked/expired amber, NO_MATCH neutral; neither red | |
| 4a | Clinician | Clinical queries → Active conditions → Run question, right after another run | "Receipt matches the chain" (never "not found" because the wallet is a block behind); the header block catches up | M9: receipt check successful, block 61 |
| 4b | Clinician | Patient access → Sent requests | the status labels (Pending, Active, Refused, Revoked, Expired) have the same width and line up | |
| 5 | All | header marks | "Gateway · signed in · session ends HH:MM UTC" and "Chain · block N · chain time … UTC" | |

### M8 — research request follow-up (2026-12-08); rows 1, 3 and 4 run (M9), the rest **not run yet**

The open request `0xd1b2525a…` from the manual run is still Funded and has no Research grant: the
signature in block 63 approved a **treatment** request (see requirements-status.md). It can be approved
from the Research requests tab; do not fund it again.

| # | Role | Step | Expected | Result |
|---|---|---|---|---|
| 1 | Patient | Requests | two tabs, Treatment requests and Research requests, each with its waiting count | M9: the tabs work correctly |
| 2 | Patient | Research requests → request `0xd1b2525a…` | a warning that Fatigue and Walking distance cannot hold Medication (code); Review and approve research shows it again | |
| 3 | Patient | approve or refuse it in MetaMask (the patient's choice) | approve: MetaMask shows a ConsentManager call; then "Approved, waiting for the export". Refuse: the fee goes back | M9: approved, block 65 |
| 4 | Researcher | Research requests → Refresh | after an approval: "Approved" and Export; the export shows "—" for Medication (code); after a refusal: "Refused by the patient" | M9: export successful, block 66; the "—" values were not reported |
| 5 | Researcher | New request → fund | a summary with "View your request" instead of an empty form | |
| 6 | Patient | Research requests | refused/completed requests under a collapsed "Earlier research requests" | |

## Demo scenarios (for the presentation)

Run on the manual setup (8545/8080/5173), synthetic data, development accounts. About 8 minutes.

1. **Sign-in (30 s).** Patient signs in with MetaMask: wallet challenge, header "Gateway · signed in · session ends … UTC".
2. **Request (1 min).** Clinician → Request access → P01 → two versions → 30 days → Send. "See your requests":
   Sent requests tab, Pending, Requested 2. Send the same again: the duplicate warning; Cancel.
3. **Partial approval (1.5 min).** Patient → Requests → Review and approve → untick one → Confirm in
   MetaMask → "Permission created", "The request is approved". Clinician: Active, Requested 2 · Approved 1.
4. **Query and receipt (1.5 min).** Clinician → Clinical queries → T1 → Run: result, "Receipt matches the
   chain". Patient → Activity: the release, Verified, with the version ids.
5. **Revoke (1 min).** Patient → Shared with others → Stop sharing → confirm. Clinician runs T1 again:
   "Permission revoked" (amber), no rows; the request reads Revoked.
6. **Research (2 min).** Researcher funds a request (test credits, no real money) → patient approves the
   separate Research permission → researcher exports → "Paid to the patient" once.
7. **Failure (optional, test stack only).** `npm run test:outage` output or its screenshots: unavailable,
   no data, retry works.
