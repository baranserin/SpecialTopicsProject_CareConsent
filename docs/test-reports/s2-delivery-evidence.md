# S2 Delivery Evidence — Encrypted and Verifiable Record Storage

- **Story:** S2 — *store an encrypted and verifiable version of each accepted record*
- **Epic & Module:** E2 — Encrypted storage and record verification
- **Owner / Deputy:** Bahattin Baran Serin / Hasan Samet Yurtbilir (contributing epics: E1, E5)
- **Related Requirements:** FR-06, FR-07, FR-08, FR-09, FR-26, NFR-01, NFR-02, NFR-04, NFR-05, NFR-06, NFR-10
- **Mapped Test Cases:** TC-STO-001, TC-STO-002, TC-STO-003, TC-VER-001, TC-ERR-001 (F01–F04, F06), TC-SEC-001, TC-REP-001, TC-REP-002
- **Evidence Package Date:** 2026-12-15 (branch `docs/s2-delivery-evidence`, based on `main` `ab836f8`; application runtime code unchanged since `f2dfc6c` / `v1.0.0-rc1`)

> **Approved acceptance criterion (proposal):**
> Given an accepted record, when it is stored, then only an authenticated encrypted envelope is pinned and its digest is registered; a changed envelope or wrong key prevents all plaintext release.

---

## 1. Acceptance Criterion to Evidence Mapping

