# CareConsent Smart Contracts — Verification and Traceability Test Report

- **Date:** 2026-12-08
- **Baseline Commit:** `d29d2c7` (`main`, post-PR #19)
- **Author:** Hasan Samet Yurtbilir (Smart-contract developer & Test engineer)
- **Toolchain:** Foundry `v1.10.0` (`forge`, `anvil`, `cast`), Solidity `0.8.24` (EVM `paris`, optimizer `200` runs)
- **Local Development Chain:** Anvil (`chainId = 31337`, `http://127.0.0.1:8545`)
- **Contracts Covered:** `RecordRegistry`, `ConsentManager`, `ResearchSettlement` (`contracts/src/`)
- **Interface Specification:** [`docs/contract-interface.md`](contract-interface.md)

---

## 1. Executive Summary

All smart-contract unit, rejection, boundary, and cross-module end-to-end tests pass with **0 failures, 0 skipped tests, and 0 compiler or lint warnings**.

| Test Suite | File | Passed | Failed | Skipped | Focus |
|---|---|---|---|---|---|
| `RecordRegistryTest` | [`contracts/test/RecordRegistry.t.sol`](../contracts/test/RecordRegistry.t.sol) | 13 | 0 | 0 | Digest registration, corrections (`replacesVersionId`), retirement, tamper rejection |
| `ConsentManagerTest` | [`contracts/test/ConsentManager.t.sol`](../contracts/test/ConsentManager.t.sol) | 35 | 0 | 0 | Gateway allowlist, grants, ≥20 access-control checks, `T-1`/`T` expiry, revocation, receipts |
| `ResearchSettlementTest` | [`contracts/test/ResearchSettlement.t.sol`](../contracts/test/ResearchSettlement.t.sol) | 23 | 0 | 0 | Test-credit minting/escrow, refusal & expiry refunds, idempotent settlement matrix |
| `CareConsentE2E` | [`contracts/test/CareConsentE2E.t.sol`](../contracts/test/CareConsentE2E.t.sol) | 5 | 0 | 0 | Exact `P01` 64-hex `versionId` alignment, 30-day clinician demo, correction/revoke, research E2E |
| **Total** | — | **76** | **0** | **0** | **100% passing (`forge test -vvv`)** |

---

## 2. Proposal Traceability Matrix (Objectives, Stories, Test Cases)

| Proposal ID | Requirement / Scenario | Contract & Test Coverage |
|---|---|---|
| **O2 / S2 / TC2** | Register encrypted envelope SHA-256 digest; reject mutated digests and invalid inputs | `RecordRegistryTest`: `test_RegisterInitialVersion_SucceedsAndEmitsEvent`, `test_RegisterVersion_RevertsOnZeroVersionId`, `test_RegisterVersion_RevertsOnZeroCiphertextDigest`, `test_RegisterVersion_RevertsOnDuplicateVersionId`, `test_VerifyDigest_ReturnsFalseForTamperedZeroOrUnknownVersion` |
| **S11 / TC11** | Create a corrected version without mutating prior commitments; old grants do not auto-expand | `RecordRegistryTest`: `test_RegisterCorrectionVersion_PreservesOriginalCommitment`, `test_RegisterVersion_RevertsWhenReplacedVersionMissing`, `test_RegisterVersion_RevertsWhenReplacingAnotherPatientsVersion` · `ConsentManagerTest`: `test_AccessMatrix_ScopeMismatchOrExcludedCorrectionVersionDenied` · `CareConsentE2E`: `test_E2E_CorrectionVersionAndConcurrentRevocationFailClosed` |
| **O3 / S3 / S5 / TC3** | Enforce recipient, purpose, immutable `scopeCommitment`, and strict expiry (`block.timestamp < expiresAt`: `T-1` passes, `T` fails) | `ConsentManagerTest`: `test_GrantAccess_*`, `test_AccessMatrix_MissingGrantReturnsNotFoundAndFalse`, `test_AccessMatrix_ValidTreatmentGrantAuthorizesExactTuple`, `test_AccessMatrix_WrongGranteeDenied`, `test_AccessMatrix_TreatmentGrantDoesNotAuthorizeResearch`, `test_AccessMatrix_ResearchGrantDoesNotAuthorizeTreatment`, `test_AccessMatrix_StrictExpiryBoundary_TMinusOnePassesAndTFails` · `CareConsentE2E`: `test_E2E_ThirtyDayClinicianDemoFlowAndAutomaticExpiry` |
| **S4 / TC4** | Patient revocation blocks future `recordRelease` calls including concurrent revoke-before-release | `ConsentManagerTest`: `test_RevokeGrant_OwnerRevokesActiveGrantAndBlocksAccess`, `test_RevokeGrant_RevertsForNonOwner`, `test_RevokeGrant_RevertsWhenAlreadyRevoked`, `test_RevokeGrant_RevertsWhenAlreadyExpired`, `test_RecordRelease_RevertsOnConcurrentRevokeBeforeFinalCheck` · `CareConsentE2E`: `test_E2E_CorrectionVersionAndConcurrentRevocationFailClosed` |
| **S8 / TC8** | Gateway-only release receipt anchoring and commitment verification (`verifyReceiptCommitment`); historical receipts survive revocation/expiry | `ConsentManagerTest`: `test_RecordRelease_AuthorizedGatewayAnchorsReceiptAndReconciles`, `test_RecordRelease_RevertsForUnauthorizedCallerAndDeauthorizedGateway`, `test_RecordRelease_RevertsOnZeroIdsOrDuplicateReleaseId`, `test_RecordRelease_RevertsAtExactExpiryBoundary`, `test_RecordRelease_RevertsOnGranteePurposeOrScopeMismatch`, `test_HistoricalReceiptRemainsVerifiableAfterGrantRevokedOrExpired` |
| **O5 / S9 / S10 / TC9 / TC10** | Separate `Purpose.Research` approval, valueless test-credit escrow, patient refusal & expiry refunds, and one-time idempotent settlement per `releaseId` | `ResearchSettlementTest`: `test_FundResearchRequest_*`, `test_RefuseResearchRequest_*`, `test_RefundExpiredRequest_*`, `test_SettleResearch_NominalApprovedExportCreditsPatientOnce`, `test_SettleResearch_RevertsOnDuplicateReleaseIdRetry`, `test_SettleResearch_RevertsWhenRequestAlreadySettledWithDifferentReleaseId`, `test_SettleResearch_RevertsForUntrustedAttesterOrDeauthorizedGateway`, `test_SettleResearch_RevertsWhenReleaseNotAttestedOnConsentManager`, `test_SettleResearch_RevertsOnTreatmentGrantRelease`, `test_SettleResearch_EnforcesRequestExpiryBoundary`, `test_SettleResearch_RevertsWhenGrantExpiredAfterReleaseRecorded`, `test_SettleResearch_RevertsWhenGrantRevokedAfterReleaseRecorded`, `test_SettleResearch_RevertsOnPatientResearcherOrScopeMismatch` · `CareConsentE2E`: `test_E2E_CompensatedResearchSharingIdempotentSettlementAndRefunds` |

### 2.1 `TC-CON-003` — Contract Caller-Restriction Acceptance Evidence (`C24–C27`)

Re-verified on `main` (`03a7d89`) via `forge test --match-contract ConsentManagerTest -vvv` (**35 / 35 passed**, 0 failures, 0 skipped):

| Case | Foundry Test | Callers & Action | Observed Revert / Event & State | Status |
|---|---|---|---|---|
| **C24** | `test_RevokeGrant_RevertsForNonOwner` | Non-owners (`CLINICIAN_A`, `GATEWAY`, `ATTACKER`) call `revokeGrant(GRANT_1)` on active `PATIENT` grant | Reverts with `NotGrantOwner(GRANT_1, caller)` for every non-owner; grant remains active and unchanged | **Passed** (contract) |
| **C25** | `test_RecordRelease_RevertsForUnauthorizedCallerAndDeauthorizedGateway` | Non-allowlisted accounts (`PATIENT`, `CLINICIAN_A`) call `recordRelease(...)` with valid active grant tuple | Reverts with `UnauthorizedGateway(caller)`; `consent.releaseExists(RELEASE_1) == false` | **Passed** (contract) |
| **C26** | `test_RecordRelease_RevertsForUnauthorizedCallerAndDeauthorizedGateway` | `ADMIN` calls `setGatewayAuthorization(GATEWAY, false)`, then `GATEWAY` calls `recordRelease(...)` | Reverts with `UnauthorizedGateway(GATEWAY)`; no `ReleaseRecorded` event and `releaseExists(RELEASE_1) == false` | **Passed** (contract) |
| **C27** | `test_RecordRelease_RevertsOnConcurrentRevokeBeforeFinalCheck` | `PATIENT` calls `revokeGrant(GRANT_1)` before expiry, then allowlisted `GATEWAY` calls `recordRelease(...)` | Owner revocation succeeds; subsequent `recordRelease` reverts with `GrantIsRevoked(GRANT_1)` and `releaseExists(RELEASE_1) == false` | **Passed** (contract) |

### 2.2 `TC-RES-001` — Contract-Level Settlement & Balance Reconciliation Matrix (`R01–R10`)

Re-verified on `main` (`03a7d89` and re-confirmed at `d29d2c7`) via `forge test --match-contract ResearchSettlementTest -vvv` (**23 / 23 passed**, `INITIAL_CREDITS = 500`, `RESEARCH_FEE = 150`, 0 clinical fields on chain; full Foundry regression **76 / 76 passed**). Backend gateway HTTP export projection and settlement orchestration (`ReleasePipeline`, `ResearchExportEndpointsTest`) are now merged on `main` (`d29d2c7`); frontend UI wiring for live terms, requests, and receipt verification remains tracked under `IR-02` / `IR-03`.

| Scenario | Foundry Test | Observed Balances (`RESEARCHER` / `PATIENT`) | Observed Outcome / Revert & Events | Contract Status |
|---|---|---|---|---|
| **R01** | `test_SettleResearch_NominalApprovedExportCreditsPatientOnce` | `500 → 350` / `0 → 150` | Emits `ResearchSettled(RELEASE_1, REQUEST_1, GRANT_RESEARCH, PATIENT, RESEARCHER, 150, GATEWAY, settleTime)`; `isReleaseSettled == true`, `RequestStatus.Settled` | **Passed** |
| **R02** | `test_FundResearchRequest_RevertsOnInsufficientCredits` | `500 → 500` / `0 → 0` | Attempting `501` credits reverts with `InsufficientTestCredits(RESEARCHER, 501, 500)`; no escrow or request created | **Passed** |
| **R03** | `test_RefuseResearchRequest_PatientRefusesAndRefundsResearcher` & `test_SettleResearch_RevertsWhenRequestMissingRefusedOrRefunded` | `500 → 350 → 500` / `0 → 0` | `refuseResearchRequest` emits `ResearchRequestRefused` and refunds `150` to `RESEARCHER`; settlement reverts with `RequestAlreadyRefused(REQUEST_1)` | **Passed** |
| **R04a** | `test_SettleResearch_EnforcesRequestExpiryBoundary` | `350` escrowed / `0 → 0` (`REQUEST_1` at `T`); `150` on `REQUEST_2` at `T-1` | At `block.timestamp == reqExpiresAt`, `settleResearch` reverts with `RequestIsExpired(REQUEST_1)`; fresh `REQUEST_2` succeeds at `T - 1` | **Passed** |
| **R04b** | `test_SettleResearch_RevertsWhenGrantExpiredAfterReleaseRecorded` | `350` escrowed / `0 → 0` | With `reqExpiresAt > grantExpiresAt`, warping to `grantExpiresAt` causes `settleResearch` to revert with `GrantIsExpired(GRANT_RESEARCH)` | **Passed** |
| **R05** | `test_SettleResearch_RevertsOnTreatmentGrantRelease` | `350` escrowed / `0 → 0` | Settlement referencing a `Purpose.Treatment` release reverts with `NotResearchPurpose(GRANT_TREATMENT, Purpose.Treatment)`; `isReleaseSettled == false` | **Passed** |
| **R06** | `test_SettleResearch_RevertsOnPatientResearcherOrScopeMismatch` | `350` escrowed / `0 → 0` | Mismatched patient (`PatientMismatch`), researcher (`ResearcherMismatch`), or scope (`ScopeMismatch`) all revert without crediting `PATIENT` | **Passed** |
| **R07** | `test_SettleResearch_RevertsWhenReleaseNotAttestedOnConsentManager` | `350` escrowed / `0 → 0` | Unattested `RELEASE_1` reverts with `ReleaseNotAttested(RELEASE_1)` | **Passed** |
| **R08** | `test_SettleResearch_RevertsForUntrustedAttesterOrDeauthorizedGateway` | `350` escrowed / `0 → 0` | Non-allowlisted `ATTACKER` and deauthorized `GATEWAY` revert with `UnauthorizedGateway(caller)` | **Passed** |
| **R09a / R09b** | `test_SettleResearch_RevertsOnDuplicateReleaseIdRetry` | `200` (2 funded reqs) / `0 → 150` (once) | Same-request retry (`R09a`) and cross-request reuse of `RELEASE_1` on `REQUEST_2` (`R09b`) both revert with `ReleaseAlreadySettled(RELEASE_1)` | **Passed** |
| **R10** | `test_SettleResearch_RevertsWhenRequestAlreadySettledWithDifferentReleaseId` | `350` escrowed / `0 → 150` (once) | Second `RELEASE_2` for settled `REQUEST_1` reverts with `RequestAlreadySettled(REQUEST_1)`; `isReleaseSettled(RELEASE_2) == false` | **Passed** |

---

## 3. Cross-Module Alignment Evidence

### 3.1 Semantic Fixture `versionId` Alignment (`semantic/fixtures/valid/p01.ttl`)

`CareConsentE2E.test_E2E_CrossModuleVersionIdAlignmentWithP01Fixtures` verifies bit-for-bit equality between `sha256("CareConsent:Version:v1:fixture:<label>")` and the 64-hex version IRIs generated by [`semantic/tools/semref.py`](../semantic/tools/semref.py) in [`semantic/fixtures/valid/p01.ttl`](../semantic/fixtures/valid/p01.ttl):

| Fixture Resource | Canonical `bytes32 versionId` |
|---|---|
| `P01/ms01` | `0xfca8e7e412c23f4a20dbc00a57e92119043ed868d48bbcbcdd111cf825d9d2cd` |
| `P01/ms04` | `0xd48670f3190bb9e2089efd7c3c09d6bc712381fab2eeb214643155d065a2a5ca` |
| `P01/ms05` | `0x4df60a40ccce78f06ef9271a5845ced190e6bedaf0796e07ffbf705817ca6b15` |
| `P01/a01` | `0x4c324a13f8ac4978515a42ae7abcff492acc69e578d26cce1b8124d6ba3da4bd` |
| `P01/c01` | `0x898377b301b749eebcf96ae7b008a76ac0631adcca64fd89358e24cd3b36ba72` |

### 3.2 Live Anvil Deployment Verification (`chainId = 31337`)

Executed `contracts/script/DeployCareConsent.s.sol:DeployCareConsent` against a local Anvil instance with deployer Account `#0` (`0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266`):

- `RecordRegistry`: `0x5FbDB2315678afecb367f032d93F642f64180aa3`
- `ConsentManager`: `0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512`
- `ResearchSettlement`: `0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0`

Verified post-deployment on-chain state via `cast call`:
- `ConsentManager.authorizedGateways(0x70997970C51812dc3A010C7d01b50e0d17dc79C8)` → `true`
- `ResearchSettlement.consentManager()` → `0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512`
- `ResearchSettlement.creditBalances(0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65)` → `1000`

### 3.3 Frontend + Anvil Integration Verification (Updated Through PR #16 / `main` `03a7d89`)

Re-verified [`frontend/`](../frontend/README.md) on `main` (`03a7d89`) against [`contracts/abi/`](../contracts/abi/) and Anvil (`chainId = 31337`):

- `npm run build` (`tsc --noEmit && vite build`): **passed** (`6.29s`, 0 TypeScript or bundle errors).
- `npm run test:logic` (`tests/logic.test.mjs` + `tests/gateway.test.mjs`): **76 / 76 passed** (canonical `scopeCommitment`, receipt verification, strict `expiresAt`, grant-memory privacy, nonce/timeout diagnosis, researcher S10 ledger, and gateway client contracts).
- `npm run test:chain` (`tests/manual-chain.test.mjs`): **14 / 14 passed** (manual Anvil persistence across save/restart/crash, nonce continuity, and real-time clock advancement without mutating prior blocks).
- `npm run test:e2e` (headless Edge against Vite on `http://localhost:5173` and isolated Anvil on `http://127.0.0.1:8546`): **273 / 273 passed** once Vite dev server was pre-warmed (an initial cold-start run failed at `16/43` on `My records` because `tests/e2e/run.mjs` waits a fixed `500 ms` after navigating while `loadPatientRecords` simulates a `400 ms` mock latency). All Patient, Clinician, Researcher, `ResearchSettlement` (fund/refuse/refund/settle), wallet session, WCAG 2.1 AA, and responsive checks passed.

### 3.4 Backend Web3j EVM Adapter & Storage Pipeline Verification (E2 Second Member Review)

Reviewed and executed Bahattin Baran Serin's Java 21 / Spring Boot / Web3j EVM adapter in [`backend/`](../backend/pom.xml) as second member of Epic E2 (`Encrypted storage and record verification`):

- **ABI & Interface Alignment ([`ChainClient.java`](../backend/src/main/java/com/careconsent/gateway/chain/ChainClient.java)):** Maven packages the contract ABIs directly from [`contracts/abi/`](../contracts/abi/) (`backend/pom.xml` resource mapping; zero copied ABI drift). At startup, `requireExpectedAbi()` validates all 13 contract function signatures and tuple return shapes (`RecordRegistry`: `versionExists`, `getVersion`, `verifyDigest`; `ConsentManager`: `getGrant`, `getGrantStatus`, `isAccessAuthorized`, `releaseExists`, `verifyReceiptCommitment`, `authorizedGateways`, `recordRelease`; `ResearchSettlement`: `getRequest`, `isReleaseSettled`, `settleResearch`), failing closed if an ABI drifts.
- **Canonical `scopeCommitment` & Revert Safety:** [`ScopeCommitmentTest.java`](../backend/src/test/java/com/careconsent/gateway/chain/ScopeCommitmentTest.java) (**7 / 7 passed**) confirms bit-for-bit parity with `frontend/src/types/models.ts` and Foundry `cast keccak`/`abi-encode` vectors (`keccak256(abi.encode(patient, sortedVersionIds))`, unsigned ascending sort, empty/zero/duplicate rejection). [`ContractAbiTest.java`](../backend/src/test/java/com/careconsent/gateway/chain/ContractAbiTest.java) (**8 / 8 passed**) and `RevertDecoder` map 4-byte custom error selectors across all three contracts without leaking revert arguments or gateway private keys.
- **Fail-Closed & Privacy Verification:** [`ChainConfig.java`](../backend/src/main/java/com/careconsent/gateway/chain/ChainConfig.java) enforces bounded RPC timeouts with no HTTP body logging; [`ChainClientReadTest.java`](../backend/src/test/java/com/careconsent/gateway/chain/ChainClientReadTest.java) (**7 / 7 passed**) verifies block-pinned snapshot reads (`now == expiresAt` treated as `EXPIRED`) and fail-closed `ChainUnavailableException` on wrong chain ID or unreachable RPC; [`PipelineLogLeakTest.java`](../backend/src/test/java/com/careconsent/gateway/storage/PipelineLogLeakTest.java) (**1 / 1 passed**) verifies that `DEBUG` logs never leak clinical plaintext, CIDs, full addresses/digests, wrapped keys, or the KEK.

Observed independent backend Maven test results on `main` (`d29d2c7`, Eclipse Temurin JDK `21.0.13.1`):

| Backend Verification Suite | Command | Passed | Failed | Skipped | Focus |
|---|---|---|---|---|---|
| Default gateway suite (post-PR #19) | `.\mvnw.cmd test` | 431 | 0 | 0 | 50 test classes covering wallet auth, Jena FHIR/RDF/SHACL import & T1–T5 query, `ConsentGuard` decision matrix, access requests, sealed scopes, protected query/research release, receipts, AES-GCM/H2 storage, and EVM client/ABI units |
| Live Anvil chain suite (`@Tag("chain")`) | `.\mvnw.cmd test -Dgroups=chain -DexcludedGroups=` | 9 | 0 | 0 | [`AnvilChainIntegrationTest`](../backend/src/test/java/com/careconsent/gateway/chain/AnvilChainIntegrationTest.java) (**6 / 6**), [`ChainAnchoredPipelineIntegrationTest`](../backend/src/test/java/com/careconsent/gateway/storage/ChainAnchoredPipelineIntegrationTest.java) (**3 / 3** — confirms store → register → grant → load → `recordRelease` zero plaintext/CID/wrapped-key/nonce leakage in tx inputs and event logs) |

### 3.5 Post-PR #19 Protected Release & Research Settlement Bridge Review (E3/E6 Lead Verification)

Reviewed and independently executed the newly merged gateway enforcement and settlement layer (`gateway_api`, PR #19 `d29d2c7`) against `ConsentManager` and `ResearchSettlement`:

- **Release State Machine ([`ReleasePipeline.java`](../backend/src/main/java/com/careconsent/gateway/release/ReleasePipeline.java)):** Enforces `Requested → Checked → Prepared → Rechecked → ReceiptConfirmed → ResponseAttempted`. Denials at initial `ConsentGuard` touch no keys; a `Rechecked` pass verifies the exact `scopeCommitment` and version list at a fresh snapshot before anchoring; `anchor(...)` seals `ReleaseReceipt` under the KEK and waits for a mined `ConsentManager.recordRelease(...)` receipt; only a completed write triggers `ResearchSettlement.settleResearch(...)` (interrupted exports stay `DELIVERY_UNCONFIRMED` with settlement `WITHHELD` per `K4`, and `reconcileSettlement` checks `anchors.isReleaseSettled(...)` on chain before retrying `UNCERTAIN` settlements).
- **Receipt & Projection Controls ([`ReceiptService.java`](../backend/src/main/java/com/careconsent/gateway/release/ReceiptService.java), [`ResearchProjection.java`](../backend/src/main/java/com/careconsent/gateway/release/ResearchProjection.java)):** `ReceiptService` lists owner-only receipts and reconciles `SHA-256(encryptedReceipt)` with `ReleaseRecorded` (`verified`, `mismatch`, `no-chain-event`, `unavailable`). `ResearchProjection` restricts exports to `AccessRequestService.RESEARCH_FIELDS` and strips direct identifiers/free text (`DROPPED_KEYS`) at every JSON nesting depth.
- **Verified E3 / E6 Gateway Suites (subset of the 431/431 Maven run):** [`ConsentDecisionMatrixTest`](../backend/src/test/java/com/careconsent/gateway/access/ConsentDecisionMatrixTest.java) (**27 / 27**), [`AccessEndpointsTest`](../backend/src/test/java/com/careconsent/gateway/access/AccessEndpointsTest.java) (**13 / 13**), [`ScopeManifestTest`](../backend/src/test/java/com/careconsent/gateway/access/ScopeManifestTest.java) (**9 / 9**), [`QueryReleaseEndpointsTest`](../backend/src/test/java/com/careconsent/gateway/release/QueryReleaseEndpointsTest.java) (**21 / 21**), [`ReceiptsEndpointTest`](../backend/src/test/java/com/careconsent/gateway/release/ReceiptsEndpointTest.java) (**9 / 9**), and [`ResearchExportEndpointsTest`](../backend/src/test/java/com/careconsent/gateway/release/ResearchExportEndpointsTest.java) (**14 / 14** — covering `R01`, `R03–R07`, `R09a/b`, `R10`, `TC-RES-002 P01–P05`, `TC-ERR-002`, and `TC-ERR-003`).

---

## 4. Privacy and Scope Boundary Audit (`DoD4` / `G6`)

Inspected all contract storage fields, function arguments, events, and test fixtures (`CareConsentE2E.test_E2E_PrivacyBoundaryAcrossAllThreeContracts`):
- **No clinical plaintext** (FHIR JSON, RDF triples, diagnoses, medications, patient names, or birth dates) is stored in or emitted by any contract.
- **No raw IPFS CIDs or AES-256-GCM keys** are accepted or persisted on chain.
- Only opaque `bytes32` identifiers/commitments, development wallet addresses, `Purpose` / `GrantStatus` / `RequestStatus` enums, `uint64` timestamps, and valueless local test-credit balances are stored on chain.

---

## 5. Reproduction Commands

```bash
# 1. Run all smart-contract formatting, build, and test checks
cd contracts
forge fmt --check
forge build
forge test -vvv

# 2. Deploy to a fresh local Anvil node (in a separate terminal: anvil)
forge script script/DeployCareConsent.s.sol:DeployCareConsent \
  --rpc-url http://127.0.0.1:8545 \
  --private-key 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80 \
  --broadcast

# 3. Run backend gateway unit + live Anvil (@Tag("chain")) integration tests (requires JDK 21)
cd ../backend
.\mvnw.cmd test
.\mvnw.cmd test -Dgroups=chain -DexcludedGroups=
```
