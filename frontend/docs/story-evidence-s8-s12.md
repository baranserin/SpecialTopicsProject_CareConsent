# S8 and S12 — acceptance criteria and evidence (epic E5)

Owner: Elif Naz Akdora (E5, frontend); second member: Enes Malik Çolak. Status of **2026-12-13**.
Each part of the approved Given/When/Then criterion is matched to the code, the automated check (with
the exact check name in the raw log), the pull request and the manual run. The delivery status in the
proposal is a **team decision**; this file gives the evidence and the frontend owner's recommendation.

Kinds of evidence, kept apart:

- **Automated** — run on 2026-12-13 at `1d37e2e` (current `main` `509d3ee` with this branch merged)
  against a real gateway built from `main`, a fresh Anvil and a private IPFS pair; raw logs in
  [test-evidence/2026-12-13-1d37e2e](test-evidence/2026-12-13-1d37e2e/README.md) (630 / 630). Repeated after the
  acceptance-closure fixes at `8a724b8`: [test-evidence/2026-12-13-8a724b8](test-evidence/2026-12-13-8a724b8/README.md) (690 / 690, same names for these suites). The same
  suites with the same check names passed on 2026-12-11 at `d9c2606`
  ([test-evidence/2026-12-11-d9c2606](test-evidence/2026-12-11-d9c2606/README.md)); log file names
  below refer to either run.
- **Manual** — done by the tester in a browser with MetaMask on the manual setup on 2026-12-08 and
  reported by her; recorded in [manual-acceptance.md](manual-acceptance.md) (runs M1, M9, M10). No
  manual result is inferred from an automated one, and no manual run was added after 2026-12-08.
- **Needs the team** — evidence another module must supply, or a decision that is not the frontend's.

