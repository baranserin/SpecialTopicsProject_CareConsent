# CareConsent — Frontend

Patient dashboard and access history (React + TypeScript + MetaMask).

**Owner:** Elif Naz Akdora · **Second member:** Enes Malik Çolak

## Current status

**Acceptance-closure work (2026-12-13, commit `8a724b8` on `main` `0e50e5d`).** CC-13 research dashboard
synchronization fixed (7 / 15 → 15 / 15; manual retest with real MetaMask passed, run M11 in
[docs/manual-acceptance.md](docs/manual-acceptance.md)), IR-05 abandoned sign-in session fixed (11 / 15 → 15 / 15), CC-11
browser marker checks (16 / 16, no leak) and CC-12 checked screenshots (13 / 13) added; full run
**690 / 690** in [docs/test-evidence/2026-12-13-8a724b8](docs/test-evidence/2026-12-13-8a724b8/README.md).
Status per closure item, the dependency audit and the TC-UI session pack:
[docs/acceptance-closure-frontend.md](docs/acceptance-closure-frontend.md),
[docs/dependency-audit.md](docs/dependency-audit.md), [docs/ui-sessions-tc-ui.md](docs/ui-sessions-tc-ui.md).

**Final evidence (2026-12-13, commit `1d37e2e` = current `main` `509d3ee` + this branch).** All
frontend suites were run again on an isolated stack (gateway built from `main`, fresh Anvil, private IPFS
pair): **630 / 630 automated checks** plus a clean type check and production build, with the same check
names as the first full run on 2026-12-11 (`d9c2606`); raw logs, versions and SHA-256 in
[docs/test-evidence/2026-12-13-1d37e2e](docs/test-evidence/2026-12-13-1d37e2e/README.md) and
[docs/test-evidence/2026-12-11-d9c2606](docs/test-evidence/2026-12-11-d9c2606/README.md). Manual MetaMask runs M1, M9 and M10 (2026-12-08) are in
[docs/manual-acceptance.md](docs/manual-acceptance.md); the S8 and S12 acceptance criteria are mapped to
code, tests and runs in [docs/story-evidence-s8-s12.md](docs/story-evidence-s8-s12.md).

