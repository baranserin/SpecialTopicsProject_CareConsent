# CareConsent Phase 5 runtime validation report

## 1. Executive summary

On **12 December 2026 (Europe/Istanbul)**, **Enes Malik Çolak** exercised CareConsent for SEN0401 Special Topics in Software Engineering. The execution covered portable checks, component and live-stack suites, and a separate Chrome and MetaMask walkthrough of Treatment, revocation, Research sharing and version correction. Enes reported **1,267 successful selected checks** across five categories. Those categories combine reference assertions, unit and contract tests, integration checks and manual-environment technical assertions. They provide evidence toward the original 29 acceptance cases at different levels.

The six private backend artifacts match the retained generated copies byte for byte. They support **1,000 encrypted round trips**, **20 storage fault controls plus three registry controls**, **zero forbidden matches in the inspected privacy surfaces**, and **100/100 anchored benchmark responses with nearest-rank p95 of 503.4992 ms** against a 3,000 ms threshold. The automated scan had two protected-manifest exclusions and no browser scan. The benchmark had 40 non-comparable fixture comparisons. The manual chain reached block **40**, with one observed Research payment of 10 valueless credits and direct denials after revocation and after a settled Research export.

Portable A4 is partial because Windows blocked the symbolic-link probe. A5 passed after a documentation correction, with the original exit-1 attempt retained. The Research page showed inconsistent post-settlement state until a manual refresh. The report provides preliminary case evidence for Phase 6 review. Formal case verdicts, objective and story decisions, candidate nomination and human sign-off remain pending. [Acceptance execution plan][plan] · [Integration readiness][readiness] · [Acceptance catalogue][cases]

## 2. Revision and execution provenance

| Item | Record |
| --- | --- |
| Branch and executed revision | `docs/final-acceptance-validation` at `fc930c58fb96025db3e3bab7cf445e0034b2c21d`. The operator reported a clean working tree after the runtime tests. Codex confirmed the same HEAD and a clean worktree before writing this report. The manual chain reached block 40. |
| Application baseline | `be1d0389e9c68643072ed7f0c23369ad5304e01b`. Git comparison found only five documentation changes through the executed SHA. They are the demo script, RTM, acceptance execution plan, integration assessment and new Phase 4 smoke report. The application, fixtures, configuration and dependency pins are unchanged between the two revisions. |
| Operator-reported execution | Enes supplied portable outcomes, selected suite totals, manual UI/MetaMask observations and manual-environment API/chain results. Chrome and MetaMask version numbers, complete browser/Foundry/semantic terminal transcripts, and screenshots were not supplied as evidence for this report. |
| Corroborated from local artifacts | Codex compared all six preserved files against the generated originals, checked their exact-byte hashes, recalculated CSV statistics, reconciled the measured results and read aggregate counters from 57 local Maven Surefire suite reports. The structured backend artifacts identify the execution SHA. Surefire suite counts alone do not pin every command invocation. |
| Source inspection and documentation QA | Codex inspected pinned code, runbooks and the candidate test boundaries. These source observations explain what the suites are designed to exercise. No new runtime suite, browser walkthrough or live API check was performed by Codex in this consolidation. |
| Historical evidence | The Issue #8 portable transcript is a separate 2 December run. Baran's live backend artifacts are from 7 December at `b24a5a98c33bb6c2d99c419411932c25c23eb905`, published at `7681a0b03b032ae08b8dd44e63ae28cd3461f3a8`. Hasan's post-PR #19 gateway and contract report used `d29d2c7`. Elif's frontend and manual observations are reported separately at their earlier pins. Phase 4 records Enes's setup and initial sign-in, import and registration through block 28, plus the KEK and IPFS findings. [Issue #8][issue8] · [Baran's report][old-backend] · [Hasan's report][contract-report] · [Elif's suite evidence][frontend-evidence] · [Elif's manual evidence][frontend-manual] · [Phase 4][phase4] |

## 3. Environment and isolation

| Lane | Observed environment and boundary |
| --- | --- |
| Manual Chrome and MetaMask | Live frontend `http://localhost:5173`, gateway `http://localhost:8080`, Anvil `http://localhost:8545`, chain ID **31337** and private IPFS APIs on **5001/5002**. Synthetic P01 had **25 original clinical records** at the start. The separate Chrome profile and local role setup are documented by Phase 4. Manual operations below used actual MetaMask. [Phase 4 setup][phase4] · [Live frontend reference][frontend-setup] |
| Automated backend acceptance | The artifacts record Windows 10 amd64, four logical processors, **2,036 MiB** maximum JVM heap, Eclipse Adoptium Java **21.0.13.1**, Anvil **1.10.0**, chain **31337**, Kubo **0.43.1** and automated starting block **4**. The harness uses a random-port Spring HTTP gateway, in-memory H2, a temporary KEK and real configured Anvil and Kubo. It creates sessions through the server-side test seam and uses test signers. The harness uses spies on the real cipher, keys, object store and chain adapter for observations and selected faults. [Live backend harness][live-stack] |
| Automated frontend and test chains | Enes reports automated integration environments isolated from the manual stack. As source reference, the synthetic E2E runner uses an isolated Anvil, the persistence suite uses separate Anvil instances, and the G and F/R/O/A/FD runners use dedicated live gateway/browser test lanes. The scripts use headless browser wallet shims where indicated. The local artifacts substantiate the backend execution environment in the preceding row. The port assignments below come from the operator. Automated block 4 and manual block 28 are distinct starts. [Execution lane defaults][plan] · [Gateway runner][gateway-runner] · [Live runner helpers][gateway-lib] |

### Operator-reported ports

