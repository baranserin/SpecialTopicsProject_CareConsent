# S12 Gateway Evidence & Backend Final Verification Report

- **Scope:** S12 gateway failure handling, outage recovery, idempotent retry, and post-anchor interruption (`TC-ERR-001`, `TC-ERR-002`, `TC-ERR-003`, `TC-AUD-002 H07`), plus S9 per-request research consent verification, S7 concurrent patient query isolation (`TC-QRY-003`), clean Windows demo validation, and 18 December 2026 full backend regression/acceptance runs.
- **Gateway Owner:** Bahattin Baran Serin (E2 owner; architecture/integration lead).
- **Cross-reference (Frontend S8 & S12 Evidence, read-only):** [`frontend/docs/story-evidence-s8-s12.md`](../../frontend/docs/story-evidence-s8-s12.md) (Elif Naz Akdora, 2026-12-13).
- **Governance boundary:** This report provides backend/gateway verification evidence only. It does **not** alter Elif's frontend evidence, Hasan's contracts, Ayset's semantic fixtures/templates, Enes's acceptance decisions, or Workbench story statuses (`S7` and `S12` remain `Partly delivered` pending team verification, independent second-member replay, and sign-off).

---

## 1. Execution Provenance and Environment

**Release verification.** The [repeat on commit `264ca10`](runs/2026-12-18-264ca10/) includes the 452 default, 18 integration and five acceptance tests. The tables below describe the earlier candidate run. The new measurement yielded a p95 of 429.6 ms. The Windows rehearsal remains the original observation.

| Field | Value |
|---|---|
| Execution date | `2026-12-18` (UTC+03:00) |
| Base repository commit | `bc9a488b6cffb446874626cc69711d4ca72c6fca` (`main`; release tag `v1.0.0` preserved at `6b8544b5173c97c843db0f9adc56db138d85974c`) |
| JDK | Eclipse Temurin OpenJDK `21.0.13.1` (LTS) |
| Node.js | `v24.15.0` |
| Kubo (IPFS) | `0.43.1` |
| Foundry (`anvil`, `forge`, `cast`) | `1.9.0` (`6056c5845d34205a83cf7108042adb137325c9df`) |
| Python | `3.14.3` |
| Isolation | All live tests ran against ephemeral Anvil (`--chain-id 31337 --port 8546`), isolated temporary Kubo directories (`CC_IPFS_ROOT`), and an isolated temporary clean clone for Windows demo verification. Persistent `frontend/.anvil/`, `backend/data/`, `backend/.env`, and `~/.careconsent/ipfs` were not reset. |

No private keys, session tokens, raw IPFS CIDs, clinical values, or `.env` files are included in this report.

---

## 2. S12 Gateway Evidence Matrix (Responding to Frontend S12 Gaps)

