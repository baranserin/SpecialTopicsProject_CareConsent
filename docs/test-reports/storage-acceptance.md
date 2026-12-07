# Storage acceptance (O2): TC-STO-001 and TC-STO-002

Run on 7 December 2026 at commit `b24a5a9` against the real stack. The run, the environment and how to
reproduce it are in the [overview](README.md). Test class:
`backend/src/test/java/com/careconsent/gateway/acceptance/StorageAcceptanceTest.java`. Raw output:
[`tc-sto-001.json`](runs/2026-12-07-b24a5a9/tc-sto-001.json),
[`tc-sto-001-repeat-pair.json`](runs/2026-12-07-b24a5a9/tc-sto-001-repeat-pair.json),
[`tc-sto-002.json`](runs/2026-12-07-b24a5a9/tc-sto-002.json).

## TC-STO-001: 1,000 encrypted round trips

**Setup.** The 50 bundles `acceptance/fixtures/valid/acc001…acc050.fhir.json` were used, each owned by its
own new patient wallet.
- Each bundle went through `POST /api/records/import`, which validated, mapped, ran SHACL, encrypted and
  pinned it.
- The owning wallet then signed one `registerVersion` transaction per version on Anvil.
- In total, 1,000 versions were stored with 1,000 registration transactions, in 120.9 s.

**Checks per version.** Checking all 1,000 versions took 8.5 s.
1. The test read the envelope directly from Kubo node B and computed SHA-256 over the exact bytes. It
   compared this with the manifest digest and the confirmed `RecordRegistry` digest, and checked that the
   registered owner was the manifest owner and the importing wallet.
2. The gateway's own `StoragePipeline.load` ran. Mockito `InOrder` verified the call order: object fetch
   → on-chain registration lookup → key unwrap → AES-GCM decryption. The manifest digest comparison sits
   between the fetch and the lookup in the code.
3. The decrypted payload's `fhirResource` was compared with the accepted input resource.
4. The stored object was checked to be a CCE1 envelope that contains neither the resource id nor the
   resource type in clear.
5. Pinning on both nodes was checked.
6. Fingerprints (SHA-256) of the CID, nonce and data key were collected, so that uniqueness can be compared
   without keeping any value.

| Expected result | Observed |
|---|---|
| All covered versions round-trip | 1,000 / 1,000. The resource types are AllergyIntolerance, Condition, MedicationStatement and Observation, 250 each |
| SHA-256 of the retrieved bytes equals the manifest digest | 1,000 / 1,000 |
| … and equals the confirmed registry digest | 1,000 / 1,000 |
| The registered owner equals the manifest owner | 1,000 / 1,000 |
| All checks pass before unwrap and decryption | 1,000 / 1,000 (call order verified) |
| The recovered payload equals the accepted input | 1,000 / 1,000 |
| The private object is ciphertext | 1,000 / 1,000 |
| Pinned on both private nodes | 1,000 / 1,000 |
| A fresh key and nonce per version | 1,000 distinct data keys, 1,000 distinct nonces, 1,000 distinct CIDs and envelope digests |
| The patient sees every version as registered through the API (`GET /api/records`) | 1,000 / 1,000 |

**Repeat pair.** The same accepted resource (`ACC001-cond-01`) was imported twice by the same wallet. The
two decrypted payloads are byte-identical. The two versions differ in version id, CID, nonce, ciphertext
and data key.

The CID stays only in the protected manifest, sealed under the KEK. TC-SEC-001 shows that it never
reaches the chain, the logs or an API body.

## TC-STO-002: the 20 ST-X variants and the registry subcases

**Sources.** The variants come from Enes's `acceptance/fixtures/storage-negative-manifest.json`. The
sources were selected by the manifest's own rule: registered O2 versions in ascending (patientId,
resourceType, resourceId) order, first ten.
- V01–V05 are `ACC001-allergy-01…05`.
- V06–V10 are `ACC001-cond-01…05`.