| Execution lane | Anvil RPC | Gateway HTTP | Frontend HTTP | Private IPFS APIs |
| --- | ---: | ---: | ---: | --- |
| Manual Chrome and MetaMask | 8545 | 8080 | 5173 | 5001 / 5002 |
| Gateway integration | 8553 | 8081 | 5175 | See isolated test pair below |
| Flows and subsequent live frontend suites | 8551 | 8083 | 5176 | See isolated test pair below |
| Receipt demo frontend | — | — | 5177 | — |
| Isolated test IPFS pair | — | — | — | 5011 / 5012 |

The operator reports a fresh test chain, a restarted in-memory H2 database and a new test KEK for the receipt lane. These are reported execution settings. The Gateway integration runner source defaults to `8549` for Anvil, and Enes reports using `8553` in this run. The locally verified backend artifacts record their own environment and do not independently verify these frontend lane assignments. [Gateway runner][gateway-runner] · [Live runner helpers][gateway-lib] · [Receipt runner][receipt-tests]

Phase 4 reported a blank KEK setting on the first import, a successful retest after a local configuration change and persistence of the key path in the ignored configuration. Phase 5.1 adds operator-observed persistence and successful readback after a gateway restart. The record contains no explicit proof that a process-level `CC_KEK_PATH` override was absent. Phase 5.2 identified the extra unreadable entry in its manual inventory as a directory DAG node. Its origin and whether it was the same pin observed in Phase 4 remain unverified. See Section 7. [Phase 4 failure history][phase4] · [Gateway configuration][backend-api]

## 4. Portable verification

| Step | Operator result | Observation and limit |
| --- | --- | --- |
| A1 · Semantic reference | **PASS** | **39/39** reference checks. This is the same 39 counted in the semantic subtotal below. |
| A2 · Generator verification | **PASS** | Operator reports the deterministic fixture verification completed. The separate Phase 5 command output was not supplied. |
| A3 · Fixture audit | **PASS** | Operator reports the pinned synthetic corpus and manifest audit completed. Phase 5 artifact metadata also records both approved manifest digests. |
| A4 · Negative generator verification | **PARTIAL** | Windows prevented actual symbolic-link creation with **WinError 1314**. The remaining portable results retain their own scope. A blocked fixture-generator probe contributes no runtime IPFS/storage fault result. |
| A5 · RTM validation | **PASS AFTER RETEST** | Operator's first run on 12 December at `8434468` failed on an outdated historical evidence heading. The approved link corrections were validated on disk at that HEAD with the corrected documentation, then committed as `fc930c5`. The earlier in-memory check remains diagnostic. |
| A6 · Published evidence integrity | **PASS** | Operator reports the published Issue #8 evidence check passed. Codex separately compared all seven published files to the pinned bytes and manifest digests in this consolidation. |

The first A5 command was `python -B -O -X utf8 acceptance/tools/validate_rtm.py --matrix docs/requirements-traceability-matrix.md --evidence-dir docs/evidence/issue-8`. It returned **exit code 1** with this stderr.

```text
RTM verification failed: Broken heading link: contracts-test-report.md#33-frontend--anvil-integration-verification-updated-through-pr-10
```

The captured corrected on-disk retest used Anaconda Python **3.14.6**, **exit code 0** and empty stderr. Stdout reported **47 requirements, 29 acceptance cases, 221 bidirectional links, 685 explicit relationships, 43 portable local links and two pinned upstream paths**. It also reported unchanged mapping rows and acceptance statuses. The 2 December Issue #8 transcript retains its own revision and earlier pass. [Mode A instructions][mode-a] · [RTM][rtm] · [Historical transcript][old-a5]

## 5. Semantic, contract and backend validation

| Selected suite | Successful checks | Evidence and execution boundary |
| --- | ---: | --- |
| Semantic reference | 39/39 | Operator-reported, same A1 result. The Python reference exercises synthetic FHIR/RDF and query oracles. [Reference runner][semantic-reference] |
| Semantic unit tests | 30/30 | Operator-reported Python unit checks. Static inspection found 11 validation and 19 query test methods. The Python tests do not provide Java/Jena or live HTTP results. [Semantic tests][semantic-tests] |
| Foundry smart contracts | 76/76 | Operator-reported suite. The source covers RecordRegistry, ConsentManager, ResearchSettlement and cross-contract flows in Foundry's harness, including controlled time and callers. Separate Maven and frontend lanes use a live Anvil process. [Foundry configuration][foundry] · [Contract tests][contract-tests] |
| Backend default Maven | 431/431 | Operator report and local Surefire counters from **50** XML suite files. Includes units and Spring HTTP/component checks. Source uses test doubles for selected storage, chain and release dependencies. The default group excludes opt-in IPFS, chain and acceptance suites. [Maven configuration][pom] · [Query/HTTP harness][query-tests] |
| Real private IPFS | 6/6 | Operator report and local Surefire counters across two classes. Uses real Kubo for the IPFS and pipeline groups. The pipeline source uses a test double for registry anchors. [IPFS integration source][ipfs-tests] |
| Real Anvil integration | 9/9 | Operator report and local Surefire counters across two classes. Six real chain adapter checks and three chain-anchored pipeline checks. The pipeline class uses fake Kubo separate from the real private-IPFS lane. [Anvil tests][chain-tests] · [Chain-anchored storage tests][chain-storage] |
| Integrated backend acceptance | 5/5 | Operator report, local Surefire counters across three classes and the six hash-verified artifacts. Three storage methods include the repeat-import control, alongside one privacy and one performance method. Real HTTP, Anvil and private Kubo are observed through test fixtures and selective spies. These five methods cover portions of formal TC cases. [Live harness][live-stack] · [Storage source][storage-tests] · [Privacy source][privacy-test] · [Performance source][perf-test] |

