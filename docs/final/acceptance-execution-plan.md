# CareConsent acceptance execution plan

## 1. Execution scope and candidate strategy

**Planning snapshot — 7 December 2026, Europe/Istanbul.** This runbook schedules the approved cases and assigns evidence handoffs. The [acceptance test plan][plan], [case catalogue][cases], [fixture specification][fixtures] and [RTM][rtm] govern scope, expected outcomes and recorded statuses. The [final report][report] supplies the evidence snapshot and the [submission checklist][submission] governs package preparation. There is no nominated final integrated candidate or new execution result in this plan.

| Execution lane | Candidate and use |
| --- | --- |
| Documentation base | `docs/final-delivery-preparation` at `08246542acca53e67f72931fb8e11f447d1fe1de`. Use it for coordination and evidence references. |
| Reviewed main components | `5d81803bc5ccd4290c48c882d51fe1011e0c21f9`, including frontend PR #16 head `aadb6d2a32310b17680b4eab77fafe0952dabf57` via merge `da96e42d5dbd45e4f50cb8f2ba5f28fade0e0bc8`. Run portable reference, storage, contract and frontend component checks in the environment appropriate to each. [PR #16][pr16] |
| Controlled cross-branch verification | Use the pinned main frontend with a separately pinned gateway. `c9938a0780d728f0fec3919d9a22884103c09456` is the earlier gateway for the reported 62/62 PR #16 checks. `6a729498b3a2cc2a892d5f342f31c0c62278941c` is the latest reviewed gateway, still unmerged. Its requests, terms, scope and guard work require their own run records. |
| Final integrated candidate | **Pending nomination.** Record the versioned build that supplies the required gateway, role workflows and release controls. Admit cases at their specified test levels after the applicable gates. The later gateway branch alone does not satisfy Mode C. |
| Independent second-member reproduction | **Pending nomination and candidate.** A named second member follows the pinned setup in a clean local environment, with their own executor, environment and outcome record. Portable Mode A replay can proceed separately from integrated Mode C. |

