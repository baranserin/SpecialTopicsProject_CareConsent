# CareConsent final test report

**SEN0401 · Special Topics: Blockchain · Fall 2026–2027**

## v1.0.1 verification

**1,310 of 1,310 checks passed across the selected suites.** The [release run](runs/2026-12-18-264ca10/) covers **742** checks on [`264ca10`](https://github.com/baranserin/SpecialTopicsProject_CareConsent/commit/264ca10aa800292c498eb205127222a70b52c1b9). The remaining **568** are retained browser results. The [gateway report](s12-gateway-evidence.md) explains the S7 and S12 evidence and the limits of S9 approval.

| Suite | Passed | Evidence |
|---|---:|---|
| Backend default | 452 | [Class counts](runs/2026-12-18-264ca10/backend-counts.csv) |
| Backend integration | 18 | Real Anvil and private Kubo tests, including three [outage and retry cases](s12-gateway-evidence.md#22-s12-clause-by-clause-evidence-table) |
| Backend acceptance | 5 | [Storage, privacy and 100 timed queries](runs/2026-12-18-264ca10/) |
| Contracts | 76 | Four Foundry suites |
| Semantic | 69 | 39 reference checks and 30 unit tests |
| Frontend logic | 122 | Type check also passed |
| Frontend browser suites | 568 | [13 December run](../../frontend/docs/test-evidence/2026-12-13-8a724b8/README.md), rows 4–14, with an earlier gateway |
| **Total** | **1,310** | **475 backend + 76 contracts + 69 semantic + 690 frontend** |

Each suite contributes once. We excluded repeated executions, the earlier 122 frontend logic results, type checking, builds and individual latency samples. S7 and S12 remain partly delivered pending team checks.

## v1.0.0 historical baseline

The team recorded **1,305 passing checks out of 1,305** across four components.
The total combines runs on different dates and revisions. It counts each selected suite once.
It excludes earlier runs of the same suite, build steps and manual walkthroughs. The 1,000 storage
round trips and 100 latency samples are observations within tests and add no extra tests to the total.

| Component and run | Passed | Run | Evidence |
|---|---:|---:|---|
| Backend · Maven default suite, 16 Dec | 450 | 450 | [53 test classes](backend-test-counts.csv) · [Import recovery PR](https://github.com/baranserin/SpecialTopicsProject_CareConsent/pull/37) |
| Backend · Anvil and private IPFS integration, 7 Dec | 15 | 15 | [9 chain and 6 IPFS tests](backend-test-counts.csv) |
| Backend · live acceptance, 7 Dec | 5 | 5 | [Storage, privacy and latency outputs](runs/2026-12-07-b24a5a9/) |
| Contracts · Foundry | 76 | 76 | [Contract regression report](../contracts-test-report.md) |
| Semantic · reference checks | 39 | 39 | [Runtime validation](../final/runtime-validation-report.md) |
| Semantic · Python unit tests | 30 | 30 | [Runtime validation](../final/runtime-validation-report.md) · [Tests](../../semantic/tests/) |
| Frontend · 12 automated suites, 13 Dec | 690 | 690 | [Suite results and logs](../../frontend/docs/test-evidence/2026-12-13-8a724b8/README.md) |
| **Total** | **1,305** | **1,305** | **470 backend + 76 contracts + 69 semantic + 690 frontend** |

The [backend counts](backend-test-counts.csv) come from 60 retained Maven Surefire XML reports.
The dates are the local report modification dates. All 60 reports show zero failures, errors and
skips. The CSV contains only dates, suite groups, class names and counts.

## How to interpret the results

These checks cover a local academic prototype with synthetic records, private Kubo nodes,
Anvil and valueless credits. The [objective evaluation](../final/objective-evaluation-record.md)
distinguishes controlled checks from live measurements. The final submission records partial
delivery for S7 and S12. The aggregate alone cannot establish end-to-end acceptance of every story.

For setup and test commands, see the [backend](../../backend/README.md),
[contracts](../../contracts/README.md), [semantic module](../../semantic/README.md)
and [frontend](../../frontend/README.md) guides.

## Backend acceptance reports

Results of the backend's acceptance runs against the real local stack. Each report states the commit,
the environment and the exact command, and links the raw output of that run. The raw files contain counts,
timings, opaque identifiers and shortened version ids only: no CID, key, nonce, clinical value or wallet
secret.

| Report | Test cases | Objective | Result |
|---|---|---|---|
| [Storage acceptance](storage-acceptance.md) | TC-STO-001, TC-STO-002 | O2 | 1,000 / 1,000 round trips; 20 / 20 ST-X variants and 3 / 3 registry subcases rejected as specified |
| [S2 delivery evidence](s2-delivery-evidence.md) | TC-STO-001–003, TC-SEC-001, F03 | O2 / S2 | DoD1–DoD6 evidence package; adds TC-STO-003 manifest/key boundary & F03 unwrap-failure suite (438/438 default Maven tests on 15 Dec 2026) |
| [S11 correction evidence](s11-correction-evidence.md) | TC-VER-001, TC-CON-002, S11-DoD4 | O2–O3 / S11 | DoD1–DoD6 evidence package; adds same-pair DEK/nonce/CID freshness, V2-under-V1 guard denial & planted-marker suite (443/443 default Maven tests on 16 Dec 2026) |
| [S12 gateway evidence & final backend run](s12-gateway-evidence.md) | TC-ERR-001–003, TC-AUD-002 H07, TC-QRY-003, S9 | O4–O5 / S12, S9, S7 | Gateway-side S12 evidence (F03, cleanup, real-Anvil RPC outage & recovery, same-releaseId settlement idempotency, post-anchor interruption), S9 sequential grant reuse denial, S7 concurrent patient isolation, clean Windows demo check, and 18 Dec live run ([cross-ref: frontend S8/S12 evidence](../../frontend/docs/story-evidence-s8-s12.md)) |
| [Privacy audit](privacy-audit.md) | TC-SEC-001 | O2–O5 | 0 forbidden values on 8 surfaces for 10 marker classes |
| [Release latency](performance.md) | TC-PERF-001 | O4 | 100 / 100 complete, 100 receipts anchored, nearest-rank p95 = 439 ms (7 Dec) / 409 ms (18 Dec; threshold 3 s) |

### Live run on 7 December 2026

| Item | Value |
|---|---|
| Commit | `b24a5a98c33bb6c2d99c419411932c25c23eb905` (branch `gateway_api`), clean working tree |
| Command | `cd backend; ./mvnw test -Dgroups=acceptance -DexcludedGroups=` (5 tests, 0 failures, about 4 minutes) |
| Stack | Gateway on a random local HTTP port (Spring Boot 4.1.2, JDK Eclipse Adoptium 21.0.13), private Kubo 0.43.1 nodes A (:5001) and B (:5002) with one peer each, a fresh `anvil/v1.9.0` chain 31337 with the contracts deployed by `scripts/chain/deploy-local.sh` |
| Machine | Windows 11 10.0 amd64, AMD64 Family 23 Model 96 (16 logical processors), JVM max heap 3,936 MiB |
| Inputs | `acceptance/fixtures/manifest.json` sha256 `d43fbf67…0e46`, `storage-negative-manifest.json` sha256 `960e3b56…a41a`, `semantic/fixtures/valid/p01.fhir.json`, `p02.fhir.json` |
| Raw output | [`runs/2026-12-07-b24a5a9/`](runs/2026-12-07-b24a5a9/) |

Nothing in the gateway is replaced for these runs. The tests wrap four real beans (AES-GCM cipher, key
service, IPFS object store, chain adapter) in Mockito spies. A spy calls the real code. It is used only to
observe the order of calls and to inject the faults that TC-STO-002 prescribes. Patient wallets are new
random keys for each run, held in memory only. The clinician and researcher are Anvil's public
development accounts #3, #4 and #7.

The same commit also passed the default suite (`./mvnw test`, 431 tests) and the live `ipfs` and `chain`
groups (`-Dgroups=ipfs,chain`, 15 tests) on the same stack.

### Follow-up verification run on 18 December 2026

The historical **1,305 / 1,305** total above (`v1.0.0`, `6b8544b`) is preserved as the tagged baseline. On **18 December 2026** (from `main` `bc9a488b6cffb446874626cc69711d4ca72c6fca` with the backend/demo candidate updates in [`s12-gateway-evidence.md`](s12-gateway-evidence.md)), Bahattin Baran Serin re-executed the backend, contracts, semantic, and frontend unit suites without double-counting targeted S12 runs:

| Group | Passed / Run | Evidence |
|---|---:|---|
| Backend · Maven default suite (`.\mvnw.cmd test`, 53 classes) | 452 / 452 | [`s12-gateway-evidence.md`](s12-gateway-evidence.md#6-final-regression-and-openapi-results-18-december-2026) (+2 tests: S9 per-request grant reuse, S7 concurrent `TC-QRY-003`) |
| Backend · live `ipfs,chain` integration (`-Dgroups=ipfs,chain`, 5 classes) | 18 / 18 | Includes new real-Anvil `ChainOutageAndRetryIntegrationTest` (3/3) |
| Backend · live `acceptance` (`-Dgroups=acceptance`, 3 classes) | 5 / 5 | [`runs/2026-12-18-final/`](runs/2026-12-18-final/) (`1,000/1,000` round trips, `20/20` ST-X + `3/3` registry, `0/78` privacy, `100/100` latency p95 = **409.3 ms**) |
| Contracts · Foundry (`forge test --offline --summary`) | 76 / 76 | Unchanged since `v1.0.0` |
| Semantic · reference checks + Python unit tests | 69 / 69 | `39/39` reference + `30/30` unit; unchanged since `v1.0.0` |
| Frontend · `npm.cmd run typecheck` + `npm.cmd test` (`test:logic`) | 122 / 122 | Unit/integration subset only; Elif's full 12-suite browser run (`690/690` on 13 Dec at `8a724b8`) was not re-run in this backend pass |

Backend total on 18 December 2026: **475 / 475** (0 failures, 0 errors, 0 skipped). S7 and S12 story statuses remain `Partly delivered` until independent second-member replay and team sign-off are recorded.

### How to reproduce the live run

1. Start both IPFS nodes (`scripts/ipfs/private-ipfs.sh start`) and a **fresh** `anvil --chain-id 31337`.
2. Run `scripts/chain/deploy-local.sh`.
3. Run `cd backend && ./mvnw test -Dgroups=acceptance -DexcludedGroups=`. The results appear in
   `backend/target/acceptance/`.

Each test class reverts the chain to its starting snapshot when it finishes.