The 57 local `TEST-*.xml` reports under the ignored `backend/target/surefire-reports/` yielded **431 + 6 + 9 + 5 = 451** tests, with zero failures, errors or skips in the inspected groups. Only suite metadata was used here. The separately reported historical **199/199** backend result belongs to PR #13. [Historical Mode B citations][mode-b]

### TC-STO-001 · Encrypted storage, readback and repeat import

The live acceptance artifact records **50 synthetic patient bundles**, **1,000 clinical resources** and **1,000 registration transactions**. The four clinical resource types each contributed 250 versions. All **1,000/1,000** versions had matching manifest and registry SHA-256 digests, a matching registered owner, digest/owner checks before unwrap and decryption, and an authenticated readback equal to accepted input. All objects were recorded as ciphertext, pinned on both private nodes and returned as registered by the records API. Counts of distinct version IDs, object references, envelope digests, nonces and data keys were each 1,000. Import and registration took **92.264616801 s** and the verification segment took **7.152159 s** in this test.

The repeat-import artifact contains six successful comparisons. It records identical accepted payloads and distinct version IDs, storage object references, nonces, ciphertexts and data keys. That control belongs to the automated bulk workflow. The manual V1/V2 correction has separate evidence in Section 10. [Storage suite][storage-tests] · [Original storage criteria][cases-storage]

### TC-STO-002 · Integrity refusal with controlled faults

| Variants | Recorded result |
| --- | --- |
| 10 altered-ciphertext controls | **10/10** rejected with HTTP **409 `INTEGRITY_FAILURE`** at the digest gate before unwrap or decryption. |
| 10 wrong-key controls | **10/10** reached authenticated decryption with a matching committed digest and failed AES-GCM authentication. HTTP returned **409 `INTEGRITY_FAILURE`**. |
| Three registry controls | Wrong digest and wrong owner each returned **409 `INTEGRITY_FAILURE`**. Registry unavailable returned **503 `UNAVAILABLE`**. Each stopped before unwrap and decryption. |

All 23 variant rows passed their test assertions. Restored controls returned HTTP 200. The artifacts record zero plaintext or key disclosure, new receipts and mined transactions in the fault attempts. The harness injected failures into controlled observations on the live stack. The fault rows cover clinical release controls and do not establish the complete Research failure/settlement matrix. [Storage suite][storage-tests] · [Original storage criteria][cases-storage]

## 6. Frontend automated regression and count reconciliation

The frontend totals in this section are Enes's Phase 5 results. The cited test sources provide scope and dependency information. Matching totals in earlier team reports belong to their own executions. The historical 262/262 versus 245/262 and 101/116 versus 116/116 discrepancies, the two earlier 49/58 receipt attempts and the separate cold-start failure remain in the historical reports. [Frontend evidence history][frontend-evidence] · [Package scripts][frontend-package]

| Suite | Successful checks | Execution level and evidence limit |
| --- | ---: | --- |
| Logic | 121/121 | Node tests of frontend logic, API helpers and integration against stubbed gateway responses. No live browser, chain or gateway in this lane. [Node integration source][logic-tests] |
| Chain persistence | 14/14 | Real, isolated Anvil persistence and recovery checks from the manual-chain harness. Distinct from the operator's manual chain at port 8545. [Persistence harness][chain-persist] |
| Browser E2E | 278/278 | Headless browser, synthetic application mode, injected wallet shim and dedicated real Anvil. MetaMask user operations are in Sections 7–10. [E2E runner][browser-e2e] |
| Real Gateway integration | 62/62 | Live HTTP gateway with test Anvil and private Kubo, driven by a headless browser wallet shim. [Gateway runner][gateway-runner] |
| Clinical and Research flows | 82/82 | Live gateway, chain and storage paths with selected controlled endpoint responses and a browser shim. **Exit code 0** reported. The complete individual check transcript was not supplied. [Flow runner][flows] |
| Receipt verification | 58/58 | Live encrypted receipt path and controlled history/transport variants. In source, the socket abort case starts while anchor mining is held. It provides no demonstrated interruption after the first protected byte. [Receipt runner][receipt-tests] |
| Real storage outage | 8/8 | Real outage/recovery of the isolated test Kubo nodes, exercised through a live browser and gateway. It does not stand in for the full canonical fault set. [Outage runner][outage-tests] |
| Anchor verification | 8/8 | Real anchor plus controlled wallet-head lag and fabricated response variants. The separate exit-code output was not captured correctly, so the reported **8/8** contributes to the selected check count with unresolved process-exit evidence. [Anchor runner][anchor-tests] |
| Research field tests | 12/12 | Live stack with an approved field-availability/projection scenario. Kept apart from the manual two-field export and the planted-marker run. [Research fields runner][field-tests] |

**Count reconciliation**

| Category | Calculation | Selected successful checks |
| --- | --- | ---: |
| Semantic | 39 reference + 30 unit | 69 |
| Contracts | 76 Foundry | 76 |
| Backend | 431 default + 6 IPFS + 9 Anvil + 5 integrated | 451 |
| Frontend | 121 logic + 14 persistence + 278 E2E + 62 gateway + 82 flows + 58 receipts + 8 outage + 8 anchor + 12 fields | 643 |
| Manual-environment API/chain assertions | 5 revoked-grant replay + 10 duplicate Research export + 13 record version integrity | 28 |
| **Total** | **69 + 76 + 451 + 643 + 28** | **1,267** |

The total counts selected successful checks as reported, with local corroboration where described. A1's 39 are included once. Counts across suites can cover the same requirement or workflow. Payload-level measurements, A2–A6 statuses, UI actions and historical suite totals have their own evidence records. The aggregate does not populate formal `testsRun` or `testsPassed` under the execution plan's case-level counting rules. [Acceptance counting][report-counting]

## 7. Manual clinical workflow

All manual observations below are operator-reported from the actual Chrome application and MetaMask, or from the separate manual-environment technical checks identified in each section. The Clinical walkthrough began at manual block **28** with 25 original registered P01 clinical records.

