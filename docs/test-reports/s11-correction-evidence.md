# S11 Delivery Evidence — Immutable Corrected Record Versions

- **Story:** S11 — *create a corrected version without silently changing earlier records*
- **Epic & Module:** E2 — Encrypted storage and record verification
- **Owner / Deputy:** Bahattin Baran Serin / Hasan Samet Yurtbilir (contributing epics: E1, E3, E5)
- **Related Requirements:** FR-05, FR-06, FR-07, FR-08, FR-09, FR-11, FR-12, FR-15, NFR-01, NFR-05, NFR-07, NFR-10
- **Mapped Test Cases:** TC-VER-001, TC-STO-001, TC-CON-002, TC-SEC-001, TC-REP-001, TC-REP-002
- **Evidence Package Date:** 2026-12-16 (branch `test/s11-correction-evidence`, based on `main` `c58bf1f`; application runtime code unchanged since `f2dfc6c` / `v1.0.0-rc1`)

> **Approved acceptance criterion (proposal):**
> Given a registered version and a grant covering it, when I import a correction, then a new version with a fresh key and digest is created; the earlier commitment remains, and sharing the correction requires explicit inclusion in a new grant.

---

## 1. Acceptance Criterion to Evidence Mapping

| Acceptance clause | Implementation boundary | Executed evidence | Result |
|---|---|---|---|
| Importing a correction creates a new linked version (`replacesVersionId = V1`) | `RecordsController.correct`, `HealthRecordImporter.importCorrection`, `StoragePipeline.store` | `CorrectionVersioningEvidenceTest.correctionCreatesFreshVersionAndLeavesPredecessorIntact` · `StoragePipelineCorrectionTest` (`8/8`) · [Phase 5 runtime report §10](../final/runtime-validation-report.md#10-record-versioning-and-integrity) (blocks 36–40) | **Passed:** `P01/ms04` correction produces a new opaque `versionId` linked to `V1`, stays `pending` without clinical fields until on-chain registration, and groups under `V1`'s `recordKey` |
| New version uses a fresh 256-bit DEK, fresh 96-bit AES-GCM nonce, distinct CID, and distinct SHA-256 digest | `StoragePipeline.store`, `KeyService.generateDek`, `AesGcmCipher.encryptEnvelope` | `CorrectionVersioningEvidenceTest.correctionCreatesFreshVersionAndLeavesPredecessorIntact` · `StoragePipelineCorrectionTest.correctionUsesFreshDekNonceAndCidWithoutMutatingPredecessorEnvelope` | **Passed:** same-pair `V1`/`V2` checks prove distinct `versionId`, distinct unwrapped 256-bit DEK (SHA-256 fingerprint), distinct 96-bit `CCE1` GCM nonce, distinct `CID` (pinned on both nodes), distinct ciphertext bytes, and distinct `ciphertextDigest` |
| Earlier version's ciphertext, manifest row, and on-chain commitment remain unchanged | `StorageManifestRepository` (append-only), `RecordRegistry.registerVersion` | `StoragePipelineCorrectionTest` (`8/8`) · `CorrectionVersioningEvidenceTest` · [Contracts test report](../contracts-test-report.md) (`RecordRegistryTest.test_RegisterCorrectionVersion_PreservesOriginalCommitment`) · [Phase 5 runtime report §10](../final/runtime-validation-report.md#10-record-versioning-and-integrity) (`13/13`) | **Passed:** `V1`'s `storage_manifest` row, `RecordRegistry` entry, CID, and raw `CCE1` envelope bytes on both Kubo nodes remain byte-for-byte unchanged |
| Existing grant covering `V1` does **not** authorise `V2`; sharing `V2` requires explicit inclusion in a new grant | `ConsentGuard.check`, `ConsentGuard.checkWholeScope`, `ConsentManager.isAccessAuthorized`, `ReleasePipeline` | `CorrectionVersioningEvidenceTest.oldGrantExcludesCorrectionAndNewGrantExplicitlyAuthorisesV2` · [Contracts test report](../contracts-test-report.md) (`ConsentManagerTest.test_AccessMatrix_ScopeMismatchOrExcludedCorrectionVersionDenied`, `CareConsentE2E.test_E2E_CorrectionVersionAndConcurrentRevocationFailClosed`) · [Phase 5 runtime report §10](../final/runtime-validation-report.md#10-record-versioning-and-integrity) (blocks 38–40) | **Passed:** `ConsentGuard.check(v1Grant, ..., [v2])` and `[v1, v2]` return `DENY[VERSION_NOT_IN_SCOPE]` with **0** `V2` key-unwrap or decrypt calls; `POST /api/queries/T1` under `v1Grant` returns **only `V1`** (`2026-03-09T23:59:59Z`) with **0** `V2` unwrap/decrypt calls; `POST /api/research/exports` for `V2` under a `V1` grant returns `403 DENIED`; a new explicit `v2Grant` releases `V2` (`2026-03-10T23:59:59Z`) with its own anchored encrypted receipt |

---

## 2. Definition of Done Verification (DoD1–DoD6)

| DoD | Requirement | Evidence and Verification Summary | Status |
|---|---|---|---|
| **DoD1** | Nominal and refusal outcomes | **Automated (`443/443` Maven, 16 Dec 2026):** `CorrectionVersioningEvidenceTest` (`4/4`) + `StoragePipelineCorrectionTest` (`8/8`) verify canonical `P01/ms04` correction, same-pair DEK/nonce/CID/digest freshness, predecessor immutability, multi-hop correction, resource-type check, unknown/foreign predecessor refusal, `V2`-under-`V1` refusal, and explicit `V2` release. **Live Chrome/MetaMask (Enes, 12 Dec `fc930c5`):** blocks 36–40, `13/13` assertions passed. **Contracts (Hasan, 8 Dec `d29d2c7`):** `RecordRegistryTest`, `ConsentManagerTest`, `CareConsentE2E` (`76/76` Foundry). | **Supported** |
| **DoD2** | Authorisation at gateway and contract boundary | **Owner-only correction:** `CorrectionVersioningEvidenceTest.onlyOwningPatientMaySubmitCorrection` + `RecordsEndpointTest.anotherPatientCannotListInspectOrCorrectThisPatientsVersions` + `StoragePipelineCorrectionTest.anUnknownPredecessorAndAnotherPatientsVersionGetTheSameRefusal` + `RecordRegistryTest.test_RegisterVersion_RevertsWhenReplacingAnotherPatientsVersion` prove non-owners (`PATIENT_P02`, `CLINICIAN`, `RESEARCHER`, unauthenticated) cannot replace another patient's version (zero manifest rows or pins written). **Immutable grant boundary:** `ConsentGuard.check` explicitly rejects `[v2]` and `[v1, v2]` under `v1Grant` (`DenyReason.VERSION_NOT_IN_SCOPE`, **0** unwrap/decrypt calls on `V2`); Research export funded for `V2` under a `V1` grant returns `403 DENIED` with **0** settlements; `ConsentManagerTest` enforces immutable `scopeCommitment` on chain. | **Supported** |
| **DoD3** | Stored and returned versions are traceable and verifiable | Both `V1` and `V2` carry distinct opaque `bytes32` IDs, `replacesVersionId = V1`, matching manifest and on-chain SHA-256 digests, and verified provenance (`provenance.used = [v1]` vs `[v2]`). Both clinical query releases produce distinct anchored encrypted receipts whose exact stored bytes hash (`SHA-256`) to both the API `receiptCommitment` and the on-chain anchor (`CorrectionVersioningEvidenceTest` + Enes 12 Dec manual `13/13` checks #1–#12). | **Supported** |
| **DoD4** | Sensitive content stays out of public interfaces and routine logs | **Same-pair planted-marker audit (`CorrectionVersioningEvidenceTest.samePairPlantedMarkersNeverLeak`):** plants distinct markers `SYNTHETIC-S11-V1-MARKER-9412` in `V1` and `SYNTHETIC-S11-V2-MARKER-8827` in `V2`, confirms positive control inside decrypted storage, and verifies **0** leaks of both markers, raw CIDs, wrapped keys, DEK hex/base64, and GCM nonces across both Kubo envelopes, `release_receipt` DB rows, pending/registered `/api/records` bodies, `V1`/`V2` query responses, and captured Logback output. Supported by live `TC-SEC-001` (`0/78`) and browser `CC-11` (`test:leak-check` `16/16`). | **Supported** |
| **DoD5** | Reproducible and within scope | Strictly within Epic E2 / A2 (synthetic `P01/ms04`, local AES-256-GCM, private dual Kubo, local Anvil `RecordRegistry` & `ConsentManager`). **Independent team reproductions on unchanged runtime code:** Enes Malik Çolak (12 Dec `fc930c5`: live Chrome/MetaMask V1/V2 correction blocks 36–40, `13/13` checks); Hasan Samet Yurtbilir (8 Dec `d29d2c7`: `76/76` Foundry incl. correction & scope exclusion + `431/431` Maven); Elif Naz Akdora (13 Dec `8a724b8`: live gateway browser correction suite in `05-gateway.log`, `62/62`). | **Supported (PR-branch replay record in Section 4)** |
| **DoD6** | Named owner, peer review, and usable screens | **Owner / Deputy:** Bahattin Baran Serin / Hasan Samet Yurtbilir. **Usable screens (`frontend/docs/test-evidence/2026-12-13-8a724b8/05-gateway.log`, `62/62`):** verifies registered current version offers `Correct`, correction dialog explicitly explains *existing permissions do not include the correction*, pending correction cannot be selected for sharing (`disabled: true`) and offers `Register`, registering confirms owner/digest match, and the list labels versions `Current` vs `Superseded`. **Peer review:** recorded in Section 5 below. | **Pending PR approval** |

---

## 3. New Verification Added in This Package (2026-12-16)

To close the remaining **S11-DoD1..DoD4** gaps noted in the 12 December assessment (same-pair DEK/nonce/CID freshness, explicit `V2`-under-`V1` guard denial, and same-pair `S11-DoD4` marker scan), two backend test classes were added/extended:

1. **`backend/src/test/java/com/careconsent/gateway/release/CorrectionVersioningEvidenceTest.java`** (`4/4` passed):
   - `correctionCreatesFreshVersionAndLeavesPredecessorIntact` — canonical `P01/ms04` correction (`2026-03-09T23:59:59Z` → `2026-03-10T23:59:59Z`), pending state withholds clinical fields, post-registration same-pair DEK/nonce/CID/ciphertext/digest freshness, byte-for-byte untouched `V1` manifest/envelope/anchor, and grouped `GET /api/records` view.
   - `oldGrantExcludesCorrectionAndNewGrantExplicitlyAuthorisesV2` — explicit `ConsentGuard.check(v1Grant, ..., [v2])` and `[v1, v2]` denial (`DenyReason.VERSION_NOT_IN_SCOPE`, **0** unwrap/decrypt on `V2`), `POST /api/queries/T1` under `v1Grant` returning only `V1` (**0** `V2` unwrap/decrypt), `POST /api/research/exports` for `V2` under a `V1` grant returning `403 DENIED` (**0** settlements), and new explicit `v2Grant` releasing `V2` with verified encrypted-receipt SHA-256 commitments for both releases.
   - `onlyOwningPatientMaySubmitCorrection` — `PATIENT_P02` (`422`), `CLINICIAN` (`403`), `RESEARCHER` (`403`), and unauthenticated (`401`) callers refused with zero manifest writes.
   - `samePairPlantedMarkersNeverLeak` — closes `S11-DoD4` with distinct `V1`/`V2` planted synthetic markers verified present in decrypted storage (positive control) and absent (`0` leaks) across stored envelopes, API responses, `release_receipt` DB rows, and captured logs alongside raw CIDs, DEKs, and nonces.
2. **`backend/src/test/java/com/careconsent/gateway/storage/StoragePipelineCorrectionTest.java`** (`8/8` passed, +1 test):
   - `correctionUsesFreshDekNonceAndCidWithoutMutatingPredecessorEnvelope` — unit/component storage proof of fresh 256-bit DEK fingerprint, fresh 96-bit `CCE1` nonce, distinct CID pinned on both fake Kubo nodes, and byte-for-byte unchanged predecessor envelope on both nodes.

- **Full default backend verification run on this branch (2026-12-16):**
  - Command: `cd backend && ./mvnw test -Duser.language=en`
  - Environment: Windows 11 amd64, Eclipse Adoptium JDK `21.0.13.1`, Spring Boot `4.1.2`
  - Result: **443 / 443 passed, 0 failures, 0 errors, 0 skipped** (52 test classes, 60 s)
- **Follow-up regression verification (2026-12-18, Bahattin Baran Serin):** `452 / 452` default Maven tests (`CorrectionVersioningEvidenceTest` `4/4`, `StoragePipelineCorrectionTest` `8/8`) + `18 / 18` live `ipfs,chain` + `5 / 5` live `acceptance` passed with 0 failures.

---

## 4. Independent Reproduction Record (DoD5)

### Prior independent team executions on unchanged runtime code

| Member | Role | Date | Commit | Scope | Observed Result | Source |
|---|---|---|---|---|---|---|
| Enes Malik Çolak | QA / Integration lead | 2026-12-12 | `fc930c5` (app baseline `be1d038`) | Live Chrome/MetaMask V1/V2 correction on `P01/ms04` (blocks 36–40) + `451/451` Maven | `13/13` manual version/grant/receipt assertions passed; V1 grant returned V1 only; V2 grant returned V2 with corrected date | [Phase 5 runtime report §10](../final/runtime-validation-report.md#10-record-versioning-and-integrity) |
| Hasan Samet Yurtbilir | E2 Deputy & Contracts lead | 2026-12-08 | `d29d2c7` | `forge test -vvv` (`RecordRegistryTest`, `ConsentManagerTest`, `CareConsentE2E`) + Maven | `76/76` Foundry passed (incl. predecessor preservation, cross-patient correction revert, old-grant scope exclusion) | [Contracts test report](../contracts-test-report.md) |
| Elif Naz Akdora | E5 Frontend lead | 2026-12-13 | `8a724b8` (PR #31 / #32) | Live browser gateway suite (`npm run test:gateway`) | `62/62` passed (incl. `Correct` action, existing-permissions warning, pending lock, registration confirmation, `Current`/`Superseded` badges) | [05-gateway.log](../../frontend/docs/test-evidence/2026-12-13-8a724b8/05-gateway.log) |

### Candidate-branch verification (optional second-member rerun during PR review)

Command: `cd backend && ./mvnw test` (expected: **443 / 443 passed**).

| Field | Value |
|---|---|
| Reproducing member | _Pending_ |
| Date | _Pending_ |
| Observed result | _Pending_ |

---

## 5. Peer Review and Delivery Sign-Off (DoD6)

| Field | Value |
|---|---|
| Story Owner | Bahattin Baran Serin (E2) |
| Peer Reviewer (GitHub PR) | _Pending (independent human review not yet recorded)_ |
| Merged PR / Commit | [PR #36](https://github.com/baranserin/SpecialTopicsProject_CareConsent/pull/36) · merge commit `235e79b` (`test/s11-correction-evidence`) |

---

## 6. Evidence Boundaries and Limitations

- `CorrectionVersioningEvidenceTest` runs the real Spring Security, `RecordsController`, `HealthRecordImporter`, `StoragePipeline`, `KeyService`, `AesGcmCipher`, `ConsentGuard`, `QueryService`, and `ReleasePipeline` beans over MockMvc with in-process fake Kubo nodes and controlled chain adapters (`FakeConsentChain`, `FakeReleaseAnchors`), complementing Enes's real Chrome/MetaMask/Anvil/Kubo V1/V2 run (`fc930c5`) and Hasan's Foundry contract suite (`d29d2c7`).
- Separate `retireVersion` UI/workflow remains documented as out-of-band per `TC-VER-001` ("Separate retirement behaviour remains open"); contract-level retirement is covered in `RecordRegistryTest` and `ConsentGuard` (`DenyReason.VERSION_RETIRED`).
