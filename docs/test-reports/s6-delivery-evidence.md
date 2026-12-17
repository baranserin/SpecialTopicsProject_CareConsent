# S6 Delivery Evidence — Recorded Antibiotic Use Over the Previous Twelve Months

- **Story:** S6 — *list recorded antibiotic use overlapping the previous twelve months*
- **Epic & Module:** E4 — Clinical query workspace
- **Owner / Deputy:** Ayset Mammadova / Bahattin Baran Serin (contributing epics: E1, E2, E3, E5)
- **Mapped Test Cases:** TC-QRY-001, TC-QRY-003, TC-IMP-002 (N07), TC-CON-002, TC-AUD-001
- **Evidence Package Date:** `<YYYY-MM-DD>` (branch `test/s6-evidence`, based on `main` `<SHA>`)
- **Candidate SHA under test:** `<full 40-character SHA>` · working tree clean: `<yes/no>`

> **Approved acceptance criterion (proposal):**
> Given a valid medication grant and a fixed evaluation interval, when I run the antibiotic template, then it returns exactly the permitted matching MedicationStatement versions, excludes entered-in-error records and includes their source dates and versions; a prescription alone is not presented as confirmed use.

**Status of this file:** every *Actual* cell below is `Pending` until the executor has observed it. Do not edit a result to match the expectation; record failures and blocked steps as such.

---

## 1. Acceptance Criterion to Evidence Mapping

| Acceptance clause | Implementation boundary | Executed evidence | Result |
|---|---|---|---|
| Returns exactly the permitted matching versions for a fixed interval | `semantic/queries/t1-antibiotic-use.rq`, `QueryService` (temporary Jena dataset), `POST /api/queries/T1` with `windowEnd` | Run folder `runs/<date>-<sha>/` · `QueryServiceTest` `<n>/<n>` · `QueryReleaseEndpointsTest` `<n>/<n>` | Pending |
| Excludes entered-in-error records | T1 status filter (`active`, `completed`, `stopped`, `on-hold` count as use) | QF01 live run (`P01/ms06` absent) | Pending |
| Includes source dates and versions | Row projection (`version`, `periodStart`, `periodEnd`, `recordedAt`) and PROV (`prov:used`, `prov:wasDerivedFrom`) | QF02 live response JSON | Pending |
| A prescription alone is not presented as confirmed use | Import rule R01 (N07) and `intended` status exclusion (`P01/ms10`) | N07 import trace + QF01 live run | Pending |

---

## 2. Live canonical runs (window `[2025-12-01T00:00:00Z, 2026-12-01T00:00:00Z)`)

Request body: `{ "grantId": "0x…", "patient": "0x…", "windowEnd": "2026-12-01T00:00:00Z" }`. Expected values come from `semantic/queries/fixtures/query-fixtures.json`.

| Case | Patient / grant scope | Expected rows (in order) | Actual rows | HTTP code (`OK`/`NO_MATCH`) | Receipt commitment / anchor block | Status |
|---|---|---|---|---|---|---|
| QF01 | P01, all versions | `P01/ms08`, `P01/ms05`, `P01/ms09`, `P01/ms04`, `P01/ms02` | Pending | Pending | Pending | Pending |
| QF02 | P01, `ms01`, `ms04`, `ms05` | `P01/ms05`, `P01/ms04` | Pending | Pending | Pending | Pending |
| QF03 | P03, all versions | none (`NO_MATCH`, not a denial) | Pending | Pending | Pending | Pending |
| QF04 (controlled boundary, window `[2026-03-09, 2026-10-05)`) | P01, all versions | `P01/ms09`, `P01/ms04` | Pending | Pending | Pending | Pending |

Boundary checks to read off QF01: `ms02` ends exactly at window start (included); `ms03` ends one second earlier (excluded); `ms07` starts exactly at window end (excluded); `ms01` non-antibiotic, `ms06` entered-in-error, `ms10` intended-only and P02's antibiotic must not appear.

## 3. N07 trace (prescription alone is not confirmed use)

| Step | Expected | Actual | Evidence |
|---|---|---|---|
| Import `semantic/fixtures/invalid/N07.json` | Rejected, rule `R01` on `MedicationRequest`, no pin, no manifest row, no registration | Pending | Pending |
| Version count for the patient before / after | Unchanged | Pending | Pending |
| T1 response never contains a prescription-only record | Confirmed by QF01 (`ms10` absent) | Pending | Pending |

## 4. Date and version projection trace

For QF02, join each returned row's `version`, `periodStart`/`periodEnd`, `recordedAt` to the source MedicationStatement and to `provenance.used` / `wasDerivedFrom`, and confirm the receipt commitment equals the on-chain anchor (SHA-256 of the exact encrypted receipt bytes).

| Row | Source version matches | Dates match source | `wasDerivedFrom[i]` matches | Receipt equals anchor |
|---|---|---|---|---|
| `P01/ms05` | Pending | Pending | Pending | Pending |
| `P01/ms04` | Pending | Pending | Pending | Pending |

---

## 5. Definition of Done Verification (DoD1–DoD6)

| DoD | Requirement | Evidence and verification summary | Status |
|---|---|---|---|
| **DoD1** | Nominal and refusal outcomes | Section 2 (QF01–QF04), Section 3 (N07); component tests `<n>/<n>`. | Pending |
| **DoD2** | Authorisation at gateway and contract boundary | Out-of-grant versions (`ms02`, `ms08`, `ms09`) absent from QF02; expired, revoked and wrong-recipient grants return no rows or keys: `<cite cases>`. | Pending |
| **DoD3** | Traceable and verifiable | Section 4 provenance and receipt/anchor reconciliation. | Pending |
| **DoD4** | Sensitive content stays out of public interfaces and logs | Cite planted-marker audit (`TC-SEC-001`) and gateway log inspection for the T1 runs. | Pending |
| **DoD5** | Reproducible and within scope | Second-member replay in Section 6; scope is epic E4 / synthetic fixtures / local Anvil. | Pending |
| **DoD6** | Named owner, peer review, usable screens | Owner/deputy above; peer review in Section 6; clinician UI states (results, empty, denied, unavailable) `<screenshot or log links>`. | Pending |

---

## 6. Replay and review

| Field | Entry |
|---|---|
| Independent executor (not Enes, not the owner) | Pending |
| Replay date, candidate SHA, clean checkout | Pending |
| Steps repeated (Sections 2–3) and observed results | Pending |
| Deviations / assistance needed | Pending |
| Peer reviewer (Baran) and date | Pending |
| Reviewer disposition (approved / changes requested) | Pending |

## 7. Limits of this evidence

- Synthetic fixtures only; local Anvil (31337) and private Kubo nodes.
- A receipt records an authorised gateway release attempt, not later human viewing.
- Items marked `Pending`, `Failed` or `Blocked` above are not claimed as delivered.