### Phase 5.2 · Manual IPFS verification

Before the Clinical walkthrough, Enes reported **25 `VersionRegistered` events** on the manual chain in the inclusive block range **4–28**. Both manual IPFS nodes had **26 recursive pins**, and their pin inventories were identical. On each node, all **25 registered ciphertext objects** matched their on-chain SHA-256 commitments and had `CCE1` magic. No registered ciphertext object was missing, and no extra readable ciphertext object was observed. The additional pinned object could not be read with `ipfs cat` because it was a directory DAG node, according to the operator. Its origin was not conclusively established. No pinned object was deleted.

This operator-reported check covered ciphertext bytes and envelope magic on the manual stack. It did not decrypt the objects or independently verify the clinical plaintext. The separately retained automated TC-STO-001 artifacts cover 1,000 clinical resources and authenticated readback in the isolated acceptance suite. [Phase 4 manual storage verification][phase4] · [Automated storage suite][storage-tests]

### Treatment request and release

| Stage | Observed outcome |
| --- | --- |
| Treatment request | The clinician requested exactly three registered versions, **P01/ms01**, **P01/ms04** and **P01/ms05**. Before approval the clinician saw only opaque version identifiers and registration dates. |
| Confirmed approval | Patient reviewed and approved all three versions for **Treatment** with a **30-day** duration. The grant confirmed at block **29**. |
| T1 release | Exactly two results in order, **Azithromycin (J01FA10)** then **Nitrofurantoin (J01XE01)**. **Metformin** was excluded despite being in the approved scope. |
| Receipt and Patient history | The displayed release receipt matched the chain at block **30**. Patient Activity showed **1 entry, 1 verified, 0 not verified, 0 failed**. |

The live interval was **[12 December 2025, 12 December 2026)**. Canonical **QF02** uses **[1 December 2025, 1 December 2026)**. The ordered result matched the expected pair in the runtime interval. Exact canonical QF02 execution remains due. The approved grant included all three requested versions. This differs from the catalogue's canonical C04 reduced-approval case. The receipt observation supports confirmed anchoring and owner history for this release. First protected byte timing and actual recipient delivery are outside the capture. [Treatment request and linking API][access-api] · [Query window and receipt API][release-api] · [Query criteria][cases-query] · [QF oracles][query-fixtures]

## 8. Revocation and direct API denial

Patient revoked the Treatment grant at block **31**. The clinician UI stopped offering the active Treatment permission. An authenticated direct replay using that grant returned **HTTP 403**. The operator observed **zero clinical rows, zero additional releases and no additional block** from the denied request. The previously verified receipt remained visible in Patient Activity. The supplemental revocation check set returned **5/5**.

This is evidence of refusal after a confirmed revoke and of retained history. It does not establish C20, which requires revocation while a response is being prepared before its final check, or C15a/C15b, which require particular expiry transitions. No release-pipeline key counters or first-byte timing were supplied for the manual denial. [Consent decision criteria][cases-consent] · [Release API][release-api]

## 9. Research export and settlement

| Step | Observed result |
| --- | --- |
| Initial state and terms | Researcher **1,000 valueless test credits**, Patient **0**. One registered version **Nitrofurantoin / P01/ms04 / V1**. Study purpose **Synthetic medication-use study**. Approved clinical fields were `medicationCodeableConcept` and `effectivePeriod`. Fee **10** and duration **7 days**. |
| Fund and approve | Research funding at block **32**, separate Research consent at block **33**. Patient balance remained zero before export. |
| Export | Release anchored at block **34**. The page displayed one record with the two approved clinical fields and the necessary version/type metadata. The operator observed no other clinical fields in the display. |
| Settle | Settlement at block **35**. Researcher available **990**, escrow **0**, Patient **10**, settled requests **1**. The before/after credit totals reconcile to 1,000. |
| Duplicate export control | A direct authenticated duplicate export returned **HTTP 403**. No additional release, settlement, payment or block was produced. The supplementary duplicate-export check set returned **10/10**. |

The observed fee and balances support the nominal R01 outcome. The settled-request duplicate-export denial demonstrates one repeat-export boundary. Canonical settlement retry, untrusted attester, expiry, refusal and interruption variants require their own evidence at the prescribed level. The manual one-record display was free of additional displayed clinical fields. The canonical planted-marker variant was outside that manual run. The separate automated privacy artifact supports its own projection assertions. [Research cases][cases-research] · [Research export and settlement API][release-api] · [Privacy source][privacy-test]

## 10. Record versioning and integrity

| Manual chain step | Observed outcome |
| --- | --- |
| **36** · V1 Treatment grant | New active grant scoped only to Nitrofurantoin V1. |
| Correction prepared | Operator changed the synthetic medication period end from **9 March 2026** to **10 March 2026** in a runtime correction bundle. One encrypted correction was stored in pending state. The committed P01 fixture was preserved. |
| **37** · Register V2 | V2 registered and became current. V1 stayed registered and was displayed as superseded. |
| **38** · Query under the active V1 grant | Returned only V1. |
| **39** · V2 Treatment grant | New independent grant scoped only to V2. |
| **40** · Query under the new grant | Returned V2 with the corrected date. |

The operator reported **13/13** read-only technical assertions on the manual pair.

1. Both versions were registered.
2. Version identifiers were distinct.
3. V2 named V1 as predecessor.
4. Patient ownership matched.
5. Gateway and chain digests matched.
6. Ciphertext digests were distinct.
7. V1's original digest was preserved.
8. The old grant remained active.
9. The old scope commitment covered V1 only.
10. The new scope commitment covered V2 only.
11. Releases joined to the corresponding grants.
12. The exact encrypted receipt bytes matched the SHA-256 commitments.
13. The checks produced no state mutation.

