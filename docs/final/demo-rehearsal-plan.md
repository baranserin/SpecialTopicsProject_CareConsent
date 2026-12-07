# CareConsent demo rehearsal plan

## 1. Scope and status

**Planning snapshot — 7 December 2026.** The final integrated candidate has yet to be nominated. Rehearsal, integrated demonstration and final sign-off are pending. Use this plan for coordination and the [demo runbook](../demo-script.md) for the approved sequence, controls and technical procedures.

| Reviewed item | Exact revision and scope |
| --- | --- |
| Documentation baseline | docs/final-delivery-preparation at `f2c9ce8d6d98b93a5b0f70510c700cebffe697f5` |
| Application main | `5d81803bc5ccd4290c48c882d51fe1011e0c21f9` |
| Latest reviewed gateway | `6a729498b3a2cc2a892d5f342f31c0c62278941c`, unmerged. Reviewed source includes guard, scope, requests and Research terms. |
| Earlier PR #16 gateway | `c9938a0780d728f0fec3919d9a22884103c09456`, used for the reported 62/62 gateway checks. |
| Final integrated candidate | Pending |

| Mode | Rehearsal scope and evidence |
| --- | --- |
| A · Reference and fixtures | Six portable checks were independently reproduced on 7 December. Use the QF02 Python result and fixture evidence with their scope labels. [Reproduction record](integration-readiness-assessment.md#independently-reproduced-mode-a-on-7-december) |
| B · Components | Select a verified wallet, contract, storage or cross-branch record flow. Label preview, mock authentication and real or fake dependencies. PR #16 reported import, registration, correction, funding, refusal and refund in its setup. [Component runbook](../demo-script.md#mode-b--frontend-contract-and-backend-components) |
| C · Integrated workflows | Use the real gateway with mocks disabled and admit only steps that clear preflight on the pinned candidate. The integrated clinical and Research sequences are currently blocked. [Acceptance entry criteria](../acceptance-test-plan.md#13-entry-and-exit-criteria) |

O1–O6 remain open. The provisional story tally is **0 delivered, 10 partial and 2 not delivered**. Keep individual classifications in the existing registers. [Objective evaluation](objective-evaluation-record.md) · [Story delivery](story-delivery-assessment.md)

## 2. Proposed roles and handoffs

Assignments and backups require team agreement. A backup performs actions rehearsed under the correct role in a dedicated session.

| Person | Primary responsibility | Handoff and backup |
| --- | --- | --- |
| Enes Malik Çolak | Coordinate, narrate, keep time and reconcile evidence. | State the mode, start the timer and cue Elif after owner clearance. Call fallback or close. Elif can take the cues if Enes is unavailable. |
| Elif Naz Akdora | Operate the frontend and wallet sessions. | Announce role and network before signing and hand off confirmed IDs and visible status. Baran can take over a prepared, rehearsed browser session. |
| Bahattin Baran Serin | Clear the gateway, storage and service checks. | Signal ready or blocked before import and release. Give Ayset the stored version mapping and Hasan the release correlation. Hasan can cover chain and adapter checks. |
| Ayset Mammadova | Verify semantic processing and clinical query output. | Give Elif the exact QF02 scope and confirm ordered results and provenance. Baran can check the agreed fixture comparison. |
| Hasan Samet Yurtbilir | Verify deployments, consent, expiry and settlement. | Confirm events and block times before Enes narrates finality. Baran can reconcile chain events and Enes can reconcile the recorded evidence. |

Use spoken cues **Ready**, **Hold** and **Fallback**. On Hold, Elif pauses interactions and Enes names the dependency. Resume after owner clearance or take the agreed fallback at the time cutoff. [Proposal responsibilities](../../proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.json) · [Presentation handoffs](final-presentation-draft.md#proposed-timing-and-handoffs)

## 3. Preflight checklist

- [ ] Record candidate and component SHAs, working-tree states, fixture pins and digests, lockfile and ABI revisions, and actual tool versions. Use the documented preflight and live-mode procedures. Identify historical evidence by its own pin. [Runbook preflight](../demo-script.md#operator-preflight) · [Live setup](../../frontend/docs/live-mode-setup.md)
- [ ] Use isolated services and a known local Anvil chain (ID **31337**). Record its state, starting block/time and contract addresses. Check RecordRegistry, ConsentManager and ResearchSettlement bytecode and ABI against the frontend and gateway, plus the allowlisted gateway signer. Use disposable state for clock and fault controls. Never reset a shared developer chain.
- [ ] Verify two private Kubo nodes with mutual loopback peering and empty public bootstrap lists. Check key/manifest access and the synthetic pin/retrieve/digest/decrypt control. Confirm frontend and gateway health. For Mode C, require real authenticated roles, Jena SHACL and SPARQL, authorised and denied gateway controls, and final-consent, receipt-confirmation and first-byte instrumentation. [Private Kubo health](../backend-ipfs-setup.md#checking-that-the-network-is-private-and-healthy) · [Integration gates](integration-readiness-assessment.md#7-integration-entry-and-exit-gates)
- [ ] Use separate browser profiles and check #0 deployer, #1 gateway, #2 P01, #3 Clinician A and #4 Researcher. Prepare independent Clinician B and P02 sessions. Record actual starting credits. The default deployment seeds #4 with **1,000** valueless credits. The insufficient-funds control uses **9** against a fee of **10**.
- [ ] Pin synthetic fixtures and expected outputs, check the label-to-version crosswalk privately, and prepare independent control requests and grants. Keep fixture files intact. [Acceptance fixtures](../acceptance-test-fixtures.md)
- [ ] Confirm projector resolution, browser zoom, panel readability, notifications, timer and fallback display. Review sanitised captures before sharing. Keep private keys, bearer tokens, private CIDs, identifiable records and raw setup output outside shared screens and logs. [Evidence collection](acceptance-execution-plan.md#7-evidence-collection-and-reporting) · [Validation record handling](stakeholder-validation-plan.md#7-fillable-validation-records)
- [ ] Walk the speaker handoffs, pick a timed variant and practise the cut to fallback. Confirm who stops each cue and who records evidence.
- [ ] Review **IR-01** protected release, **IR-02** frontend scope and confirmed grant/request linking, and **IR-03** receipt digest interoperability. Check **IR-04** interrupted import and **IR-05** delayed wallet authentication as source-inspected risks awaiting runtime reproduction. [Findings register](integration-readiness-assessment.md#3-integration-findings-register)

## 4. Clinical cue sheet

**QF02 / T1.** Use synthetic P01 and select exactly `P01/ms01`, `P01/ms04` and `P01/ms05`. Evaluate at `2026-12-01T00:00:00Z` over **[2025-12-01T00:00:00Z, 2026-12-01T00:00:00Z)**. Expect **`P01/ms05`, then `P01/ms04`**. The selected `P01/ms01` is a non-antibiotic. The 30-day grant uses the reviewed runtime start and confirmed chain time. Keep the earlier two-version TC-CON-001 control separate. [Clinical walkthrough](../demo-script.md#mode-c--integrated-clinical-walkthrough) · [Fixture oracle](../../semantic/queries/fixtures/query-fixtures.json)

| Cue and operator | Narration and expected visible result | Dependency and evidence | Readiness and blocked action |
| --- | --- | --- | --- |
| C1 · Import · Elif, Ayset | P01 submits the synthetic bundle. Show owner-bound import and validation of one Patient and 25 clinical resources. | Authenticated P01, FHIR mapping and Jena SHACL. Capture bundle pin, counts and source/version joins. | Controlled cross-branch import reported. If blocked, show the labelled reference import checks. |
| C2 · Encrypt and store · Baran | Selected versions produce encrypted envelopes on both private nodes. | Key service, private Kubo and manifest. Capture redacted pin and digest checks. | Storage component available. If unavailable, stop and show attributable storage evidence. |
| C3 · Register digest · Elif, Hasan | P01 signs and the opaque version and digest move from pending to confirmed. | Correct wallet and registry. Capture event, block and owner/digest join. Verify exact envelope digest before control decryption. | Registration component reported. If pending, reconcile state and withhold the affected version. |
| C4 · Grant Treatment for 30 days · Elif, Hasan | Clinician A requests the three versions, P01 reviews and signs, and the grant becomes active after confirmation. | Verified sessions, sealed scope and confirmed request/grant link. Capture terms, block, runtime start and expiry. | Wallet/contract component available. Integrated linkage blocked. Show labelled chain evidence if needed. |
| C5 · Run antibiotic history · Elif, Ayset | Ask predefined T1. Prepare Azithromycin (`P01/ms05`), then Nitrofurantoin (`P01/ms04`), both completed. Visible results follow C6 clearance. | Initial consent before key access, digest/owner checks, scoped Jena dataset and exact projection. Record bound dates, ordered provenance and dataset cleanup. | Protected query blocked. Use the labelled Python QF02 result. |
| C6 · Verify receipt and release · Baran, Hasan, Elif | Recheck consent, confirm the encrypted receipt anchor, then transmit and show the two rows. P01 verifies the receipt in Activity. | Allowlisted signer and interoperable verifier. Recompute SHA-256 over exact encrypted receipt bytes. Join the event and record final check, confirmation and first protected byte in order. | Integrated release and verification blocked. Withhold protected data on any gate failure. A receipt records a release attempt. |
| C7 · Revoke, then test expiry independently · Elif, Hasan, Baran | After confirmed revocation, replay the prior request and show denial. With a fresh grant of the same scope, show validity at T−1 second and denial at T and T+1. | Disposable chain and timing controls. Record confirmed blocks and zero content or key disclosure on denial. Run C15a final-check-at-T and C15b anchor-at-T separately. | Component rules evidenced. If runtime checks are blocked, label the contract result and leave protected enforcement pending. |

## 5. Research cue sheet

**TC-RES-001 fixture.** Select only `P01/ms04` for the **Synthetic medication-use study**. Allow only `medicationCodeableConcept` and `effectivePeriod`. Plant `SYNTHETIC-DIRECT-ID` in a controlled synthetic source and verify its exclusion. Set a future request expiry and record the separate grant expiry. The fee is **10 valueless test credits**. Use separate requests for refusal, expiry and repeat controls. [Research walkthrough](../demo-script.md#mode-c--separate-research-walkthrough) · [Settlement cases](../test-cases.md#research-and-settlement)

| Cue and operator | Expected action and observation | Gate, evidence and fallback |
| --- | --- | --- |
| R1 · Request and fund · Elif, Hasan | Researcher #4 reviews the study, version, two fields, expiry and fee. With balance at least 10, confirm exactly 10 reserved. | Record request, terms and balances. Funding/refusal/refund have component evidence. If blocked, show the verified escrow component only. |
| R2 · Approve or refuse · Elif, Hasan | P01 signs a separate Research grant for #4 or refuses an independent request. R03 returns 10 credits to the Researcher. Treatment alone gives no export (R05). | Require confirmed funding and durable terms, scope and expiry links. Capture grant/request joins. If blocked, use the refusal/refund component and mark integrated approval pending. |
| R3 · Project and attempt release · Baran, Elif | Prepare only the two fields and exclude the marker. Confirm final consent and encrypted receipt anchoring before attempting the response. | Capture projection, final check, digest and event before first protected byte. Run altered purpose and added field controls separately. Protected export and receipt verification remain blocked. |
| R4 · Settle eligible release · Hasan, Baran | After the nominal response attempt, require eligible release attestation from the allowlisted gateway. Confirm one patient credit of 10, consumed escrow and one settlement event (R01). | Confirm recorded release, matching parties, Research scope, active grant and unexpired request. Join request, grant and release with balances and event. Use labelled contract evidence while integrated settlement is blocked. |
| R5 · Challenge settlement · Hasan | Repeat the same pair (R09a), reuse the release with a different funded request (R09b), and reuse the settled request with a different eligible release (R10). Funding 10 with balance 9 is refused (R02). | Expect no additional patient credit or settlement event. Use the runbook for other denials and exact expiry controls. Label contract-only controls when live controls are blocked. |

On receipt confirmation failure, withhold protected bytes and settlement. If transmission is interrupted after anchoring and sending has started, record **delivery unconfirmed** and reconcile confirmed state before any retry. Interrupted-export eligibility, uncertain settlement recovery, receipt-byte interoperability and receipt anchoring for authorised empty clinical results require agreed oracles. Keep them pending. [Safety controls](../demo-script.md#mode-c--safety-controls) · [Open acceptance decisions](../acceptance-test-plan.md#17-risks-blockers-and-unresolved-integration-decisions)

## 6. Timing and transitions

| Presentation | Demo budget and proposed cut |
| --- | --- |
| 10 minutes | **2 minutes.** Enes labels Mode A and Ayset identifies the two QF02 reference rows. Elif shows one admitted registration or consent state, then Enes closes. |
| 15 minutes | **3 minutes.** Add an admitted component handoff from import to confirmed registration or a consent/expiry contrast. Use verified captures if a live confirmation would consume the budget. |
| 20 minutes | **4 minutes.** Keep the clinical sequence and add one rehearsed protected result/receipt segment if admitted. Show a Research settlement outcome only if its gates pass and time remains. Use labelled escrow/refund evidence as the fallback. |

Start the timer on Enes's slide 19 cue, count confirmations and handoffs, and reserve the last 20 seconds for the close. On the cutoff, use the prepared fallback or move to slide 20. Run the full clinical and Research sequences and controls in a separate technical rehearsal. Measure segment and total durations during execution. [Presentation timing](final-presentation-draft.md#proposed-timing-and-handoffs)

## 7. Contingencies

| Trigger | Operator action and fallback |
| --- | --- |
| Anvil unavailable or wrong chain | Hasan and Baran stop writes. Recheck isolated RPC, chain ID, deployments and signer. Use recorded contract evidence or Mode A if safe recovery is unavailable. |
| MetaMask account/network mismatch | Elif stops signing, verifies role and chain, and establishes a fresh session. Use a rehearsed isolated profile or labelled captures. |
| Gateway unavailable or authentication fails | Baran checks documented service and auth prerequisites. Elif stops protected actions. Show Mode A or an independent Mode B chain action. |
| Private Kubo unavailable | Baran holds affected versions and checks private peers and pin status. Use attributable storage evidence. |
| Registration pending or confirmation fails | Check transaction status and expected chain and owner/digest. Reconcile through documented pending recovery before any retry. Show pending status or verified history. |
| Clinical query unavailable | Use the labelled QF02 Python result and state that live execution is blocked. |
| Receipt digest mismatch | Stop protected release and any outstanding settlement. Keep the receipt unverified and preserve the discrepancy for Baran and Elif. |
| Research export or settlement unavailable | Stop at the last verified prerequisite. Reconcile uncertain chain state before retry. Show attributable funding, refusal or refund. |
| Browser failure | Use the rehearsed isolated profile after checking session and transaction state. Otherwise use verified sanitised captures or Mode A. |
| Time overrun | Enes calls Fallback, skips the next interaction and moves to the prepared evidence or conclusion. |

Label fallback material by mode, revision and source. Identify preview screens as previews. Consent, integrity and receipt gates apply to every protected action. [Historical evidence index](final-project-report-draft.md#252-repository-evidence)

## 8. Rehearsal execution record

**Header** · Rehearsal ID `Pending` · actual date/time zone `Pending` · participants and roles `Pending` · candidate and environment revisions `Pending` · fixture/deployment references `Pending` · admitted mode and cues `Pending` · planned duration `Pending` · actual duration `Pending`.

Copy one row per cue, control or retry. Record Passed, Failed, Blocked or Not Executed at the scope observed.

| Cue or case ID | Expected result | Observed result and status | Actual elapsed | Sanitised evidence | Interruptions and recovery |
| --- | --- | --- | --- | --- | --- |
| Pending | Pending | Pending | Pending | Pending | Pending |

| Defect and source cue | Owner and disposition | Fix revision and retest reference | Retest expected and observed | Human reviewer and decision |
| --- | --- | --- | --- | --- |
| Pending | Pending | Pending | Pending | Pending |

**Independent reproduction** · Named second member `Pending` · separate session with clean/isolated setup `Pending` · candidate, scope and deviations `Pending` · actual outcome and evidence `Pending`. Use a separate record for the internal timed rehearsal. [Second-member procedure](../demo-script.md#second-member-reproduction)

## 9. Final demonstration gate

**11 December 2026** is the planned Research/demo integration milestone. **19–22 December 2026** is the proposed final rehearsal window. Confirm team availability during scheduling. [Coordination schedule](acceptance-execution-plan.md#5-proposed-722-december-coordination-schedule) · [Submission sequence](final-submission-checklist.md#7-owner-specific-completion-and-submission-sequence)

- [ ] Pin the verified candidate and demonstrate a working isolated environment.
- [ ] Review clinical and Research cues individually, with evidence for each live admission and known limitations for blocked cues.
- [ ] Agree the duration and confirm presenters, operators and backups. Complete a successful timed rehearsal at the selected length.
- [ ] Check fallback evidence and sanitised captures against their displayed modes and revisions.
- [ ] Record human review and independent reproduction status. Reconcile candidate evidence with the objective and story registers.

**Decision and reviewer · Pending.** Go for the named cues only when their gates and timed handoffs pass. If a protected gate remains open, use the verified Mode A/B fallback and record a no-go for the affected Mode C steps.
