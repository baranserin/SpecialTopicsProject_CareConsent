# CareConsent independent Mode C replay kit

**CC-15 · TC-REP-002 · O6 · Coordinators Enes Malik Çolak and Elif Naz Akdora · Executor, reviewer and admission Pending**

Use one separate record for a team member other than Enes, the primary Phase 5 operator. The second member follows the documented setup from a clean checkout and performs the workflow. Owners can diagnose blockers. Record any assistance or missing instruction as a deviation. Documentation base `36e71d6`, proposed application `be1d038`, Phase 5 execution `fc930c5`. Record the actual nominated SHA below. Phase 5 results and the 7 December rehearsal snapshot inform preparation. [CC-15][cc15] · [TC-REP-002][rep] · [Second-member procedure][reproduce] · [Rehearsal handoff][rehearsal]

## Run header and admission

| Field | Actual entry or evidence reference |
| --- | --- |
| Run ID, named independent executor and reviewer | Pending |
| Actual date/time zone, start/end, UTC and confirmed local chain clock | Pending |
| Team nomination, full candidate SHA, clean checkout, component/build pins and effective profiles | Pending |
| Dependency pins and versions (Git, Python, Node/npm lockfile, JDK/Maven, Foundry/compiler/forge-std, Kubo, browser/MetaMask), ABI/deployment and fixture/manifest digests | Pending |
| Isolated environment, role bindings, starting block/time and test-credit balances | Pending |
| Admitted modes/steps, affected blocked steps, oracle and observer decisions, reviewer | Pending |