This shows different whole-grant query results for two distinct immutable grants. The clinical query API consumes the grant's whole scope. The operator did not run a direct V2 membership-denial request under the V1 grant. Manual DEK, nonce and storage-reference freshness were not directly measured. The automated repeat-pair and bulk observations belong to their own artifact rows. [Versioning criteria][cases-version] · [Record correction and registration API][records-api] · [Whole-grant query API][release-api]

## 11. Performance and privacy evidence

### TC-PERF-001 · Local integrated release latency

Codex re-read the 100 CSV durations as decimal values and counted the HTTP results and anchor metadata. The 100 rows match the ordered IDs, template names and expected fixture labels in the pinned workload. Each row records HTTP **200 `OK`**, a content-bearing result and an anchor reference. The CSV contains 100 distinct releases and 100 distinct transaction references. The isolated chain anchor blocks span **36–135**. [Performance test source][perf-test] · [Workload manifest][workload] · [Original performance criterion][cases-performance]

| Measurement | Phase 5 result |
| --- | ---: |
| Measured requests complete / anchored | **100/100 · 100/100** |
| Minimum | 114.1962 ms |
| Median | 257.4290005 ms |
| Mean | 297.48252087 ms |
| Nearest-rank p95 | **503.4992 ms** |
| Maximum | 689.735199 ms |
| Acceptance threshold for the measured latency | **3,000 ms** |

The method sorts the 100 request durations in ascending order and takes the sample at one-based rank `ceil(0.95 × 100) = 95`. The recomputed result matches the summary JSON and is below the threshold. The horizon is Java HTTP client wall time measured with `System.nanoTime` to complete body on loopback. Import, registration, grant and five warm-ups were excluded. The stack used **concurrency 1**, Anvil automine and a **250 ms** receipt poll interval. This measured local sequential latency. Production response time, concurrent scalability, and anchor-to-first-protected-byte ordering were outside the measurement. Baran's 7 December **439.0751 ms** remains a separate historical observation. [Earlier performance run][old-perf]

The benchmark recorded **60 matching comparisons** across T1/QF01, T2/QF05 and T3/QF07, with 20 per template compared by sorted labels. The **40 non-comparable** T4/QF09 and T5/QF10 rows used the API window **[1 December 2025, 1 December 2026)**. The canonical QF09/QF10 window is **[1 October 2026, 1 December 2026)**. Those 40 requests contribute their measured latency and anchor result. Exact fixture correctness remains outside those comparisons. [Window decision and API][release-api] · [Query fixtures][query-fixtures]

### TC-SEC-001 · Backend marker scan

The artifact records **10 marker classes**, including clinical/direct-identifier markers and markers for private object references and key material, across **eight surfaces**. These were chain calldata/events, contract state, the two nodes' IPFS envelopes, gateway database, routine logs, unauthorized-role/error API responses, Research export API responses and the Patient's own API view.

The **78 inspected marker/surface cells had zero forbidden matches**. The remaining two cells denote protected database manifest fields that store wrapped keys and sealed object references by design. They are exclusions in the artifact. Positive controls found the planted synthetic marker in authenticated stored plaintext and found **25/25** expected P01 version identifiers on chain. Coverage counters record **261 chain items**, **58 node-level ciphertext envelopes**, **2,777 database cells**, **276 log lines** including **203 DEBUG** lines, **23 API exchanges** and **10 exported Research records**. The artifact reports an empty failure list. Browser rendering and persistence were outside this scan. Representative browser marker coverage and full concurrent role isolation remain acceptance gaps. [Privacy test source][privacy-test] · [Original privacy cases][cases-security] · [Historical privacy report][old-privacy]

## 12. Defects, limitations and open risks

### Research dashboard synchronization

After settlement at block 35, the operator saw **Paid** in the export panel. At the same time the request list showed **Approved**, **Waiting 1**, **Settled 0** and an **Export** button. Export history still showed **No exports yet**. The top-level chain indicator showed **35** while the page-level indicator showed **33**. The manual **Refresh** action corrected the observed balances and request status and removed the Export button. Recovery of the export history or page-level block indicator was not reported. The direct duplicate export still returned 403 with no new state change.

Source inspection shows that the export panel maintains its own settlement state. The request list, ledger and history read a separate refreshed snapshot. The page header and top-level network indicator have independent block reads and refresh triggers. The backend settlement call occurs after it completes the response write. These boundaries make timing or stale snapshots plausible. They do not identify the actual cause of the observed state without a browser/RPC/gateway timing trace. Treat this as an open UI synchronization finding. [Export panel][research-export-ui] · [Researcher requests page][research-requests-ui] · [Page header][page-header] · [Network indicator][network-status] · [Settlement source][release-pipeline]

### Dependency audit and restart provenance

- The earlier npm audit reported **6 findings, 2 moderate and 4 high**. The operator's production-only audit reported **4 findings, 1 moderate and 3 high**. The two scopes have separate counts. Package/advisory details and reachability are not established by the supplied counts. Dependency remediation remains open. No forced audit fix or dependency update was applied in this consolidation. [Phase 4 build and audit evidence][phase4]
- The Phase 5.1 restart and readback are operator observations. Explicit absence of the process-level KEK override was not captured. An isolated follow-up with the same H2, private IPFS and KEK should record that provenance and the authenticated result. The Phase 5.2 manual inventory identified the unreadable object type. The directory DAG node’s origin remains open. [Phase 4 open findings][phase4]

### Integration findings