In [`frontend/docs/story-evidence-s8-s12.md`](../../frontend/docs/story-evidence-s8-s12.md#s12--receive-a-clear-failure-message-when-a-safe-release-cannot-be-completed), Elif documented four gateway-side gaps plus the `H07` post-start transmission boundary that the browser alone could not produce. Every item below distinguishes **controlled-dependency checks** (MockMvc + in-process fakes) from **real-dependency checks** (real Anvil `31337`, deployed Solidity contracts, real HTTP, real Kubo) and **remaining team-level items**.

### 2.1 Baseline S12 Targeted Re-run (Before New Code/Tests, at `bc9a488`)

Command: `Push-Location backend; .\mvnw.cmd test "-Dtest=StorageAccessBoundaryTest,QueryServiceTest,QueryReleaseEndpointsTest,ReceiptsEndpointTest,ResearchExportEndpointsTest"; Pop-Location`

| Test class | Tests | Failures | Errors | Skipped | Time | Dependency mode |
|---|---:|---:|---:|---:|---:|---|
| `StorageAccessBoundaryTest` | 5 | 0 | 0 | 0 | 5.798 s | Controlled (real Spring/crypto/key/pipeline beans + `FakeKuboNode` + `FakeConsentChain` + Mockito spies) |
| `QueryServiceTest` | 16 | 0 | 0 | 0 | 0.436 s | Real Apache Jena dataset + `semantic/` queries/shapes |
| `QueryReleaseEndpointsTest` | 21 | 0 | 0 | 0 | 16.315 s | Controlled (real Spring/Jena/pipeline + `FakeKuboNode` + `FakeConsentChain`) |
| `ReceiptsEndpointTest` | 9 | 0 | 0 | 0 | 1.745 s | Controlled (real Spring/K1 receipt sealing + `FakeReleaseAnchors` + `ControlledTransmitter`) |
| `ResearchExportEndpointsTest` | 14 | 0 | 0 | 0 | 2.425 s | Controlled (real Spring/projection/pipeline + `FakeReleaseAnchors` + `ControlledTransmitter`) |
| **Baseline targeted total** | **65** | **0** | **0** | **0** | **26.719 s** | *Excluded from the final regression sum below to avoid double-counting* |

### 2.2 S12 Clause-by-Clause Evidence Table

| Test ID / Gap | Environment / Dependency Mode | Expected | Observed | Status | Evidence Path |
|---|---|---|---|---|---|
| **TC-ERR-001 F03** — Key unwrap failure (Elif gap #1) | Controlled (`StorageAccessBoundaryTest`, Mockito spy injecting `KeyServiceException` & `IntegrityException` on real `KeyService.unwrap`) | `503 UNAVAILABLE` (distinct from `200 NO_MATCH`), 0 decrypt calls, 0 datasets opened, 0 receipts/anchors, 0 settlements; safe retry succeeds when key service recovers; wrapped-key auth failure returns `409 INTEGRITY_FAILURE` | Passed across `POST /api/queries/T2`, `GET /api/records`, and `POST /api/research/exports`: `503 UNAVAILABLE`, `rows`/`records` absent, 0 `cipher.decryptEnvelope` calls, 0 `datasetsOpened` delta, 0 anchors/receipts, request stays `FUNDED`; recovery returns `200 OK`; integrity variant returns `409 INTEGRITY_FAILURE` | **Passed (controlled)** | [`StorageAccessBoundaryTest.java`](../../backend/src/test/java/com/careconsent/gateway/release/StorageAccessBoundaryTest.java#L143-L240) (`5/5`) |
| **TC-QRY-003** — Cleanup after failure (Elif gap #2) | Real Apache Jena (`QueryServiceTest`) + Controlled HTTP release path (`QueryReleaseEndpointsTest`) | `datasetsOpened == datasetsClosed` on both success and failure paths; no residual data in subsequent query | `QueryServiceTest.failureAfterCreationClosesDataset` and `brokenPayload`: `datasetsClosed` increments by 1 on failure (`opened == closed`), follow-up P03 query returns empty; `QueryReleaseEndpointsTest.revokedBeforeFinalCheck`: `openedDelta == 1`, `closedDelta == 1`; `concurrentPatientQueriesStayIsolatedAndCloseDatasets`: `openedDelta == 5`, `closedDelta == 5` (delta 0) including concurrent failure after dataset creation | **Passed (real Jena + HTTP)** | [`QueryServiceTest.java`](../../backend/src/test/java/com/careconsent/gateway/semantic/QueryServiceTest.java#L159-L208) (`16/16`) · [`QueryReleaseEndpointsTest.java`](../../backend/src/test/java/com/careconsent/gateway/release/QueryReleaseEndpointsTest.java#L204-L223) (`22/22`) |
| **TC-ERR-001 F06** — Stale / unreachable chain connection & recovery (Elif gap #3) | **Real Anvil (`31337`) + deployed contracts + real `ChainClient` + toggleable local RPC proxy** (`ChainOutageAndRetryIntegrationTest`, `@Tag("chain")`); also controlled `QueryReleaseEndpointsTest.f06` | Severing ONLY the gateway's RPC link (preserving Anvil state) returns `503 UNAVAILABLE`, 0 clinical rows, 0 new receipts/events (no stale grant cache); restoring link with valid grant succeeds with **1 new `releaseId`**, +1 receipt, +1 `ReleaseRecorded`; revoking on Anvil before retry returns `403 DENIED`, 0 rows, 0 new receipts/events | Baseline T1: `200 OK` (2 rows, 1 receipt, 1 `ReleaseRecorded`). Proxy severed: `503 UNAVAILABLE`, no `rows`, 0 new receipts, still 1 `ReleaseRecorded` on Anvil after restore. Valid retry: `200 OK`, distinct `releaseId`, 2 receipts, 2 `ReleaseRecorded`. Second outage + on-chain `revokeGrant` + restore: retry returned `403 DENIED`, no `rows`, still 2 receipts and 2 `ReleaseRecorded` | **Passed (real Anvil)** | [`ChainOutageAndRetryIntegrationTest.java`](../../backend/src/test/java/com/careconsent/gateway/release/ChainOutageAndRetryIntegrationTest.java#L326-L377) (`3/3`) |
| **TC-ERR-002** — Same `releaseId` reconciliation vs re-authorised retry (Elif gap #4) | **Real Anvil (`31337`) + deployed `ResearchSettlement`** (`ChainOutageAndRetryIntegrationTest`) + Controlled (`ReceiptsEndpointTest.uncertainAnchor`, `ResearchExportEndpointsTest`) | (a) Uncertain anchor later found on chain preserves original `releaseId` and `deliveryStatus="not-sent"`; (b) Repeating `POST /api/research/exports/{releaseId}/settlement` for the **same `releaseId`** reconciles idempotently with 0 credit delta and 0 new `ResearchSettled` events; (c) Re-exporting a settled request returns `403 DENIED`; (d) A newly authorised clinical query retry receives a **new `releaseId`** | (a) Controlled `uncertainAnchor`: `GET /api/receipts` recovers original `releaseId` as `verified` + `not-sent`, and a subsequent retry creates a new `releaseId`; (b) Real Anvil: first export credits patient `+10` (1 `ResearchSettled`), repeating `/settlement` for the **exact same `releaseId`** returns `200 settled` with `+0` credit delta and still 1 `ResearchSettled`; (c) Re-export returns `403 DENIED` with 0 new releases/events; (d) Valid clinical retry after RPC outage received a distinct `releaseId` | **Passed (real Anvil + controlled uncertain-timeout)** | [`ChainOutageAndRetryIntegrationTest.java`](../../backend/src/test/java/com/careconsent/gateway/release/ChainOutageAndRetryIntegrationTest.java#L381-L425) · [`ReceiptsEndpointTest.java`](../../backend/src/test/java/com/careconsent/gateway/release/ReceiptsEndpointTest.java#L158-L179) · [`ResearchExportEndpointsTest.java`](../../backend/src/test/java/com/careconsent/gateway/release/ResearchExportEndpointsTest.java#L224-L252) |
| **TC-ERR-003 & H07** — Pre-anchor failure control and post-anchor interruption after first bytes | **Real Anvil (`31337`) + real Tomcat HTTP + `MeasuringTransmitter` + `HttpURLConnection` wire observer** (`ChainOutageAndRetryIntegrationTest`) + Controlled (`ReceiptsEndpointTest.h07_interrupted`, `ResearchExportEndpointsTest.interruptedExport`) | Pre-anchor RPC failure (clinical + research): `503 UNAVAILABLE`, 0 transmission write attempts, 0 chain events, 0 settlement. Post-anchor interruption after first bytes: real `ReleaseRecorded` commitment matches `SHA-256(encryptedReceipt)`, history shows `verified` + `delivery-unconfirmed`, research `settlement_state = WITHHELD`, `/settlement` retry returns `403 DENIED`, 0 payment. Separate application-side bytes written from client wire-observed bytes without claiming zero bytes arrived | Pre-anchor control (both clinical & research): `503 UNAVAILABLE`, `writeAttempts == 0`, `0` `ReleaseRecorded`, `0` `ResearchSettled`, balance delta `0`. Post-anchor clinical & research interruptions: application wrote **16 bytes** before controlled `IOException`; wire observer recorded incomplete HTTP response (`0 < bytesReceived < declaredContentLength` — never claiming zero bytes reached the recipient); `GET /api/receipts` showed `verified` (`SHA-256(base64Decode(encryptedReceipt)) == receiptCommitment`) and `delivery-unconfirmed`; research `settlement_state = WITHHELD`, `isReleaseSettled = false`, `/settlement` retry returned `403 DENIED`, `0` `ResearchSettled`, balance delta `0` | **Passed (real Anvil + real HTTP)** | [`ChainOutageAndRetryIntegrationTest.java`](../../backend/src/test/java/com/careconsent/gateway/release/ChainOutageAndRetryIntegrationTest.java#L429-L529) · [`ReceiptsEndpointTest.java`](../../backend/src/test/java/com/careconsent/gateway/release/ReceiptsEndpointTest.java#L131-L142) · [`ResearchExportEndpointsTest.java`](../../backend/src/test/java/com/careconsent/gateway/release/ResearchExportEndpointsTest.java#L305-L320) |
| **TC-ERR-001 F01/F02/F04/F07/F08** — Storage missing, digest mismatch, rejected/timed-out anchor | Controlled (`QueryReleaseEndpointsTest`) + Live Kubo/Anvil (`StorageAcceptanceTest` `TC-STO-002` + Elif's `08-outage.log`) | `503 UNAVAILABLE` / `409 INTEGRITY_FAILURE` / `403 DENIED`, 0 clinical bytes sent, 0 settlement | All passed (`QueryReleaseEndpointsTest` `22/22`, `StorageAcceptanceTest` `20/20` ST-X + `3/3` registry subcases) | **Passed (live + controlled)** | [`QueryReleaseEndpointsTest.java`](../../backend/src/test/java/com/careconsent/gateway/release/QueryReleaseEndpointsTest.java#L236-L305) · [`runs/2026-12-18-final/tc-sto-002.json`](runs/2026-12-18-final/tc-sto-002.json) |
| **S12 Team & Governance Items** (independent replay, IR-01 closure record, manual M5, peer sign-off) | Team process | Independent second-member replay of new gateway suites, joint Enes/Baran IR-01 closure note, manual browser outage M5 (optional), team sign-off before changing Workbench status | Not yet completed by a second team member | **Pending (team)** | See [`docs/final/proposal-vs-final.md`](../final/proposal-vs-final.md#4-open-items-and-pending-team-actions) |

**Distinction between retry operations (TC-ERR-002):**
1. **Settlement reconciliation retry** (`POST /api/research/exports/{releaseId}/settlement`) operates on the **exact same `releaseId`** of an already-anchored research release; it checks `ResearchSettlement.isReleaseSettled(releaseId)` on chain first and never triggers a duplicate payment.
2. **Clinical query retry** (`POST /api/queries/{templateId}`) after a recoverable outage (or uncertain anchor) runs a fresh initial and final consent check and allocates a **new `releaseId`** with its own anchored receipt; if consent was revoked in the meantime, it fails closed with `403 DENIED`.

---

## 3. S9 Per-Request Research Consent Verification

**Question investigated:** When the same researcher submits two funded research requests **A** and **B** for the same patient and identical record version scope (`[P01/ms04]`) but different `studyPurpose` and `fields`, does approving only A prevent B from being exported and settled under A's grant?

### Finding and Backend Defense-in-Depth Fix

1. **Before fix:** `ConsentGuard.checkResearch` verified `(patient, researcher, Purpose.RESEARCH, scopeCommitment)` against the chain, so once `grantA` was created on `ConsentManager`, the same `grantA` could be reused across both Request A and Request B.
2. **Backend fix applied (within `backend/` only):**
   - Added `DenyReason.GRANT_ALREADY_USED` and `ReleaseRepository.researchGrantBoundToOtherRequest(grantId, requestId)` checking non-rejected (`PENDING`, `ANCHORED`, `UNCONFIRMED`) research releases in `release_receipt`.
   - Enforced at both initial check and final recheck inside `ReleasePipeline.prepareResearchExport(...)`.
3. **Reproducible test (`ResearchExportEndpointsTest.sameScopeRequestsRequireSeparateGrants`):**
   - Request A (`purposeA = "Antibiotic status audit study A"`, `fieldsA = ["status"]`) and Request B (`purposeB = "Antibiotic medication and period study B"`, `fieldsB = ["effectivePeriod", "medicationCodeableConcept", "status"]`) share `[P01/ms04]`.
   - Patient grants `grantA`. Request A exports with only `["status"]` (`200 OK`, 1 receipt, 1 settlement `+10`).
   - Researcher attempts Request B with `grantA` → **`403 DENIED`**, zero records, zero new receipts, zero new anchors, `requestB` stays `FUNDED`, balance unchanged (`+10`).
   - Patient separately grants `grantB` (`grantB != grantA`). Request B exports with B's approved fields (`effectivePeriod`, `medicationCodeableConcept`, `status`), distinct `releaseB != releaseA`, and second settlement (total `+20`, 2 settlement events).
   - Result: **Passed for sequential reuse after the first export** ([`ResearchExportEndpointsTest.java`](../../backend/src/test/java/com/careconsent/gateway/release/ResearchExportEndpointsTest.java#L363-L418)).

### Limits of the research approval check

The test covers sequential use. The database lookup and receipt insertion are separate operations. Concurrent requests have no atomic reservation of a grant. Do not claim exclusive binding under concurrent first use.

- **Pre-export ambiguity remains open across `contracts/` and `frontend/`:** `ConsentManager.grantAccess(grantId, grantee, purpose, scopeCommitment, expiresAt)` does not include `requestId` or a `termsHash`, and `frontend/src/components/ResearchRequests.tsx` approves a research request solely by calling `grantAccess` without calling a patient-authenticated gateway linking endpoint (unlike treatment's `POST /api/access-requests/{requestId}/grant`).
- Consequently, if two funded requests A and B with the exact same `(patient, researcher, scopeCommitment)` exist simultaneously and the patient signs `grantA` intending to approve A, a researcher who submits Request B **before** Request A is exported cannot be stopped by the gateway alone without a contract or frontend interface change.
- **Required cross-module change for a future release (not applied here to preserve module boundaries):** Either (a) bind `requestId` (or `termsCommitment`) inside `ConsentManager` / `ResearchSettlement` (`contracts/`, Hasan's module), or (b) add a patient-authenticated `POST /api/research-requests/{requestId}/grant` link call in `frontend/src/components/ResearchRequests.tsx` (Elif's module) paired with gateway enforcement in `ConsentGuard.checkResearch`.

---

## 4. S7 Concurrent Patient Query Isolation (`TC-QRY-003`)

- **Test:** [`QueryReleaseEndpointsTest.concurrentPatientQueriesStayIsolatedAndCloseDatasets`](../../backend/src/test/java/com/careconsent/gateway/release/QueryReleaseEndpointsTest.java#L325-L447) using test-only seam bridge [`QueryServiceTestAccess.java`](../../backend/src/test/java/com/careconsent/gateway/semantic/QueryServiceTestAccess.java).
- **Setup:** Synthetic patients `P01` (scope `P01/ms01`, `P01/ms04`, `P01/ms05`, granted to `CLINICIAN`) and `P02` (all `P02` versions, granted to `OTHER_CLINICIAN`), plus `P03` for post-failure residue checks.
- **Verified behaviour:**
  1. **Genuine concurrency:** `CyclicBarrier(2)` inside `QueryService.afterLoad` verified `maxConcurrentDatasets == 2` (both temporary Jena datasets alive simultaneously).
  2. **Strict patient, version, and column isolation:** `P01` returned only `P01/ms05`, `P01/ms04` (allowlisted T1 columns, zero `P02` IDs/markers); `P02` returned only `P02/ms01` (zero `P01` IDs/markers).
  3. **Controlled failure during concurrent execution:** Second `CyclicBarrier(2)` overlapped both requests again (`maxFaultConcurrent == 2`); `P01` threw a controlled `KeyServiceException` after dataset creation (`503 UNAVAILABLE`, zero rows, zero new receipts) while concurrent `P02` completed cleanly (`200 OK`, `P02/ms01` only, +1 receipt).
  4. **Zero residual data and zero leaked datasets:** Follow-up `P03` query returned `200 NO_MATCH` with zero `P01`/`P02` leakage; `datasetsOpenedDelta == 5`, `datasetsClosedDelta == 5`, `datasetsOpened - datasetsClosed == 0`.
- **Boundary preserved:** Short-window fixtures `QF04`, `QF09`, and `QF10` remain verified at the Jena `QueryServiceTest` boundary because the HTTP API accepts `windowEnd` for a 1-year window only. No SPARQL files, fixtures, or S7 team decisions were modified.

---

## 5. Clean Windows Demo Validation

Validated in an isolated temporary clone (`git clone --local` + `contracts/lib/forge-std` submodule + candidate changes + temporary `CC_IPFS_ROOT`) on Windows 11 PowerShell 5.1 with no pre-running chain or IPFS nodes.

### Defects Caught and Fixed During Clean-Install Testing

1. **Windows `Start-Process npm` failure (`scripts/demo/start-demo.ps1`):** Preserved and extended Baran's `npm.cmd` fix across `chain:manual`, `npm.cmd install`, and `npm.cmd start`.
2. **Cold-start deployment race (`scripts/demo/start-demo.ps1` & `scripts/demo/start-demo.sh`):** Previously, `start-demo` ran `deploy-local` as soon as `eth_chainId` answered, racing `frontend/scripts/manual-chain.mjs`'s own `DeployCareConsent.s.sol` deployment on Anvil #0 (`error code -32003: nonce too low`). Both scripts now wait for `manual-chain.mjs` to log `CareConsent manual chain on` (deployment + clock sync complete) before calling `deploy-local`.
3. **Empty `CC_KEK_PATH=` override (`backend/.env.example`):** Copying `.env.example` to `.env` as instructed by `backend/README.md` set `CC_KEK_PATH` to an empty string, overriding `application-dev.yml`'s `${CC_KEK_PATH:./data/dev.kek}` fallback and causing `POST /api/records/import` to fail closed with `503 UNAVAILABLE`. Commented out `# CC_KEK_PATH=` in `backend/.env.example` (non-dev profiles still fail closed when unset).
4. **Documentation formatting (`backend/README.md`):** Fixed the broken `frontend\node_modules` table line, separated the merged `chain:manual` / `deploy-local.ps1` commands, and added `git submodule update --init --recursive` to Step 1.

### Observed Clean-Clone Demo Results (2026-12-18)

| Check | Result |
|---|---|
| Cold boot via `.\scripts\demo\start-demo.ps1` (no chain running) | Dual private Kubo initialised & peered (`node-a :5001` peers `1`, `node-b :5002` peers `1`), `npm.cmd run chain:manual` deployed contracts cleanly (`chainId 0x7a69` / `31337`), `deploy-local.ps1 -Check` confirmed all 3 contracts + gateway signer `allowlisted: true`, `GET /api/health` = `{"status":"UP"}`, Vite `:5173` = `HTTP 200` with `import.meta.env.VITE_USE_MOCK = "false"` and `VITE_GATEWAY_URL = "http://localhost:8080"` |
| Clinical flow (real wallet sign-in + Anvil txs + live gateway) | `POST /api/records/import` stored 25 P01 versions; registered `ms01`/`ms04`/`ms05`; 30-day Treatment grant → `POST /api/queries/T1` returned `200 OK` (2 rows); `GET /api/receipts` returned `verified` + `released` with client-computed `SHA-256(base64Decode(encryptedReceipt)) == receiptCommitment == ConsentManager.getRelease`; `revokeGrant` → repeated T1 returned `403 DENIED` |
| Research flow (real wallet sign-in + Anvil txs + live gateway) | Funded request (fee 10) + fixed terms + separate `Purpose.Research` grant → `POST /api/research/exports` returned `200 OK` with only the 5 projected keys (`version`, `resourceType`, `status`, `effectivePeriod`, `medicationCodeableConcept`); patient credit balance increased by `+10` once; `/settlement` retry returned `200 settled` (+0 balance delta); second export returned `403 DENIED` |
| Stop + cold restart repeatability | Saved state (`block 14`), stopped all processes, restarted `start-demo.ps1` → IPFS peers `1`/`1`, contracts reused, Gateway `UP`, Vite `200`, both persisted receipts still `verified` (`2/2`), and a fresh post-restart grant + T1 query returned `200 OK` (1 row) |

---

## 6. Final Regression and OpenAPI Results (18 December 2026)

Each group below was executed once on the final working candidate (without counting the earlier targeted 65-test S12 baseline run). The historical `v1.0.0` baseline total (**1,305 / 1,305**) is preserved separately in [`docs/test-reports/README.md`](README.md).

| # | Directory | Command | Passed / Run | Failures / Errors / Skipped | Notes |
|---|---|---|---:|---:|---|
| 1 | `backend` | `.\mvnw.cmd test` | **452 / 452** | 0 / 0 / 0 | 53 classes (64 s); +2 tests vs `v1.0.0` (S9 + S7 concurrent); generated `backend/target/openapi.json` |
| 2 | `backend` | `.\mvnw.cmd test "-Dgroups=ipfs,chain" "-DexcludedGroups="` | **18 / 18** | 0 / 0 / 0 | 5 classes (`PrivateIpfsIntegrationTest` 3, `PrivateIpfsPipelineIntegrationTest` 3, `AnvilChainIntegrationTest` 6, `ChainAnchoredPipelineIntegrationTest` 3, `ChainOutageAndRetryIntegrationTest` 3) against isolated Kubo pair + fresh Anvil `:8546` |
| 3 | `backend` | `.\mvnw.cmd test "-Dgroups=acceptance" "-DexcludedGroups="` | **5 / 5** | 0 / 0 / 0 | 3 classes (`StorageAcceptanceTest` 3, `PrivacyAcceptanceTest` 1, `PerformanceAcceptanceTest` 1) on dedicated fresh Anvil `:8546`; raw outputs in [`runs/2026-12-18-final/`](runs/2026-12-18-final/) |
| 4 | `contracts` | `forge test --offline --summary` | **76 / 76** | 0 / 0 / 0 | 4 classes (`CareConsentE2E` 5, `RecordRegistryTest` 13, `ResearchSettlementTest` 23, `ConsentManagerTest` 35); untouched |
| 5 | `frontend` | `npm.cmd run typecheck` and `npm.cmd test` | **122 / 122** | 0 / 0 / 0 | `tsc --noEmit` clean + `test:logic` (`logic`, `gateway`, `integration`); Elif's full 12-suite 690-check browser run (`2026-12-13`, `8a724b8`) was not re-executed in this backend pass |
| 6 | Repo root | `python semantic/tools/check.py` and `python -m unittest discover -s semantic/tests` | **69 / 69** | 0 / 0 / 0 | 39 reference checks + 30 Python unit tests; untouched |

- **OpenAPI parity (`backend/target/openapi.json` vs `docs/backend-openapi.json`):** **18 paths and 18 component schemas matched** in the parsed JSON. Generated property order may vary.
- **Live acceptance highlights (`runs/2026-12-18-final/`):**
  - `TC-STO-001`: **1,000 / 1,000** encrypted round trips across 50 bundles (250 per FHIR type) + repeat-pair freshness.
  - `TC-STO-002`: **20 / 20** ST-X faults + **3 / 3** registry subcases rejected (`409`/`503`, 0 unwrap/decrypt on digest/registry faults).
  - `TC-SEC-001`: **0 / 78** forbidden marker hits across 10 marker classes × 8 surfaces.
  - `TC-PERF-001`: **100 / 100** complete, **100 / 100** anchored receipts, **nearest-rank p95 = 409.3 ms** (rank 95; threshold `<= 3,000 ms`).
