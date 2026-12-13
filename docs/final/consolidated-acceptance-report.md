# CareConsent consolidated acceptance test report

**Phase 7.1 · 13 December 2026 · Europe/Istanbul · SEN0401 Special Topics in Software Engineering · Enes Malik Çolak**

## 1. Executive summary and report status

The report covers **29 approved parent cases**. The existing evidence roster remains **5 Historical evidence verified, 19 Partially verified, 2 Additional execution required and 3 Blocked**. All **29 candidate execution statuses, verdicts and reviewer dispositions are Pending**. Team nomination, environment and evidence admission, and TC-REP-001 acceptance remain pending. O1–O6 are formally **Open** and all **12 stories** remain provisionally `partial`, with formal delivery pending. Use this report to attach later candidate runs and reviewed outcomes to the original case IDs. [Approved catalogue][cases] · [Formal roster][roster] · [Nomination record][nomination] · [Objective assessment][objectives] · [Story and DoD assessments][stories]

The strongest retained quantitative evidence covers **1,000/1,000** encrypted round trips, **20/20** prescribed storage fault rejections and **3/3** registry controls, **100/100** completed anchored requests with p95 **503.4992 ms**, and the operator-reported single nominal **10-credit** Research payment. The report retains **1,267 selected successful checks** across overlapping execution lanes. The final Workbench case counts await attributable, reviewed candidate verdicts. [Phase 5 runtime report][runtime]

## 2. Candidate and execution provenance

| Role | Revision and boundary |
| --- | --- |
| Proposed application candidate | `be1d0389e9c68643072ed7f0c23369ad5304e01b`, the recorded `origin/main` application baseline. Team decision unresolved. |
| Phase 5 execution | `fc930c58fb96025db3e3bab7cf445e0034b2c21d`, recorded in all four environment-bearing backend JSON artifacts. Git records five documentation-only changes from the proposed application SHA. |
| Documentation at report preparation | `ec78a112ed3d8cc26f988211ee2a29b9450fa047` on `docs/final-acceptance-validation`. Worktree observed clean before this report. Git comparison to the Phase 5 execution SHA changes only documentation. |
| Earlier records | Phase 4 smoke on `be78646`, same `be1d038` application baseline. The separate Baran storage, privacy and timing run used `b24a5a98c33bb6c2d99c419411932c25c23eb905` (published at `7681a0b`). Hasan's contract cases used `03a7d89` and regression/gateway records used `d29d2c7`. Elif's 8 December browser summaries were reported at `1fd8dea` with gateway `d29d2c7`. M9 used frontend `393cc36` and gateway `d29d2c7`. PR #16 used frontend `aadb6d2` and gateway `c9938a0` for its reported cross-branch run. Issue #8 and the 7 December Mode A replay retain their portable provenance. |

