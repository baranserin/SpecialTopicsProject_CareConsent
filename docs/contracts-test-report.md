# CareConsent Smart Contracts — Verification and Traceability Test Report

- **Date:** 2026-12-01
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

### 3.3 Frontend + Anvil Integration Verification

Verified [`frontend/`](../frontend/README.md) against the exported ABIs in [`contracts/abi/`](../contracts/abi/) and the live Anvil deployment above:

- `npm run build` (`tsc --noEmit && vite build`): **passed** (0 TypeScript or bundle errors).
- `npm run test:logic`: **21 / 21 passed** (receipt commitment verification, canonical `scopeCommitment` ordering, strict `expiresAt` rules, grant-memory commitment matching).
- `npm run test:e2e` (headless Edge against Anvil + Vite): **101 / 116 checks passed**. All contract/chain integration checks passed (wallet sign-in, block refresh, `grantAccess`, `recordRelease` event indexing, `GrantAlreadyRevoked` ABI error decoding, `+40d` expiry transition, and `scopeCommitment` survival across reloads). The 15 failing checks were frontend test-harness timing, search-input event simulation, and responsive CSS-overlap assertions in [`frontend/tests/e2e/run.mjs`](../frontend/tests/e2e/run.mjs) unrelated to the smart contracts.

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
```