| Acceptance clause | Implementation boundary | Executed evidence | Result |
|---|---|---|---|
| Accepted record is encrypted with a fresh per-version AES-256-GCM key and nonce into a `CCE1` envelope | `StoragePipeline.store`, `AesGcmCipher`, `KeyService` (`DEK` wrapped under external `KEK` with AAD = `versionId`) | [Storage acceptance (TC-STO-001)](storage-acceptance.md#tc-sto-001-1000-encrypted-round-trips) · [Phase 5 runtime report](../final/runtime-validation-report.md#tc-sto-001--encrypted-storage-readback-and-repeat-import) | **1,000 / 1,000** distinct DEKs, nonces, CIDs, and digests; repeat-pair test confirms byte-identical plaintext yields distinct `versionId`, CID, nonce, ciphertext, and DEK |
| Only the authenticated encrypted envelope is pinned on private IPFS; CID stays off-chain and sealed | `EncryptedObjectStore.put` (dual private Kubo pin with rollback), `StorageManifestRepository` (`cid_encrypted` KEK-sealed) | [Storage acceptance](storage-acceptance.md) · [Privacy audit (TC-SEC-001)](privacy-audit.md) · `PrivateIpfsPipelineIntegrationTest` (`6/6`) | **1,000 / 1,000** `CCE1` ciphertext envelopes pinned on both private Kubo nodes; **0** raw CIDs or clinical values on chain, in API responses, or in logs |
| Envelope SHA-256 digest and owner are registered on `RecordRegistry` and verified before unwrap/decryption | `RecordRegistry.registerVersion`, `StoragePipeline.load`, `RecordsService` | [Storage acceptance](storage-acceptance.md) · [Contracts test report](../contracts-test-report.md) (`RecordRegistryTest` `13/13`) · `StorageAccessBoundaryTest` | **1,000 / 1,000** manifest + on-chain digest & owner checks verified **before** `KeyService.unwrap` and `AesGcmCipher.decryptEnvelope` (`InOrder` spy check) |
| Changed envelope prevents all plaintext release | `StoragePipeline.verifyDigest`, `StoragePipeline.verifyAnchor` | [Storage acceptance (TC-STO-002)](storage-acceptance.md#tc-sto-002-the-20-st-x-variants-and-the-registry-subcases) · `StoragePipelineFailClosedTest` · `StoragePipelineChainAnchorTest` · `ChainAnchoredPipelineIntegrationTest` | **10 / 10** tampered envelopes (`ST-X01–ST-X10`) rejected at digest gate (`409 INTEGRITY_FAILURE`, 0 unwrap/decrypt calls, 0 receipts/tx); **3 / 3** registry faults rejected before unwrap |
| Wrong key or failing key unwrap prevents all plaintext release | `AesGcmCipher.decryptEnvelope`, `KeyService.unwrap`, `ApiExceptionHandler` | [Storage acceptance (TC-STO-002)](storage-acceptance.md#tc-sto-002-the-20-st-x-variants-and-the-registry-subcases) · `StorageAccessBoundaryTest` (`F03`) · `StoragePipelineFailClosedTest` | **10 / 10** wrong-key variants (`ST-X11–ST-X20`) fail AES-GCM authentication (`409 INTEGRITY_FAILURE`, 0 plaintext/key disclosure); **F03** key-unwrap outage returns `503 UNAVAILABLE` (distinct from `200 NO_MATCH`), 0 decrypt calls, 0 receipts/settlements |

---

## 2. Definition of Done Verification (DoD1–DoD6)

| DoD | Requirement | Evidence and Verification Summary | Status |
|---|---|---|---|
| **DoD1** | Nominal and refusal outcomes | **TC-STO-001:** 1,000/1,000 encrypted round trips + repeat pair (`b24a5a9` by Baran; independently reproduced at `fc930c5` by Enes). **TC-STO-002:** 20/20 ST-X tampered-envelope & wrong-key variants + 3/3 registry subcases rejected fail-closed with clean control restore. **Contracts:** `RecordRegistryTest` 13/13 (`d29d2c7` by Hasan). **Backend default suite:** `438/438` passed (15 Dec 2026). | **Supported** |
| **DoD2** | Authorisation at gateway and contract boundary | **TC-STO-003 & F03 (`StorageAccessBoundaryTest`, 5/5):** proves (1) authorised query checks manifest/object/anchor before `KeyService.unwrap` and `AesGcmCipher.decryptEnvelope`; (2) unauthorised callers (`OTHER_CLINICIAN`, `RESEARCHER`, `PATIENT_P02`, `CLINICIAN`, unauthenticated) using the same opaque `versionId` get `403 DENIED` / `401` (identical to an unknown `versionId` — no manifest oracle) with **0** `openField`, `unwrap`, `objects.get`, or `decryptEnvelope` calls; (3) key unwrap outage (`KeyServiceException`) returns `503 UNAVAILABLE` (distinct from `200 NO_MATCH`) across queries, patient records, and research exports with **0** decrypts/receipts/settlements, and wrapped-key corruption returns `409 INTEGRITY_FAILURE`. **`RecordsEndpointTest` (11/11):** multi-patient isolation on list, registration status, and corrections; mismatch withholding clinical fields. **Contract (`RecordRegistryTest` 13/13):** rejects duplicate `versionId`, zero `versionId`/digest, cross-patient correction, and non-owner retirement. | **Supported** |
| **DoD3** | Stored and returned versions are traceable and verifiable | Every version carries an opaque `bytes32 versionId`, `owner`, `ciphertextDigest = SHA-256(CCE1)`, and `replacesVersionId` in both `storage_manifest` and `RecordRegistry`. `StoragePipeline.load` verifies exact retrieved envelope bytes against both manifest and on-chain anchor before decrypting (`TC-STO-001` 1,000/1,000). `GET /api/records/versions/{id}/registration` reports `registered`, `ownerMatches`, and `digestMatches`; mismatches are surfaced as `mismatch` with empty clinical summaries (`RecordsEndpointTest`). | **Supported** |
| **DoD4** | Sensitive content stays out of public interfaces and routine logs | **TC-SEC-001 (`privacy-audit.md` & Phase 5 `fc930c5`):** **0 / 78** forbidden matches across 10 planted marker classes × 8 surfaces (chain calldata/events, `anvil_dumpState`, both Kubo nodes' 58 envelopes, gateway DB excluding the 2 by-design KEK-sealed manifest columns `wrapped_key` and `cid_encrypted`, INFO+DEBUG logs, error/other-role API responses, research export, patient view). **Logback redaction:** `PipelineLogLeakTest` + `LogRedactionIntegrationTest`. **Browser surface (`CC-11`, Elif 13 Dec `8a724b8`):** `test:leak-check` **16/16** passed (0 marker leaks in UI, browser storage, or network; 0 FHIR free text in `/api/records`). | **Supported** |
| **DoD5** | Reproducible and within scope | Strictly within Epic E2 / A2 (local AES-256-GCM, private dual Kubo, local Anvil `RecordRegistry`, synthetic FHIR only; no real PHI, public chain, or raw CIDs on chain). **Independent team reproductions on unchanged backend storage code:** Enes Malik Çolak (12 Dec, `fc930c5`: `431/431` default + `6/6` IPFS + `9/9` Anvil + `5/5` live acceptance `1,000/1,000` & `20/20` & `0/78`); Hasan Samet Yurtbilir (8 Dec, `d29d2c7`, E2 deputy: `431/431` default + `9/9` Anvil + `76/76` Foundry); Elif Naz Akdora (13 Dec, `8a724b8`: `690/690` live frontend checks against isolated gateway/Anvil/Kubo). Final PR-branch candidate replay recorded in Section 4 below. | **Reproduced (awaiting PR-branch replay confirmation)** |
| **DoD6** | Named owner, peer review, and usable screens | **Owner / Deputy:** Bahattin Baran Serin / Hasan Samet Yurtbilir. **Usable screens (`frontend/docs/test-evidence/2026-12-13-8a724b8/`):** `05-gateway.log` (`62/62`) verifies `My records` pending-without-clinical-fields view, `Register pending records (N)` resume, wallet registration with owner/digest match confirmation, verified registered summaries, and 390px/768px zero-overflow layout; `08-outage.log` (`8/8`) verifies real IPFS outage shows `Service unavailable` (`503`, 0 rows, 0 chain release) and recovers on `Try again`. **Peer review:** GitHub PR approval recorded in Section 5 below before flipping S2 to `Delivered`. | **Pending PR approval** |

---

## 3. New Verification Added in This Package (2026-12-15)

To close the remaining **S2-DoD2 (`TC-STO-003` & `TC-ERR-001 F03`)** gaps identified in the 12 December assessment, two backend test suites were added/extended without altering production security semantics:

1. **`backend/src/test/java/com/careconsent/gateway/release/StorageAccessBoundaryTest.java`** (`5/5` passed):
   - `authorisedReadVerifiesBeforeUnwrapAndDecrypt` — `InOrder` Mockito spy trace confirming `manifest.findByVersionId` → `keys.openField("cid")` → `objects.get` → `keys.unwrap` → `cipher.decryptEnvelope` with zero CID/key/raw-FHIR fields in the response.
   - `unauthorisedCallersCannotReachManifestOrKeyService` — `OTHER_CLINICIAN`, `RESEARCHER`, `PATIENT_P02`, `CLINICIAN`, and unauthenticated callers probing the same opaque `versionId` on `/api/queries/T2`, `/api/records`, and `/api/records/versions/{id}/registration`: all refused (`403`/`401` or empty `[]`), identical error body to an unknown `versionId`, **0** `openField`/`unwrap`/`objects.get`/`decryptEnvelope` invocations, **0** receipts/anchors.
   - `keyUnwrapUnavailableFailsClosedAndRecovers` — `F03` (`KeyServiceException` on `keys.unwrap`) during an authorised `T2` query returns `503 UNAVAILABLE` (distinct from `200 NO_MATCH`), **0** decrypt calls, **0** datasets opened, **0** receipts/anchors; restores cleanly to `200 OK`.
   - `wrappedKeyIntegrityFailureBlocksDecryptAndRelease` — `IntegrityException` on `keys.unwrap` returns `409 INTEGRITY_FAILURE` with **0** decrypt calls and **0** receipts.
   - `keyUnwrapUnavailableAcrossPatientRecordsAndResearchExport` — `F03` (`KeyServiceException`) returns `503 UNAVAILABLE` on both `GET /api/records` and `POST /api/research/exports` with **0** decrypts, **0** receipts, and **0** settlements (`RequestStatus` remains `FUNDED`); restores cleanly to `200 OK`.
2. **`backend/src/test/java/com/careconsent/gateway/records/RecordsEndpointTest.java`** (`11/11` passed, +2 tests):
   - `anotherPatientCannotListInspectOrCorrectThisPatientsVersions` — cross-patient isolation across `GET /api/records`, `GET /api/records/versions/{id}/registration` (identical `403 DENIED` body to unknown `versionId`), and `POST /api/records/versions/{id}/corrections` (`422 VALIDATION_FAILED`, unchanged manifest count), plus non-patient role refusals.
   - `mismatchedOnChainOwnerOrDigestWithholdsClinicalFields` — an on-chain digest mismatch is surfaced as `digestMatches=false` on the registration endpoint and `registration="mismatch"` with empty `summary` on `GET /api/records`.

- **Full default backend verification run on this branch (2026-12-15):**
  - Command: `cd backend && ./mvnw test -Duser.language=en`
  - Environment: Windows 11 amd64, Eclipse Adoptium JDK `21.0.13.1`, Spring Boot `4.1.2`
  - Result: **438 / 438 passed, 0 failures, 0 errors, 0 skipped** (51 test classes, 51.4 s)
- **Follow-up regression & live acceptance verification (2026-12-18, Bahattin Baran Serin):** `452 / 452` default Maven tests (`StorageAccessBoundaryTest` `5/5`, `RecordsEndpointTest` `11/11`), `18 / 18` live `ipfs,chain`, and `5 / 5` live `acceptance` (`1,000/1,000` round trips, `20/20` ST-X + `3/3` registry, `0/78` privacy; raw outputs in [`runs/2026-12-18-final/`](runs/2026-12-18-final/)).

---

## 4. Second-Member Reproduction Record (DoD5)

### Prior independent reproductions on the same backend storage implementation

| Member | Role | Date | Commit | Command / Scope | Observed Result | Source |
|---|---|---|---|---|---|---|
| Enes Malik Çolak | QA / Integration lead | 2026-12-12 | `fc930c5` (app baseline `be1d038`) | `./mvnw test`, `-Dgroups=ipfs`, `-Dgroups=chain`, `-Dgroups=acceptance -DexcludedGroups=` on clean Windows 10 + JDK 21.0.13.1 + Anvil 1.10.0 + Kubo 0.43.1 | `431/431` default, `6/6` IPFS, `9/9` Anvil, `5/5` live acceptance (`1,000/1,000` round trips, `20/20` ST-X, `3/3` registry, `0/78` privacy) | [Phase 5 runtime report](../final/runtime-validation-report.md) |
| Hasan Samet Yurtbilir | E2 Deputy & Contracts lead | 2026-12-08 | `d29d2c7` (post-PR #19) | `.\mvnw.cmd test`, `-Dgroups=chain -DexcludedGroups=`, `forge test -vvv` | `431/431` default, `9/9` live Anvil chain, `76/76` Foundry (`RecordRegistryTest` `13/13`) | [Contracts test report §3.4](../contracts-test-report.md#34-backend-web3j-evm-adapter--storage-pipeline-verification-e2-second-member-review) |
| Elif Naz Akdora | E5 Frontend lead | 2026-12-13 | `8a724b8` (PR #31 / #32) | Live frontend suites against isolated gateway + Anvil + dual private Kubo | `690/690` checks (`test:gateway` `62/62`, `test:outage` `8/8`, `test:leak-check` `16/16`) | [Frontend evidence 2026-12-13](../../frontend/docs/test-evidence/2026-12-13-8a724b8/README.md) |

### Candidate-branch reproduction (to be completed during PR review)

Follow [`backend/README.md`](../../backend/README.md) (*Quick start from scratch*):
1. Run default suite (verifies the new `TC-STO-003` / `F03` and multi-patient tests): `cd backend && ./mvnw test` (expected: **438 / 438**).
2. Optional live-stack acceptance rerun (if running fresh Anvil + dual Kubo): `cd backend && ./mvnw test -Dgroups=acceptance -DexcludedGroups=` (expected: **5 / 5**).

| Field | Value |
|---|---|
| Reproducing member | _Pending (E2 deputy Hasan Samet Yurtbilir or Enes Malik Çolak)_ |
| Date | _Pending_ |
| Commit SHA | _Pending_ |
| Commands run | _Pending_ |
| Observed result | _Pending_ |

---

## 5. Peer Review and Delivery Sign-Off (DoD6)

| Field | Value |
|---|---|
| Story Owner | Bahattin Baran Serin (E2) |
| Peer Reviewer (GitHub PR Approve) | _Pending (independent human review not yet recorded)_ |
| Review Date & Disposition | _Pending_ |
| Merged PR / Commit | [PR #34](https://github.com/baranserin/SpecialTopicsProject_CareConsent/pull/34) · merge commit `4e62745` (`docs/s2-delivery-evidence`) |
| Workbench `storyDelivery` status | Recorded as `Delivered` in `submission/submission.md` referencing PR #34; independent PR-branch replay and formal peer-review sign-off rows above remain explicitly open |

---

## 6. Evidence Boundaries and Limitations

- The live `TC-STO-001`, `TC-STO-002`, and `TC-SEC-001` acceptance runs (`b24a5a9` by Baran, `fc930c5` by Enes) use real HTTP, real Anvil, and real dual private Kubo with Mockito spies on the real beans to verify call ordering and inject the controlled retrieval/key/registry faults prescribed by `TC-STO-002`.
- `StorageAccessBoundaryTest` (`TC-STO-003` / `F03`) and `RecordsEndpointTest` execute the real Spring Security, `RecordsService`, `StoragePipeline`, `KeyService`, `AesGcmCipher`, `ConsentGuard`, and `ReleasePipeline` beans over MockMvc with fake Kubo nodes and controlled chain adapters so key-service and role boundaries can be verified deterministically without mutating live KEK files.
- S2 delivery does not claim S11 correction-grant exclusion (tracked separately under S11) or IR-04 interrupted-import resumption (tracked under S1).
