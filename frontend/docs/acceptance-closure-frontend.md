# Frontend work for the acceptance closure plan (E5)

**Owner:** Elif Naz Akdora. **Date:** 2026-12-13. **Branch:** `fix/frontend-acceptance-closure` from `main`
`0e50e5d` (PR #31 merged). **Plan:** [acceptance-closure-plan.md](../../docs/final/acceptance-closure-plan.md).
**Raw evidence:** [test-evidence/2026-12-13-8a724b8](test-evidence/2026-12-13-8a724b8/README.md).

This records what the frontend did for each closure item it leads or supports. It is the frontend's
input to the team. It does not give final case verdicts: the closure plan routes those through
CC-01 (candidate nomination) and CC-16 (human review). Every result below was obtained on an isolated
local stack (Anvil 8551, gateway 8083 with an in-memory database and a throwaway KEK, private Kubo
5011/5012, app 5176). The manual setup (8545, 8080, 5001/5002, 5173, its database and KEK) was not
used or touched. All data is synthetic.

## Status by closure item

| Item | Frontend part | Status | Waiting on |
|---|---|---|---|
| **CC-13** Research dashboard synchronization | Reproduce, find the cause, fix, regression test, manual retest | **Done (frontend).** Reproduced 7 / 15 → fixed 15 / 15; manual retest with real MetaMask passed (M11, blocks 69–72) | Enes: defect review and disposition (CC-16). Retest inside the nominated CC-12 run once CC-01 names the candidate. |
| **CC-07 / IR-05** delayed wallet verification | Execute the delayed-answer variant for account and chain change; fix | **Done (frontend).** Real defect found and fixed: 11 / 15 → 15 / 15 | Baran: the gateway-side oracle for abandoned sessions (CC-03 decision). Enes: record. A01–A08 at API level are Baran's. |
| **CC-11** browser markers | Browser rendering, storage and network for unauthorized roles and error states | **Partly done.** Browser part 16 / 16, no leak | Baran/Ayset: P01/P02 concurrent dataset scenario, version/correction markers, CC-12 raw projection marker. |
| **CC-12** terms, refusal, export, settlement | Terms/export UI and screenshots | **Done for the UI evidence** (13 / 13, 9 screenshots) | Hasan/Baran: R01–R10, refund/expiry, interruption and recovery. |
| **CC-02** dependency disposition | Audit with paths, reachability and disposition | **Done as a record; findings open.** 6 (2 moderate, 4 high) full, 4 (1 moderate, 3 high) production; none closed | Team decision on the `ws` override and on the majors. Baran/Hasan: KEK and restart preflight. |
| **CC-14** TC-UI-001 / TC-UI-002 | Session pack | **Prepared, not executed.** No participant yet | Enes: recruitment and scheduling. Real participants. |
| **CC-05 / IR-04** import wording | Proposal only | **Awaiting decision.** Wording proposed below; behaviour unchanged | Baran: gateway recovery decision for a partial import (CC-03). Ayset: import identity. |

## CC-13 · Research dashboard synchronization

**Reported (Phase 5, runtime validation):** after a research export the panel said "Paid to the patient"
while the request row still offered Export, the history said "No exports yet" and the header showed block
33 although the settlement was in block 35. A manual refresh fixed the page.

**Reproduced** on the unfixed code (`0e50e5d`) with a new regression test, `npm run test:research-sync`,
which runs a real export and settlement and reads the panel, row, status badge, Export button,
Waiting/Settled counters, history and header block. Two wallet conditions: **A**, a wallet whose block
tracker is still at the block before the export (MetaMask 13.59 answers `eth_blockNumber`, `eth_call` and
`eth_getLogs` from a per-block cache, checked in its source); **B**, an up-to-date wallet. Result: **7 / 15**:

- A: right after the export the row still offered Export and the history said "No exports yet"; once the
  panel said Paid, the row was still "Approved", the history empty and Settled still 0; the header at
  block 30 against settlement block 32; payment found only after pressing "Check payment".
- B: the list already said Settled while the panel still said pending; payment again only after "Check
  payment"; the header two blocks behind.
- Duplicate checks passed already: one release, one `ResearchSettled`, the patient +10 once, a second
  export refused (403), the settlement retry paid nothing more.

**Root cause (confirmed before the fix).**

1. After the export the page re-read the chain at the wallet's "latest", which can be older than the
   anchor block the gateway has just named.
2. The gateway settles after the HTTP response (decision K4) in its own transaction, so no wallet
   confirmation event told the page to read again.
3. The export panel kept its own payment state, separate from the chain data the list, counters and
   history are drawn from.
4. The export did not tell the header that the chain had moved.

**Fix** (`630eb69`, frontend only):

- Every read of the page is made at least at the newest block the gateway has named. That is first the
  anchor block, then the settlement block, which is found read-only by block number.
- The page follows the settlement for up to 30 s. It only reads; it never calls the gateway's settlement
  endpoint.
- The panel says "Paid" only from the same chain data as the list.
- The exported request never offers Export again.
- An older load cannot replace a newer one.
- The header follows the named block.

**After the fix:**

| Check | Result |
|---|---|
| `test:research-sync` | **15 / 15** in three runs on the used stack and in the full run |
| Payment state | Panel, row, counters and history agree at every step |
| "Check payment" | Not needed |
| Duplicates | No duplicate export or payment |
| Logic tests | One added test fixes the display rule (`displayedSettlement`) |

**Manual retest with real MetaMask (Run M11, 2026-12-13).** Elif ran the same transition by hand on the
manual setup (chain 8545, gateway 8080) with the fixed app:

| Block | Step |
|---|---|
| 69 | 10-credit request |
| 70 | Separate research approval over Fatigue version 2 and 3 |
| 71 | Export |
| 72 | Settlement |

Without Refresh or Check payment, she reported this researcher page:

- Payment: Paid to the patient.
- Request: Settled; Export replaced by "Exported and paid".
- Counters: Waiting 0, Settled 2, escrow 0, available balance 940, paid to patients 60.
- Export history: updated.
- Header: block 72.

A read-only check confirmed the chain and gateway side:

- one release, and one settlement of that release in block 72;
- patient credits 50 → 60, researcher credits 950 → 940;
- request status Settled;
- receipt commitment matches the chain.

Screen observations are recorded as reported by the tester:
[manual-acceptance.md, Run M11](manual-acceptance.md#run-m11--2026-12-13-cc-13-research-dashboard-retest-real-metamask).

## CC-07 / IR-05 · Delayed wallet verification during an account or network change

New test `npm run test:session-race`:

1. The page holds the real `POST /api/auth/verify` answer. By then the gateway has issued a token for
   account A.
2. While it is held, the wallet switches to account B, or to another chain.
3. The answer is then released.

The test also checks the old token against the gateway afterwards.

**Found on the unfixed code: 11 / 15.** The page already refused to show the session ("The MetaMask
account or network changed during sign-in"). But the gateway session it had been issued for account A
stayed valid: its token still answered 200, and it was neither logged out nor dropped. A page that had
abandoned a sign-in therefore left a working session behind (IR-05).

**Fix** (`878d425`): when the sign-in is abandoned, the page logs that session out at once.

**After the fix: 15 / 15** (three runs; one further attempt stopped on a harness timeout before any check
and is kept in the scratch logs). Checked in each variant:

- no session is shown;
- the abandoned token is logged out and refused (401);
- no later request carries it;
- a new sign-in as B works with B's own token;
- a delayed answer without a change still signs in (control).

Not covered here: whether the gateway should itself refuse a verify answer for a stale challenge. That is
the gateway oracle in CC-03.

## CC-11 · Planted markers, browser side

New test `npm run test:leak-check` plants a unique synthetic marker per run. One marker goes into the study
purpose of a research request to P01; a second goes into one to P02. It then opens every page and every
tab of each role in the real app.

Where it searches:

- the UI text;
- `localStorage`, `sessionStorage` and cookies;
- every response body the page received, both gateway and RPC, as text and as UTF-8 hex.

**Result: 16 / 16, no leak.**

| Who or what | Checked | Result |
|---|---|---|
| Positive control | P01 sees the marker on Requests → Research; the researcher receives it | Seen and received |
| Another patient (P01 against P02's marker) | UI, storage, network | Not present |
| Clinician | UI, storage, network | Neither marker present |
| Error answers carrying the marker (500 records, 403 access requests, 400 history, 401 sign-in) | Page and storage | Server text not shown or stored; the app shows its own wording |
| After sign-out | Storage | No marker and no gateway token |

**Gateway scope** (recorded, not judged here):

- the gateway's answers to unauthorized roles did not contain the markers;
- FHIR free text (`display`, `code.text`, `note`) in an imported bundle is not kept by the gateway at
  all.

The P01/P02 concurrent dataset scenario, version/correction markers and the backend surfaces stay with
Baran and Ayset. Accounts #5 and #6 are test-only gateway roles that the frontend's dev account map does
not know, so P02 cannot sign in through the browser here; the other-patient check therefore runs as P01
against P02's marker.

## CC-12 · Screenshots (terms, refusal, export, settlement)

New script `npm run test:evidence-shots` (13 / 13) takes each screenshot only after the state it shows
has been checked against the gateway or the chain. Files are in
[test-evidence/2026-12-13-8a724b8/screenshots/cc12](test-evidence/2026-12-13-8a724b8/screenshots/cc12):

| File | Shows |
|---|---|
| `01` | A pending treatment request |
| `02` | The refusal dialog ("Nothing is shared, and no transaction is needed") |
| `03` | The refused request (the gateway's status is `refused`) |
| `04` | The research terms as the patient sees them |
| `05` | The separate research approval dialog |
| `06` | The approval confirmed on chain |
| `07` | The export with a receipt matching the chain commitment |
| `08` | The settled request (chain status 3) with counters and history |
| `09` | The patient's view afterwards |

`test:flows` adds its own screenshots under `screenshots/flows`.

## CC-02 · Dependencies

See [dependency-audit.md](dependency-audit.md). No finding is hidden or marked closed.

- **`ws` (high).** Not in the browser bundle. It can be fixed in the same major version through an
  override, which is proposed but not applied.
- **React Router.** One client-only ReDoS can be reached, with low impact. Its three other advisories
  cannot be reached in this app. The fix is the v7 major.
- **Vite and esbuild.** Development server only.

## CC-14 · Real participant sessions

See [ui-sessions-tc-ui.md](ui-sessions-tc-ui.md): run sheet, participant information and consent text, and
result template. TC-UI-001 and TC-UI-002 are **not executed** and are not marked passed.

## CC-05 / IR-04 · Proposed import wording (not applied)

**Problem.** For any service failure during an import, the import page says "Nothing was stored; you can
safely try again." The gateway also adds "Nothing was stored or released" to every 503 (`src/api/gateway.ts`,
`describeImportError` in `src/components/ImportRecords.tsx`).

The gateway validates the whole bundle first, then stores the records one by one without a batch
rollback. So a 503, a 500 or a lost answer after storage has started can leave some records stored and
pending registration. Importing the same bundle again then creates extra versions. Both statements can
therefore be false, and "safely try again" can cause duplicates.

The validation and ownership refusals happen before any storage, so their wording is true:

- 422 "failed import validation";
- 422 "did not accept this bundle";
- 403 "belongs to another patient".

**Proposal** (wording only; to apply after Baran's recovery decision in CC-03):

| Case | Current text | Proposed text |
|---|---|---|
| Import: 503, other 5xx, no answer, timeout | "… Nothing was stored; you can safely try again." | "The import did not finish, and some records from this bundle may already be stored. Open My records first: records from this bundle that are awaiting registration can be registered there. Importing the same bundle again can add extra versions." |
| Import: 409 integrity | "Stored data failed its integrity check. Nothing was stored." | "Stored data failed its integrity check. Check My records before trying again." (unless the gateway confirms this is raised before any write) |
| Any endpoint: 503 (gateway client) | "A service the gateway depends on is unavailable. Nothing was stored or released. Try again later." | "A service the gateway depends on is unavailable. Try again later." Each page then adds only what it knows for that endpoint (for example, a page whose request is refused before any write can still say that nothing was stored). |
| 422 / 403 on import | unchanged | unchanged (true: refused before storage) |

**Why not applied now.** The right text depends on the recovery the gateway owner chooses: a batch
rollback would make "Nothing was stored" true again, while a stable import identity would make retry safe.
Changing the text before that decision could promise the wrong recovery. The plan routes IR-04 through
CC-03 and CC-05.