| Finding | New support | Remaining closure condition |
| --- | --- | --- |
| **IR-01 · Protected release path** | Nominal Clinical and Research releases, selected denials, confirmed anchors and local latency. | Full first protected byte trace, real held/rejected anchors with boundary observation, C15a/C15b/C20, actual post-start interruption and interrupted Research settlement/recovery. |
| **IR-02 · Scope registration and confirmed grant linking** | Manual request, approval and exact listed scope for a nominal Treatment grant. Flows aggregate adds controlled-condition evidence. | Per-variant results for reduced approval, pending/refused and expired direct-release controls, held confirmation, failed signing/linking recovery and unrequested versions at the prescribed level. |
| **IR-03 · Receipt digest interoperability** | Manual Verified history, exact-byte verification during correction checks, 58/58 receipt and 8/8 reported anchor checks. | Complete attributable H01–H08 evidence on the nominated candidate. Distinguish interrupted-while-pending from actual post-first-byte H07. Anchor process exit was not captured correctly. |
| **IR-04 · Interrupted import retry** | Restart readback, successful pending-to-registered correction and the separate intended repeat-import control. | Controlled partial multi-version write and before/after inventory, user-visible recovery and duplicate/orphan/pending reconciliation. Remains a source-inspected risk. |
| **IR-05 · Delayed wallet authentication** | Successful actual wallet operation and selected automated role/session checks. | Controlled delayed verification during account and chain changes, with separately observed stale browser state prevention, server session invalidation and successful recovery. Remains a source-inspected risk. |

All five findings remain open. Exact canonical query windows, planned settlement variants, manual key/nonce freshness, stakeholder sessions, a named independent clean reproduction, and candidate nomination and human review remain outstanding. [Integration findings and decisions][readiness] · [Remaining test sequencing][plan]

## 13. Preliminary acceptance evidence mapping

This map describes new support and remaining boundaries for the original cases. It does not assign final case verdicts or change the acceptance roster. The existing **5 historically verified, 19 partially verified, 2 additional execution required and 3 blocked** evidence classifications retain their role in the Phase 1/2 execution plan.

| Original cases | Phase 5 evidence and remaining gate |
| --- | --- |
| TC-AUTH-001, TC-AUTH-002 | Real manual wallets, automated G and Maven role/challenge assertions support nominal and component behaviour. Delayed-response invalidation and reviewed per-variant live evidence remain due. |
| TC-IMP-001, TC-IMP-002, TC-IMP-003 | Reference results, Maven coverage and the 50-bundle live import add evidence at their respective levels. Full Java source-to-RDF field correspondence, the pinned malformed HTTP oracle and complete owner/SHACL boundary traces still need reconciliation. |
| TC-STO-001, TC-STO-002, TC-STO-003 | Private-Kubo and Anvil artifacts substantiate the 1,000 readbacks and 20+3 fault controls. Manifest access and key-service denial need a complete role and failing-unwrap trace in the acceptance lane. |
| TC-CON-001, TC-CON-002, TC-CON-003 | Manual nominal request/approval, confirmed revoke and 403 replay, flow-suite summaries and Foundry caller boundary evidence. Keep C01–C05 eligibility/reduced-scope controls, exact expiry, prepared-response revoke, observed keys and direct release controls separate. |
| TC-QRY-001, TC-QRY-002, TC-QRY-003 | Ordered runtime T1, 60 comparable benchmark iterations and component input/outcome checks support selected query behaviour. Exact QF01–QF10 scheduling and ordered oracles, permitted projection and concurrent temporary-dataset isolation/cleanup require their prescribed traces. |
| TC-AUD-001, TC-AUD-002 | Manual chain anchors and Verified Activity, benchmark anchor references and the receipt/anchor suites. Correlate complete successful-release commitments and observe first protected byte and post-start H07. |
| TC-RES-001, TC-RES-002 | Manual separate consent, two-field projection and nominal single payment, duplicate export refusal and separate controlled automated projection. Complete the canonical ten settlement scenarios and planted-marker projection at their required levels. |
| TC-VER-001 | 13 manual assertions on the V1/V2 pair support predecessor, ownership, digest preservation and separate whole-grant outputs. Manual cryptographic material freshness and explicit denied V2 membership remain unobserved. |
| TC-ERR-001, TC-ERR-002, TC-ERR-003 | Automated IPFS outage and storage faults plus manual post-revoke and post-settlement denial support selected fail-closed/recovery behaviour. Complete prescribed key/anchor failures and reconciliation, and distinguish pre-send and actual post-start Research interruption against the agreed policy. |
| TC-SEC-001, TC-SEC-002 | Real backend scan and selected direct denials support inspected surfaces and role boundaries. Browser marker audit and full concurrent cross-patient isolation observations remain due. |
| TC-PERF-001 | 100 measured anchored responses on the isolated stack support the local p95 threshold at this execution revision. Retain workload, window and clock boundaries in candidate review. |
| TC-UI-001, TC-UI-002 | Operator's Chrome/MetaMask walkthrough and automated browser checks provide technical observations. Representative users and the prescribed devices, tasks and feedback remain due. |
| TC-REP-001, TC-REP-002 | Portable records, setup and runtime report support reproducibility inputs. Candidate-level scope review and a named second team member's independent clean integrated replay need separate evidence. |

Detailed O1–O6 objective achievement and S1–S12 delivery assessment are reserved for Phase 6. [Original cases][cases] · [Execution roster][plan] · [RTM][rtm]

## 14. Evidence inventory and reproduction references

Private preserved copies are under `~/.careconsent/evidence/phase5-fc930c5-20261212/`. The matching generated copies were found under the ignored `backend/target/acceptance/`. Each pair was compared byte for byte. SHA-256 below is over the raw file bytes in the preserved copy and also matches the original. These are the Phase 5 artifacts for `fc930c5`, distinct from the committed 7 December run. [Historical storage and performance reports][old-backend]