Pull requests: [#28](https://github.com/baranserin/SpecialTopicsProject_CareConsent/pull/28) (receipt
verification on the encrypted bytes, IR-03) and [#29](https://github.com/baranserin/SpecialTopicsProject_CareConsent/pull/29)
(queries, requests, research flow, failure views), both merged into `main`; the later Activity fix
`45b171d` and the receipt test fix `d9c2606` (see [requirements-status.md](requirements-status.md#receipt-test-instability-fixed-2026-12-11)).

## S8 — inspect who received records through the gateway and when

> Given an authorised release attempt, when I open its history entry, then I see the recipient, purpose,
> versions, time and a receipt commitment matching a confirmed chain event; the entry does not claim to
> prove later human viewing or onward sharing.

Trace: E5, FR-20, FR-21, UC-10, UC-13; acceptance cases TC-AUD-001, TC-AUD-002.

| Criterion part | Code | Automated (check in `06-receipts.log` unless noted) | Manual |
|---|---|---|---|
| An authorised release attempt has a history entry | `src/components/AccessHistory.tsx` (`ReleaseRecorded` for the patient's grants + `GET /api/receipts`, `src/api/receipts.ts`) | "every P01 release event of this run has a receipt in P01's history"; "Activity reads GET /api/receipts from the gateway" | M1, M9, M10 |
| Recipient | `AccessHistory.tsx` "Released to …" | "two different recipients appear in P01's anchored history"; H01 for both recipients | M1 |
| Purpose | `AccessHistory.tsx` Purpose row | H01 "recipient, purpose, gateway, time and linked versions … match the chain" | M1 |
| Versions | `AccessHistory.tsx` `.version-ids` | "S8 Activity lists the released record version ids of the real release, exactly the receipt's list" | M9: the research receipt's two version ids equal the export table's |
| Time | Time row from the chain block, "Not available" when unknown (never 1970) | H01; "null gateway, recordedAt and details on a chain-backed receipt…"; H04 "no 1970 date or zero address" | M1 |
| Receipt commitment matching a confirmed chain event | `src/chain/receipts.ts` `verifyRelease`: SHA-256 of the exact encrypted receipt bytes = `ReleaseRecorded.receiptCommitment` (IR-03) | "TC-AUD-001/H01 for each of 3 anchored P01 receipts: sha256(exact encrypted bytes) = receipt commitment = ReleaseRecorded commitment"; "TC-AUD-001 held confirmation: … no answer is sent before it is mined"; H01 Verified in Activity and Overview | M9: **9 entries, 9 Verified**, 0 Not verified, 0 failed; M10: 8 / 8 Verified before the research run |
| Not verified when it should not be | same rule | H02 one changed byte; chain mismatch; six non-canonical base64 forms; H03 bytes or receipt missing; H04 no chain event; H05 chain unreachable; 503 and 404 answers — none shown Verified | not produced by hand (cannot be done safely on the manual setup) |
| Delivery unconfirmed is still a release | `deliveryStatus` shown, not hashed | H07 "interrupted after anchoring … delivery-unconfirmed, with its commitment still matching the chain" | — |
| Only the patient's own history | gateway owner scope; page shows what it returns | H06: P02 / P01 isolation, researcher 403, clinician 403, no session 401 | — |
| No claim of viewing or onward sharing | notice in `AccessHistory.tsx` and `Overview.tsx` | "Activity carries the 'a release does not mean anyone read the data' notice"; `07-flows.log` "activity wording does not claim the recipient read the data" | not checked by hand |
| Correct entry under load | `AccessHistory.tsx` keeps only its newest load (`45b171d`) | "overlapping Activity loads: an older, slower answer never replaces the newer one" | — |

Also: `01-logic.log` (fixed vector, every verification outcome, API mapping), `09-anchor.log` (a
query's receipt checked at the anchored block), `10-fields.log` and `07-flows.log` (research receipts
match the chain).

### S8 receipt controls H01–H08 (variants of TC-AUD-001 in `docs/test-cases.md`), all executed

| Control | Result in `06-receipts.log` (2026-12-13) |
|---|---|
| H01 exact bytes = receipt commitment = confirmed `ReleaseRecorded` commitment, details match the chain | 3 / 3 anchored P01 receipts; both recipients Verified in Activity and Overview from the browser's own hash |
| H02 altered receipt | one changed byte → "Verification failed (receipt altered)", never Verified; chain mismatch and six non-canonical base64 forms likewise |
| H03 missing receipt or bytes | "Not verified (receipt not available)" |
| H04 no chain event / rejected attempt | not listed by the gateway, or "Not verified" with time "Not available" (no 1970 date, no zero address) |
| H05 chain unreachable | Activity says the events could not be read; nothing Verified on Activity or Overview |
| H06 owner scope | P01 and P02 see only their own receipts; researcher 403, clinician 403, no session 401 |
| H07 delivery unconfirmed | the client connection was reset while the anchor was pending; the gateway then recorded the release as delivery-unconfirmed; Activity says delivery was not confirmed, the commitment still matches. **Boundary:** the reset happened before the first response byte, so an interruption *after the response has started* (the case's wording) is not observed; producing it is on the gateway's transmission side |
| H08 legacy digest | the old JSON-of-details digest does not equal the anchored commitment |

### S8 against the Definition of Done (`docs/final/story-delivery-assessment.md` §4)

| Condition | Evidence | State |
|---|---|---|
| DoD1 nominal and refusal outcomes | H01–H08 above; logic vectors in `01-logic.log`; research receipts in `07-flows.log`, `10-fields.log`; anchor-block check in `09-anchor.log` | met (automated, real stack) |
| DoD2 authorisation at gateway and contract | H06 (owner scope, role 403, 401); commitment read from the contract event, not from the gateway | met (automated) |
| DoD3 traceable and verifiable versions | the receipt's version ids are exactly the released ones ("S8 Activity lists the released record version ids …"); SHA-256 of the exact encrypted receipt bytes against the confirmed event | met (automated); M9 by hand |
| DoD4 no sensitive content in public interfaces | receipts stay encrypted; the chain holds only the commitment; no record titles or grants in browser storage (`04-e2e.log`, `07-flows.log` privacy checks) | met for the frontend; gateway logs are the gateway owner's |
| DoD5 reproducible, in scope | two full runs on two dates with identical check names; commands, versions and SHA-256 in each run README; setup in [live-mode-setup.md](live-mode-setup.md#7-automated-gateway-checks-isolated-stack) | met by the owner; **second-member replay pending (Enes)** |
| DoD6 owner, peer review, usable screens | owner Elif; screens with verified, failed, not verified, unavailable and empty states (H01–H05); 27 axe checks, 0 violations | **human reviewer and sign-off pending (team)** |

**Assessment: every part of the criterion and the controls H01–H08 have automated evidence on the real
stack, repeated on the current `main` (H07 with the boundary noted above), and the main path was
checked by hand (9 / 9 Verified).
Recommended status: `delivered`**, once a second member has replayed it and signed off (DoD5, DoD6),
which is the team's step. Not done by hand: the viewing notice and a comparison of the M1 treatment
release's version ids (both automated).

## S12 — receive a clear failure message when a safe release cannot be completed

> Given storage is missing or the chain cannot confirm the receipt, when a recipient asks for my records,
> then the gateway releases no clinical content, returns a distinct unavailable result and leaves the
> request eligible for a safe retry.

Trace: E5, FR-17, FR-20, FR-26, FR-27, UC-13, UC-15. Story test data in the proposal: "Unavailable IPFS
object, failed key unwrap, rejected audit transaction, stale chain connection and a repeated request with
the same release identifier."

Automated and manual evidence are kept apart: **every S12 result below is automated**. Manual run M5
(storage outage by hand) and the manual retry were **not run**; M10 only shows by hand that an empty
answer reads "No matching records", not "unavailable".

| Criterion part | Code | Automated | Manual |
|---|---|---|---|
| Storage missing → no clinical content | `src/api/gateway.ts` `ServiceUnavailableError`; `src/components/QueryResultView.tsx` unavailable view | **Real IPFS outage** (`08-outage.log`, 8 / 8 on 2026-12-11 and again on 2026-12-13): both isolated IPFS nodes stopped while the clinician ran T1; "no clinical row or record title reaches the page"; "the gateway answers 503 without rows"; "no release is recorded on the chain" | not run (M5) |
| Chain cannot confirm the receipt → no clinical content | same | `06-receipts.log` "TC-AUD-001 rejected anchor: no answer with clinical rows, and no ReleaseRecorded event" (503 `UNAVAILABLE`); "H04 rejected attempt: … never verified" | — |
| Distinct unavailable result | `QueryResultView.tsx`: unavailable ≠ no match ≠ denied ≠ revoked ≠ expired ≠ integrity | `08-outage.log` "the page shows 'Service unavailable' with Try again, not an empty answer or a denial"; `07-flows.log` "S12/U04: an unavailable gateway is shown as unavailable with a safe retry, without clinical fields", "U05: an integrity failure has its own wording" | M10: an empty result reads "No matching records" (T1–T5), not unavailable |
| Safe retry | Try again re-runs the question; the gateway checks the permission again | `08-outage.log` "after the outage: Try again runs the question and shows the real answer, anchored on chain" (releases +1, exactly one); `07-flows.log` "S12: Try again after the outage runs the question (the permission is checked again)" | not run |
| Integrity failure | `IntegrityError` → "Integrity check failed", nothing shown | `07-flows.log` U05 | — |

What the frontend **cannot** show, and is not shown here:

Gateway-side gaps (the release path, key service and cleanup are the gateway owner's, not the frontend's):

| Gap | Why it matters for S12 | Who |
|---|---|---|
| Failed key unwrap (key-service failure) | listed in the story's test data; no gateway test or run found on `main` | Bahattin |
| Temporary query dataset closed after a failure (cleanup) | release-path detail inside the gateway (spec: "close the temporary dataset after either success or failure") | Bahattin |
| Stale chain connection on the gateway's release path | listed in the story's test data; the frontend only covers its own chain reads (H05) and a rejected anchor (503, no rows, no event) | Bahattin |
| Repeated request with the same release identifier | listed in the story's test data; release identifiers are created by the gateway, so the frontend cannot send a duplicate one | Bahattin |
| IR-01 closure record | `docs/final/integration-readiness-assessment.md` and `release-readiness-checklist.md` (updated 12 December) still list the protected release path as an open blocker; every query, export and receipt suite above runs through it on `main` | Enes, Bahattin |
| Patient-side view | the message is seen by the recipient; for the patient the evidence is that no release appears in Activity (outage: no `ReleaseRecorded`) | team reading of the story |

**Assessment: the criterion's two conditions (storage missing, receipt not confirmed), the distinct
unavailable result and the safe retry have automated evidence on the real stack, including a real
storage outage. The story's own test data also asks for a key-service failure and a stale chain
connection, which only the gateway can produce. Recommended status: `partial` until Bahattin supplies
the key-unwrap, cleanup, stale-chain and repeated-release results and Enes records IR-01 as closed; then
`delivered` after the same second-member replay and sign-off as S8.** The frontend part is complete and
was re-confirmed on the current `main` (outage 8 / 8, flows 82 / 82, receipts 59 / 59 on 2026-12-13).