For each participating checkout, capture `git rev-parse HEAD` and `git status --short --branch`. Pin the frontend and lockfile, actual gateway and POM/wrapper, contract/deployment sources and ABI hashes, `git submodule status -- contracts/lib/forge-std`, fixture/manifest SHA-256 digests and the actual tool and dependency versions. Record role bindings and deployed contract addresses in the run header. Use disposable test workspaces and local service state. Recording a pin requires no application change. [Execution prerequisites][demo] · [Issue #8 provenance][issue8]

## 2. Test environment preparation

The previous Windows review executed Mode A with **Anaconda Python 3.14.6 and Git 2.56.1.windows.1**. `forge` was unavailable on that review terminal's PATH, which left the contract replay unexecuted there. The other items below are documented requirements or reported setup versions. Verify them for each executor's session. The commands are for future authorised test sessions in the indicated workspace.

| Preflight check | Record or verify before the run |
| --- | --- |
| [ ] Git and Python | Record `git --version` and `python --version`. Use Python 3.13+ with the standard library, Git supporting `--no-lazy-fetch`, the pinned fixture and evidence objects, and a physical disposable temp parent outside the checkout. Confirm the required objects with `git --no-lazy-fetch cat-file -t <sha>`. Follow A1–A6 verbatim. [Mode A commands][mode-a] |
| [ ] Java 21, Maven and Apache Jena | Record `java -version` and the JDK used by the repository wrapper, `backend/mvnw.cmd` on Windows or `backend/mvnw` on POSIX. The checked-in wrapper pins Maven 3.10.0. The later gateway POM declares Jena ARQ and SHACL 6.3.0. Confirm resolved dependencies at the actual gateway pin from the build record. Confirm the wrapper and cache are ready before a test command that could download dependencies. [Backend setup][backend] · [Wrapper pin][wrapper] · [Gateway POM at `6a72949`][gateway-pom] |
| [ ] Foundry toolchain | Record `forge --version`, `cast --version` and `anvil --version`. Confirm Solidity 0.8.24, the pinned `forge-std` submodule and a disposable chain for timed tests. [Contract setup][contracts] · [Foundry settings][foundry] |
| [ ] Two isolated private Kubo nodes | Record `ipfs version` and the configured binary if the tool uses a path override. Documented reference version is 0.43.1. On the approved test state, use `.\scripts\ipfs\private-ipfs.ps1 status` in PowerShell from the root. Verify each node peers only with the other on loopback, public bootstrap lists are empty, and the synthetic pin/retrieval control succeeds. Identify real Kubo versus fake storage on every record. [Private IPFS checks][ipfs] |
| [ ] Node.js, npm, browser and wallet | Record `node --version` and `npm --version`. The runbook requires Node.js 22+ and dependencies resolved from the pinned frontend lockfile. Record Edge/Chrome version or `BROWSER_PATH`, viewport, wallet shim or MetaMask version, and test profile. Use an isolated MetaMask profile for manual sessions. [Frontend tests][frontend] · [Package scripts][package] |
| [ ] Chain, contracts and gateway | Verify chain ID **31337**, confirmed block/time, bytecode for RecordRegistry, ConsentManager and ResearchSettlement, matching addresses/ABIs at frontend and gateway, and the allowlisted gateway role. On the documented manual gateway use `curl http://localhost:8080/api/health` as a liveness check. Before protected tests verify real auth, private manifest/key service, and authorised and denied controls. [Demo preflight][demo] · [Contract interface][interface] |
| [ ] Wallets, fixtures and credits | Use the runbook's local development roles and independent sessions for Patient, Clinician A/B and Researcher. Pin synthetic profiles, malformed and storage negatives, query/settlement oracles and the ordered workload. Record starting valueless credits and approved test fees for the relevant cases. Use resettable snapshots only on disposable chains. [Fixture specification][fixtures] |
| [ ] State isolation, ports and evidence | Documented manual setup uses Anvil 8545, Vite 5173 and gateway 8080. Gateway runner defaults are chain 8549, gateway 8081 and isolated Vite 5175. E2E defaults to Anvil 8546 and an `APP_URL` on 5173; confirm the intended Vite origin, use a dedicated instance and record any override. Chain persistence tests use 8547/8548. The E2E runner can revert an existing chain at its test endpoint. Verify service ownership and use disjoint state/ports before parallel runs. Prepare the private capture and sanitised evidence destinations from Section 7. [Live setup][live] · [E2E runner][e2e] |

## 3. Execution work packages

| Phase | Entry and required environment | Proposed leads, checks and parallel work | Evidence and exit gate | Blocker or constraint |
| --- | --- | --- | --- | --- |
| **1 · Environment preparation** | Responsible operators and run lane identified, pins available. Use read-only checkout, tool and fixture checks, then confirm isolated state and approved smoke controls for the target lane. | Enes coordinates, Baran checks services/storage, Hasan checks chain, Ayset checks fixtures and Elif checks browser/wallet. Tool, fixture and role checks can run in parallel. | Attributed preflight, pin inventory, evidence destination and smoke outcomes. Admit each suite only when its own prerequisites pass. | Tool availability, missing Git objects or mismatched deployment. Stop the affected lane if the environment is shared or unverified. |
| **2 · Component testing** | Phase 1 for each selected component. Use reviewed main, portable Mode A or disposable Mode B dependencies. | Ayset/Enes run semantic and fixture checks; Baran storage; Hasan contracts/adapter; Elif frontend. Parallelise offline/ref checks, Foundry and separated browser/storage sessions. | Command, exit, named failure and dependency records. Attribute mock, fake or real dependencies and retain differences before advancing. | Actual availability of Foundry, browsers and private Kubo still requires confirmation. |
| **3 · Controlled cross-branch verification** | Pinned main frontend and separately pinned gateway; JDK 21 and wrapper, wallet roles, isolated chain/storage and configured API. | Baran/Elif cover auth, pending recovery and correction; Ayset runs FHIR/Jena import controls; Hasan/Baran run scope, confirmed-link and consent guard checks. Isolated HTTP/source-aligned suites can run alongside live record smoke. | Per-boundary auth decisions, import rule/field, registration owner/digest and recovery evidence, request state, scope and guard output. Identify exact gateway pin on each record. | Earlier gateway pin covers record flows. Later API and guard checks need the latest pin and actual execution. Browser scope/request linking remains IR-02. |
| **4 · Integrated acceptance** | Nominate final candidate. Admit only workflows that pass Mode C preflight and a real authorised and denied control, with agreed oracles and the required trace points. | Ayset/Baran run Jena/query and latency; Baran/Hasan release, receipts, privacy and settlement; Elif/Enes role and usability walkthroughs. Independent fixtures and state can be partitioned. Avoid concurrent load that alters the documented performance workload. | Per-case observations and objective worksheets, including chain time, confirmation, first protected byte, failure/cleanup, workload timings and payment deltas. Review against approved targets. | IR-01–IR-03, any unresolved zero-row or interrupted-delivery oracle, and missing workflow/transport controls block the affected cases. |
| **5 · Defect retesting** | Original evidence plus an attributable fix SHA and an admitted test environment. Pending source risks enter defensive runtime verification as permitted by their test seams. | Finding owner re-runs the applicable case and adjacent regressions; Enes reconciles and arranges review. Parallelise retests with disjoint state. | Original and retest records linked, fix revision, expected and actual comparison, regression result and reviewer disposition. Exit only the verified finding. | Retain unreproduced and blocked records when observable seams, agreed oracles or a fix are pending. |
| **6 · Final evidence consolidation** | Available evidence and blockers recorded with revisions and scope. Integrated replay additionally needs a pinned candidate, documented isolated setup and the admitted workflows. | Enes consolidates with module owners. A named second member runs a separate replay. A human reviewer checks story and objective evidence. Scope inventory and draft reporting can proceed in parallel with early component work. | Consolidated report, objective values only where measured, story closure records, reviewer disposition and independent replay. Keep open items visible. | Missing candidate evidence, peer review or integrated reproduction leaves the applicable acceptance, delivery and submission fields pending. |

**Command card.** Mode A uses the exact [five Python invocations and A6 block][mode-a]. From `contracts/`, `forge test -vvv` runs the contract suite. From `backend/`, `.\mvnw.cmd test` is the Windows default suite. Use `.\mvnw.cmd test -Dgroups=ipfs -DexcludedGroups=` for private-node checks and `.\mvnw.cmd test -Dgroups=chain -DexcludedGroups=` for the Anvil adapter lane; the documented anchored storage tests use fake Kubo. From `frontend/`, use `npm run build`, `npm run test:logic`, `npm run test:e2e`, `npm run test:chain` and `npm run test:gateway` for their respective admitted environments. The gateway command's documented live setup refers to the earlier tested pin. For later request/guard execution, confirm selected test classes, profile and real/fake dependencies at the later pin before reporting results. [Mode B procedures][mode-b] · [Contract and backend report](../contracts-test-report.md) · [Frontend tests][frontend] · [Live mode][live]

**Hard dependencies.** Protected execution requires real roles, registered versions, resolvable sealed scope, initial and final consent, confirmed encrypted receipt anchoring before transmission and applicable outcome traces. Research adds separate approved terms, eligible export and trusted settlement attestation. A pinned integrated candidate is required for independent Mode C reproduction. The six phases are the recommended scheduling order. Component and cross-branch suites may proceed independently once their own technical prerequisites are met. [Integration dependency sequence][dependency] · [Mode C gate][mode-c]

## 4. Primary acceptance execution roster

These are proposed execution assignments. Formal module ownership remains as specified in the [proposal][proposal] and [responsibilities][owners]. **Main** means main component execution ready, **Cross** controlled cross-branch execution ready, **Partial** partial component evidence, **Blocked** blocked by missing integration, and **Independent** independent reproduction required. Totals are **2 Main, 4 Cross, 13 Partial, 9 Blocked and 1 Independent**, across **29 cases**. These counts describe readiness. They provide no executed or passed results. For Phase 2/3 cases, retain the evidence scope and run on the final candidate at the prescribed level when needed for final acceptance. [Readiness baseline][roster-source]

| Case | Proposed lead · support | Phase | Candidate/environment | Readiness | Artifact to return | Prerequisite or blocker |
| --- | --- | --- | --- | --- | --- | --- |
| TC-AUTH-001 | Baran · Elif | 3 | Cross, real wallet roles | Cross | Auth/session and wallet lifecycle log | Isolated account/chain changes and session observations. |
| TC-AUTH-002 | Baran · Elif | 3 | Cross, gateway auth/expiry tests | Cross | A01–A08 expected/actual API ledger | Pinned auth stack and expiry control. |
| TC-IMP-001 | Ayset · Baran | 4 | Candidate FHIR/Jena and wallet-bound corpus | Partial | 50-bundle/1,000-resource mapping reconciliation | Full corpus and owning sessions. |
| TC-IMP-002 | Ayset · Baran | 3 | Cross, authenticated import | Cross | 20 rule/field and storage/registration observations | Negative manifest and clean baseline. |
| TC-IMP-003 | Ayset · Baran | 3 | Cross, importer and SHACL harness | Cross | Ownership/SHACL outcomes and write-boundary trace | Controlled patient binding and pre-SHACL seam. |
| TC-STO-001 | Baran · Hasan | 4 | Candidate, private Kubo and registry | Partial | 1,000 per-version round trips and freshness ledger | Registered corpus, key and verification trace. |
| TC-STO-002 | Baran · Hasan | 4 | Candidate storage/registry fault harness | Partial | ST-X01–ST-X20 and registry subcase results | Eligible registered source versions and controlled faults. |
| TC-STO-003 | Baran · Hasan | 4 | Candidate release, manifest and key service | Partial | Authorised/denied dependency traces | Observable protected call and key-service boundary. |
| TC-CON-001 | Elif · Baran, Hasan | 4 | Candidate request UI/API and chain | Partial | C01–C05 request, UI and grant timeline | Linked grant and confirmation controls, plus applicable release denials. |
| TC-CON-002 | Hasan · Baran | 4 | Candidate and timed release harness | Partial | C06–C23 matrix with expiry subvariants and response boundary | Real release API and final-check/anchor control. |
| TC-CON-003 | Hasan · Baran | 2 | Main, Foundry fixture state | Main | C24–C27 caller and state assertions | Foundry and pinned submodule. |
| TC-QRY-001 | Ayset · Baran | 4 | Candidate, Jena and protected query API | Blocked | QF01–QF10 ordered result/provenance ledger | Template execution and release. |
| TC-QRY-002 | Ayset · Baran, Elif | 4 | Candidate query API and UI | Blocked | Input decisions and result-state comparison | Real template/role boundary and distinct result classes. |
| TC-QRY-003 | Ayset · Baran | 4 | Candidate scoped Jena datasets | Blocked | Projection, isolation and cleanup trace | Dataset lifecycle instrumentation. |
| TC-AUD-001 | Baran · Hasan | 4 | Candidate instrumented release and chain | Blocked | Receipt byte digest, event and first-byte ordering | Final consent and anchor confirmation. |
| TC-AUD-002 | Elif · Baran, Enes | 4 | Candidate patient history/browser | Blocked | Receipt verification and delivery-state observations | Owner-scoped details and agreed digest format. |
| TC-RES-001 | Hasan · Baran, Enes | 4 | Candidate Research export and settlement | Blocked | R01–R10, subvariants, event/balance ledger | Separate approval, eligible export, attestation. |
| TC-RES-002 | Hasan · Baran, Elif | 4 | Candidate terms and approved projection | Partial | Field/identifier-marker comparison and denial outcomes | Actual approved field projection and separate consent. |
| TC-VER-001 | Baran · Hasan, Ayset, Elif | 4 | Candidate correction and protected access | Partial | Predecessor/new-version and grant-scope comparison | Freshness and old-grant checks on both versions. |
| TC-ERR-001 | Baran · Ayset, Hasan, Elif | 4 | Candidate pre-transmission fault harness | Partial | Fault result, cleanup and first-byte trace | Authorised control and storage/key/chain observations. |
| TC-ERR-002 | Baran · Hasan | 4 | Candidate recovery and settlement reconciliation | Blocked | Retry decisions and transaction/event comparisons | Agreed identity and uncertain-outcome recovery. |
| TC-ERR-003 | Baran · Hasan, Elif | 4 | Candidate transport interruption harness | Blocked | Pre/post-transmission, history and payment record | First-byte observation and agreed interrupted-export oracle. |
| TC-SEC-001 | Baran · Hasan, Ayset, Elif | 4 | Candidate marker workload | Partial | Privacy inspection by chain, logs, responses and storage | Real release, receipt and export surfaces. |
| TC-SEC-002 | Baran · Ayset, Hasan | 4 | Candidate direct APIs and concurrent datasets | Partial | Isolation markers and role/key traces | Query, history and export boundaries plus dataset observations. |
| TC-PERF-001 | Ayset · Baran, Enes | 4 | Candidate, documented local benchmark setup | Blocked | Ordered 100-request timings, outcomes and p95 calculation | Integrated authorised release, imported data and agreed workload settings. |
| TC-UI-001 | Elif · Enes, Baran | 4 | Candidate patient smartphone/laptop workflows | Partial | Device, task, focus and history observations | Live consent actions, terms and verified/unconfirmed history. |
| TC-UI-002 | Elif · Baran, Enes | 4 | Candidate clinician/researcher desktop | Partial | Role, task and outcome record | Live query/export and observable failure states. |
| TC-REP-001 | Enes · Elif, module leads | 6 | Main inventory, repeated on final candidate | Main | Scope/ownership/artefact inventory and reviewer record | Pin baseline and gather final review evidence. |
| TC-REP-002 | Named second member, pending · Enes, Elif | 6 | Clean independently set up integrated candidate | Independent | Separate replay log and scope mapping | Documented final candidate and admitted Mode C workflows. |

## 5. Proposed 7–22 December coordination schedule

The dates are proposal planning milestones. This schedule is a proposed sequence, with team availability, stakeholder participation and the LMS deadline unconfirmed. [Proposal milestones][proposal] · [Repository plan](../../README.md#milestones)

| Proposed window | Parallel work | Integration-dependent checkpoint and contingency |
| --- | --- | --- |
| **7–10 December** | Enes prepares case roster, fixtures and capture forms; Ayset rehearses reference comparisons; Baran prepares isolated gateway/storage; Hasan prepares chain controls; Elif checks workflow test setup. Run admitted Phase 2/3 slices while integration proceeds. | Nominate an owner and blocker for each missing seam. Hold candidate-only tests while component environments are prepared. |
| **11 December · research integration and demo milestone** | Continue receipt, Jena and browser integration with separate dependency checks. Rehearse the Mode A/B portions. | Hasan, Baran and Elif check whether live Research and the end-to-end demonstration pass entry gates. If gated, use labelled Mode A/B and admitted cross-branch steps and record the missing Mode C items. |
| **12–17 December** | Run admitted query, storage, contract, semantic and UI packages with separate state. Enes consolidates evidence and tracks retests. | Freeze the tested revision per run. Advance each Mode C case at its own gate and retain rejected or blocked controls for retest. |
| **18 December · acceptance and stakeholder evaluation milestone** | Review isolation, failure, corpus and benchmark evidence. Conduct stakeholder walkthroughs if participants have been secured; otherwise retain that evidence gap. | Run the protected suites and 100-request workload only on an admitted candidate. Mark missing prerequisite or oracle blocked and schedule a later attributable run. |
| **19–22 December · final release and submission preparation** | Retest fixes and adjacent cases, review coverage, reconcile objective/story registers and arrange independent replay. Prepare report and submission package. | Nominate the final evidence set only when supported by actual runs and review. If gates remain open, report the incomplete cases and evidence honestly and retain roster gaps in the package review. |

## 6. Defect management and retesting

Use **Reported → Reproduced → Assigned → Fix available → Retest → Verified closure**. For an integration blocker, verify the missing boundary or dependency. For a source-inspected risk, keep runtime confirmation pending and record defensive verification against the applicable test boundary. An owner can investigate before reproduction. Preserve unresolved, unreproduced and blocked records. A commit or merge identifies a possible fix revision; closure requires the observed retest and adjacent regression evidence under human review. [Defect procedure](../acceptance-test-plan.md#15-defect-reporting-and-retesting) · [Findings register][findings]

| Finding | Carried-forward status | Retest focus |
| --- | --- | --- |
| IR-01 Protected release path | High · open integration blocker | Real authorisation, pre-unwrap check, final decision, confirmed receipt before protected bytes and eligible Research settlement. |
| IR-02 Frontend scope and confirmed grant linking | High · open integration blocker | Linked request, immutable approved subset and correct confirmation/status. |
| IR-03 Receipt digest interoperability | High · open integration blocker | Compare the same release across encrypted receipt bytes, confirmed event and patient verification. |
| IR-04 Interrupted import retry | Medium · source-inspected risk, runtime reproduction pending | Controlled data-integrity observation for partial work and safe recovery without unexpected versions. |
| IR-05 Delayed wallet authentication response | Medium · source-inspected risk, runtime reproduction pending | Defensive session-lifecycle assertions for stale completion, invalidation and normal sign-in regression. |

**Defect/retest record — copy per finding.** ID and state `Pending` · original evidence and case/subvariant `Pending` · original candidate/fixture/environment `Pending` · impact and owner `Pending` · reproduction observation or blocker `Pending` · fix revision `Pending` · retest run/date and same or changed setup `Pending` · expected and actual retest `Pending` · adjacent regression evidence `Pending` · reviewer/date and closure decision `Pending`.

## 7. Evidence collection and reporting

**Proposed publication path** `docs/evidence/acceptance/<candidate-short>/<session-id>/`. Keep Issue #8 historical evidence in place. Use session IDs such as `<YYYYMMDD>-<lane>-<operator-id>-<nn>` and artifact names `<case-or-suite>[-<variant>]-<attempt>-<kind>.<ext>`. Store raw captures in restricted storage outside the checkout and publish sanitised artifacts only. Keep keys, bearer tokens, raw CIDs, identifiable data, private paths and other secrets out of the shared record. Use SHA-256 on the exact published artifact bytes where integrity comparison matters and identify which representation was hashed. Limit identifiers in exported screenshots/logs to scoped synthetic labels or opaque references. [Evidence management][evidence-rules] · [Issue #8 publication practice][issue8]

| Session handoff to Enes | Fillable fields |
| --- | --- |
| Header | Session/lane, executor, date/time zone, candidate pins, fixture version/digests, dependencies and mocks, role/deployment refs, preflight and known blockers `Pending` |
| Case/variant or component assertion | Case ID, attempt, command or manual procedure, expected outcome, observed result, exit code or reason inapplicable, **Passed / Failed / Blocked / Not Executed** `Pending` |
| Evidence and follow-up | Restricted raw reference, sanitised path, SHA-256 as applicable, defect and retest links, remaining gaps and observations `Pending` |
| Review/replay | Reviewer/date and disposition, second-member name, separate replay session and scope, outcome `Pending` |

Use **Passed** for observed conformance with evidence, **Failed** for observed deviations, **Blocked** when a prerequisite or oracle prevents evaluation, and **Not Executed** when no attributable run exists for that candidate and scope. Keep the first discrepancy and all subsequent attempts. Run headers distinguish contract/portable/browser outputs from integrated acceptance.

**Report counting.** Report coverage against the **29 approved case IDs**. For the final candidate, `testsRun` counts each distinct case with an attributable completed evaluation and a Passed or Failed verdict at its prescribed level. `testsPassed` counts the Passed subset using the reviewed disposition. List blocked and unexecuted cases outside `testsRun`, and keep partial attempts, failed assertions and unresolved subvariants visible. A known observed failure remains visible even if further variants are blocked. Retests replace a case's counted disposition only with reviewed evidence; they do not add IDs or erase earlier failures. Subvariants such as C15a/C15b and R04a/R04b and R09a/R09b belong to their parents. Component assertions, workload observations and repeats have their own counts. Reconcile final counts with the Workbench and link the consolidated report. [Submission fields][submission] · [Objective records][objectives]

**Historical frontend evidence.** Preserve **262/262 versus 245/262** and **101/116 versus 116/116** as unresolved discrepancies. Record PR #16's two 262/262 older-frontend reruns separately. Match revisions, browser, Vite, Anvil, wallet shim and assertion logs before reconciling. PR #16's 62/62 gateway run remains tied to `c9938a0780d728f0fec3919d9a22884103c09456`; the later guard and request assertions were source-inspected. [Evidence reconciliation][historical]

## 8. Owner handoff and final execution gates

| Owner | Evidence handoff and action |
| --- | --- |
| **Bahattin Baran Serin** | Supply the isolated gateway/storage candidate and runtime configuration record. Return API/auth/registration and storage fault logs, live Kubo and key-boundary evidence, final-check/receipt/first-byte traces and eligible export attestations. |
| **Ayset Mammadova** | Supply authenticated corpus/SHACL reconciliation, Jena output and fixture comparison, scoped dataset isolation/cleanup and the ordered workload timings with Baran. |
| **Hasan Samet Yurtbilir** | Supply contract test records, deployed ABI/role evidence, controlled confirmed-time/expiry/revocation outcomes, and Research event and balance reconciliation. |
| **Elif Naz Akdora** | Supply browser/wallet lifecycle results, pending recovery, request/scope link and receipt verification evidence, actual role/UI states and browser replay configuration. |
| **Enes Malik Çolak** | Independently prepare the records, verify fixture/RTM and portable evidence, plan the schedule, and reconcile reports. Coordinate the named second member and review. Real gateway/browser, Jena, storage, release, chain and settlement measurements require the participating module owners and admitted environments. Record stakeholder observations only when actual sessions take place. |

- [ ] Admit each case at its stated level on an identified candidate. Hold steps where readiness dependencies or the original oracle remain unresolved.
- [ ] Link observed values to the [objective evaluation record][objectives]. Apply the approved targets and **keep O1–O6 open** until qualifying evidence supports their decisions.
- [ ] Link delivery evidence and human sign-off to the [story delivery register][stories]. Keep component results labelled by scope.
- [ ] Record a named second member's clean integrated replay and a separate human review. Retain case statuses, defects/retests and remaining gaps before the consolidated report and submission review. [Replay instructions][replay] · [Submission checklist][submission]

[proposal]: ../../proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.json
[plan]: ../acceptance-test-plan.md
[cases]: ../test-cases.md
[fixtures]: ../acceptance-test-fixtures.md
[rtm]: ../requirements-traceability-matrix.md
[report]: final-project-report-draft.md
[submission]: final-submission-checklist.md
[objectives]: objective-evaluation-record.md
[stories]: story-delivery-assessment.md
[demo]: ../demo-script.md#operator-preflight
[mode-a]: ../demo-script.md#mode-a--reference-and-fixture-verification
[mode-b]: ../demo-script.md#mode-b--frontend-contract-and-backend-components
[mode-c]: ../demo-script.md#mode-c--integrated-clinical-walkthrough
[replay]: ../demo-script.md#second-member-reproduction
[issue8]: ../evidence/issue-8/README.md
[backend]: ../../backend/README.md#build-test-run
[contracts]: ../../contracts/README.md
[foundry]: ../../contracts/foundry.toml
[interface]: ../contract-interface.md
[wrapper]: ../../backend/.mvn/wrapper/maven-wrapper.properties
[gateway-pom]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/6a729498b3a2cc2a892d5f342f31c0c62278941c/backend/pom.xml#L18
[ipfs]: ../backend-ipfs-setup.md#checking-that-the-network-is-private-and-healthy
[frontend]: ../../frontend/README.md#tests
[package]: ../../frontend/package.json
[live]: ../../frontend/docs/live-mode-setup.md
[e2e]: ../../frontend/tests/e2e/run.mjs
[pr16]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/pull/16
[dependency]: integration-readiness-assessment.md#5-integration-dependency-sequence
[roster-source]: integration-readiness-assessment.md#4-acceptance-readiness-matrix
[findings]: integration-readiness-assessment.md#3-integration-findings-register
[historical]: integration-readiness-assessment.md#6-verification-evidence-reconciliation
[owners]: ../acceptance-test-plan.md#16-responsibilities-and-module-dependencies
[evidence-rules]: ../acceptance-test-plan.md#14-test-execution-status-and-evidence-management
