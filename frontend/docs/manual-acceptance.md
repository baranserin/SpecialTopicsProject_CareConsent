# Manual acceptance runs (frontend)

Manual runs are done by a person in a browser with MetaMask, on the persistent manual setup. Their
results are **reported by the tester**. They are kept apart from the automated runs (`npm test`,
`npm run test:e2e`, `npm run test:gateway`, `npm run test:receipts`, `npm run test:flows`,
`npm run test:outage`, `npm run test:anchor`, `npm run test:fields`), which never count as manual tests.
An automated run never fills in a row of this file; the latest automated results are in
[test-evidence/2026-12-11-d9c2606](test-evidence/2026-12-11-d9c2606/README.md), repeated on the current
`main` on 2026-12-13 ([test-evidence/2026-12-13-1d37e2e](test-evidence/2026-12-13-1d37e2e/README.md), same result) and after the
acceptance-closure fixes ([test-evidence/2026-12-13-8a724b8](test-evidence/2026-12-13-8a724b8/README.md), 690 / 690). The latest
manual run is [M11](#run-m11--2026-12-13-cc-13-research-dashboard-retest-real-metamask) (2026-12-13, CC-13 retest).

Each run says which steps were done **in the user interface** and which were done **outside it** (a
helper script calling the gateway API). A step done outside the interface proves the gateway and the
chain, not the screen that should offer it.

## Coverage at a glance (status of 2026-12-13)

Runs M1, M9 and M10 took place on 2026-12-08 and M11 on 2026-12-13, all on the manual setup (chain 8545, gateway from `main`
`d29d2c7` on 8080, IPFS 5001/5002, app 5173 in live mode) with the development accounts #2 patient
(P01), #3 clinician and #4 researcher. A row is "run" only when the tester reported it.

| Scenario | Stories | Run by hand | Not run by hand (automated evidence only, or none) |
|---|---|---|---|
| M1 receipts | S8 | run (M1) | altered, unanchored, delivery-unconfirmed, chain unreachable (automated: `test:receipts`) |
| M2 treatment request | S3, S5 | rows 1, 3–8 (M10) | 2, 2a (automated: `test:flows` C01, duplicate warning) |
| M3 clinical queries | S6, S7, S12 | rows 2–3 (M10), all five templates with an empty result | 1, 4, 5 revoked, 6 expired (automated: `test:flows` U03, C05); rows with data (automated: `test:flows` T1–T5) |
| M4 research | S9, S10 | rows 1–5 (M9, M10) | 6 Research payments panel, 7 refusal and refund |
| M5 failure | S12 | — | real IPFS outage automated only (`test:outage` 8/8, on the isolated stack) |
| M6 layout and keyboard | NFR-15, NFR-16 | — | automated only (axe, 390–1440 px, keyboard in `test:e2e` and `test:flows`) |
| M7 final interface pass | — | rows 4a, 4c, 6 (M9, M10) | 1, 2, 3, 4, 4b, 5 |
| M8 research follow-up | S9 | rows 1–4 (M9, M10) | 5, 6 |
| M9 final MetaMask run | S8, S9, S10 | run (M9) | — |
| M11 research dashboard retest (CC-13) | S9, S10 | run (M11): fund, terms, approval, export, settlement and the page state after it | second export and settlement retry (automated: `test:research-sync`, 403 and no second payment) |

## Run M1 — 2026-12-08, receipts and S8 (IR-03)

- **Tester:** Elif Naz Akdora (frontend owner). Results below are as she reported them.
- **Frontend:** the receipt-verification work (receipt verification on the encrypted bytes, version ids
  in Activity; present in the working copy during the run, committed as `f7d9390` and merged into
  `main` with PR #28), live mode,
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
| Versions (ids) | `AccessHistory.tsx` Versions row, `.version-ids` list | R "S8 Activity lists the released record version ids" | M9: the research receipt's two version ids equal the export table's. The M1 treatment release's ids were shown but not compared by hand |
| Time (chain block time, never invented) | Time row, "Not available" when unknown | R H01, H04 | reported |
| Commitment matching a confirmed chain event | `chain/receipts.ts` `verifyRelease` | L (fixed vector), R H01–H08 | Verified reported on Activity and Overview |
| No claim of viewing or onward sharing | notice in `AccessHistory.tsx` | R "a release does not mean anyone read the data" | to be checked |

Not exercised manually (automated evidence only): an altered receipt, a delivery-unconfirmed release,
a chain mismatch and an unreachable chain. They cannot be produced safely on the manual setup.

## Run M9 — 2026-12-08, final MetaMask run (receipt check, research flow, request tabs)

- **Tester:** Elif Naz Akdora (frontend owner). Results below are **as she reported them**; nothing was
  added from the automated runs.
- **Frontend:** `393cc36` (working tree clean; merged into `main` with PR #29), live mode,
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

Reported later for the same session (see M10): M2, M3 rows 2–3, the field warning (M8 2), the empty
field values in the export (M4 4, M8 4), 1,000 test credits before funding, Activity 8 / 8 Verified
before the research run, the two clinician tabs and their counts. Still **not run**: M8 5 (the funded
summary), M8 6 ("Earlier research requests"), the "Approved, waiting for the export" label (M4 3), the
Research payments panel (M4 6), a refused research request (M4 7), M5, M6 and the M7 rows listed in the
coverage table.

## Run M10 — 2026-12-08 session, reported by the tester on 2026-12-11

- **Tester:** Elif Naz Akdora (frontend owner). She reported these steps on 2026-12-11; they were done
  on 2026-12-08 in the same manual session as M9 (blocks 53–61 come before M9's blocks 62–67). Only
  what she reported is recorded; everything else stays **not run**.
- **Setup:** as M9: manual Anvil 8545, gateway from `main` `d29d2c7` on 8080 with the manual database
  and key file, manual IPFS pair, live-mode app on 5173 from the integration work merged in PR #29. The
  receipt-anchor fix (`d4e744e`, read the release at the anchored block) was applied between blocks 60
  and 61.
- **Accounts:** #2 patient (P01), #3 clinician, #4 researcher. All steps **in the interface**, no
  helper script.

| Scenario and row | Step (as reported) | Reported result | Block |
|---|---|---|---|
| M2 1 | Clinician requests two medication records of P01 for 30 days | request **Pending** | — |
| M2 3 | Patient opens the request | the versions are named **Ciprofloxacin version 1** and **Amoxicillin version 1** | — |
| M2 4 | Patient refuses the first request | refused; the clinician's panel shows **Refused** | — |
| M2 5 | Clinician sends a second request | sent | — |
| M2 6 | Patient approves only Amoxicillin version 1, confirms in MetaMask | records outside the request could not be added; a permission over **one** record was created | 53 |
| M2 7 | Clinician's panel | **Active** | — |
| M2 8 | Patient revokes that permission | the clinician's panel shows **Revoked** | 54 |
| M3 2 | Clinician runs T1 under a permission covering two medication records | **No matching records**; the receipt commitment **matches the chain** | 56 |
| M3 3 | Clinician runs T2, then T3, T4 and T5 | each **No matching records** (an empty result, not a denial) | — |
| M7 4a | Clinician runs a question; receipt check | first: "Receipt not found on the chain" with the wallet at block 59 and the anchor in block 60 (the defect fixed by `d4e744e`); after the fix: **Receipt matches the chain** | 59/60, 61 |
| M7 4c | Clinician · Patient access | **Permissions** and **Sent requests** are separate tabs; **Requested** and **Approved** counts are shown separately | — |
| M7 6 | Patient · Activity (before the research run) | **8 / 8 Verified** | — |
| M4 1 | Researcher | **1,000 test credits** shown before funding; funded a request with **50** test credits | 62 |
| M4 2, M8 1 | Patient · Requests | purpose, records, fee and data fields shown; **Treatment requests** and **Research requests** are separate tabs | — |
| M8 2 | Patient · the research request | the warning that **Fatigue** and **Walking distance** cannot hold **Medication (code)** | — |
| M4 3, M8 3 | Patient approves the Research permission in MetaMask | approved | 65 |
| M4 4, M8 4 | Researcher exports | the two Observation rows show **no value** for Medication (code); the receipt commitment **matches the chain** | 66 |
| M4 5 | Researcher · settlement | completed; the page says the fee was **paid to the patient once** | 67 |
| M9 | Patient · Activity after the research run | **9 entries, 9 Verified, 0 Not verified, 0 failed**; the research receipt's version ids equal the export table's | — |

Explicitly **not** claimed by this run: rows with data in a query result (automated: `test:flows`
T1–T5), a refused query after revocation or expiry (automated: `test:flows` U03, C05), the dialog
wording of M2 6, the "Requested: 2" label of M2 2 and the duplicate warning of M2 2a.

## Run M11 — 2026-12-13, CC-13 research dashboard retest (real MetaMask)

- **Tester:** Elif Naz Akdora (frontend owner), 2026-12-13, blocks 69–72 (20:02–20:05 UTC).
- **Purpose:** retest of the Phase 5 finding CC-13 (the export panel said "Paid" while the request row
  still offered Export and the history was empty; header two blocks behind) with the fix `630eb69`, on a
  real MetaMask wallet, whose block cache is the condition that caused the finding.
- **Setup:** manual Anvil 8545 continued from its saved state, gateway `d29d2c7` on 8080 with the manual
  database and key file (backend and contracts equal to `main` `0e50e5d`), manual IPFS pair, live-mode
  app on 5173 serving branch `fix/frontend-acceptance-closure` at `7c9f52f` (code of `8a724b8`). The
  chain state, database, KEK and IPFS data were backed up before the start; `chain:manual` added one empty
  block (68) to bring the chain clock to the real time.
- **Accounts:** #4 researcher, #2 patient (P01). All steps **in the interface**, no helper script. The
  read-only check after the run is a script and proves chain and gateway state only, not the screen.

| Step (as reported) | Reported result | Read-only check of chain and gateway | Block |
|---|---|---|---|
| Researcher funds a research request of **10** test credits for P01 and sends terms | request created | `ResearchRequestFunded`, fee 10, researcher #4, patient P01; gateway terms: study "Analysis of medication usage patterns", field **Period of use** only, 2 versions | 69 |
| Patient approves the research request in MetaMask | approved | one Research grant (purpose 2) by P01 to #4 over the funded commitment; the two versions are **Fatigue (demo) version 2 and version 3** (Observation) | 70 |
| Researcher exports | export shown; **Period of use** cells empty for the two Observations (an Observation has no period of use) | exactly **one** `ReleaseRecorded` (purpose 2) under that grant; the patient's receipt for it: commitment equals the chain's and equals SHA-256 of the encrypted receipt bytes | 71 |
| Researcher's page after the export, without pressing Refresh or Check payment | Payment **Paid to the patient**; request **Settled**; the Export button gone, **Exported and paid** shown; Waiting **0**, Settled **2**; Held in escrow **0**; Available balance **940**; Paid to patients **60**; export history updated; header and chain indicator at **block 72** | exactly **one** `ResearchSettled` for this request, in block **72**, for the same release, fee 10, to P01; request status **3 (Settled)**, gateway status `settled`; credits at block 68 → now: patient 50 → **60**, researcher 950 → **940**; settlements on the chain in total **2** (the earlier 50-credit run of M9 and this one), so Settled 2 and Paid to patients 50 + 10 = 60 agree; no open funded request (escrow 0); transaction pool empty | 72 |

**Result.** Every value the tester reported that the chain or gateway can confirm was confirmed; payment,
request status, counters and the header agree with the chain at block 72, and the release, the settlement
and the payment happened **once**. The screen observations themselves (Export button gone, history entry,
empty Period of use cells, the wording) are **reported by the tester**; no screenshot of this run was
kept. Raw read-only check: [test-evidence/2026-12-13-manual-cc13](test-evidence/2026-12-13-manual-cc13/README.md).

Explicitly **not** done in this run: a second export or a settlement retry (the automated
`test:research-sync` covers both: 403, no second payment); the patient's own view after the payment; a
retest on a phone.

## Scenarios M2–M6 — written 2026-12-08; results from M9 and M10, empty rows **not run**

These cover the flows connected after M1. Every step is done **in the interface**; no helper script is
needed any more. Run them on the manual setup (chain 8545, gateway from `main` on 8080, app on 5173)
with the frontend from `main`. Nothing here may reset the chain, the database, IPFS or the key file.
Record each result as reported by the tester, with the date; a row left empty is **not run**.

Accounts: #2 patient P01, #3 clinician, #4 researcher. Use the patient's current (registered) versions.

### M2 — treatment request (S3, S5, FR-10, FR-14)

| # | Role | Step | Expected | Result |
|---|---|---|---|---|
| 1 | Clinician | Request access → "Use patient P01" → tick two versions → 30 days → Send request | "Request sent", state Pending; no record title shown to the clinician | M10: Pending (two medication records, 30 days); the clinician's view of titles was not reported |
| 2 | Clinician | "See your requests" (opens Patient access → Sent requests) | the request is **Pending**, newest first, "Requested: 2"; the tab shows 1 waiting | |
| 2a | Clinician | New request → the same patient, versions and duration → Send request | a warning "You already have the same request waiting"; nothing is sent; Cancel | |
| 3 | Patient | Requests | the request lists the two versions by their record names, 30 days | M10: Ciprofloxacin version 1 and Amoxicillin version 1 |
| 4 | Patient | Refuse → Refuse request | moves to Earlier requests as **Refused**; nothing signed | M10: refused; the clinician sees Refused |
| 5 | Clinician | send a second request (two versions) | Pending | M10: sent |
| 6 | Patient | Review and approve → untick one → Continue → Confirm in MetaMask | dialog titled "Review treatment request", "The clinician asked for 30 days" highlighted, the end date highlighted; then "Permission created" with "The request is approved…" **above** Done | M10: only Amoxicillin version 1 kept, no other record could be added, permission over one record, block 53 (dialog wording not reported) |
| 7 | Clinician | Sent requests; Permissions | second request **Active**, "Requested: 2 · Approved: 1"; the first stays **Refused** | M10: Active; Requested and Approved shown separately (M7 4c) |
| 8 | Patient | Shared with others → revoke that permission | after confirmation, the clinician's request reads **Revoked** | M10: Revoked, block 54 |

### M3 — clinical queries (S6, S7, S12, FR-16, FR-27)

| # | Role | Step | Expected | Result |
|---|---|---|---|---|
| 1 | Patient | share medication + allergy versions with the clinician (1 day) | Permission created | |
| 2 | Clinician | Clinical queries → the permission → T1 → Run question | the page scrolls to the result: rows with source version and dates, the interval, "Receipt matches the chain" next to the title | M10: under a permission over two medication records, No matching records; receipt matches the chain, block 56 (rows with data: automated only) |
| 3 | Clinician | T3 (allergies) and T2/T4/T5 | rows, or "No matching records" (not a denial) | M10: T2, T3, T4, T5 each No matching records |
| 4 | Patient | Activity | each answered question appears as a release, Verified | not reported separately (M7 6: Activity 8 / 8 Verified) |
| 5 | Patient | revoke the permission; Clinician runs T1 again | "Permission revoked", no rows | |
| 6 | Clinician | (expiry) after the 1-day permission ends by chain time, run again | "Permission expired", no rows | |

### M4 — research (S9, S10, FR-22–FR-25)

| # | Role | Step | Expected | Result |
|---|---|---|---|---|
| 1 | Researcher | New request → P01 → two medication versions → study purpose → two fields → Fund in MetaMask | "Request funded" and "Terms fixed at the gateway" | M9/M10: 1,000 test credits before funding; funded with 50, block 62 (two observations and one field, Medication (code), not the versions and fields named here) |
| 2 | Patient | Requests → **Research requests** tab (not Treatment requests) | purpose, fields and the versions by record name; fee in test credits; the tab shows how many wait for a decision | M9/M10: purpose, records, fee and fields shown; the tabs are separate |
| 3 | Patient | Review and approve research → Approve in MetaMask | "Research sharing approved"; the request then reads "Approved, waiting for the export" with no second approve button | M9: approved, block 65; the labels were not reported |
| 4 | Researcher | Research requests → Export | only the two fields, no name or identifier; "Verified" in Receipt and chain check | M9/M10: export block 66, commitment matches the chain, the two version ids match the export table; the two observations show no value for Medication (code) |
| 5 | Researcher | Check payment (if not yet paid) | "Paid to the patient"; the export button is gone | M9/M10: settled, block 67, the page says the fee was paid to the patient once |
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

### M7 — final interface pass (2026-12-08); rows 4a, 4c and 6 run (M9, M10), the rest **not run**

| # | Role | Step | Expected | Result |
|---|---|---|---|---|
| 1 | All | read the explanations on Overview, Requests, Patient access, Research requests | body-size text, dark enough; no button ends with "…" | |
| 2 | Patient | Shared with others → the Active / Expired / Revoked tabs | counts on the tabs, one compact row each; after signing out and in again the items of a grant that answered a request are still named | |
| 3 | Clinician | Patient access with more than 8 permissions | 8 rows, then "Show all" | |
| 4 | Clinician | Clinical queries: a revoked or expired permission (run), then a NO_MATCH | revoked/expired amber, NO_MATCH neutral; neither red | |
| 4a | Clinician | Clinical queries → Active conditions → Run question, right after another run | "Receipt matches the chain" (never "not found" because the wallet is a block behind); the header block catches up | M9/M10: before `d4e744e` "Receipt not found" at blocks 59/60; after it, receipt check successful, block 61 |
| 4b | Clinician | Patient access → Sent requests | the status labels (Pending, Active, Refused, Revoked, Expired) have the same width and line up | |
| 4c | Clinician | Patient access | Permissions and Sent requests are separate tabs; Requested and Approved counts | M10: as expected |
| 5 | All | header marks | "Gateway · signed in · session ends HH:MM UTC" and "Chain · block N · chain time … UTC" | |
| 6 | Patient | Activity | every release Verified | M10: 8 / 8 Verified (before the research run); M9: 9 / 9 after it |

### M8 — research request follow-up (2026-12-08); rows 1–4 run (M9, M10), the rest **not run**

The open request `0xd1b2525a…` from the manual run is still Funded and has no Research grant: the
signature in block 63 approved a **treatment** request (see requirements-status.md). It can be approved
from the Research requests tab; do not fund it again.

| # | Role | Step | Expected | Result |
|---|---|---|---|---|
| 1 | Patient | Requests | two tabs, Treatment requests and Research requests, each with its waiting count | M9: the tabs work correctly |
| 2 | Patient | Research requests → request `0xd1b2525a…` | a warning that Fatigue and Walking distance cannot hold Medication (code); Review and approve research shows it again | M10: the warning was shown on the request (the dialog repeat was not reported) |
| 3 | Patient | approve or refuse it in MetaMask (the patient's choice) | approve: MetaMask shows a ConsentManager call; then "Approved, waiting for the export". Refuse: the fee goes back | M9: approved, block 65 |
| 4 | Researcher | Research requests → Refresh | after an approval: "Approved" and Export; the export shows "—" for Medication (code); after a refusal: "Refused by the patient" | M9/M10: export successful, block 66; Medication (code) shown empty for both observations |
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
7. **Failure (optional, test stack only).** `npm run test:outage` output
   ([08-outage.log](test-evidence/2026-12-11-d9c2606/08-outage.log)): unavailable, no data, no release,
   retry works.