[Nomination and verified pins][nomination] · [Phase 5 revision provenance][runtime] · [Phase 4 smoke][smoke] · [Historical backend run][backend-history] · [Historical contract/gateway report][contract-report] · [Frontend requirements status][frontend-history] · [Manual M1/M9 notes][manual-history] · [Issue #8 portable evidence][issue8]

## 3. Scope, evidence admission and counting

The authoritative cases, expected outcomes and prescribed levels come from the approved catalogue. The RTM supplies the requirements, case and objective relationships. Subvariants remain within their parents, including both C08 inputs, C15a/C15b, R04a/R04b and R09a/R09b. A suite, fixture, benchmark iteration, repeated variant or rerun does not introduce another parent case. In each case below, the approved expected-results prose is preserved, and the catalogue link retains any detailed expected variant table. The Section 7 references in the quoted outcomes for TC-QRY-001 and TC-ERR-002 point to [the original catalogue discussion][catalogue-oracles]. [Case catalogue][cases] · [RTM][rtm] · [Fixture definitions][fixtures] · [Approved proposal][proposal]

| Evidence or status | How to use it |
| --- | --- |
| Historical execution | Keep the original executor, revision, level and outcome. A historical pass applies to that recorded run. Its roster classification remains separate. |
| Current technical evidence | Link Phase 5 artifacts, executed component metadata and operator-reported observations at the levels actually exercised. Source/test inspection explains available behavior and assertions. |
| Candidate-attributed execution | After nomination and environment admission, attach the actual candidate/build, role and dependency pins, fixture/oracle, execution level, observation, run ID and admissible evidence. Review matching existing observations before repeating work. |
| Reviewed Passed or Failed | Count a distinct approved parent case only after attributable, completed evaluation at its prescribed level and reviewer disposition. `testsRun` counts the reviewed Passed and Failed IDs. `testsPassed` counts the Passed subset. |
| Pending, Blocked or Not Executed | Keep pending verdicts, documented blocks, unexecuted cases and incomplete attempts visible outside the final counters. Preserve failed observations and retain linked retests. A missing verdict leaves the count pending. |

Use one record per case and link the existing observation across cases when inputs and checks match. A reviewed retest can replace the counted disposition while preserving the original outcome in the case history. Case records below carry the primary CC package and the execution plan's lead/support assignments. [Counting rules][counting] · [Candidate gates][gates] · [Closure packages][closure]

## 4. Execution environment and evidence sources

The Phase 5 integrated backend artifacts record Windows 10 amd64, four logical processors, **2,036 MiB** JVM heap, Eclipse Adoptium Java **21.0.13.1**, Anvil **1.10.0** on chain **31337**, and private Kubo **0.43.1**. That isolated harness used real HTTP, Anvil and Kubo, temporary H2/KEK, server-side test sessions/signers and selected spies/fault seams. The internal Chrome/MetaMask walkthrough used a separate manual stack and reached block **40**. Exact Chrome/MetaMask versions and complete manual/browser/Foundry transcripts are unavailable. The Phase 4 setup and historical team runs retain their own settings and pins. [Runtime environment][environment] · [Backend harness][backend-harness] · [Manual workflow][manual-clinical]

| Phase 5 evidence lane | Selected successes | Boundary |
| --- | ---: | --- |
| Python semantic reference and semantic units | 39 + 30 = **69** | Reference checks and unit assertions, including fixture oracles. A1 is counted once. Mode A A2–A6 retain their own statuses. |
| Foundry | **76** | Operator-reported contract harness with controlled callers and time. No independent full Phase 5 transcript. |
| Default Maven | **431** | Unit, Java/Jena and Spring MockMvc suites with controlled chain, release or storage dependencies where configured. |
| Private IPFS opt-in | **6** | Real Kubo with a registry test double in the isolated pipeline. |
| Anvil opt-in | **9** | Real Anvil, six adapter checks and three pipeline checks. The latter use fake Kubo. |
| Integrated backend acceptance | **5** | Real protected HTTP, private Kubo and Anvil with the stated seams. Six retained artifacts capture measurements for these tests. |
| Frontend logic and chain persistence | 121 + 14 = **135** | Node logic/stubs and a separate real Anvil persistence suite. |
| Synthetic frontend browser E2E | **278** | Headless browser, wallet shim, synthetic app mode and isolated Anvil. |
| Live Gateway, flows, receipts, outage, anchor and field suites | 62 + 82 + 58 + 8 + 8 + 12 = **230** | Reported live browser-shim suites with controlled responses where documented. Flows exit 0 is reported. The anchor 8/8 process exit was not captured correctly. |
| Supplemental API/chain assertions | 5 revoke replay + 10 duplicate export + 13 version integrity = **28** | Operator-reported read-only checks on the manual environment. Original scripts and full executable transcripts are unavailable. The walkthrough actions themselves are separate observations. |
| **Total** | **1,267** | Overlapping selected checks across lanes. |

The 57 retained Surefire XML suites corroborate **451** executed Maven tests with zero errors, failures and skips in the inspected reports. This consolidation independently compared the **six** retained file sizes and SHA-256 values against the runtime inventory and checked their matching generated copies. It rechecked storage and marker counts, and recomputed the CSV percentile. The four structured artifacts carry the verified fixture manifest digests and execution pin. The [Phase 5 evidence package][phase5-package] contains directly inspectable sanitised derivatives with separate source and published SHA-256 digests. The Foundry, browser and manual observations cited above are operator-reported where originals are unavailable. Those missing transcripts remain open evidence gaps. Human admission and candidate attribution are Pending. [Backend and semantic suites][backend-run] · [Frontend suites and totals][browser-run] · [Artifact inventory][inventory] · [Packaged Surefire counters][packed-surefire] · [Supplemental checks][supplemental]

## 5. Approved case dashboard

The roster labels below retain their original meanings and counts. Each case belongs to one primary package. The last column identifies the strongest scoped observation and the disposition needed to complete candidate evidence.

| Case | Primary package | Existing roster classification | Evidence snapshot |
| --- | --- | --- | --- |
| [TC-AUTH-001](#tc-auth-001--authenticate-development-accounts-and-invalidate-changed-sessions) | [CC-07][package-cc-07] | Partially verified | Role and logout checks observed. Delayed wallet changes open. |
| [TC-AUTH-002](#tc-auth-002--reject-invalid-expired-replayed-and-mismatched-challenges) | [CC-07][package-cc-07] | Historical evidence verified | A01-A08 component assertions recorded. Mandatory API retest. |
| [TC-IMP-001](#tc-imp-001--import-and-map-the-full-o1-valid-dataset) | [CC-05][package-cc-05] | Partially verified | 50 bundles and 1,000 stored versions verified. Full RDF join open. |
| [TC-IMP-002](#tc-imp-002--reject-all-20-malformed-fhir-inputs-before-storage-registration) | [CC-05][package-cc-05] | Partially verified | 20/20 exact Java negatives. Live no-write inventory incomplete. |
| [TC-IMP-003](#tc-imp-003--enforce-import-ownership-and-rdf-engine-shacl-validation) | [CC-05][package-cc-05] | Partially verified | Foreign-owner and missing-subject evidence. Datatype control open. |
| [TC-STO-001](#tc-sto-001--complete-1000-encrypted-round-trips-with-digest-before-decryption) | [CC-06][package-cc-06] | Historical evidence verified | 1,000/1,000 verified round trips. Mandatory candidate retest. |
| [TC-STO-002](#tc-sto-002--reject-the-20-o2-tampered-envelope-or-wrong-key-inputs) | [CC-06][package-cc-06] | Historical evidence verified | 20/20 required faults and 3/3 registry controls. Mandatory retest. |
| [TC-STO-003](#tc-sto-003--restrict-manifest-and-key-service-access) | [CC-06][package-cc-06] | Partially verified | Privacy scan and guard support. Live manifest and unwrap trace open. |
| [TC-CON-001](#tc-con-001--exercise-treatment-request-patient-decision-and-visible-grant-states) | [CC-08][package-cc-08] | Partially verified | Request/linking and states exercised. Exact controls open. |
| [TC-CON-002](#tc-con-002--enforce-the-direct-access-decision-matrix-and-exact-expiry) | [CC-08][package-cc-08] | Partially verified | Guard and live denials observed. C15a/b and C20 open. |
| [TC-CON-003](#tc-con-003--verify-contract-caller-restrictions-independently-of-the-ui) | [CC-08][package-cc-08] | Historical evidence verified | C24-C27 historical contract evidence. Mandatory contract retest. |
| [TC-QRY-001](#tc-qry-001--compare-all-ten-labelled-clinical-query-fixtures-with-jena-results) | [CC-09][package-cc-09] | Partially verified | 10 Jena and seven controlled HTTP exact. Live canonical joins open. |
| [TC-QRY-002](#tc-qry-002--reject-unsupported-query-inputs-and-distinguish-result-classes) | [CC-09][package-cc-09] | Partially verified | Input controls and outcome classes observed at mixed levels. |
| [TC-QRY-003](#tc-qry-003--enforce-permitted-projection-and-close-temporary-datasets) | [CC-09][package-cc-09] | Partially verified | Jena scope and cleanup checks. Live concurrency open. |
| [TC-AUD-001](#tc-aud-001--anchor-every-clinical-release-before-transmission-and-reconcile-exact-ciphertext-digests) | [CC-10][package-cc-10] | Partially verified | Anchor references and selected exact joins. Live first byte open. |
| [TC-AUD-002](#tc-aud-002--verify-patient-history-delivery-uncertainty-and-browser-receipt-compatibility) | [CC-10][package-cc-10] | Partially verified | Verified history and receipt controls. Live post-start H07 open. |
| [TC-RES-001](#tc-res-001--evaluate-the-ten-case-o5-settlement-suite) | [CC-12][package-cc-12] | Partially verified | One nominal 10-credit payment. Full settlement set open. |
| [TC-RES-002](#tc-res-002--enforce-separate-consent-and-the-approved-research-projection) | [CC-12][package-cc-12] | Partially verified | Separate Research grant and display. Canonical raw projection open. |
| [TC-VER-001](#tc-ver-001--create-a-correction-with-a-new-commitment-and-unchanged-original-grant-scope) | [CC-06][package-cc-06] | Partially verified | V1/V2 scope and digest preservation observed. Freshness and direct denial open. |
| [TC-ERR-001](#tc-err-001--fail-closed-before-transmission-on-storage-integrity-and-chain-failures) | [CC-10][package-cc-10] | Partially verified | Real outage and integrity faults. F03/F08 live evidence open. |
| [TC-ERR-002](#tc-err-002--reconcile-safe-retries-against-existing-release-and-settlement-state) | [CC-10][package-cc-10] | Partially verified | Selected retries preserve state. Stable identity decision open. |
| [TC-ERR-003](#tc-err-003--record-interrupted-transmission-and-evaluate-only-agreed-settlement-oracles) | [CC-10][package-cc-10] | Blocked | Controlled failure and pending-anchor reset. Real post-start case blocked. |
| [TC-SEC-001](#tc-sec-001--inspect-chain-responses-logs-and-stored-data-for-forbidden-disclosure) | [CC-11][package-cc-11] | Partially verified | Zero forbidden matches in 78 inspected cells. Browser scope open. |
| [TC-SEC-002](#tc-sec-002--deny-direct-gateway-bypass-and-isolate-concurrent-patient-scopes) | [CC-11][package-cc-11] | Partially verified | Live selected direct denials. End-to-end isolation open. |
| [TC-PERF-001](#tc-perf-001--measure-o4-nearest-rank-p95-on-the-integrated-release-path) | [CC-09][package-cc-09] | Historical evidence verified | 100 complete anchored requests, p95 503.4992 ms. Mandatory retest. |
| [TC-UI-001](#tc-ui-001--walk-through-patient-consent-and-history-on-smartphone-and-laptop) | [CC-14][package-cc-14] | Blocked | Internal Patient UI and automated controls. Participant sessions blocked. |
| [TC-UI-002](#tc-ui-002--distinguish-integrated-clinician-and-researcher-outcomes-on-desktop) | [CC-14][package-cc-14] | Blocked | U01-U06 technical support and UI discrepancy. Participant and U07 blocked. |
| [TC-REP-001](#tc-rep-001--review-the-release-scope-named-ownership-and-acceptance-records) | [CC-01][package-cc-01] | Additional execution required | CC-01 scope/pin packet verified. Candidate scope review still due. |
| [TC-REP-002](#tc-rep-002--reproduce-the-integrated-synthetic-demonstration-as-a-second-team-member) | [CC-15][package-cc-15] | Additional execution required | Portable evidence and internal walkthroughs. Independent Mode C still due. |

### Candidate execution and review register

Fill the candidate run field with an attributable run reference or leave it pending. Enter a reviewed disposition when the relevant candidate case has enough evidence. Formal roster classifications above remain separate.

| Parent case | Candidate run / execution status | Candidate verdict | Reviewer / disposition |
| --- | --- | --- | --- |
| [TC-AUTH-001](#tc-auth-001--authenticate-development-accounts-and-invalidate-changed-sessions) | Pending | Pending | Pending |
| [TC-AUTH-002](#tc-auth-002--reject-invalid-expired-replayed-and-mismatched-challenges) | Pending | Pending | Pending |
| [TC-IMP-001](#tc-imp-001--import-and-map-the-full-o1-valid-dataset) | Pending | Pending | Pending |
| [TC-IMP-002](#tc-imp-002--reject-all-20-malformed-fhir-inputs-before-storage-registration) | Pending | Pending | Pending |
| [TC-IMP-003](#tc-imp-003--enforce-import-ownership-and-rdf-engine-shacl-validation) | Pending | Pending | Pending |
| [TC-STO-001](#tc-sto-001--complete-1000-encrypted-round-trips-with-digest-before-decryption) | Pending | Pending | Pending |
| [TC-STO-002](#tc-sto-002--reject-the-20-o2-tampered-envelope-or-wrong-key-inputs) | Pending | Pending | Pending |
| [TC-STO-003](#tc-sto-003--restrict-manifest-and-key-service-access) | Pending | Pending | Pending |
| [TC-CON-001](#tc-con-001--exercise-treatment-request-patient-decision-and-visible-grant-states) | Pending | Pending | Pending |
| [TC-CON-002](#tc-con-002--enforce-the-direct-access-decision-matrix-and-exact-expiry) | Pending | Pending | Pending |
| [TC-CON-003](#tc-con-003--verify-contract-caller-restrictions-independently-of-the-ui) | Pending | Pending | Pending |
| [TC-QRY-001](#tc-qry-001--compare-all-ten-labelled-clinical-query-fixtures-with-jena-results) | Pending | Pending | Pending |
| [TC-QRY-002](#tc-qry-002--reject-unsupported-query-inputs-and-distinguish-result-classes) | Pending | Pending | Pending |
| [TC-QRY-003](#tc-qry-003--enforce-permitted-projection-and-close-temporary-datasets) | Pending | Pending | Pending |
| [TC-AUD-001](#tc-aud-001--anchor-every-clinical-release-before-transmission-and-reconcile-exact-ciphertext-digests) | Pending | Pending | Pending |
| [TC-AUD-002](#tc-aud-002--verify-patient-history-delivery-uncertainty-and-browser-receipt-compatibility) | Pending | Pending | Pending |
| [TC-RES-001](#tc-res-001--evaluate-the-ten-case-o5-settlement-suite) | Pending | Pending | Pending |
| [TC-RES-002](#tc-res-002--enforce-separate-consent-and-the-approved-research-projection) | Pending | Pending | Pending |
| [TC-VER-001](#tc-ver-001--create-a-correction-with-a-new-commitment-and-unchanged-original-grant-scope) | Pending | Pending | Pending |
| [TC-ERR-001](#tc-err-001--fail-closed-before-transmission-on-storage-integrity-and-chain-failures) | Pending | Pending | Pending |
| [TC-ERR-002](#tc-err-002--reconcile-safe-retries-against-existing-release-and-settlement-state) | Pending | Pending | Pending |
| [TC-ERR-003](#tc-err-003--record-interrupted-transmission-and-evaluate-only-agreed-settlement-oracles) | Pending | Pending | Pending |
| [TC-SEC-001](#tc-sec-001--inspect-chain-responses-logs-and-stored-data-for-forbidden-disclosure) | Pending | Pending | Pending |
| [TC-SEC-002](#tc-sec-002--deny-direct-gateway-bypass-and-isolate-concurrent-patient-scopes) | Pending | Pending | Pending |
| [TC-PERF-001](#tc-perf-001--measure-o4-nearest-rank-p95-on-the-integrated-release-path) | Pending | Pending | Pending |
| [TC-UI-001](#tc-ui-001--walk-through-patient-consent-and-history-on-smartphone-and-laptop) | Pending | Pending | Pending |
| [TC-UI-002](#tc-ui-002--distinguish-integrated-clinician-and-researcher-outcomes-on-desktop) | Pending | Pending | Pending |
| [TC-REP-001](#tc-rep-001--review-the-release-scope-named-ownership-and-acceptance-records) | Pending | Pending | Pending |
| [TC-REP-002](#tc-rep-002--reproduce-the-integrated-synthetic-demonstration-as-a-second-team-member) | Pending | Pending | Pending |

## 6. Individual case records

Each parent record contains the approved title, level, requirement/objective mappings and expected-results prose. Use the linked catalogue variant tables and detailed evidence ledgers for variant-level outcomes. Preserve the admission rationale when carrying evidence forward.

### TC-AUTH-001 — Authenticate development accounts and invalidate changed sessions

**Primary package** [CC-07][package-cc-07] · **Lead** Bahattin Baran Serin · **Support** Elif Naz Akdora · **Prescribed level** API and end-to-end · **Roster** Partially verified.

**Requirements** FR-01, FR-02, NFR-02, NFR-03, NFR-04 · **Objectives** O3. [Approved case and variant oracles][case-tc-auth-001]

> **Approved expected outcomes.** Each supported account receives only its verified role. Account or chain changes invalidate the previous session for protected operations. Reject unsupported roles and cross-role operations. Wallet private keys stay in the wallet.

**Existing evidence and observed result.** At fc930c5, local Maven metadata records supported-role, unsupported-wallet, wrong-role and logout checks in AuthEndpointsTest/RoleEnforcementTest. The 62/62 reported Gateway browser-shim suite and internal manual role work add live session evidence. Earlier PR #16 combined frontend aadb6d2 with gateway c9938a0. [Auth sources][auth-test] [Phase 5 suites][browser-run]

**Variant coverage and gaps.** Ordinary role binding and logout have attributable component observations. A complete account-change and chain-change pair, stale or abandoned verification and a protected-call control remain due under IR-05.

**Admission condition.** Admit component and ordinary live observations for their actual session controls once the tested roles and revision are tied to the candidate.

**Targeted execution.** Hold a verification response during separate wallet account and chain changes, observe client and server invalidation and then demonstrate normal recovery.

**Candidate verdict** Pending · **Reviewer and disposition** Pending.

### TC-AUTH-002 — Reject invalid, expired, replayed and mismatched challenges

**Primary package** [CC-07][package-cc-07] · **Lead** Bahattin Baran Serin · **Support** Elif Naz Akdora · **Prescribed level** API · **Roster** Historical evidence verified.

**Requirements** FR-01, FR-02, NFR-02, NFR-03 · **Objectives** O3. [Approved case and variant oracles][case-tc-auth-002]

> **Approved expected outcomes.** The control authenticates once. Each rejection variant leaves no usable authenticated session and exposes no protected fields.

**Existing evidence and observed result.** The fc930c5 AuthEndpointsTest and ExpiredChallengeEndpointTest metadata records A01-A08 and multiple domain/chain controls in the controlled HTTP lane. The reported Gateway suite adds live role and selected nonce/invalid input controls. Earlier gateway execution at d29d2c7 retains its own HTTP evidence. [Auth HTTP][auth-test] [Expired challenge][expiry-test]

**Variant coverage and gaps.** A01 valid, A02 altered signature, A03 expiry, A04 nonce replay, A05 domain, A06 chain, A07 signer, and A08 session binding have component coverage. The full required candidate API exercise is due.

**Admission condition.** Keep executed component assertions at that level and retain the actual candidate role, challenge clock and response attributes.

**Targeted execution.** **Mandatory candidate retest.** Run A01-A08 at API level, recording session or token absence, no protected fields and the allowed control.

**Candidate verdict** Pending · **Reviewer and disposition** Pending.

### TC-IMP-001 — Import and map the full O1 valid dataset

**Primary package** [CC-05][package-cc-05] · **Lead** Ayset Mammadova · **Support** Bahattin Baran Serin · **Prescribed level** Integration and acceptance · **Roster** Partially verified.

**Requirements** FR-03, FR-04, FR-05, NFR-09, NFR-20 · **Objectives** O1. [Approved case and variant oracles][case-tc-imp-001]

> **Approved expected outcomes.** Exactly 50 listed profiles and all 1,000 valid resources are accepted and mapped. Each accepted resource has the expected owner, traceable source and version provenance, an opaque version IRI and a conforming graph. Each relative reference resolves to the expected Patient. All populated mapped Observation quantities use `xsd:decimal`.

**Existing evidence and observed result.** The fc930c5 integrated storage artifact records 50/50 bundles and 1,000/1,000 accepted, stored, registered and input-equal readbacks, 250 per clinical type. Phase 5 Java validator/test metadata also records all 50 validation bundles and sampled source/subject assertions. The b24a5a9 run is separate. [Storage artifact results][backend-run] [Packaged storage counters][packed-storage] [Importer tests][importer-tests] [O1 ledger][o1-ledger]

**Variant coverage and gaps.** Live counts and stored FHIR equality cover accepted resources and registration. A complete Java source-to-RDF identifier, subject, SHACL field and decimal/version ledger remains missing.

**Admission condition.** Attach the verified bulk artifact to the provenance scope it measures and retain Java component observations separately.

**Targeted execution.** Use the CC-05 corpus shared with CC-06 to prove the complete expected/actual Java RDF/version/owner correspondence and SHACL Decimal coverage.

**Candidate verdict** Pending · **Reviewer and disposition** Pending.

### TC-IMP-002 — Reject all 20 malformed FHIR inputs before storage registration

**Primary package** [CC-05][package-cc-05] · **Lead** Ayset Mammadova · **Support** Bahattin Baran Serin · **Prescribed level** Component and integration · **Roster** Partially verified.

**Requirements** FR-03, FR-04, NFR-09 · **Objectives** O1. [Approved case and variant oracles][case-tc-imp-002]

> **Approved expected outcomes.** Each file is rejected with the exact manifest rule and field. Rejected input triggers no pin or registration. Python results apply to component verification only.

**Existing evidence and observed result.** At fc930c5 FhirImportValidatorTest retained 20 passing parameterised invocations checking exact rule/field pairs. The importer component loop found no fake pins, manifest inserts or Patient binding. The reported live Gateway suite has the N01 field/rule rejection and unchanged API-visible version count. Issue #8 recorded the independent Python oracle. [Validator][validator-tests] [Importer][importer-tests] [N01-N20 ledger][o1-ledger]

**Variant coverage and gaps.** N01-N20 exact matches at Java component level. Live N01 is one reported variant. The authenticated full rule/field and each live pin/manifest/registry before-after observation remain due.

**Admission condition.** Reuse Python as reference, Java as executed component and N01 only at its observed UI/API scope.

**Targeted execution.** Run all N01-N20 through authenticated candidate HTTP with before/after inventory and version/registration evidence per row, including the N07 prescription-only rejection.

**Candidate verdict** Pending · **Reviewer and disposition** Pending.

### TC-IMP-003 — Enforce import ownership and RDF-engine SHACL validation

**Primary package** [CC-05][package-cc-05] · **Lead** Ayset Mammadova · **Support** Bahattin Baran Serin · **Prescribed level** API and integration · **Roster** Partially verified.

**Requirements** FR-01, FR-03, FR-04, FR-05, NFR-02, NFR-09 · **Objectives** O1. [Approved case and variant oracles][case-tc-imp-003]

> **Approved expected outcomes.** Foreign-owner import is denied. The control conforms. The missing subject reports a `VersionShape` violation on `cc:subject`. The changed datatype reports a datatype violation on `cc:valueQuantity`. Both variants are rejected before encryption, manifest insertion, pinning or registration. Capture the actual engine decisions independently of the Python reference.

**Existing evidence and observed result.** The fc930c5 first-party Java importer test checks wrong ownership and an actual Jena missing-subject shape rejection before component storage. Mapper tests check positive decimal values. Phase 5 Gateway browser-shim output reports another Patient's bundle refused. [Importer tests][importer-tests] [Gateway runner][gateway-runner]

**Variant coverage and gaps.** Conforming component result, foreign-owner refusal and missing-subject shape tested at their stated levels. The mutated cc:valueQuantity negative and complete encryption, manifest, pin and registration observations are still due.

**Admission condition.** Admit named Jena engine and live ownership observations separately. The Python oracle documents expected input behavior.

**Targeted execution.** Exercise both controlled Jena mutations, conforming control and the authenticated foreign-owner case with the prescribed site-specific no-write/decryption observations.

**Candidate verdict** Pending · **Reviewer and disposition** Pending.

### TC-STO-001 — Complete 1,000 encrypted round trips with digest-before-decryption

**Primary package** [CC-06][package-cc-06] · **Lead** Bahattin Baran Serin · **Support** Hasan Samet Yurtbilir · **Prescribed level** Integration and acceptance · **Roster** Historical evidence verified.

**Requirements** FR-06, FR-07, FR-08, FR-09, NFR-01, NFR-04, NFR-05, NFR-06, NFR-10 · **Objectives** O2. [Approved case and variant oracles][case-tc-sto-001]

> **Approved expected outcomes.** All 1,000 covered versions round-trip. For every version, the SHA-256 digest of the exact retrieved encrypted envelope matches both the manifest digest and the confirmed registry digest, and the registered owner matches the manifest owner. All three checks pass before record-key unwrap and authenticated payload decryption. AES-256-GCM uses a fresh key and nonce per version. Ciphertext remains on private IPFS and the CID is retained in the protected off-chain manifest. Complete TC-STO-002 and TC-SEC-001 for the remaining O2 evidence.

**Existing evidence and observed result.** The fc930c5 storage and repeat-pair artifacts record 1,000 versions, 1,000 owner matches, manifest/registry SHA-256 comparisons before unwrap, authenticated payload equality, dual private pins and 1,000 distinct key/nonce/version and envelope values. The b24a5a9 run independently reported the same target counts at its pin. [Phase 5 storage][backend-run] [Historical storage][historical-storage] [Packaged storage counters][packed-storage] [Packaged repeat pair][packed-repeat]

**Variant coverage and gaps.** All specified valid-version observations were recorded in the isolated real HTTP, Kubo and Anvil lane. Six repeat-pair comparisons are supplemental, separate from manual V1/V2 correction.

**Admission condition.** Retain measurements and ordered observations at the verified pin and level. Candidate retest remains required by the execution plan.

**Targeted execution.** **Mandatory candidate retest.** Run the 1,000-version live storage and repeat-pair case with the pinned corpus and digest-before-unwrap trace.

**Candidate verdict** Pending · **Reviewer and disposition** Pending.

### TC-STO-002 — Reject the 20 O2 tampered-envelope or wrong-key inputs

**Primary package** [CC-06][package-cc-06] · **Lead** Bahattin Baran Serin · **Support** Hasan Samet Yurtbilir · **Prescribed level** Integration and acceptance · **Roster** Historical evidence verified.

**Requirements** FR-08, FR-09, FR-26, NFR-01, NFR-04, NFR-10 · **Objectives** O2. [Approved case and variant oracles][case-tc-sto-002]

> **Approved expected outcomes.** Reject all 20 variants. A modified envelope fails before authenticated decryption. An incorrect key with the original envelope fails authenticated decryption without partial plaintext or key. No clinical response or eligible settlement is produced.

**Existing evidence and observed result.** The fc930c5 and earlier b24a5a9 fault artifacts record the 10 digest-gate and 10 AES-GCM authentication refusals in real isolated HTTP/Anvil/Kubo with selected fault injection. Phase 5 also records registry digest/owner/unavailable controls. [Phase 5 storage][backend-run] [Historical storage][historical-storage] [Packaged fault ledger][packed-faults]

**Variant coverage and gaps.** ST-X01-ST-X10 stopped before unwrap/decryption. ST-X11-ST-X20 reached authenticated decryption and failed safely. All 20 returned 409. Registry controls returned 409/409/503 before unwrap, with successful restoration and zero plaintext/key, receipt or mined-transaction effects in this lane.

**Admission condition.** Admit each fault only against the matching source version, injected fault and observation stage. Clinical faults support clinical release controls.

**Targeted execution.** **Mandatory candidate retest.** Repeat all 20 prescribed and three supplemental controls with both restore and no-release observations.

**Candidate verdict** Pending · **Reviewer and disposition** Pending.

### TC-STO-003 — Restrict manifest and key-service access

**Primary package** [CC-06][package-cc-06] · **Lead** Bahattin Baran Serin · **Support** Hasan Samet Yurtbilir · **Prescribed level** API and integration · **Roster** Partially verified.

**Requirements** FR-07, FR-09, FR-26, NFR-02, NFR-04, NFR-05, NFR-06 · **Objectives** O2. [Approved case and variant oracles][case-tc-sto-003]

> **Approved expected outcomes.** Authorised access releases only the permitted projection. The unauthorised caller cannot obtain a CID, key or manifest, or trigger decryption. Key unwrap failure differs from a valid empty result and releases no clinical content.

**Existing evidence and observed result.** At fc930c5 the integrated privacy artifact scanned protected request responses and the backend surfaces. Controlled guard/key-service tests and the explicit wrong-key storage faults are separate observations. [Privacy artifact][performance-privacy] [Key service tests][key-tests]

**Variant coverage and gaps.** Selected real refusals and absence of forbidden markers in inspected responses are observed. A role-limited manifest and key-service path, F03 failed unwrap with distinct unavailable and valid-empty response remains due.

**Admission condition.** Keep privacy cell results within their surface/role limits and retain controlled key-service evidence with its harness.

**Targeted execution.** Record authorised projection and unauthorised direct requests, unwrap call counts, failure and empty outcomes, and absence of manifest/CID/key disclosure.

**Candidate verdict** Pending · **Reviewer and disposition** Pending.

### TC-CON-001 — Exercise treatment request, patient decision and visible grant states

**Primary package** [CC-08][package-cc-08] · **Lead** Elif Naz Akdora · **Support** Bahattin Baran Serin, Hasan Samet Yurtbilir · **Prescribed level** API and end-to-end · **Roster** Partially verified.

**Requirements** FR-10, FR-11, FR-12, FR-13, FR-14, NFR-02, NFR-11, NFR-16 · **Objectives** O3. [Approved case and variant oracles][case-tc-con-001]

> **Approved expected outcomes.** Match every row. For Pending, Refused and expired states, release attempts disclose neither clinical data nor a decryption key. For C04 verify the signed commitment uses the final immutable list.

**Existing evidence and observed result.** The fc930c5 manual Chrome/MetaMask full three-version 30-day grant confirmed at block 29. Reported live flows cover pending/held/refused/reduced/linked and expired behavior with controlled responses as indicated, and Maven access tests record controlled request transitions. [Manual clinical][manual-clinical] [Flow runner][flows] [O3 case ledger][consent-ledger]

**Variant coverage and gaps.** C01-C05 have selected request/status evidence, including separate live reduced selection and 422 for an unrequested addition. The manual full approval is separate from C04. Candidate exact states and direct pending/refused/unconfirmed/expired denials remain due.

**Admission condition.** Tie each stage to the confirmed request, selected versions and actual grant/recipient/time. Preserve shim and manual provenance.

**Targeted execution.** Retain canonical C01-C05 per-row, including role/metadata checks, held confirmation, reduced approval, link retry, denial without protected fields or keys, and the direct-call effects.

**Candidate verdict** Pending · **Reviewer and disposition** Pending.

### TC-CON-002 — Enforce the direct-access decision matrix and exact expiry

**Primary package** [CC-08][package-cc-08] · **Lead** Hasan Samet Yurtbilir · **Support** Bahattin Baran Serin · **Prescribed level** API and integration · **Roster** Partially verified.

**Requirements** FR-01, FR-11, FR-12, FR-13, FR-17, FR-20, NFR-02, NFR-07, NFR-11 · **Objectives** O3. [Approved case and variant oracles][case-tc-con-002]

> **Approved expected outcomes.** Match the per-row outcome. The gateway recomputes the commitment over the complete canonical immutable grant list before checking membership of every requested version. Every denial discloses neither clinical content nor decryption keys. Pre-decryption denials make no decrypt/key-material request; C20 permits earlier preparation but blocks release.

**Existing evidence and observed result.** At fc930c5, Java guard/HTTP metadata covers controlled C06-C23 logic and stage checks. Foundry/real Anvil cover tuple and expiry rules in their lanes. The operator confirmed revoke at block 31 and recorded authenticated 403 replay with no rows, new release or block. The integrated privacy run adds selected direct refusals. [Guard tests][guard-tests] [Controlled HTTP][query-http] [Manual revoke][manual-revoke] [C01-C27 ledger][consent-ledger]

**Variant coverage and gaps.** Retain C08 omitted and unknown grant separately. C15 initial T-1 support does not close C15a final expiry or C15b execution-block expiry. Controlled C20 discard and manual C19 replay are separate observations. The exact live transition and required key and byte observations remain due.

**Admission condition.** Record full canonical immutable-list computation and each actual test seam. The HTTP endpoint consumes the whole grant scope. Use controlled guard and release inputs for requested-version membership cases.

**Targeted execution.** Complete exact C06-C23 cases, both C15 subvariants and real C20. Capture confirmed chain times, prepared discard, final check and protected byte/key/effect counters.

**Candidate verdict** Pending · **Reviewer and disposition** Pending.

### TC-CON-003 — Verify contract caller restrictions independently of the UI

**Primary package** [CC-08][package-cc-08] · **Lead** Hasan Samet Yurtbilir · **Support** Bahattin Baran Serin · **Prescribed level** Contract · **Roster** Historical evidence verified.

**Requirements** FR-12, FR-13, FR-20, NFR-02, NFR-11 · **Objectives** O3. [Approved case and variant oracles][case-tc-con-003]

> **Approved expected outcomes.** Match the caller outcomes below. A rejected call leaves the relevant grant or release state unchanged and produces no clinical content or decryption key.

**Existing evidence and observed result.** The 03a7d89/d29d2c7 contract report attributes C24-C27 caller and revoke outcomes. The operator reported 76/76 Foundry checks at `fc930c5`. Real Anvil adapter checks separately exercise a revoked-grant release failure. [Contract report][contract-report] [ConsentManager tests][consent-tests]

**Variant coverage and gaps.** Historical non-owner revoke, unauthorised/deauthorised anchor callers and owner revoke then refused release. All require attributable candidate contract results.

**Admission condition.** Pin deployed-target ABI/code association and actual callers, reverts, relevant before/after state and event absence at contract level.

**Targeted execution.** **Mandatory candidate retest.** Execute C24-C27 at the contract boundary and record state and forbidden-release checks.

**Candidate verdict** Pending · **Reviewer and disposition** Pending.

### TC-QRY-001 — Compare all ten labelled clinical query fixtures with Jena results

**Primary package** [CC-09][package-cc-09] · **Lead** Ayset Mammadova · **Support** Bahattin Baran Serin · **Prescribed level** Integration and acceptance · **Roster** Partially verified.

**Requirements** FR-12, FR-16, FR-17, FR-18, FR-19, FR-27, NFR-07, NFR-12, NFR-16 · **Objectives** O4. [Approved case and variant oracles][case-tc-qry-001]

> **Approved expected outcomes.** Match all ten rows in source order without another patient's data or an out-of-scope version. In QF01, include ongoing use and P01/ms02 ending at the window start. Exclude P01/ms03 ending one second earlier, P01/ms07 starting exactly at the window end, P01/ms01 non-antibiotic, P01/ms06 entered-in-error, P01/ms10 intended-only and P02/ms01. Exclude prescription-only input under TC-IMP-002 (N07.json), which cannot establish use. Confirm QF02's explicit scope and distinguish QF03, QF06 and QF08 from denial. Preserve open production-semantic decisions in Section 7.

**Existing evidence and observed result.** At fc930c5, Jena metadata records ten passed parameterised exact fixture tests, and QueryReleaseEndpointsTest records seven expressible HTTP cases with controlled dependencies. The manual T1 ordered result matched QF02 labels at a different date window. Integrated benchmark labels match across 60 comparable iterations. [Jena tests][jena-tests] [Controlled HTTP][query-http] [Manual clinical][manual-clinical] [O4 ledger][query-ledger]

**Variant coverage and gaps.** QF01-QF10 exact in Jena. Controlled HTTP QF01-QF03 and QF05-QF08. The 40 QF09/QF10 benchmark iterations used a non-comparable interval. QF04/QF09/QF10 exact shorter windows run at Jena, while HTTP derives a one-year start from windowEnd.

**Admission condition.** Admit ordered Jena/HTTP comparisons at their levels and preserve actual versus canonical interval. Match expected fields, patient and source/version order. Link N07 separately.

**Targeted execution.** Run the seven expressible authorised exact candidate HTTP fixtures, retain exact shorter-window controlled Jena evidence and the approved production-window disposition, and attach provenance, projections and isolation.

**Candidate verdict** Pending · **Reviewer and disposition** Pending.

### TC-QRY-002 — Reject unsupported query inputs and distinguish result classes

**Primary package** [CC-09][package-cc-09] · **Lead** Ayset Mammadova · **Support** Bahattin Baran Serin, Elif Naz Akdora · **Prescribed level** API and integration · **Roster** Partially verified.

**Requirements** FR-12, FR-16, FR-17, FR-26, FR-27, NFR-02, NFR-07, NFR-16 · **Objectives** O3, O4. [Approved case and variant oracles][case-tc-qry-002]

> **Approved expected outcomes.** Invalid inputs do not execute unsupported SPARQL. Denied, unavailable and authorised empty results are distinct, with no unauthorised or partial clinical output. Leave receipt treatment for authorised empty results to the unresolved oracle.

**Existing evidence and observed result.** At fc930c5, the controlled HTTP data reports invalid-input and denied/empty/unavailable assertions, and the real isolated outage and reported flows show selected live outcomes. [Query HTTP][query-http] [Outage runner][outage-runner] [Reported flows][flows]

**Variant coverage and gaps.** Q01-Q05 unsupported template, raw/SPARQL update, federation and malformed/missing parameters have controlled evidence. Q06 denial, Q07 unavailable and Q08 authorised empty are kept distinct. Policy for the latter's receipt is pending.

**Admission condition.** Admit controlled no-template execution and separate real outcomes with actual configuration and variants.

**Targeted execution.** Retain attributable Q01-Q08 candidate results, no partial projection and Jena/side-effect counters. Record authorised empty anchoring under the agreed NO_MATCH policy.

**Candidate verdict** Pending · **Reviewer and disposition** Pending.

### TC-QRY-003 — Enforce permitted projection and close temporary datasets

**Primary package** [CC-09][package-cc-09] · **Lead** Ayset Mammadova · **Support** Bahattin Baran Serin · **Prescribed level** Integration and security · **Roster** Partially verified.

**Requirements** FR-16, FR-17, FR-19, FR-26, NFR-07, NFR-12 · **Objectives** O4. [Approved case and variant oracles][case-tc-qry-003]

> **Approved expected outcomes.** Scope, patient and projection are enforced. Each created temporary dataset is closed and discarded in every outcome. Failure yields no partial clinical result; subsequent requests cannot observe residual data.

**Existing evidence and observed result.** At fc930c5, locally corroborated QueryServiceTest covers allowed versions, patient filtering, granted projection and opened/closed datasets, including injected failure. Guard and controlled HTTP also support isolation/closure assertions. [Jena tests][jena-tests] [Controlled HTTP][query-http]

**Variant coverage and gaps.** Component success and failure cleanup and controlled scope/patient restrictions are observed. Concurrent two-patient protected gateway state and clean follow-up after failure remain missing.

**Admission condition.** Admit the executed Jena/component assertions without treating guard-only concurrency as runtime dataset observation.

**Targeted execution.** Share the TC-SEC-002 live P01/P02 scenario with controllable failure after dataset creation, no partial result and an uncontaminated adjacent request.

**Candidate verdict** Pending · **Reviewer and disposition** Pending.

### TC-AUD-001 — Anchor every clinical release before transmission and reconcile exact ciphertext digests

**Primary package** [CC-10][package-cc-10] · **Lead** Bahattin Baran Serin · **Support** Hasan Samet Yurtbilir · **Prescribed level** Integration and acceptance · **Roster** Partially verified.

**Requirements** FR-20, FR-21, FR-26, NFR-05, NFR-06, NFR-13 · **Objectives** O4. [Approved case and variant oracles][case-tc-aud-001]

> **Approved expected outcomes.** Clinical bytes begin only after a successful final check and confirmed commitment. No clinical byte is sent while confirmation is missing or rejected; no settlement follows failed release. All successful attempts in the denominator have a matching confirmed event. An anchor records an attempt and does not establish delivery, human viewing or onward sharing.

**Existing evidence and observed result.** At fc930c5, controlled HTTP confirms exact encrypted-receipt equality and ordering at the controlled first-write seam. Manual block 30 and V1/V2 plus 100/100 benchmark anchor references and reported receipt suite provide scoped live support. [Controlled HTTP][query-http] [Manual versioning][manual-version] [Benchmark][performance-privacy]

**Variant coverage and gaps.** Live arrival of actual first protected byte is unmeasured across held/rejected confirmation. Anchor references do not contain a full encrypted-bytes comparison across successful releases.

**Admission condition.** Use the same release ID, confirmed event and exact encrypted receipt bytes for each join. Keep controlled first write and real transmission independently attributable.

**Targeted execution.** Instrument actual final check, receipt confirmation and first byte, add real held/rejected/timeout controls, and reconcile every successful attempt to exact bytes and confirmed tuple.

**Candidate verdict** Pending · **Reviewer and disposition** Pending.

### TC-AUD-002 — Verify patient history, delivery uncertainty and browser receipt compatibility

**Primary package** [CC-10][package-cc-10] · **Lead** Elif Naz Akdora · **Support** Bahattin Baran Serin, Enes Malik Çolak · **Prescribed level** API, integration and end-to-end · **Roster** Partially verified.

**Requirements** FR-01, FR-20, FR-21, FR-27, NFR-02, NFR-05, NFR-06, NFR-13, NFR-16 · **Objectives** O4. [Approved case and variant oracles][case-tc-aud-002]

> **Approved expected outcomes.** Match the expected states. Contract verification uses SHA-256 of exact encrypted receipt bytes. The mock digest uses a different representation and its test results are limited to mock logic. Browser input and representation of post-anchor outcome require agreement before integrated compatibility can pass.

**Existing evidence and observed result.** At fc930c5 the reported receipts suite returned 58/58, with executable component H01-H08 observations in ReceiptsEndpointTest. Manual T1 showed one Verified entry. The V1/V2 manual checks reported exact receipt bytes. Reported anchor 8/8 lacks process-exit capture. Earlier M1/M9 are separate pins. [Receipts tests][receipt-tests] [Receipt runner][receipt-runner] [Manual history][manual-clinical]

**Variant coverage and gaps.** Retain H01 valid, H02 altered, H03 missing, H04 no anchor, H05 chain unavailable, H06 other role, H07 interruption and H08 legacy mismatch. Browser H07 reset while anchor was pending. Component interruption and actual post-start behavior are different observations.

**Admission condition.** Attribute each receipt variant to component, real or controlled UI and its runtime state. Match exact-byte digest and owner role, and preserve the transport observation separately.

**Targeted execution.** Close H01-H08 on the candidate at prescribed levels, including actual interruption after the first protected byte with retained Verified commitment and delivery-unconfirmed display.

**Candidate verdict** Pending · **Reviewer and disposition** Pending.

### TC-RES-001 — Evaluate the ten-case O5 settlement suite

**Primary package** [CC-12][package-cc-12] · **Lead** Hasan Samet Yurtbilir · **Support** Bahattin Baran Serin, Enes Malik Çolak · **Prescribed level** Contract, integration and acceptance · **Roster** Partially verified.

**Requirements** FR-11, FR-12, FR-20, FR-22, FR-23, FR-24, FR-25, FR-26, FR-27, NFR-02, NFR-07, NFR-13, NFR-14, NFR-20 · **Objectives** O5. [Approved case and variant oracles][case-tc-res-001]

> **Approved expected outcomes.** All ten outcomes must match. Only eligible authorised releases may earn an exactly-once payment. Denied, unfunded and ineligible requests transfer nothing to the Patient. Contract-only guards are supporting evidence. Integrated O5 requires the real gateway evidence where the scenario exercises export or attestation.

**Existing evidence and observed result.** The fc930c5 manual blocks 32-35 show funding, separate approval, anchor and one 10-credit settlement, with duplicate export 403 and no new payment. Phase 5 Research HTTP/Anvil and reported flows add separate controls. Earlier 03a7d89/d29d2c7 contract tests used a 150-credit nominal fixture and the flow uses 50. [Manual Research][manual-research] [Research HTTP][research-tests] [R01-R10 ledger][settlement-ledger]

**Variant coverage and gaps.** The nominal R01 fee of 10 was observed. Preserve R02, R03, R05-R08 and R10 at their recorded contract, controlled or live levels. Canonical R04a (exact funded-request expiry), R04b (exact Research-grant expiry), R09a (retry of the original request/release pair) and R09b (reuse of the release ID with a different funded request) are Pending. Keep their existing contract and controlled observations at their recorded levels. The manual 403 is evidence of duplicate-export refusal at the gateway.

**Admission condition.** Record each case's actual fee, approved scope, execution level, eligibility/revert, event and balance joins. Credit and duplicate absence require the prescribed observation for that row.

**Targeted execution.** Complete missing canonical R01-R10 observations, both R04 and R09 subvariant sets, exact confirmed expiries and settlement retries, and the agreed recovery boundary.

**Candidate verdict** Pending · **Reviewer and disposition** Pending.

### TC-RES-002 — Enforce separate consent and the approved research projection

**Primary package** [CC-12][package-cc-12] · **Lead** Hasan Samet Yurtbilir · **Support** Bahattin Baran Serin, Elif Naz Akdora · **Prescribed level** API and end-to-end · **Roster** Partially verified.

**Requirements** FR-11, FR-12, FR-22, FR-23, FR-24, NFR-02, NFR-07, NFR-14, NFR-16, NFR-20 · **Objectives** O5. [Approved case and variant oracles][case-tc-res-002]

> **Approved expected outcomes.** Match the row outcomes. Only a separate confirmed Research grant for the reviewed purpose, versions, and permitted fields can authorise export. Direct identifiers never enter that export and terms mismatches cannot produce a payment.

**Existing evidence and observed result.** At fc930c5 the manual Research workflow used one Nitrofurantoin version and two approved clinical fields. Controlled Research HTTP executes planted-marker projection and changed-terms/ownership/no-decision controls. The live privacy artifact uses a separate ten-record marker scenario and flows report a Treatment-only export denial. [Manual Research][manual-research] [Privacy artifact][performance-privacy] [Research tests][research-tests]

**Variant coverage and gaps.** P01 authorised projection, P02 changed purpose, P03 additional field, P04 other Patient and P05 no decision have differently scoped supporting evidence. Manual run gives the displayed output rather than a retained raw marked payload. Actual funded refusal/refund is separate.

**Admission condition.** Admit scope and terms results only for the approved Patient, fields and version at their respective levels. Keep manual display, controlled raw payload and real marker scan distinct.

**Targeted execution.** Capture production-path canonical P01 raw projection plus applicable altered terms, cross-patient and missing approval/refusal controls, with zero ineligible payment or release.

**Candidate verdict** Pending · **Reviewer and disposition** Pending.

### TC-VER-001 — Create a correction with a new commitment and unchanged original grant scope

**Primary package** [CC-06][package-cc-06] · **Lead** Bahattin Baran Serin · **Support** Hasan Samet Yurtbilir, Ayset Mammadova, Elif Naz Akdora · **Prescribed level** Integration and acceptance · **Roster** Partially verified.

**Requirements** FR-05, FR-06, FR-07, FR-08, FR-09, FR-11, FR-12, FR-15, NFR-01, NFR-05, NFR-07, NFR-10 · **Objectives** O2, O3. [Approved case and variant oracles][case-tc-ver-001]

> **Approved expected outcomes.** V2 has a new opaque ID, fresh key and nonce, distinct digest and encrypted-object reference. Its predecessor links to V1 and V1's commitment remains intact. The old grant denies V2. The matching new grant allows it when remaining release conditions hold. Separate retirement behaviour remains open.

**Existing evidence and observed result.** At fc930c5 operator-reported blocks 36-40 and 13/13 read-only assertions confirm distinct IDs/digests, links, owners, unchanged V1 and grants, and exact encrypted receipt commitments. Storage correction components and the hash-verified repeat-input pair separately exercise freshness. [Manual version record][manual-version] [Correction tests][correction-tests] [Storage suite][backend-run]

**Variant coverage and gaps.** Manual whole-grant outputs were V1 under V1 and V2 under a separately approved V2 grant. Manual same-pair DEK, nonce and object-reference freshness and explicit V2 membership denial under V1 are unmeasured.

**Admission condition.** Attach integrity, owner and scope to the same correction pair. Keep repeat-import freshness as supporting and whole-grant results separate from membership refusal.

**Targeted execution.** Measure same-pair fresh material and verify unchanged predecessor and explicit old-grant denial at the supported guard/release boundary. Demonstrate eligible V2 under the new scope.

**Candidate verdict** Pending · **Reviewer and disposition** Pending.

### TC-ERR-001 — Fail closed before transmission on storage, integrity and chain failures

**Primary package** [CC-10][package-cc-10] · **Lead** Bahattin Baran Serin · **Support** Ayset Mammadova, Hasan Samet Yurtbilir, Elif Naz Akdora · **Prescribed level** Integration and end-to-end · **Roster** Partially verified.

**Requirements** FR-09, FR-17, FR-20, FR-26, FR-27, NFR-04, NFR-07, NFR-13, NFR-16 · **Objectives** O2, O4, O5. [Approved case and variant oracles][case-tc-err-001]

> **Approved expected outcomes.** All rows fail closed before any clinical transmission, with no partial plaintext or decryption key disclosed and no settlement. Close and discard any created dataset. Keep integrity failure, unavailable, authorised empty and denial distinct.

**Existing evidence and observed result.** Phase 5 fc930c5 reported real two-node outage and safe recovery, and verified 20+3 live storage/registry faults. Controlled HTTP adds F01/F02 missing/unavailable, F04, F06, F07 and F08. Receipt runner reports anchor refusal. [Fault artifacts][backend-run] [Outage runner][outage-runner] [Query HTTP][query-http]

**Variant coverage and gaps.** F01-F08 retain their catalogue definitions. Live F02/outage and F04/F05 integrity support distinct stages. F03 failed unwrap and live F08 held timeout require qualifying traces. The F07 403/503 decision remains open.

**Admission condition.** Correlate status, failure stage, zero key/protected byte/payment and cleanup. Wrong-key AES-GCM failure and unwrap-service failure are different controls.

**Targeted execution.** Run the missing F03 and F06-F08 as applicable at the real boundary, attach F01/F02 plus existing matching F04/F05, instrument first byte and denied/integrity/empty distinctions.

**Candidate verdict** Pending · **Reviewer and disposition** Pending.

### TC-ERR-002 — Reconcile safe retries against existing release and settlement state

**Primary package** [CC-10][package-cc-10] · **Lead** Bahattin Baran Serin · **Support** Hasan Samet Yurtbilir · **Prescribed level** Integration and acceptance · **Roster** Partially verified.

**Requirements** FR-12, FR-20, FR-25, FR-26, FR-27, NFR-02, NFR-13, NFR-14, NFR-16 · **Objectives** O4, O5. [Approved case and variant oracles][case-tc-err-002]

> **Approved expected outcomes.** Recoverable requests recheck eligibility before any release. The revoked retry remains denied. No clinical response can bypass final consent and confirmed anchoring. An already confirmed anchor or payment is reconciled. Any retry must avoid duplicate payment. Exact resend, evidence and transaction-recovery rules remain subject to Section 7.

**Existing evidence and observed result.** The fc930c5 manual duplicate export yielded 403 without added blocks/releases/payments. The reported live outage retries a healthy query successfully. Controlled Research HTTP tests cover idempotent same-pair settlement and uncertain or failed settlement reconciliation. The manual Clinical replay separately returned 403 after confirmed revocation. [Manual Research][manual-research] [Research HTTP][research-tests] [Outage runner][outage-runner] [Manual revocation][manual-revoke]

**Variant coverage and gaps.** Nominal recovery and duplicate protection are observed at separate levels. Pending/unknown versus already confirmed anchor on the same operation, stale eligibility and stable retry identity are unresolved.

**Admission condition.** Link original operation, prior confirmed state and new attempt, and retain balances and consent immediately before the retry.

**Targeted execution.** After the identity/recovery oracle is agreed, observe eligible and revoked retries and reconcile the existing receipt/settlement with zero duplicate payments.

**Candidate verdict** Pending · **Reviewer and disposition** Pending.

### TC-ERR-003 — Record interrupted transmission and evaluate only agreed settlement oracles

**Primary package** [CC-10][package-cc-10] · **Lead** Bahattin Baran Serin · **Support** Hasan Samet Yurtbilir, Elif Naz Akdora · **Prescribed level** Integration and end-to-end · **Roster** Blocked.

**Requirements** FR-20, FR-21, FR-24, FR-25, FR-26, FR-27, NFR-07, NFR-13, NFR-14, NFR-16 · **Objectives** O4, O5. [Approved case and variant oracles][case-tc-err-003]

> **Approved expected outcomes.** After transmission starts, retain the release attempt as delivery unconfirmed. Some bytes may have reached the recipient. A failed pre-transmission control delivers no clinical content or payment. An anchor alone neither proves delivery nor justifies settlement. Duplicate settlement is forbidden. The interrupted-export settlement eligibility, timing and recovery oracle remains unresolved.

**Existing evidence and observed result.** At fc930c5 the component transmitter exercises a broken write with withheld Research settlement. Reported live receipt H07 reset while anchoring was pending, later showing delivery-unconfirmed history and unchanged commitment. [Research HTTP][research-tests] [Receipt runner][receipt-runner] [Open oracles][decisions]

**Variant coverage and gaps.** Pre-write/pending-anchor reset and controlled post-start are separate observations. Actual live post-first-protected-byte interruption and canonical interrupted Research eligibility/recovery remain open.

**Admission condition.** Preserve transport observation boundary and expected state for each lane. An anchor is evidence of a release attempt.

**Targeted execution.** After oracle and observation approval, run real pre-send and post-start Clinical/Research variants, recording first byte, history, event and credit/no-duplicate recovery.

**Candidate verdict** Pending · **Reviewer and disposition** Pending.

### TC-SEC-001 — Inspect chain, responses, logs and stored data for forbidden disclosure

**Primary package** [CC-11][package-cc-11] · **Lead** Bahattin Baran Serin · **Support** Hasan Samet Yurtbilir, Ayset Mammadova, Elif Naz Akdora · **Prescribed level** Integration and security · **Roster** Partially verified.

**Requirements** FR-06, FR-07, FR-08, FR-17, FR-21, FR-23, NFR-04, NFR-05, NFR-06, NFR-07 · **Objectives** O2, O3, O4, O5. [Approved case and variant oracles][case-tc-sec-001]

> **Approved expected outcomes.** Chain data and routine logs contain none of the prohibited clinical text, plaintext patient IDs, encryption or wallet private keys, or raw CIDs. Private IPFS contains ciphertext. API and browser responses contain only specifically authorised clinical fields. They expose no keys, protected CIDs or unauthorised identity or clinical data. Research projection excludes direct identifiers.

**Existing evidence and observed result.** The fc930c5 privacy artifact reports 10 marker classes, eight backend/chain/storage/API surfaces and zero forbidden results in 78 inspected cells. Two protected database field exclusions and positive controls are recorded. The b24a5a9 backend scan is separate. [Privacy artifact][performance-privacy] [Packaged marker matrix][packed-privacy] [Historical privacy][historical-privacy]

**Variant coverage and gaps.** Live backend inspection covers its actual marker/role set. Browser rendering and persistence, exact manual one-version raw projection and full concurrent isolation remain due.

**Admission condition.** Admit measured zero only within the stated scanned cells, surfaces and tested population. Preserve positive controls and the two exclusions.

**Targeted execution.** Collect candidate browser/network/persistence marker evidence, reuse matching backend scan cells after review and link the exact raw Research and concurrent isolation checks.

**Candidate verdict** Pending · **Reviewer and disposition** Pending.

### TC-SEC-002 — Deny direct gateway bypass and isolate concurrent patient scopes

**Primary package** [CC-11][package-cc-11] · **Lead** Bahattin Baran Serin · **Support** Ayset Mammadova, Hasan Samet Yurtbilir · **Prescribed level** API and integration · **Roster** Partially verified.

**Requirements** FR-01, FR-12, FR-16, FR-17, FR-21, FR-23, FR-26, NFR-02, NFR-04, NFR-07, NFR-11 · **Objectives** O3, O4, O5. [Approved case and variant oracles][case-tc-sec-002]

> **Approved expected outcomes.** Each valid query sees its own permitted versions and fields. Unauthorised direct requests to query, history or export are denied independently of UI state and cannot obtain clinical data, keys or protected receipt data. No other patient's markers appear in results or transient scopes.

**Existing evidence and observed result.** At fc930c5 executed guard/request/receipt component controls and selected real privacy/flow denials support role/Patient boundaries. Guard concurrency concerns decision-level scope. The retained privacy artifacts record selected direct real response checks. [Guard tests][guard-tests] [Receipts tests][receipt-tests] [Privacy artifact][performance-privacy]

**Variant coverage and gaps.** Copied identifiers, wrong actor, wrong patient and no-session controls have different evidence levels. Full simultaneous P01/P02 real query, history/export rules and transient dataset isolation remain due.

**Admission condition.** Tie each direct refusal to role/patient/grant and absence of clinical fields, key or private receipt. Keep component guard isolation scoped.

**Targeted execution.** Run concurrent planted-marker controls with TC-QRY-003, plus unauthorised query/history/export reproduction and cleanup records.

**Candidate verdict** Pending · **Reviewer and disposition** Pending.

### TC-PERF-001 — Measure O4 nearest-rank p95 on the integrated release path

**Primary package** [CC-09][package-cc-09] · **Lead** Ayset Mammadova · **Support** Bahattin Baran Serin, Enes Malik Çolak · **Prescribed level** Integrated API performance · **Roster** Historical evidence verified.

**Requirements** FR-16, FR-17, FR-20, NFR-08, NFR-13 · **Objectives** O4. [Approved case and variant oracles][case-tc-perf-001]

> **Approved expected outcomes.** A valid run completes 100 authorised integrated requests and has nearest-rank p95 ≤ 3 seconds, excluding import. Link raw timings, outcomes, computation and environment. An incomplete run cannot establish the approved threshold.

**Existing evidence and observed result.** The fc930c5 CSV/summary has 100/100 complete HTTP 200 and distinct release/transaction anchor references, rank-95 503.4992 ms. The b24a5a9 separate result is 439.0751 ms. Phase 5 used loopback concurrency one, Anvil automine, 250 ms receipt polling, Java monotonic full-body timing and five excluded warm-ups. [Phase 5 performance][performance-privacy] [Historical performance][historical-performance] [Packaged ordered timings][packed-perf]

**Variant coverage and gaps.** Measured approved latency subtarget. 60 sorted-label matches and 40 window non-comparable rows delimit accuracy support. Anchor references alone do not verify exact receipt bytes.

**Admission condition.** Pin workload, windows/disposition, environment and all 100 outcomes. Retain actual times without dropping failures.

**Targeted execution.** **Mandatory candidate retest.** Use the ordered 100 authorised local requests and nearest-rank p95 with 3,000 ms bound, recording complete timing and anchor evidence excluding import/warm-up.

**Candidate verdict** Pending · **Reviewer and disposition** Pending.

### TC-UI-001 — Walk through patient consent and history on smartphone and laptop

**Primary package** [CC-14][package-cc-14] · **Lead** Elif Naz Akdora · **Support** Enes Malik Çolak, Bahattin Baran Serin · **Prescribed level** End-to-end and stakeholder validation · **Roster** Blocked.

**Requirements** FR-10, FR-11, FR-13, FR-14, FR-21, FR-22, FR-23, NFR-15, NFR-16 · **Objectives** O3, O4, O5. [Approved case and variant oracles][case-tc-ui-001]

> **Approved expected outcomes.** Required controls and terms are readable and operable on both form factors. A patient can distinguish the separate consent purposes, statuses and receipt meaning. The interface explains that revocation blocks future releases and does not recall previously downloaded copies. A verified anchor does not prove viewing or onward sharing.

**Existing evidence and observed result.** The fc930c5 internal Chrome/MetaMask workflow and reported synthetic and live browser suites cover selected request/revoke/history, responsive and accessibility checks. Historical Elif M1/M9 retain their own pins. [Browser results][browser-run] [Manual history][manual-history] [Stakeholder protocol][stakeholders]

**Variant coverage and gaps.** Technical evidence supports visible Consent and Activity screens and wording. Actual representative Patient tasks on smartphone and laptop and observed interpretation of purposes, receipt and revoke remain due.

**Admission condition.** Keep internal operator, automated and real participant levels distinct. Candidate context, role/device and actual feedback are required for stakeholder evidence.

**Targeted execution.** Conduct consented Patient sessions on both prescribed devices once the candidate flows and usability prerequisites qualify.

**Candidate verdict** Pending · **Reviewer and disposition** Pending.

### TC-UI-002 — Distinguish integrated clinician and researcher outcomes on desktop

**Primary package** [CC-14][package-cc-14] · **Lead** Elif Naz Akdora · **Support** Bahattin Baran Serin, Enes Malik Çolak · **Prescribed level** End-to-end and stakeholder validation · **Roster** Blocked.

**Requirements** FR-14, FR-16, FR-19, FR-22, FR-23, FR-25, FR-26, FR-27, NFR-15, NFR-16 · **Objectives** O3, O4, O5. [Approved case and variant oracles][case-tc-ui-002]

> **Approved expected outcomes.** Every applicable state is distinct and usable. Each role sees only the permitted workflow and data, and the screen reflects the real outcome. Mock or placeholder screens do not establish this integrated result.

**Existing evidence and observed result.** The fc930c5 reported flows/outage/receipt/field suites and manual Research run support several presentation states. Block 35 showed Paid in export but a stale Approved row/export action/history until refresh, with full history recovery unreported. [Flows][flows] [Phase 5 findings][findings] [Story assessment][stories]

**Variant coverage and gaps.** U01-U05 have selected nominal/empty/denied/unavailable/integrity evidence at technical levels. U06 has one payment plus observed synchronization defect. U07 live post-start uncertainty is open.

**Admission condition.** Require actual representative desktop sessions with reproduced real outcomes, separate from automated browser and internal manual evidence. Keep U06 defect and retest scoped to UI.

**Targeted execution.** Reconcile CC-13 dashboard behavior and conduct Clinician and Researcher desktop tasks, with U07 only when the actual post-start event can be observed.

**Candidate verdict** Pending · **Reviewer and disposition** Pending.

### TC-REP-001 — Review the release scope, named ownership and acceptance records

**Primary package** [CC-01][package-cc-01] · **Lead** Enes Malik Çolak · **Support** Elif Naz Akdora, module leads · **Prescribed level** Acceptance review · **Roster** Additional execution required.

**Requirements** NFR-17, NFR-18, NFR-20 · **Objectives** O6. [Approved case and variant oracles][case-tc-rep-001]

> **Approved expected outcomes.** All merged features trace to A1–A5 and E1–E6. Versioned artefacts and named ownership exist. Required peer review, screen checks and accepted results have attributable evidence before closure. No real records, public-chain deployment, real-money features or excluded integrations are required.

**Existing evidence and observed result.** The nomination packet at documentation ec78a11 inventories be1d038, source/dependency/fixture pins, 20 feature/tooling entries and exclusions and CC-01 retained hashes. Earlier Mode A and fc930c5 runtime records retain their own scope. [CC-01][nomination] [Portable][portable] [RTM scope][rtm]

**Variant coverage and gaps.** Static inventory, ownership and test/evidence provenance are available. Candidate nomination, environment and evidence admission, attributable usable-screen evidence and named peer review remain pending.

**Admission condition.** Verify the effective build/deployment and each scope/ownership/review disposition for the nominated release. Preparation remains a separate record.

**Targeted execution.** Obtain team decision, actual candidate admission, feature disposition and human review of TC-REP-001.

**Candidate verdict** Pending · **Reviewer and disposition** Pending.

### TC-REP-002 — Reproduce the integrated synthetic demonstration as a second team member

**Primary package** [CC-15][package-cc-15] · **Lead** Named second member, pending · **Support** Enes Malik Çolak, Elif Naz Akdora · **Prescribed level** Acceptance and end-to-end · **Roster** Additional execution required.

**Requirements** NFR-17, NFR-18, NFR-19, NFR-20 · **Objectives** O6. [Approved case and variant oracles][case-tc-rep-002]

> **Approved expected outcomes.** The second member independently reproduces setup and the expected synthetic demonstration, traces the work to approved scope and distinguishes blocked or failed steps from completed runs.

**Existing evidence and observed result.** Historical Issue #8/7 December portable work, Phase 4 be78646 setup and Phase 5 fc930c5 internal runs provide setup and technical walkthrough references. [Portable provenance][issue8] [Phase 4 smoke][smoke] [Independent replay][replay]

**Variant coverage and gaps.** Setup notes, nominal workflows and selected refusals are documented. No named second member's clean integrated Mode C run is recorded.

**Admission condition.** Independent member distinct from the primary operator must identify candidate, dependencies, fixtures, commands and expected/observed behavior.

**Targeted execution.** Run a clean independent Mode C replay across import/readback, consent/query/receipt, correction, funded Research and representative failures, retaining named review.

**Candidate verdict** Pending · **Reviewer and disposition** Pending.

## 7. Quantitative objective measurements

| Objective | Retained observation and scope | Formal decision |
| --- | --- | --- |
| O1 | **50/50** synthetic bundles, **1,000/1,000** accepted and registered clinical versions, **250** per type. **20/20** exact Java component rule/field negatives, with a reported live N01 outcome. Full Java RDF/source/version correspondence and authenticated live N01–N20 no-write ledger remain incomplete. | **Open** |
| O2 | **1,000/1,000** verified encrypted round trips, owner and digest checks before unwrap, fresh keys/nonces and dual pins. **20/20** prescribed faults and **3/3** registry controls. For the inspected privacy surfaces, **10** marker classes across **eight** surfaces yielded **zero** forbidden matches in **78** measured cells, with **two** protected database exclusions. The observations meet the numerical O2 target within scope. | **Open** |
| O3 | **27** approved C-series matrix rows under **three** TC-CON parents. C08 has both alternatives and C15 has two retained subvariants. The evidence spans the guard, HTTP, Foundry, Anvil and selected live UI/API controls. Exact confirmed timing for C15a/C15b/C20 and complete no-key/no-output logs remain due. The 27-row matrix is neither a passing count nor the parent acceptance roster. | **Open** |
| O4 | **10/10** exact Jena fixture results and **7/7** exact controlled HTTP results. **100/100** completed and anchored benchmark requests. **60** matched by comparable sorted labels and **40** did not have comparable canonical windows. The ranked 95th sample was **503.4992 ms**, below **3,000 ms**. Complete exact live fixtures/isolation, encrypted-receipt joins and applicable byte-order observations are pending. | **Open** |
| O5 | Manual nominal **10** valueless credits from a starting researcher balance of **1,000**, exactly **one** settlement at block **35**, final **990** researcher / **10** Patient / **0** escrow. Duplicate export returned **403**, with **zero** incremental payment. Complete canonical R01–R10 with both subvariant sets and agreed interrupted Research eligibility remain due. | **Open** |
| O6 | CC-01 records **20** traced feature/tooling entries across **five** areas, **six** epics, **seven** modules, **12** stories and **seven** reviewed exclusions within the inspected scope. Portable observations and verified evidence hashes are available. Candidate environment admission, signed scope evidence, human review and an independent clean Mode C replay are pending. | **Open** |

[O1–O6 evaluation][objectives] · [Performance and privacy measurements][performance-privacy] · [Manual Research settlement][manual-research] · [Proposed scope inventory][nomination]

## 8. Failures, retests and unresolved limitations

| Finding or discrepancy | Retained observation and what remains |
| --- | --- |
| Phase 4 setup and diagnostics | Windows execution policy blocked initial script invocation. A blank KEK setting caused the first import to fail, followed by a configured successful retest. Initial IPFS diagnostic HTTP 500 was preserved. Phase 5 reported restart and readback, and identified an extra directory DAG pin of unresolved origin. CC-02 must capture persisted KEK reuse without a process override, actual candidate build/deployment/ABI attribution and effective isolated setup. |
| Portable A4/A5 | A4 was partial because Windows WinError 1314 blocked actual symbolic-link creation. A5 initially failed with exit **1** at `8434468` on a stale heading and later passed with exit **0** after the documentation correction at `fc930c5`. The corrected counts are 47 requirements, 29 cases, 221 bidirectional links and 685 relationships. A6's seven published file comparisons were corroborated. Keep the earlier Issue #8 and 7 December runs separate. |
| Historical and Phase 5 frontend limits | Earlier 262/262 versus 245/262, 101/116 versus 116/116, cold-start failure and subsequent warmed rerun, and the earlier 49/58 receipt runs and retests retain their historical context. Phase 5 reported 8/8 anchor assertions without reliable process exit capture. Suite source identifies assertions while absent transcripts limit attribution. |
| IR-01 · Protected release path | Nominal Clinical and Research releases were observed. C15a final expiry, C15b expiry at anchor execution, C20 prepared-response discard, real held/rejected anchor timing and real first protected byte are still due. H07 reset the socket while the anchor was pending. Actual interruption after protected transmission starts remains pending. |
| IR-02 · Scope registration and grant linking | Nominal three-version manual grant and separate automated reduced/held/link-retry support exist. Complete exact reduced approval, ineligible request/direct-denial and confirmed-link evidence. Requested-version denials use the controlled guard/release seam since the clinical HTTP query takes the whole grant scope. |
| IR-03 · Receipt interoperability | Manual Verified history and V1/V2 exact-byte joins and receipt suites support selected releases. Candidate H01–H08, all-success exact bytes-to-event reconciliation and first-byte ordering remain open. |
| IR-04 and IR-05 · Source-inspected risks | Intentional repeat import and pending registration completion cover other paths. Partial multi-version write, retry and inventory reconciliation remain to be demonstrated. Delayed wallet verification during account/chain changes still needs observed client/server invalidation and clean recovery. |
| Query and recovery oracles | QF04/QF09/QF10 shorter windows run exactly at the existing Jena boundary. The API accepts `windowEnd` and derives a one-year start. Preserve the exact fixtures and reviewed live applicability. Resolve authorised `NO_MATCH` anchoring, rejected anchor 403/503, live timeout, stable retry identity, and Research interruption/settlement recovery before affected verdicts. |
| Research dashboard | After chain settlement at block 35 the export panel showed Paid. The request list still showed Approved, Waiting 1, Settled 0 and an Export button. History showed No exports yet and the page showed block 33. Refresh corrected balances and request status and removed the button. Recovery of history and the page block indicator was unreported. Duplicate export still returned 403 with no extra payment. This is an observed UI synchronization defect with cause pending. |
| Privacy, usability and review | The backend scan supports its inspected cells. Browser marker and persistence observations and full concurrent cross-patient isolation remain due. Representative Patient smartphone/laptop and Clinician/Researcher desktop sessions, human peer review and independent clean Mode C must be attributable. |
| Dependency audit | Earlier full audit found **6** issues (2 moderate, 4 high) and the production-only report **4** (1 moderate, 3 high), with different scopes. Review the candidate lockfile/advisory paths and disposition at CC-02. |

[Phase 4 failures and retests][smoke] · [Phase 5 portability][portable] · [Phase 5 findings][findings] · [Historical evidence reconciliation][history-reconciliation] · [Integration decisions][decisions] · [Current closure plan][closure]

## 9. Targeted execution and evidence dependencies

1. **CC-01/02.** Obtain actual team nomination, then verify the persisted-KEK no-override restart, real local roles, deployed bytecode/build/config and a healthy and denied control. Retain the exact fixture/oracle decisions with the run.
2. **CC-03/04.** Agree observation rules for confirmed time and first protected byte, exact window levels, outcome classification, stable release identity and settlement recovery. Capture reusable observer data at the required levels.
3. **CC-05–13.** Use the targeted case work above. The five requested candidate retests remain **TC-AUTH-002**, **TC-STO-001**, **TC-STO-002**, **TC-CON-003** and **TC-PERF-001**. Reuse matching observations at the prescribed level after review. Use shared candidate capture for the remaining corpus/correction, consent, query/privacy, receipt/Research, dashboard and failure variants.
4. **CC-14–16.** Collect actual role/device sessions and independently reproduce clean integrated Mode C. Link verified candidate results to the ledger and record named human review. Publication and Workbench handoff in CC-17 require the team's decision.

[Candidate nomination and current gates][nomination] · [Targeted execution sequence][closure] · [Acceptance entry/exit][acceptance] · [Mandatory retests][retests] · [Second-member process][replay]

## 10. Workbench delivery register

| Entry | Pending value | Evidence already available | Evidence needed for transfer |
| --- | --- | --- | --- |
| DEL-01 · `storyDelivery` | **Pending** | S1–S12 provisionally `partial`, with 72 observed/pending DoD intersections | Reviewed candidate story criteria, case links, applicable usability, independent replay and human delivery disposition. |
| DEL-02 · `objectiveResults` | **Pending** | Section 7 records the measured results and limitations. All decisions are Open. | Candidate-attributed objective values, denominators, target assessment and human decision with evidence. |
| DEL-03 · `testsRun` | **Pending** | 29 unique approved parent records and 1,267 overlapping selected checks | Count distinct nominated-candidate parent cases with completed evidence and reviewed **Passed or Failed** verdict. Pending, Blocked, Not Executed and incomplete cases remain outside the count. |
| DEL-04 · `testsPassed` | **Pending** | Historical and technical successes are linked by case | Count the reviewed **Passed** subset of DEL-03. Repeated variants and retests keep one parent ID. Pending is neither failure nor a reported zero. |
| DEL-05 · `testReport` | **Pending** | This consolidated draft and linked evidence sources | Review completed case records, objective/role/device evidence and limitations, and supply the authorised accessible exact-candidate report link. |
| DEL-06 · `release` | **Pending** | Proposed application SHA and source pins | Team nomination followed by the authorised tested tag or release and verified downloads and setup. |
| DEL-07 · `validations` | **Pending** | Internal walkthroughs and technical usability checks inform scripts | Actual Patient smartphone/laptop and Clinician/Researcher desktop sessions with consented role, date, task and findings. |
| DEL-08 · `lessons` | **Pending** | Engineering evidence includes setup, oracle, trace and UI recovery findings | At least 80 words of grounded final lessons from actual candidate evidence and stakeholder observations where available. |

[Workbench field requirements][submission-fields] · [Story status and DoD][stories] · [Original proposal][proposal] · [Counting source][counting]

## 11. Human review and final sign-off

| Review field | Status | Record before closure |
| --- | --- | --- |
| Application candidate and decision date | Pending | Team nomination of the full tested SHA, plus build, environment and evidence admission decisions. |
| Module confirmations | Pending | Named owner/support, cases and variants reviewed, identity/level of observations and unresolved gaps. |
| Human reviewer and disposition | Pending | Reviewer, date, case/objective/story/DoD decisions and retained failed/blocked results. |
| Representative participant records | Pending | Consented observations from the actual roles and devices. |
| Independent second executor and Mode C run | Pending | Named member distinct from the primary operator, clean setup record and attributable workflow outcomes. |
| Final acceptance, delivery and authorised release | Pending | Reviewed case counts, objective and story dispositions, unresolved conditions, and authority to publish and transfer Workbench values. |

[Final verification and sign-off][submission-signoff] · [Nomination and review fields][nomination]

[cases]: ../test-cases.md
[rtm]: ../requirements-traceability-matrix.md
[fixtures]: ../acceptance-test-fixtures.md
[roster]: acceptance-execution-plan.md#4-primary-acceptance-execution-roster
[counting]: acceptance-execution-plan.md#7-evidence-collection-and-reporting
[runtime]: runtime-validation-report.md
[environment]: runtime-validation-report.md#3-environment-and-isolation
[portable]: runtime-validation-report.md#4-portable-verification
[backend-run]: runtime-validation-report.md#5-semantic-contract-and-backend-validation
[browser-run]: runtime-validation-report.md#6-frontend-automated-regression-and-count-reconciliation
[manual-clinical]: runtime-validation-report.md#7-manual-clinical-workflow
[manual-revoke]: runtime-validation-report.md#8-revocation-and-direct-api-denial
[manual-research]: runtime-validation-report.md#9-research-export-and-settlement
[manual-version]: runtime-validation-report.md#10-record-versioning-and-integrity
[performance-privacy]: runtime-validation-report.md#11-performance-and-privacy-evidence
[findings]: runtime-validation-report.md#12-defects-limitations-and-open-risks
[inventory]: runtime-validation-report.md#14-evidence-inventory-and-reproduction-references
[supplemental]: runtime-validation-report.md#supplemental-manual-environment-api-and-chain-checks
[objectives]: objective-evaluation-record.md#8-phase-61-evidence-assessment--12-december-2026
[o1-ledger]: objective-evaluation-record.md#o1--validate-and-map-the-planned-synthetic-evaluation-dataset
[consent-ledger]: objective-evaluation-record.md#o3--enforce-the-complete-consent-decision-matrix
[query-ledger]: objective-evaluation-record.md#o4--return-correct-permission-filtered-answers-and-reconcile-release-receipts
[settlement-ledger]: objective-evaluation-record.md#o5--settle-approved-research-sharing-once-per-release-identifier
[stories]: story-delivery-assessment.md#9-phase-62-story-delivery-assessment--12-december-2026
[closure]: acceptance-closure-plan.md
[nomination]: candidate-nomination-record.md
[retests]: candidate-nomination-record.md#required-candidate-retests
[smoke]: environment-setup-and-smoke-test-report.md
[gates]: integration-readiness-assessment.md#7-integration-entry-and-exit-gates
[history-reconciliation]: integration-readiness-assessment.md#6-verification-evidence-reconciliation
[decisions]: integration-readiness-assessment.md#11-open-technical-decisions-and-team-dependencies
[acceptance]: ../acceptance-test-plan.md#13-entry-and-exit-criteria
[stakeholders]: stakeholder-validation-plan.md
[replay]: ../demo-script.md#second-member-reproduction
[proposal]: ../../proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.json
[submission-fields]: final-submission-checklist.md#4-delivery-and-evidence-fields
[submission-signoff]: final-submission-checklist.md#6-final-verification-and-sign-off
[backend-history]: ../test-reports/README.md
[historical-storage]: ../test-reports/storage-acceptance.md
[historical-performance]: ../test-reports/performance.md
[historical-privacy]: ../test-reports/privacy-audit.md
[contract-report]: ../contracts-test-report.md
[frontend-history]: ../../frontend/docs/requirements-status.md
[manual-history]: ../../frontend/docs/manual-acceptance.md
[issue8]: ../evidence/issue-8/README.md
[backend-harness]: ../../backend/src/test/java/com/careconsent/gateway/acceptance/LiveStackSupport.java
[auth-test]: ../../backend/src/test/java/com/careconsent/gateway/auth/AuthEndpointsTest.java
[expiry-test]: ../../backend/src/test/java/com/careconsent/gateway/auth/ExpiredChallengeEndpointTest.java
[validator-tests]: ../../backend/src/test/java/com/careconsent/gateway/semantic/FhirImportValidatorTest.java
[importer-tests]: ../../backend/src/test/java/com/careconsent/gateway/semantic/HealthRecordImporterTest.java
[key-tests]: ../../backend/src/test/java/com/careconsent/gateway/keys/KeyServiceTest.java
[guard-tests]: ../../backend/src/test/java/com/careconsent/gateway/access/ConsentDecisionMatrixTest.java
[query-http]: ../../backend/src/test/java/com/careconsent/gateway/release/QueryReleaseEndpointsTest.java
[consent-tests]: ../../contracts/test/ConsentManager.t.sol
[jena-tests]: ../../backend/src/test/java/com/careconsent/gateway/semantic/QueryServiceTest.java
[receipt-tests]: ../../backend/src/test/java/com/careconsent/gateway/release/ReceiptsEndpointTest.java
[research-tests]: ../../backend/src/test/java/com/careconsent/gateway/release/ResearchExportEndpointsTest.java
[correction-tests]: ../../backend/src/test/java/com/careconsent/gateway/storage/StoragePipelineCorrectionTest.java
[gateway-runner]: ../../frontend/tests/gateway/run.mjs
[flows]: ../../frontend/tests/gateway/flows.mjs
[outage-runner]: ../../frontend/tests/gateway/outage.mjs
[receipt-runner]: ../../frontend/tests/gateway/receipts.mjs
[case-tc-auth-001]: ../test-cases.md#tc-auth-001--authenticate-development-accounts-and-invalidate-changed-sessions
[case-tc-auth-002]: ../test-cases.md#tc-auth-002--reject-invalid-expired-replayed-and-mismatched-challenges
[case-tc-imp-001]: ../test-cases.md#tc-imp-001--import-and-map-the-full-o1-valid-dataset
[case-tc-imp-002]: ../test-cases.md#tc-imp-002--reject-all-20-malformed-fhir-inputs-before-storage-registration
[case-tc-imp-003]: ../test-cases.md#tc-imp-003--enforce-import-ownership-and-rdf-engine-shacl-validation
[case-tc-sto-001]: ../test-cases.md#tc-sto-001--complete-1000-encrypted-round-trips-with-digest-before-decryption
[case-tc-sto-002]: ../test-cases.md#tc-sto-002--reject-the-20-o2-tampered-envelope-or-wrong-key-inputs
[case-tc-sto-003]: ../test-cases.md#tc-sto-003--restrict-manifest-and-key-service-access
[case-tc-con-001]: ../test-cases.md#tc-con-001--exercise-treatment-request-patient-decision-and-visible-grant-states
[case-tc-con-002]: ../test-cases.md#tc-con-002--enforce-the-direct-access-decision-matrix-and-exact-expiry
[case-tc-con-003]: ../test-cases.md#tc-con-003--verify-contract-caller-restrictions-independently-of-the-ui
[case-tc-qry-001]: ../test-cases.md#tc-qry-001--compare-all-ten-labelled-clinical-query-fixtures-with-jena-results
[case-tc-qry-002]: ../test-cases.md#tc-qry-002--reject-unsupported-query-inputs-and-distinguish-result-classes
[case-tc-qry-003]: ../test-cases.md#tc-qry-003--enforce-permitted-projection-and-close-temporary-datasets
[case-tc-aud-001]: ../test-cases.md#tc-aud-001--anchor-every-clinical-release-before-transmission-and-reconcile-exact-ciphertext-digests
[case-tc-aud-002]: ../test-cases.md#tc-aud-002--verify-patient-history-delivery-uncertainty-and-browser-receipt-compatibility
[case-tc-res-001]: ../test-cases.md#tc-res-001--evaluate-the-ten-case-o5-settlement-suite
[case-tc-res-002]: ../test-cases.md#tc-res-002--enforce-separate-consent-and-the-approved-research-projection
[case-tc-ver-001]: ../test-cases.md#tc-ver-001--create-a-correction-with-a-new-commitment-and-unchanged-original-grant-scope
[case-tc-err-001]: ../test-cases.md#tc-err-001--fail-closed-before-transmission-on-storage-integrity-and-chain-failures
[case-tc-err-002]: ../test-cases.md#tc-err-002--reconcile-safe-retries-against-existing-release-and-settlement-state
[case-tc-err-003]: ../test-cases.md#tc-err-003--record-interrupted-transmission-and-evaluate-only-agreed-settlement-oracles
[case-tc-sec-001]: ../test-cases.md#tc-sec-001--inspect-chain-responses-logs-and-stored-data-for-forbidden-disclosure
[case-tc-sec-002]: ../test-cases.md#tc-sec-002--deny-direct-gateway-bypass-and-isolate-concurrent-patient-scopes
[case-tc-perf-001]: ../test-cases.md#tc-perf-001--measure-o4-nearest-rank-p95-on-the-integrated-release-path
[case-tc-ui-001]: ../test-cases.md#tc-ui-001--walk-through-patient-consent-and-history-on-smartphone-and-laptop
[case-tc-ui-002]: ../test-cases.md#tc-ui-002--distinguish-integrated-clinician-and-researcher-outcomes-on-desktop
[case-tc-rep-001]: ../test-cases.md#tc-rep-001--review-the-release-scope-named-ownership-and-acceptance-records
[case-tc-rep-002]: ../test-cases.md#tc-rep-002--reproduce-the-integrated-synthetic-demonstration-as-a-second-team-member
[package-cc-07]: acceptance-closure-plan.md#cc-07--wallet-roles-and-session-lifecycle
[package-cc-05]: acceptance-closure-plan.md#cc-05--import-provenance-exact-negatives-and-interrupted-import
[package-cc-06]: acceptance-closure-plan.md#cc-06--storage-manifest-access-failing-unwrap-and-correction
[package-cc-08]: acceptance-closure-plan.md#cc-08--consent-matrix-confirmed-time-and-prepared-response-denial
[package-cc-09]: acceptance-closure-plan.md#cc-09--exact-queries-dataset-lifecycle-and-measured-workload
[package-cc-10]: acceptance-closure-plan.md#cc-10--receipts-real-release-faults-and-recovery
[package-cc-12]: acceptance-closure-plan.md#cc-12--canonical-research-projection-settlement-and-interruption
[package-cc-11]: acceptance-closure-plan.md#cc-11--browser-markers-and-concurrent-patient-isolation
[package-cc-14]: acceptance-closure-plan.md#cc-14--representative-role-and-device-sessions
[package-cc-01]: acceptance-closure-plan.md#cc-01--candidate-nomination-and-scope-inventory
[package-cc-15]: acceptance-closure-plan.md#cc-15--independent-second-member-mode-c-replay

[phase5-package]: ../evidence/acceptance/be1d038/20261212-phase5-enes-01/README.md
[packed-storage]: ../evidence/acceptance/be1d038/20261212-phase5-enes-01/tc-sto-001-01-summary.json
[packed-faults]: ../evidence/acceptance/be1d038/20261212-phase5-enes-01/tc-sto-002-01-fault-results.json
[packed-privacy]: ../evidence/acceptance/be1d038/20261212-phase5-enes-01/tc-sec-001-01-marker-matrix.json
[packed-perf]: ../evidence/acceptance/be1d038/20261212-phase5-enes-01/tc-perf-001-01-timings.json
[packed-repeat]: ../evidence/acceptance/be1d038/20261212-phase5-enes-01/tc-sto-001-repeat-pair-01-comparisons.json
[packed-surefire]: ../evidence/acceptance/be1d038/20261212-phase5-enes-01/maven-surefire-01-summary.json
[catalogue-oracles]: ../test-cases.md#7-known-blockers-and-unresolved-test-oracles