| Private artifact filename | Bytes | SHA-256 |
| --- | ---: | --- |
| `tc-perf-001.csv` | 19,490 | `b67ee295eda89442d784a81ca18321f345e7c206a986acd08a4116a22a753485` |
| `tc-perf-001.json` | 1,848 | `242b5b1c377e42370094ae78c223da05b490cd295cd3b9d5ea828835f09b73c0` |
| `tc-sec-001.json` | 5,037 | `c703adbf88877465e18f037f1eac02586f0c90d13960cc7ed248cff20dfe5050` |
| `tc-sto-001-repeat-pair.json` | 232 | `006cfdaf9d8616b33e2100cde841670d04965ad5474747aa21b6bb40761d2101` |
| `tc-sto-001.json` | 1,574 | `ed7e4cf6989fc81271d9db10c0ddd6cca29a308b6c9151987c3d0973cada6baf` |
| `tc-sto-002.json` | 17,698 | `157a859d6a9cc40370e99112b7f8655c8128abe3187f262b8354f5dfe27cde9a` |

The CSV carries release and transaction identifiers and the negative-control JSON includes shortened runtime version references. Schema and pattern checks were applied to the six files. The checked patterns did not find raw bearer values, key blocks, swarm-key headers, full IPFS CID strings or serialized FHIR payload fields. The raw inputs and local Surefire XML remain outside the published evidence in this report. Published material consists of counts, test context, approved synthetic examples and full-file integrity digests. No raw payload, secret or per-release identifier was copied into the repository.

| Tracked input | SHA-256 of canonical Git bytes |
| --- | --- |
| `acceptance/fixtures/manifest.json` | `d43fbf677d64215fd5f12159ab0a6ba71482c9d90ed72471ac8c0ad9ba6b0e46` |
| `acceptance/fixtures/storage-negative-manifest.json` | `960e3b56ac7bb9ad8b201d091a8e5c16f97e65f0af1746206ef41f53a105f41a` |
| `semantic/fixtures/valid/p01.fhir.json` | `c27c917351763276acd80a8102326d14115b80b1ada89600274017f24bee8f9b` |

Both manifest hashes also appear in all four structured Phase 5 test-environment records. Codex checked the fixture inputs against the baseline and working copy, using the Git text representation where applicable. The historical Issue #8 manifest and all seven listed files matched their pinned publication bytes and digest values. A separate documentation-only Codex check at `fc930c5` ran the unchanged A5 validator under Python 3.14.6 with **exit code 0**, empty stderr and the same **47/29/221/685** counts. That check is outside the operator's runtime subtotal. [Fixture inputs][workload] · [Storage controls][storage-negative] · [P01 fixture][p01] · [Issue #8 manifest][issue8-manifest]

For review, compare exact private artifact bytes with the table, then verify CSV row count and sort `ms` numerically for the rank-95 sample. The repo's Mode A commands, Maven report/group instructions, frontend package scripts and Phase 4 setup describe the supported lanes for a future isolated replay. The synthetic manual sequence is documented by block in Sections 7–10. Preserve exact run commands, tool and deployment pins, expected/observed assertions, and sanitised result summaries on any later run. [Portable commands][mode-a] · [Backend build and test commands][backend-tests] · [Frontend scripts][frontend-package] · [Phase 4 setup][phase4] · [Evidence collection][report-counting]

### Selected suite command inventory

These are repository-supported Windows reproduction commands, with the working directories shown. Exact invocation details and complete terminal transcripts are available only where identified in the evidence above. Use the designated isolated services for live suites. [Portable commands][mode-a] · [Semantic unit tests][semantic-tests] · [Foundry configuration][foundry] · [Maven instructions][backend-tests] · [Frontend package scripts][frontend-package]

| Working directory | Suite | Command |
| --- | --- | --- |
| Repository root | Semantic reference | `python -B -X utf8 semantic/tools/check.py` |
| Repository root | Semantic unit | `python -B -X utf8 -m unittest discover -s semantic/tests` |
| `contracts/` | Foundry | `forge test -vvv` |
| `backend/` | Maven default | `.\mvnw.cmd test` |
| `backend/` | Real private IPFS | `.\mvnw.cmd test "-Dgroups=ipfs" "-DexcludedGroups="` |
| `backend/` | Real Anvil integration | `.\mvnw.cmd test "-Dgroups=chain" "-DexcludedGroups="` |
| `backend/` | Integrated backend acceptance | `.\mvnw.cmd test "-Dgroups=acceptance" "-DexcludedGroups="` |
| `frontend/` | Logic, persistence, browser E2E | `npm.cmd run test:logic`, `npm.cmd run test:chain`, `npm.cmd run test:e2e` |
| `frontend/` | Live Gateway, flows, receipts, outage, anchor, fields | `npm.cmd run test:gateway`, `npm.cmd run test:flows`, `npm.cmd run test:receipts`, `npm.cmd run test:outage`, `npm.cmd run test:anchor`, `npm.cmd run test:fields` |

### Supplemental manual-environment API and chain checks

| Operator-reported check set | Retained assertions | Exact script and transcript availability |
| --- | --- | --- |
| Revoked-grant replay **5/5** | Confirmed revoke, authenticated **403**, zero clinical rows and no new release or block. The prior verified receipt remained visible as recorded in Section 8. | Original script and complete executable transcript not found in the repository or local evidence directory. |
| Duplicate Research export **10/10** | Authenticated **403** after settlement, without an additional release, settlement, payment or block. Section 9 records the observed balances. | Original script and complete executable transcript not found in the repository or local evidence directory. |
| Record version integrity **13/13** | The thirteen assertions in Section 10 cover registration, distinct versions, predecessor and ownership, digests, immutable grant scopes, release joins, exact receipt commitments and no state mutation. | Original script and complete executable transcript not found in the repository or local evidence directory. |

The operator's summaries retain the observed outcomes. Exact commands, original scripts and per-assertion executable transcripts for these three manual sets are unavailable in the inspected material.