**Live gateway mode** (`VITE_USE_MOCK=false`, gateway from `main`): sign-in, records, import,
correction and registration, scope registration, treatment access requests, the five clinical query
templates, release receipts, and the research terms, approval, export and settlement go through the
real gateway (17 of its 19 endpoints; status of 2026-12-08). See
[Live mode with the gateway](#live-mode-with-the-gateway). Requirement-by-requirement status:
[docs/requirements-status.md](docs/requirements-status.md); endpoints still needed from other
modules: [docs/gateway-requests.md](docs/gateway-requests.md); step-by-step live setup:
[docs/live-mode-setup.md](docs/live-mode-setup.md); manual acceptance runs (by a person, kept apart from
the automated tests): [docs/manual-acceptance.md](docs/manual-acceptance.md).

Patient pages (all of them work in the synthetic demo; the chain-backed parts need MetaMask + Anvil):

- **Overview**: summary cards read from the chain, recent activity, sharing status and permissions ending soon
- **My records**: record list with search and category filter, version selection (kept across
  filters), three-step sharing dialog (who, how long, review) showing recipient, purpose, record
  versions and expiry, signed in MetaMask with pending / rejected / reverted / failed states
- **Requests**: two tabs, **Treatment requests** and **Research requests** (`?tab=research`), each with
  the number waiting for the patient's decision. Treatment requests come from the gateway, listed with the patient's own record names.
  Newest first. Refuse asks for confirmation; Review and approve opens "Review treatment request", where
  the patient may untick versions (never add), sees the requested duration and the end date, signs the
  grant and then links it to the request (with "Try linking again" above Done if that step fails).
  Earlier requests show Refused, Active, Expired or Revoked with "Requested: n · Approved: m". Research requests are a separate tab: the chain request plus
  the terms from the gateway (study purpose, fields, versions), refused on chain or approved as a
  separate **Research** grant over the funded commitment. When the requested fields cannot exist in a
  requested record type (for example Medication (code) on an observation), the request and the approval
  dialog say so before the patient decides. Closed research requests (refused, completed, refunded,
  expired) are under a collapsed "Earlier research requests". Fees are valueless test credits
- **Shared with others**: the patient's grants read from `GrantCreated` events, in Active / Expired /
  Revoked tabs with counts, one compact row each, with a revocation dialog that states what revocation
  does and does not do. A grant's items are named only when its version list is proven to reproduce
  the on-chain scope commitment: the list shared in this session (memory only), the versions of the
  treatment request it answered, or a research request's terms. A grant made directly from My records
  is named only in the session in which it was shared. Nothing is written to browser storage; titles
  left by older builds are removed
- **Activity**: real `ReleaseRecorded` events for the patient's grants. A release is marked
  **Verified** only when the SHA-256 of the gateway's encrypted receipt bytes equals the commitment
  on chain (IR-03; the browser never decrypts them); otherwise **Not verified** or **Verification
  failed**. Without a gateway there are no receipt bytes and nothing is marked verified. Synthetic
  receipts are labelled "Demo data"
- MetaMask connection, Anvil network check/switch, address and role badge, disconnect, wallet-
  challenge sign-in (verified by the gateway in live mode; in the synthetic setup only in the browser, labelled so)
- Network & contracts check: chain reachable, chain time, contracts deployed, balances

Clinician workspace:

- **Patient access** (C1): two tabs. **Permissions**: every permission naming the clinician (chain),
  with All / Active / Expired / Revoked filters, release counts and 8 rows before "Show all". **Sent
  requests** (with the number still waiting on the tab): the gateway's requests, newest first, Pending,
  Refused, Active, Expired or Revoked, "Requested: n" and, once linked, "Approved: m" (the subset of the
  requested versions that reproduces the grant's on-chain commitment). No health field appears in either list
- **Clinical queries** (C3): pick an active treatment permission and one of T1 to T5; Run question sends
  only `{grantId, patient}` to `POST /api/queries/{template}`. The answer shows rows with their source
  version and dates, the evaluation interval, the records searched and the receipt, which the browser
  checks against `getRelease` on chain. No match, revoked, expired, denied, unavailable (with Try again)
  and integrity failure each have their own view
- **Request access** (C2): enter the patient's address, choose their registered current versions by
  opaque id and a duration (30, 7 or 1 days), and send; the request stays Pending until the patient
  decides. Sending is not a transaction

Researcher workspace (test credits have no monetary value):

- **Research requests** (R1): every funded request with its ledger (available, escrow, paid,
  returned) and its stage: terms not sent ("Send terms again"), waiting for the patient's approval,
  ready to export (Export), exported. The export shows only the approved fields, the anchor check and
  the payment state (pending, paid, withheld, failed, unknown) with a safe "Check payment". Exports
  anchored on the chain are listed afterwards (the gateway does not keep a copy to show again).
  Expired, unanswered requests can be refunded
- **New request** (R2): patient, registered versions, expiry, fee, **study purpose and requested
  fields** (from the gateway's allowlist; no direct identifiers). Funding is signed in MetaMask, then the
  terms are fixed at the gateway; if that call fails the request stays funded and the terms can be
  sent again without funding again. After funding, a summary (request id, fee in escrow, end, balance)
  replaces the form, with "View your request" and "Create another request". In the synthetic setup the terms are not asked for and P01's
  synthetic versions are offered, labelled as not registered

Gateway features (live mode, `VITE_USE_MOCK=false`):

- **Wallet sign-in on the gateway** (FR-01, FR-02, NFR-03): the gateway issues the challenge and
  verifies signature, nonce, expiry, origin, chain and role. The browser signs only a challenge that
  names this site, this account and this chain. The session token is kept in memory only, sent as
  `Authorization: Bearer`, and dropped with a `POST /api/auth/logout` when MetaMask changes account or
  network, on sign-out and on expiry; a `401` ends the session in the app as well
- **My records from the gateway** (`GET /api/records`): only versions the gateway verified carry
  clinical text. Each version shows its registration: registered, pending (not on chain yet, cannot be
  shared), mismatch or integrity failure. Only registered versions can be ticked for sharing
- **Import records** (S1, FR-03/04): choose or paste a synthetic FHIR R4 Bundle. A rejected bundle
  lists each rule and field (e.g. `R02 · Condition.subject`) and nothing is stored; another patient's
  bundle is refused. Accepted resources become encrypted versions, **pending** until the patient's
  wallet registers each one with `RecordRegistry.registerVersion` (FR-08); after each confirmation the
  gateway's registration check confirms owner and digest
- **Register pending records (N)**, next to Import records while the gateway reports pending versions:
  continues a registration that was stopped (rejected in MetaMask, dialog closed, browser closed)
  without importing again. It reuses the import dialog's step, one MetaMask confirmation per version,
  and asks the gateway first, so a version already on the chain is never sent twice (UC-03 exception
  flow: an unsigned version stays unconfirmed until the patient signs it)
- **Correct** a registered version (S11, FR-15): stored as a new version linked by
  `replacesVersionId`; the earlier version is unchanged and existing permissions do not include it
- Distinct states: unavailable (gateway or a dependency down), signed out, empty, rejected

What still needs another module or a person is listed in
[docs/requirements-status.md](docs/requirements-status.md#known-limitations) and
[docs/gateway-requests.md](docs/gateway-requests.md); which manual steps were run and which were not is
in [docs/manual-acceptance.md](docs/manual-acceptance.md#coverage-at-a-glance-status-of-2026-12-11).

## Run locally

**Quick start (one command, for the demo):**

```bash
cd frontend
npm install          # once
npm start            # chain + app: http://localhost:5173
```

`npm start` uses the chain already running on `127.0.0.1:8545` as it is, or, if none is running,
starts the persistent manual chain (`npm run chain:manual`, state in `frontend/.anvil/`) and deploys
the contracts on a brand-new chain. Then it starts the app. Ctrl+C stops only what it started; the
chain state is kept for next time. Needs Node 22+ and Foundry (`anvil`, `forge`).

Other commands:

```bash
cp .env.example .env.local   # optional
npm run dev                  # the app only (http://localhost:5173)
npm run chain:manual         # the persistent chain only
npm run build                # type check + production build into dist/
```

Requests to `/api/*` are proxied to the Spring Boot gateway on `http://localhost:8080`.

**Whole system on one computer (live mode).** The order is: private IPFS pair → Anvil 8545 with the
contracts → gateway on 8080 → frontend on 5173 in live mode → MetaMask on chain 31337. The exact
commands (JDK 21, Kubo, environment variables, the key file kept outside the repository) are in
[docs/live-mode-setup.md](docs/live-mode-setup.md). The synthetic setup below needs only Node and, for
the chain-backed parts, Anvil.

### Demo (about 8 minutes, live mode)

Development accounts #2 (patient P01), #3 (clinician) and #4 (researcher); synthetic data and
valueless test credits only. Step by step, with the expected screens:
[docs/manual-acceptance.md → Demo scenarios](docs/manual-acceptance.md#demo-scenarios-for-the-presentation).

1. Patient signs in with MetaMask (wallet challenge checked by the gateway).
2. Clinician requests two record versions for 30 days; the request is Pending.
3. Patient approves only one of them; the grant is confirmed on chain; the clinician sees Active.
4. Clinician runs T1; the answer shows "Receipt matches the chain"; the patient's Activity shows the
   release as Verified, with its version ids.
5. Patient revokes; the clinician's next run is refused ("Permission revoked").
6. Researcher funds a request; the patient approves the separate Research permission; the researcher
   exports; the fee is paid to the patient once.
7. Optional, isolated stack only: a real storage outage (`npm run test:outage`): unavailable, no data,
   no release, retry works.

### Mock data and demo states

With `VITE_USE_MOCK=true` (the default) the app shows synthetic records for patient P01
(Anvil account #2) after sign-in. Without a wallet, **Preview with synthetic data** opens the
same page in a clearly marked preview. Use the **Records / Empty / Service error** switch, or open
`?demo=empty` / `?demo=unavailable` (under "Demo tools" at the bottom of My records), to check each result state by hand.

With `VITE_USE_MOCK=false` the app uses the gateway (next section). If the gateway cannot answer,
sign-in fails closed and pages report "service unavailable"; the app never falls back to invented data.

### Live mode with the gateway

Needs the gateway from `main` (JDK 21, two private Kubo nodes; see `backend/README.md`
there), started with the `dev` profile and pointed at the same chain as the app.

```bash
# .env.local
VITE_USE_MOCK=false
VITE_GATEWAY_URL=http://localhost:8080
```

The gateway only accepts browser calls from the origins in `CC_CORS_ALLOWED_ORIGINS` (default
`http://localhost:5173`). The gateway on `main` lower-cases with `Locale.ROOT`, so the earlier
Turkish-locale answer `regıstered` no longer occurs; every recorded run still started it with
`-Duser.language=en` as a safeguard.

## MetaMask + Anvil

### 1. Start the chain and deploy the contracts

`npm start` (above) does this for you. By hand, without persistence:

```bash
anvil                                    # terminal 1: http://127.0.0.1:8545, chain 31337
cd contracts                             # terminal 2
forge script script/DeployCareConsent.s.sol:DeployCareConsent \
  --rpc-url http://127.0.0.1:8545 \
  --private-key 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80 \
  --broadcast
```

On a fresh Anvil, the deploy script produces the default addresses built into the app
(`src/chain/contracts.ts`). If you deployed anything before it, copy the three addresses the
script prints into `frontend/.env.local` (`VITE_RECORD_REGISTRY_ADDRESS`, ...).

The ABIs are imported directly from `contracts/abi/`; regenerate them there, not in `frontend/`.

### 2. MetaMask

1. Import Anvil test private keys into MetaMask (test accounts only). Account #2 shows as
   Patient, #3 as Clinician, #4 as Researcher.
   **Tip:** use a separate Chrome profile with a fresh MetaMask for testing, and connect all three
   accounts to the site once (MetaMask › Connected sites, or tick all three in the picker). Then
   choosing a role on the sign-in page offers "Continue as … (0x…)": one click switches to that
   connected account and asks MetaMask only for the sign-in signature, made with that account.
   Before sign-in the page follows the account MetaMask lists first; a signed-in session stays while
   its account is still connected. If the role's account is not connected, "Switch to a … account"
   opens MetaMask's own account picker (`wallet_requestPermissions`): keep the other accounts ticked
   there. MetaMask lists connected accounts "most recently used first", so the app picks the account
   for the chosen role from the list rather than taking the first one.
   **Sign out** keeps the connections; **Disconnect** revokes the site's permission for all accounts
   (`wallet_revokePermissions`), after which they must be connected again.
   **Anvil log noise:** while MetaMask shows a transaction to a CareConsent contract it probes the
   address for token metadata (`symbol()` 0x95d89b41, `decimals()`, `balanceOf()`,
   `supportsInterface()`). The contracts have no such functions, so Anvil prints reverted `eth_call`s
   (for example "EVM Stack Underflow"). They come from MetaMask, not from the app, and are harmless.
2. Click **Connect wallet**. On another network a warning bar appears; click
   **Switch to Anvil (local)** (the app offers to add the network if MetaMask does not know it).
3. Click **Sign in** and sign the message. It is bound to this site, the account, chain 31337, a
   one-time nonce and a 5-minute expiry. It sends no transaction.
4. Open **Network & contracts** to see block number, chain time, balances and whether all three
   contracts are deployed.

Notes:

- Sign-in is checked **in the browser** while `VITE_USE_MOCK=true` (badge: "Signed in · mock
  check"). This shows the flow works but is not a security check; the gateway (E2) must verify
  the signature once its auth endpoints exist.
- The role badge comes from the Anvil account convention in `docs/contract-interface.md` §6 and
  is display only. Real roles will come from the gateway.
- Changing account or network ends the session; a sign-in that finishes after such a change is
  discarded. A session lasts 30 minutes.
- **Disconnect** forgets the account and asks MetaMask to revoke this site's permission.
- **Transaction numbers (nonces).** Before every transaction the app reads the account's next nonce
  from the chain the wallet is connected to (`eth_getTransactionCount`, "pending") and passes it to
  MetaMask (`chainNonce` in `src/chain/transactions.ts`). Without it MetaMask numbers a transaction
  from its own list of unconfirmed transactions, which outlives a restarted chain or a dropped
  transaction, even after "Delete activity and nonce data", so the node would queue the transaction
  forever. MetaMask 13.59 uses a nonce the site supplies; only a nonce edited by hand in the
  confirmation's advanced details overrides it. This was checked against an unmodified copy of
  MetaMask 13.59 on an isolated chain: without a nonce it proposed 2 while the chain expected 0; with
  the app's nonce the transaction was mined with 0. If a nonce is still edited by hand, the app says
  "MetaMask numbered this transaction X, but the chain expects number Y" instead of waiting forever.
  - Keep the manual chain persistent: `npm run chain:manual` (Anvil on 8545 with its state saved in
    `frontend/.anvil/`, written every 5 seconds). A restart continues from the same block, nonces and
    grants. To move an Anvil that is already running onto this, run `npm run chain:save` (it only
    reads the chain), stop that Anvil, then `npm run chain:manual`.
  - **Chain clock.** Anvil resumes a saved chain at the time of its last block, so the time the
    chain was stopped would be missing (new grants dated days in the past). On start,
    `chain:manual` moves the clock forward to the real UTC time with one empty block when it is more
    than 60 seconds behind (`MANUAL_CHAIN_CLOCK_TOLERANCE`). Earlier blocks, dates, grants and nonces
    are unchanged and the clock never moves back; the start message says what it did.
  - Whoever runs Anvil drops a queued transaction with
    `cast rpc anvil_dropTransaction <hash> --rpc-url http://127.0.0.1:8545`, so it is not confirmed later.
  - The end-to-end checks use their own chain on port 8546 and never touch 8545.

### 3. Manual test checklist

| # | Step | Expected |
|---|---|---|
| 1 | Open the app with MetaMask disabled | "MetaMask not detected" + Install link |
| 2 | Enable MetaMask, click Connect wallet, approve | Address badge with role appears |
| 3 | Put MetaMask on another network | Amber dot, warning bar, Sign in disabled |
| 4 | Click Switch to Anvil (local) | Warning disappears, green dot |
| 5 | Sign in with account #2, sign the message | "Signed in · mock check", records page visible |
| 6 | Reject the signature instead | "The request was rejected in MetaMask." |
| 7 | Switch MetaMask to account #3 | Session ends; after sign-in: access-denied message, no records |
| 8 | Stop Anvil, click Refresh in Network & contracts | "Chain not reachable" |
| 9 | Restart Anvil without deploying, Refresh | "Contracts missing", each contract "no code" |
| 10 | Deploy, Refresh | Three contracts "deployed", researcher #4 shows 1000 test credits |
| 11 | Click Disconnect | Back to Connect wallet |

Nonces: the app passes the chain's next nonce to MetaMask with every transaction, so old
MetaMask activity after an Anvil restart does not block new transactions (see above).

## Application structure and routes

The app is a routed workspace (`react-router-dom`) with a left sidebar, a topbar and one page per task.
Type is Inter (self-hosted through `@fontsource-variable/inter`, no external font request) and icons are
Lucide. Brand colours come from the CareConsent logo.

| Route | What it is |
|---|---|
| `/login` | Sign-in: "Choose your role" with three selectable role cards (real radio buttons), a compact wallet / account / network strip and a "Continue as …" button. The wallet's own role is preselected until the person chooses; a choice is never changed by the page. On a wallet-role mismatch the button becomes "Continue as … (0x…)" when that role's account is already connected to the site (only the signature is asked for), otherwise "Switch to a … account", which opens MetaMask's account picker (`wallet_requestPermissions`); no signature is requested and nothing opens until the wallet's role matches and the challenge is signed. The demo is a secondary link |
| `/patient/overview` | **Overview**: four summary cards, recent activity, sharing status, ending-soon list. All numbers come from the real chain |
| `/patient/records`, `/requests`, `/shared`, `/activity` | My records, Requests, Shared with others, Activity |
| `/demo/patient/...` | The demo: the same pages with synthetic data. See the rules below |
| `/clinician/access`, `/queries`, `/request` | Clinician workspace: Patient access, Clinical queries, Request access |
| `/researcher/requests`, `/new` | Researcher workspace: Research requests, New request |

**Role-based routing.** After sign-in each role lands on its own workspace (patient: Overview, clinician:
Patient access). A page asked for before sign-in is reopened only when it lies inside the person's own
workspace; another role's page sends them to their own home (patient: Overview, clinician: Patient
access, researcher: Research requests). The role label comes from the Anvil
development-account convention and is display only: the pages read only what the chain returns for the
signed-in address.

Navigation: full sidebar on desktop, icon rail on tablet (below 1100 px), off-canvas drawer on mobile
(below 760 px; focus moves in, Tab stays inside, Escape closes).

**Design system** (`src/theme.css`, loaded last; tokens in its `:root`):

- An aqua canvas with soft turquoise light, in step with the sign-in page; on desktop and tablet the
  sidebar (navy into dark teal, logo on a white plate), the topbar and the content float as
  separate rounded panels. Page headers carry a faint aqua grid; summary figures are separate cards
  with a role-coloured accent. Stronger shadows only on dialogs, popovers and toasts.
- One accent per workspace on navigation, buttons, the summary strip and charts: patient petrol
  `#0a6285`, clinician teal `#1f7a6f`, researcher violet `#5b3fa6`. Status colours keep their meaning
  (green ok, amber warning, red failure) and badges add a dot, so colour is never the only signal.
- Charts use chain reads only and state their numbers in text: time left on active permissions,
  where a researcher's test credits are, and receipt checks.
- Long technical notes sit behind an accessible info tip; gateway gaps stay visible in the page text.
- Motion answers an action (page fade, dialog scale, hover and press) and is switched off under
  `prefers-reduced-motion`. A toast confirms a transaction only after the chain confirms it.

**Overview data sources** (each card says where its number comes from): grants and their status
(`GrantCreated` events plus `getGrantStatus`), releases (`ReleaseRecorded`), registered versions
(`VersionRegistered`) and research requests (`ResearchRequestFunded`). Treatment requests and receipt
details need the gateway and are labelled "Gateway · not connected". "Ending within 7 days" uses chain
time, not the browser clock.

**Reading the numbers:** "Active permissions" counts permissions; "People with access" counts distinct
recipients, so one person with several permissions is counted once. Recipients the prototype knows are
shown by name (Dr. Clinician, Research group, from the Anvil development-account convention); any other
wallet is shown as "Unknown wallet" with its address. Records are synthetic and not registered on the
chain: the Overview counts the versions your wallet really registered separately and labels them "Chain".

**Demo rules** (a stricter version of "preview"):
- It is never the default. The sign-in page offers it as an option, and `?preview=1` links redirect to it.
- It makes **no wallet request and no chain call**. The wallet hook is switched off under `/demo`, and an
  end-to-end check fails if the demo touches the wallet or the RPC.
- The demo "role" is not an authorisation. It cannot open the live workspace, cannot sign or send, and
  shows no success for anything that needs the gateway.
- Every demo page carries a ribbon and "Demo data" labels.
## Dependencies on other modules (backend / gateway)

The frontend only consumes other modules (`docs/design/frontend-screen-flow.md`). It never invents
gateway decisions, and it never marks anything as verified without real evidence. In live mode every
row below is connected; in the synthetic setup (`VITE_USE_MOCK=true`) these parts run on **clearly
labelled synthetic data** or stay disabled:

| Needed from | What | Current behaviour in the frontend |
|---|---|---|
| Gateway (E2, backend owner) | Wallet-challenge issue and verify endpoints | **Connected** (live mode). In the synthetic setup sign-in is checked in the browser only and labelled so |
| Gateway (E2) | Health record API (records, versions, summaries), import, correction, registration check | **Connected** (live mode). Synthetic records in the synthetic setup |
| Gateway (E2) | Treatment access requests (create, list, refuse, link the grant) | **Connected** (live mode). Synthetic requests labelled "Demo data" in the synthetic setup |
| Gateway (E2) | Release receipt API `GET /api/receipts` (encrypted receipt bytes, details, delivery status) | Read in live mode; the browser hashes the encrypted bytes and compares with `ReleaseRecorded` (IR-03, [docs/requirements-status.md](docs/requirements-status.md#receipt-verification-ir-03)). Run against the real gateway from `main` (`npm run test:receipts`) and in manual run M1. Synthetic receipts are labelled "Demo data" and are never shown as verified |
| Gateway (E2) | Scope registration `POST /api/scopes` | **Connected**: called before the grant is signed (IR-02) |
| Gateway (E2) | Research terms, export, settlement | **Connected** (live mode). In the synthetic setup they are not asked for and the page says no export can be run |
| Contracts (E3/E6) | `ConsentManager`, `RecordRegistry`, `ResearchSettlement`, ABIs | Used as they are, from `contracts/abi/`. No contract or ABI is modified here |
| Gateway (E2) + semantic module (E4) | Query execution and results for T1 to T5 | **Connected** (live mode). In the synthetic setup Run question is disabled and says so |
| Gateway (E2) | Record import and version registration | **Connected** (live mode): versions imported and registered by the patient appear in the researcher's New request. In the synthetic setup New request offers P01's synthetic versions, labelled as not registered |

Open points for the other modules (503 vs 403 for a refused anchor, no endpoint to read a past result,
terms after funding, K4 for NO_MATCH, performance) are in [docs/gateway-requests.md](docs/gateway-requests.md).

## Tests

Two kinds of checks, both run from `frontend/`. `npm run build` also type-checks the code. Counts are
those of the run on 2026-12-13 at `8a724b8`; raw output in
[docs/test-evidence/2026-12-13-8a724b8](docs/test-evidence/2026-12-13-8a724b8/README.md).

```bash
npm run build         # type check + production build
npm test              # 122 logic and integration tests (app rules, gateway client, recorded gateway answers), no chain or browser
npm run test:e2e      # 278 end-to-end checks on their own Anvil (port 8546, see prerequisites)
# the following need the isolated test stack (docs/live-mode-setup.md, section 7); run test:gateway first
npm run test:gateway  # 62 checks against a REAL gateway (see below)
npm run test:receipts # 59 receipt checks (IR-03, TC-AUD-001/002, S8) against a REAL gateway, chain and IPFS
npm run test:flows    # 82 checks: scopes, T1–T5, treatment requests, research flow, through the UI on a REAL gateway
npm run test:outage   # 8 checks: a REAL IPFS outage during a query (S12), then retry
npm run test:anchor   # 8 checks: the receipt check when the wallet's latest block lags behind
npm run test:fields   # 12 checks: research fields a record cannot hold, export and one payment
npm run test:research-sync  # 15 checks (CC-13): research page consistent after export and settlement, no duplicates
npm run test:session-race   # 15 checks (IR-05): delayed sign-in answer during an account or chain change
npm run test:leak-check     # 16 checks (CC-11): planted markers in UI, storage, network; run after test:receipts
EVIDENCE_SHOTS=<folder> npm run test:evidence-shots  # 13 checks (CC-12): checked screenshots
node tests/gateway/perf.mjs          # indicative timing, 100 queries (not TC-PERF-001)
E2E_CPU_THROTTLE=4 npm run test:e2e  # same checks on a 4x slower page CPU, to find timing-dependent checks
npm run test:chain    # 14 checks: the manual chain survives save, restart and crash, and its clock catches up (ports 8547/8548)
```

Result of 2026-12-13 at `8a724b8`: **690 / 690** (122 + 278 + 62 + 59 + 82 + 8 + 8 + 12 + 15 + 15 + 16 + 13),
type check and build clean (before the closure work, at `1d37e2e` and `d9c2606`: 630 / 630). `test:chain` was not part of these runs (it concerns the manual chain's tooling, not the app).

**Logic tests** (`tests/logic.test.mjs`) bundle the real TypeScript sources with esbuild and run them
with Node's test runner. They cover the receipt verification rule (verified only when the chain
commitment equals the SHA-256 of the encrypted receipt bytes), the scope commitment, the grant status rule and the browser
copy of a grant's version list (shown only if it reproduces the on-chain commitment), role-based
routing, grouping permissions by status with chain-time expiry, the T1 to T5 evaluation window, and
why a sent transaction is not confirmed (nonce gap, replaced, slow, unreachable, timeout), and the
researcher's test-credit ledger, refund eligibility and form validation.

**Gateway client tests** (`tests/gateway.test.mjs`) bundle the gateway client, the records API and
the wallet challenge in live mode with a recording `fetch`: bearer token only from memory, typed and
fixed error messages (server text never shown), import errors reduced to rule/field/message, `401`
ends the session, malformed answers refused, only registered versions selectable, the challenge
signed only for this site/account/chain, a single-use challenge token, the gateway's role used,
logout.

**Integration tests** (`tests/integration.test.mjs`, part of `npm test`) bundle the API modules in live
mode with a recording `fetch`: the exact request bodies of scopes, access requests, queries, terms,
exports and settlement; strict parsing (an unreadable answer, an export holding an unapproved field, an
unknown settlement state are refused, never shown); the failure classes; the researcher's stage rule.

**Flow checks** (`tests/gateway/flows.mjs`, `npm run test:flows`) use the same test stack as the receipt
checks and a live-mode browser with the test wallet, switching between patient, clinician and
researcher sessions. They drive the interface and then check the gateway and the chain independently:
IR-02 (scope registration fails → nothing signed; retry → the chain commitment equals the registered
list); T1–T5 rows equal the API rows, each release anchored with the same commitment; no match,
revoked, expired, outage with retry, integrity failure, other clinician and patient sessions refused;
TC-CON-001 C01–C05 (send, refuse, approve a subset with the block held, linking failure and retry,
unrequested version refused, all five states for the clinician, no clinical fields); research terms
retried without funding again, the patient's separate Research grant with no `/api/scopes` call and no
second approval, a treatment grant refused for the export and a research grant refused for a query, the
export with only approved fields, one payment, a second export refused and a settlement retry that pays
nothing; the Overview request count; axe-core and 390/768/1024 px on the new screens.

**Real storage outage** (`tests/gateway/outage.mjs`, `npm run test:outage`) uses the same isolated
stack and shuts down **its** two IPFS nodes (`IPFS_API_A/B`, default 5011/5012) while a clinician runs
T1 in the browser, then starts them again (`IPFS_EXE`, `IPFS_PATH_A`, `IPFS_PATH_B`, optional
`STACK_PID_FILE`). Expected and checked: "Service unavailable" with Try again, no row on the page, 503
without rows, no `ReleaseRecorded`; after the restart Try again answers with exactly one release. It
refuses 8080, 8545, 5001, 5002 and 5173.

**Receipt check after a query** (`tests/gateway/anchor.mjs`, `npm run test:anchor`): same stack; the
test wallet's "latest" block lags behind the node like MetaMask's (`window.__wallet.lagBlocks`). A real
answer anchored one block ahead is still found and matches; a changed commitment is a mismatch, an
unknown release "not found", a release in a block the chain has not reached "not confirmed yet"; Check
again sends no query and records no release.

**Fields a record cannot hold** (`tests/gateway/fields.mjs`, `npm run test:fields`): same stack; a
research request for Medication (code) over two observations. The patient sees the warning; the
researcher sees "Waiting for the patient" and no Export until a real Research grant exists; the export
shows "—" for those records (the gateway sends only `version` and `resourceType`), the receipt matches
and the fee is settled once.

**Indicative timing** (`tests/gateway/perf.mjs`): 100 sequential T1–T5 queries against the test
gateway, nearest-rank p95. Not the official NFR-08 measurement (that run belongs to the gateway owner).

**Receipt checks** (`tests/gateway/receipts.mjs`, `npm run test:receipts`) need an already running test
gateway (default `http://localhost:8083`, in-memory database, CORS and `careconsent.auth.default-origin`
set to `http://localhost:5176`, plus test-only roles: Anvil #5 patient bound to P02, Anvil #6 clinician),
its IPFS nodes and a fresh Anvil (default `http://127.0.0.1:8551`); 8545 and 8080 are refused. They create
real releases (one with mining paused, one with the gateway's allowlisting removed and restored, one
whose connection is reset after the anchor), compare the SHA-256 of the exact encrypted receipt bytes
with each `ReleaseRecorded` event, and check Activity and Overview in a live-mode browser (5176) against
altered, missing, mismatching, null-field, non-canonical base64 and chain-unreachable variants, plus the
demo in a synthetic-mode server (5177). Results: [docs/requirements-status.md](docs/requirements-status.md#receipt-verification-ir-03).

**Gateway integration checks** (`tests/gateway/run.mjs`, `npm run test:gateway`) run against a real
gateway, its IPFS nodes and an Anvil test chain that must already be running (default gateway
`http://localhost:8081` with an in-memory database, chain `http://127.0.0.1:8549`; the manual
gateway on 8080 and the manual chain on 8545 are refused). The script starts its own
live-mode dev server on `http://localhost:5175` and a headless browser with the test wallet, and stops
both by their own process ids. It checks: the TC-AUTH-002 variants A01, A04, A06, A07 and A08, no
session for a wallet without a role, CORS for another origin, clinician and researcher refused the
patient's records; in the browser, sign-in through challenge and verify, token not in browser
storage, the N01 rejection (R02 · Condition.subject) with nothing stored, another patient's bundle
refused, the P01 bundle stored as 25 pending versions, 25 wallet registrations each matched by the
gateway, a correction stored, registered and shown as Current over a Superseded version, an
unavailable gateway shown as unavailable (not empty), logout and a dead token after an account change,
and the new screens at 390 px and 768 px; Overview counts gateway records; Requests reads the live
gateway (an empty list, not an outage); Clinical queries has Run enabled and queries nothing before it
is pressed. On 2026-12-11 it was run against the receipt/flow stack with `GATEWAY_URL=http://localhost:8083`,
`RPC_URL=http://127.0.0.1:8551`, `APP_URL=http://localhost:5176` (the wallet without a role is Anvil #7,
because #5 and #6 have test-only roles there). The chain is not rolled back (the gateway's manifest must
keep matching it); each run imports fresh versions. Variables: `GATEWAY_URL`, `RPC_URL`, `APP_URL`,
`BROWSER_PATH`, `GATEWAY_SHOTS` (a folder for screenshots). The gateway must allow the app's origin in
`CC_CORS_ALLOWED_ORIGINS`.

**End-to-end checks** (`tests/e2e/run.mjs`) drive a headless Edge or Chrome and talk to a real Anvil
node. A test-only wallet (`tests/e2e/wallet-shim.js`) forwards requests to Anvil's unlocked dev
account #2 (or another dev account the test names), so no private key is needed. They cover: sign-in, network bar and block refresh, search
and category filter, selection and step guide, the sharing dialog, rejected signatures, send failures,
decoded contract reverts, a nonce gap (the wait ends with a clear message), a slow confirmation
that still succeeds, active / expired / revoked grants, real release events and their
verification state, page reload, keyboard use (Enter, Escape, Tab focus trap), and layouts at
390 px, 768 px, 820 px, 1024 px and 200 % zoom. For the clinician they cover deep links through
sign-in, redirects away from patient pages, Active / Expired / Revoked permissions and their counts,
release counts, the absence of health data, the disabled query and request actions, and revocation.
For the researcher they cover field errors, funding, refusal, refund (rejected, then confirmed) and
a gateway-attested settlement, each matched against the on-chain balance.

**Accessibility.** [axe-core](https://github.com/dequelabs/axe-core) (dev dependency) checks WCAG
2.0/2.1 A and AA rules and axe best practices on the sign-in page, the demo, every patient,
clinician and researcher page, and the sharing and refund dialogs. A structural audit adds one `h1`,
named controls, labelled fields, `aria-current`, unique ids and the skip link; keyboard, focus-trap
and layout checks are listed above. Automated checks find a subset of WCAG issues; a manual screen
reader pass is still advised.

Prerequisites for the end-to-end checks:

1. Node 22 or newer (global `WebSocket`) and Edge or Chrome installed.
2. Foundry (`anvil`, `forge`, `cast`).
3. A dev server in the synthetic setup. `npm run dev` (`http://localhost:5173`) works, but to keep the
   manual app on 5173 untouched start a second one and point the run at it:
   `VITE_USE_MOCK=true npx vite --port 5174 --strictPort`, then
   `APP_URL=http://localhost:5174 npm run test:e2e`.

**Separate chains.** The run starts its own Anvil on `127.0.0.1:8546`, deploys the contracts there,
and stops it when it ends. The chain you use with MetaMask (`127.0.0.1:8545`) is not touched, so its
nonces and grants stay as they are; the run refuses port 8545 unless `E2E_ALLOW_MANUAL_CHAIN=1`.
If an Anvil already listens on 8546 it is reused and rolled back with `evm_snapshot` / `evm_revert`
(queued transactions are dropped first). If the prerequisites are missing it stops with a list of
what to fix. Optional variables: `APP_URL`, `RPC_URL`, `BROWSER_PATH`, `CAST_PATH`, `ANVIL_PATH`,
`FORGE_PATH`, `DEBUG_PORT`, `E2E_SHOTS` (a folder for screenshots).
## Structure

```
index.html                 Vite entry page
public/                    CareConsent logo and favicon
tests/                     logic tests and end-to-end checks (see "Tests")
src/
  main.tsx                 React entry
  App.tsx                  router and session provider
  app/                     shell (sidebar, topbar, account menu, network status), routes, guards, session and workspace contexts
  pages/Login.tsx          sign-in screen
  pages/patient/           Overview, Records, Requests, Shared, Activity pages
  pages/clinician/         Patient access, Clinical queries, Request access pages
  pages/researcher/        Research requests, New request pages
  styles.css               styles and colour tokens
  pages/PatientRecords.tsx records with search and filter, selection, sharing dialog, demo states
  chain/overview.ts        data for the Overview page, read from the chain
  api/                     gateway-facing data access: records, scopes, treatment requests, receipts,
                           clinical queries T1 to T5, research terms, export and settlement
                           (synthetic sources in the synthetic setup)
  mocks/mockData.ts        synthetic patient records and versions, Anvil test accounts
  types/models.ts          contract-aligned types, grant status rule, scopeCommitment
  chain/
    contracts.ts           contract addresses (env or fresh-Anvil defaults) and ABIs
    chainStatus.ts         chain reachable, chain time, deployed contracts, balances
    transactions.ts        MetaMask transaction phases, custom-error messages, tx-confirmed event
    grants.ts              grantAccess / revokeGrant, grants by owner (patient) or by grantee (clinician)
    grantView.ts           pure helpers: group by status, ending soon, time left (chain time)
    grantMemory.ts         in-memory version ids of grants shared this session (no titles, no storage)
    releases.ts            ReleaseRecorded events for the patient's grants or to a grantee
    receipts.ts            encrypted-receipt digest and verification rule (verified / unverified / failed)
    research.ts            research requests (by patient or researcher), fund, refund, refuse, credits,
                           versions registered by a patient, research fees paid to a patient (ResearchSettled)
    researchView.ts        pure helpers: test-credit ledger, refund rule, fee and patient validation, patient payment summary
    txHealth.ts            why a sent transaction is not confirmed (nonce gap, slow, timeout)
  components/              record list, versions, selection bar, sharing dialog, grant list,
                           request inbox, research requests, activity, wallet controls, network bar
  wallet/
    wallet.ts              MetaMask connection, chain check, roles, wallet-challenge sign-in
    useWallet.ts           React hook: wallet state, account/chain change handling, session
```
## Alignment with the contracts

`src/types/models.ts` follows [`docs/contract-interface.md`](../docs/contract-interface.md) and
`contracts/src/interfaces/*.sol`:

- `Purpose`, `GrantStatus` and `RequestStatus` use the same `uint8` values as the Solidity enums.
- `grantStatusAt` applies the contract rule: revoked first, expired when `now >= expiresAt`,
  where `now` is the chain time shown in the Network & contracts panel (the latest confirmed block).
- A new grant's or research request's expiry is the chosen duration added to the chain time of the
  block it will be in (the node's pending block), not of the latest block, which on a local chain
  can be hours old; otherwise every grant would be shortened by the time the chain sat idle.
- `computeScopeCommitment(patient, versionIds)` = `keccak256(abi.encode(address, bytes32[]))`
  with version IDs sorted strictly ascending; empty lists, zero IDs and duplicates are rejected.
- Mock `versionId`s follow `sha256("CareConsent:Version:v1:" || uuid)`. In the synthetic setup the
  `ciphertextDigest`s are stand-in hashes; in live mode the versions and digests are the gateway's real
  encrypted envelopes, registered by the patient's wallet.
- `src/chain/transactions.ts` maps the contracts' custom errors (from the ABIs) to plain text.

Off-chain display fields (summary, clinical date, receipt details) follow `docs/backend-api.md` as
implemented by the gateway on `main`.

## Acceptance evidence and limitations

- Requirement by requirement and story by story: [docs/requirements-status.md](docs/requirements-status.md);
  known limitations: [docs/requirements-status.md#known-limitations](docs/requirements-status.md#known-limitations).
- S8 and S12: [docs/story-evidence-s8-s12.md](docs/story-evidence-s8-s12.md).
- Manual MetaMask runs and what was not run by hand: [docs/manual-acceptance.md](docs/manual-acceptance.md).
- Open questions for the gateway, semantic and contract owners: [docs/gateway-requests.md](docs/gateway-requests.md).
- The automated frontend checks are not the project's 29 acceptance test cases (`docs/test-cases.md`);
  which cases cite them is decided in integration.