- [ ] Use the nominated checkout. Record `git rev-parse HEAD` and `git status --short --branch` for each checkout used. Verify resolved dependency, fixture, build and deployment pins, and keep commands and startup evidence from your own setup. Record where documented instructions need correction. [Pin and gate records][nomination] · [Verified setup commands][setup] · [Frontend live setup][frontend]
- [ ] Use isolated loopback Anvil (**31337**), verified RecordRegistry, ConsentManager and ResearchSettlement bytecode/ABI, and separate browser sessions with mocks disabled for Mode C. Follow the documented test-account roles (deployer #0, allowlisted gateway #1, Patient P01 #2, Clinician A #3 and Researcher #4). Prepare separate Clinician B and P02 sessions as needed. Use disposable state for time and fault controls. [Operator preflight][preflight]
- [ ] Verify private Kubo peers are each other's loopback peers with empty public bootstrap lists. Capture the CC-02 readback after restart with the same H2, IPFS and persisted KEK, explicitly checking absence of a process override. Verify health and authenticated allowed and denied controls using the real gateway. Check Jena SHACL/SPARQL and the receipt verifier. [CC-02][cc2] · [Private Kubo checks][kubo]
- [ ] Clear the affected final-check, confirmed-time, anchor, first-protected-byte, retry and settlement observables with module owners. Use existing CC-04 observation points. Admit only steps whose prerequisites hold. Keep the Research dashboard mismatch separate and record the affected task if the display retest remains blocked. [Open decisions][decisions] · [Observation points][cc4] · [Research dashboard retest][cc13]

## Portable and component checks

Use the numbered commands and A6 PowerShell block in the [Mode A runbook][modea]. Capture actual command, stdout/stderr or sanitised references, exit code and the first discrepancy. Preserve the two historical A5 outcomes separately. [Phase 5 portable record][phase5a]

| Check | What to compare | Actual / status / evidence |
| --- | --- | --- |
| A1 | Python reference results, including QF02 order. | Pending |
| A2 | Exact bytes and digest for the 52 permanent fixture files. | Pending |
| A3 | Pinned audit inventory, including 50 bundles, 1,000 resources and 100 workload rows. | Pending |
| A4 | Disposable negative verification. Keep the historical Windows symlink creation block (WinError 1314) distinct from actual and simulated checks. | Pending |
| A5 | RTM validator and linkage. Original Phase 5 exit 1 at `8434468` on a stale heading, followed by corrected exit 0 at `fc930c5`. | Pending |
| A6 | Historical publication inventory, seven published-file checks and pinned digest. | Pending |

Use relevant [Mode B commands][modeb] for B1 chain/deployment, B2 wallet/grant, B3 escrow/refund, and as needed B4 contract/time, B5 storage and B6 Anvil adapter checks. Record the exact step, mode, mock setting, real or fake dependency, command, outcome and exit. Reuse reviewed suite evidence where applicable. Portable, component and preview observations retain those labels. TC-REP-002 requires the separate integrated replay below. Representative participant evidence uses the [stakeholder session kit][participants].

## Integrated execution sheet

Follow the [clinical workflow][clinical], [Research workflow][research] and [safety controls][safety] for the exact fixtures, commands and expected results. Use fresh requests or grants for independent controls. Enter your own timestamps, actual observations, discrepancies and sanitised evidence. The listed owner and epic are trace references for handoff. [Approved scope and ownership][proposal] · [Module contacts][owners]

| Step | Action and expected observation | Case and owner trace | Actual, timestamps, status and evidence |
| --- | --- | --- | --- |
| 1. Import and register | In the authenticated P01 session, import the pinned synthetic bundle. Verify one Patient and 25 clinical resources, Jena/source provenance and confirmed owner-bound registrations. | TC-IMP-001/003 · E1 Ayset, E2 Baran | Pending |
| 2. Verify encrypted storage | Confirm encrypted objects pinned on both private nodes. On a registered control join owner, manifest and chain to SHA-256 over the exact retrieved envelope, before unwrap/decryption. Compare authenticated readback with accepted input. | TC-STO-001 · E2 Baran | Pending |
| 3. Request and approve Treatment | Clinician A requests the exact QF02 scope `P01/ms01`, `P01/ms04`, `P01/ms05`. Patient reviews recipient, purpose, scope and expiry, then signs. Record pending and separately confirmed linkage and full scope commitment. | TC-CON-001/002 · E3 Hasan, E5 Elif | Pending |
| 4. Run the 30-day grant and T1 | Confirm the grant's runtime start and 30-day expiry on chain. For QF02, use the fixed clinical window `[2025-12-01T00:00:00Z, 2026-12-01T00:00:00Z)` as prescribed. Expect exactly `P01/ms05`, then `P01/ms04` with their provenance, subject to Step 5 release gates. | TC-CON-002, TC-QRY-001/003 · E3 Hasan, E4 Ayset | Pending |
| 5. Verify receipt and history | Observe final consent check, confirmed encrypted-receipt commitment and first protected byte in order. Compare SHA-256 of exact encrypted receipt bytes with the event and confirm the Patient history tuple and Verified state. Treat an anchor as evidence of an attempt. | TC-AUD-001/002 · E5 Elif, Baran/Hasan support | Pending |
| 6. Confirm revocation and replay | Revoke the grant. On confirmation replay the previous query and observe denial without content or key disclosure. Verify previous receipt history persists. | TC-CON-002 · E3 Hasan, E5 Elif | Pending |
| 7. Check exact expiry | Use a fresh grant on a disposable chain at confirmed T−1 second, T and T+1. Expect access at T−1 when all conditions hold, then denial. Record C15a final check at T and C15b anchor at T separately when their timing gates are admitted. | TC-CON-002 · E3 Hasan, Baran support | Pending |
| 8. Correct V1 to V2 | Correct `P01/ms04`. Verify V2 predecessor, fresh key/nonce, new opaque ID/digest/object, and unchanged V1 commitment and old grant list. Use the prescribed controlled membership seam for explicit V2 denial under the V1-only grant. Verify separately confirmed V2 grant access. The live Clinical API consumes the whole grant scope. | TC-VER-001 · E2 Baran, E1 Ayset, E3 Hasan | Pending |
| 9. Fund separate Research | Use the approved `P01/ms04` Research fixture and 10 valueless test credits. Confirm funding, complete study terms and a separate Patient Research grant with exact scope and request/grant expiries. Use an independent refusal/refund or Treatment-only denial control. | TC-RES-001/002 · E6 Hasan, E5 Elif | Pending |
| 10. Project and settle | Export only `medicationCodeableConcept` and `effectivePeriod`. Confirm the marker is excluded, the anchor precedes bytes and the release is eligible. Reconcile the request/grant/release, consumed escrow, one settlement event and a Patient gain of 10 credits. Capture the researcher debit and the request/ledger/history displays separately. | TC-RES-001/002, TC-UI-002 U06 · E6 Hasan, E5 Elif, Baran support | Pending |
| 11. Verify duplicate protection | Reattempt the settled export and observe refusal with zero additional payment. Where admitted, record R09a, R09b and R10 separately under their catalogue controls. Keep the gateway duplicate-export observation separate from settlement duplicate controls. | TC-RES-001, TC-ERR-002 · E6 Hasan, Baran support | Pending |
| 12. Observe safe failure and recovery | Use applicable runbook controls on independent state. Examples are malformed import with no registration, integrity or unavailable retrieval with no protected bytes, revoked access and funded refusal/refund. Restore the affected dependency and repeat the healthy control. If actual post-start interruption is admitted, record delivery unconfirmed and reconcile state before retry. | TC-IMP-002, TC-ERR-001/002/003, TC-RES-001 · E1 Ayset, E2 Baran, E3/E6 Hasan | Pending |

Stop the affected scenario on a wrong chain/role, unsafe disclosure, unconfirmed or mismatched state, missing observer, or unknown settlement. Check confirmed state before retrying. Keep both attempts. Record **Passed**, **Failed**, **Blocked** or **Not Executed** at the observed level. For a negative control, check the expected refusal and prescribed absence of side effects. Keep private correlations, raw receipts, credentials, keys, raw CIDs and setup paths in restricted storage. Share only sanitised evidence. [Safety controls][safety] · [Evidence conventions][evidence]

## Attempt, deviation and review records

Copy one row per command, control, failed attempt or retest. Record what differed from the runbook or first execution. Reference the earlier attempt when retrying.

| Mode, step and attempt | Command / action, actual start and end | Expected / actual / status / exit | Deviation, assistance or failure | Sanitised evidence | Retest or disposition |
| --- | --- | --- | --- | --- | --- |
| Pending | Pending | Pending | Pending | Pending | Pending |

| Review field | Actual entry |
| --- | --- |
| Executor signature/date and independently reproduced steps | Pending |
| Comparison with Phase 5, unresolved blockers and withheld claims | Pending |
| Named reviewer/date, candidate admission and TC-REP-002 disposition | Pending |
| Links to consolidated case evidence, O6 and applicable DoD review | Pending |

Sign only the steps personally reproduced. Retain partial findings and separate failures or blocked steps for human review. [Phase 5 reference][phase5] · [Consolidated report][report] · [Final review gates][signoff]

[cc15]: acceptance-closure-plan.md#cc-15--independent-second-member-mode-c-replay
[rep]: ../test-cases.md#tc-rep-002--reproduce-the-integrated-synthetic-demonstration-as-a-second-team-member
[reproduce]: ../demo-script.md#second-member-reproduction
[rehearsal]: demo-rehearsal-plan.md#8-rehearsal-execution-record
[nomination]: candidate-nomination-record.md
[setup]: environment-setup-and-smoke-test-report.md#8-operator-commands-and-reproduction-reference
[frontend]: ../../frontend/docs/live-mode-setup.md
[preflight]: ../demo-script.md#operator-preflight
[cc2]: acceptance-closure-plan.md#cc-02--isolated-preflight-persisted-kek-and-dependency-disposition
[kubo]: ../backend-ipfs-setup.md#checking-that-the-network-is-private-and-healthy
[decisions]: acceptance-closure-plan.md#required-decisions
[cc4]: acceptance-closure-plan.md#cc-04--shared-gateway-chain-and-browser-observation-points
[cc13]: acceptance-closure-plan.md#cc-13--research-dashboard-synchronization
[modea]: ../demo-script.md#mode-a--reference-and-fixture-verification
[phase5a]: runtime-validation-report.md#4-portable-verification
[modeb]: ../demo-script.md#mode-b--frontend-contract-and-backend-components
[participants]: stakeholder-session-kit.md
[clinical]: ../demo-script.md#mode-c--integrated-clinical-walkthrough
[research]: ../demo-script.md#mode-c--separate-research-walkthrough
[safety]: ../demo-script.md#mode-c--safety-controls
[proposal]: ../../proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.json
[owners]: acceptance-closure-plan.md#owner-handoff
[evidence]: acceptance-execution-plan.md#7-evidence-collection-and-reporting
[phase5]: runtime-validation-report.md
[report]: consolidated-acceptance-report.md
[signoff]: final-submission-checklist.md#6-final-verification-and-sign-off