## 15. Phase 6 handoff

1. **Preserve the record.** Retain the original failed A5 attempt, separate corrected retest, selected check counts and private-file hash inventory. Where available, attach sanitised operator transcripts for the manual controls and for flows/anchor process outcomes.
2. **Resolve the most material evidence gaps.** At a nominated, isolated baseline capture the persisted-KEK restart context, measured first protected byte and confirmed anchor order, expiry and revoke-before-final-check transitions, real post-start interrupted delivery and the applicable settlement decision. Reconcile the canonical query windows, full Research settlement and marker variants, manual version-freshness evidence, and the Research UI synchronization finding.
3. **Review acceptance against the original catalogue.** Use the per-case evidence and dependencies above to evaluate O1–O6 and S1–S12, with named peer review, representative stakeholder sessions and a named independent clean replay. Record outcome and limitations for each required gate before any final approval or release evidence is published. [Execution plan][plan] · [Story delivery record][story-record] · [Objective evaluation record][objective-record] · [Release readiness][release-checklist]

[plan]: acceptance-execution-plan.md
[readiness]: integration-readiness-assessment.md
[cases]: ../test-cases.md
[rtm]: ../requirements-traceability-matrix.md
[phase4]: environment-setup-and-smoke-test-report.md
[issue8]: ../evidence/issue-8/README.md
[issue8-manifest]: ../evidence/issue-8/evidence-manifest.json
[old-a5]: ../evidence/issue-8/rtm-validation-2026-12-02.txt
[old-backend]: ../test-reports/README.md
[old-perf]: ../test-reports/performance.md
[old-privacy]: ../test-reports/privacy-audit.md
[contract-report]: ../contracts-test-report.md
[frontend-evidence]: ../../frontend/docs/requirements-status.md
[frontend-manual]: ../../frontend/docs/manual-acceptance.md
[frontend-setup]: ../../frontend/docs/live-mode-setup.md
[mode-a]: ../demo-script.md#mode-a--reference-and-fixture-verification
[mode-b]: ../demo-script.md#mode-b--frontend-contract-and-backend-components
[live-stack]: ../../backend/src/test/java/com/careconsent/gateway/acceptance/LiveStackSupport.java
[storage-tests]: ../../backend/src/test/java/com/careconsent/gateway/acceptance/StorageAcceptanceTest.java
[privacy-test]: ../../backend/src/test/java/com/careconsent/gateway/acceptance/PrivacyAcceptanceTest.java
[perf-test]: ../../backend/src/test/java/com/careconsent/gateway/acceptance/PerformanceAcceptanceTest.java
[query-tests]: ../../backend/src/test/java/com/careconsent/gateway/release/QueryReleaseEndpointsTest.java
[ipfs-tests]: ../../backend/src/test/java/com/careconsent/gateway/storage/PrivateIpfsPipelineIntegrationTest.java
[chain-tests]: ../../backend/src/test/java/com/careconsent/gateway/chain/AnvilChainIntegrationTest.java
[chain-storage]: ../../backend/src/test/java/com/careconsent/gateway/storage/ChainAnchoredPipelineIntegrationTest.java
[gateway-runner]: ../../frontend/tests/gateway/run.mjs
[gateway-lib]: ../../frontend/tests/gateway/lib.mjs
[frontend-package]: ../../frontend/package.json
[logic-tests]: ../../frontend/tests/integration.test.mjs
[chain-persist]: ../../frontend/tests/manual-chain.test.mjs
[browser-e2e]: ../../frontend/tests/e2e/run.mjs
[flows]: ../../frontend/tests/gateway/flows.mjs
[receipt-tests]: ../../frontend/tests/gateway/receipts.mjs
[outage-tests]: ../../frontend/tests/gateway/outage.mjs
[anchor-tests]: ../../frontend/tests/gateway/anchor.mjs
[field-tests]: ../../frontend/tests/gateway/fields.mjs
[semantic-reference]: ../../semantic/tools/check.py
[semantic-tests]: ../../semantic/tests/
[foundry]: ../../contracts/foundry.toml
[contract-tests]: ../../contracts/test/
[pom]: ../../backend/pom.xml
[backend-tests]: ../../backend/README.md#build-test-run
[cases-storage]: ../test-cases.md#encryption-and-storage
[cases-consent]: ../test-cases.md#consent-and-access-control
[cases-query]: ../test-cases.md#clinical-queries
[cases-research]: ../test-cases.md#research-and-settlement
[cases-version]: ../test-cases.md#record-versioning
[cases-performance]: ../test-cases.md#performance
[cases-security]: ../test-cases.md#security-and-privacy
[access-api]: ../backend-api.md#access-requests-and-consent
[release-api]: ../backend-api.md#releases-queries-research-exports-and-receipts
[records-api]: ../backend-api.md#records
[backend-api]: ../backend-api.md
[query-fixtures]: ../../semantic/queries/README.md
[workload]: ../../acceptance/fixtures/manifest.json
[storage-negative]: ../../acceptance/fixtures/storage-negative-manifest.json
[p01]: ../../semantic/fixtures/valid/p01.fhir.json
[research-export-ui]: ../../frontend/src/components/ResearchExport.tsx
[research-requests-ui]: ../../frontend/src/pages/researcher/Requests.tsx
[page-header]: ../../frontend/src/components/PageHeader.tsx
[network-status]: ../../frontend/src/app/NetworkStatus.tsx
[release-pipeline]: ../../backend/src/main/java/com/careconsent/gateway/release/ReleasePipeline.java
[report-counting]: acceptance-execution-plan.md#7-evidence-collection-and-reporting
[story-record]: story-delivery-assessment.md
[objective-record]: objective-evaluation-record.md
[release-checklist]: release-readiness-checklist.md