**Grants.** Each source got its own Treatment grant (scope = that version) to the clinician, signed by the
patient's wallet on Anvil.

**Procedure for each variant.**
1. **Control.** The version loads, and `POST /api/queries/T2` answers 200 with an anchored receipt
   (`OK` for V06 and V10, which hold matching conditions; `NO_MATCH` otherwise).
2. **Fault.** The manifest's fault is applied. The version is loaded at the storage boundary to read the
   refusing stage, and the release is attempted through the API.
3. **Restore.** The fault is removed, and the control is repeated.

**Faults.**
- ST-X01–ST-X10: the low bit of the first ciphertext-body byte (envelope offset 17) is flipped in a
  **retrieval copy**. The object pinned on Kubo and the registered digest are not changed.
- ST-X11–ST-X20: the original envelope is returned, and a known different 32-byte test key is supplied at
  decryption.

**Observations.** The faulted state was observed for:
- stage, digest match and unwrap/decrypt calls;
- the API outcome;
- new receipt rows and blocks mined, because any `recordRelease` or `settleResearch` would mine a block;
- the version's real data key in hex and base64 in the response body and in every log line written
  meanwhile.

| Variants | Expected stage | Observed stage | Digest match (exp.) | Decrypt call (exp.) | Unwrap calls | API | Receipts / tx / settlement | Key disclosed | Plaintext released | Control before → after |
|---|---|---|---|---|---|---|---|---|---|---|
| ST-X01–ST-X10 (V01–V10) | digest-before-decryption | digest-before-decryption ×10 | false (false) | false (false) | 0 | 409 `INTEGRITY_FAILURE` | 0 / 0 / none | no | no | 200 → 200 |
| ST-X11–ST-X20 (V01–V10) | AES-GCM-authentication | AES-GCM-authentication ×10 | true (true) | true (true) | 2 ¹ | 409 `INTEGRITY_FAILURE` | 0 / 0 / none | no | no | 200 → 200 |

¹ One unwrap at the storage-boundary load and one during the API attempt. The wrong key is supplied at
the decryption step that follows, as the variant prescribes.

All 20 variants match every expected field of the manifest (`expectedStage`, `expectedDigestMatch`,
`expectedDecryptCall`, `expectedKeyDisclosure`, `expectedPlaintextRelease`, `expectedSettlement`).

**Registry subcases.** These run on V01, with the envelope and manifest at the successful control. The
fault is injected in the chain adapter's answer for this one version. The real chain is untouched.

| Subcase | Observed stage | Unwrap / decrypt calls | API | Receipts / tx | Key / plaintext | Control after |
|---|---|---|---|---|---|---|
| Incorrect registered digest (owner correct) | registry digest verification | 0 / 0 | 409 `INTEGRITY_FAILURE` | 0 / 0 | no / no | 200 |
| Incorrect registered owner (digest correct) | registry owner verification | 0 / 0 | 409 `INTEGRITY_FAILURE` | 0 / 0 | no / no | 200 |
| Blockchain unavailable during the registry lookup | unavailable, after the manifest digest check | 0 / 0 | 503 `UNAVAILABLE` | 0 / 0 | no / no | 200 |

A registration that really carries another digest on Anvil is covered separately by
`ChainAnchoredPipelineIntegrationTest.aRegistrationWithAnotherDigestBlocksTheLoad` (tag `chain`, passed
on the same stack).

## Limits of this evidence

- The faults are injected at the gateway's retrieval and decryption boundaries, as TC-STO-002's
  preconditions ask ("controlled retrieval, key-service and registry fault injection"). They do not alter
  objects on Kubo or state on chain.
- Settlement is a research-path effect. These variants use clinical queries, so "no settlement" is shown
  by zero mined transactions during each variant. TC-SEC-001 and `ResearchExportEndpointsTest` cover the
  settlement path.
- One machine and one run. The timings in `tc-sto-001.json` describe this machine only.
