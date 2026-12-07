# Privacy audit: TC-SEC-001

Run on 7 December 2026 at commit `b24a5a9` against the real stack. The run, the environment and how to
reproduce it are in the [overview](README.md). Test class:
`backend/src/test/java/com/careconsent/gateway/acceptance/PrivacyAcceptanceTest.java`. Raw output:
[`tc-sec-001.json`](runs/2026-12-07-b24a5a9/tc-sec-001.json).

## Planted markers

`semantic/fixtures/valid/p01.fhir.json` and `p02.fhir.json` were marked in memory before import. The
committed fixtures are unchanged.
- The patient ids were renamed to distinct synthetic ids, as plaintext patient identifier markers.
- Every clinical resource got a `note` carrying a synthetic clinical-text marker.
- Every clinical resource got an `identifier` and a `subject.display` carrying a synthetic
  direct-identifier marker.

Each patient imported through its own new wallet. A positive control decrypts one stored version and
finds the clinical marker in it, so the markers really reached storage.

## Flows

| Operation | Outcome |
|---|---|
| Import P01 and P02, then the wallets register 29 versions on Anvil | 200, 200 |
| Each patient reads their own records | 200, 200 |
| Treatment queries T1–T5 on P01 and T1 on P02, all with anchored receipts | 6 × 200 `OK` |
| Researcher funds a request on chain, fixes the terms, the patient grants Research, export | 200 (terms), 200 `OK`, 10 records (settlement itself is asserted in `ResearchExportEndpointsTest`, not here) |
| Each patient lists their receipts | 200, 200 |
| Another clinician uses P01's grant | 403 `DENIED` |
| The clinician asks for P01 with P02's grant | 403 `DENIED` |
| The clinician lists receipts | 403 `DENIED` |
| Query after the patient revoked the grant on chain | 403 `DENIED` |
| Neither IPFS node returns the envelope | 503 `UNAVAILABLE` |

## Surfaces and result

The table counts how many scanned items contain at least one form of the marker: raw, hex or base64. No
matched value is printed or stored.

| Marker class | Chain calldata + events | Contract state (`anvil_dumpState`) | IPFS envelopes, both nodes | Gateway database | Routine logs (INFO + DEBUG) | API: other roles and errors | API: research export | API: patient's own view |
|---|---|---|---|---|---|---|---|---|
| Synthetic clinical text | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Direct identifier | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Plaintext patient id | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Raw CID | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Data key (DEK) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Wrapped key | 0 | 0 | 0 | by design ¹ | 0 | 0 | 0 | 0 |
| Sealed CID | 0 | 0 | 0 | by design ¹ | 0 | 0 | 0 | 0 |
| GCM nonce | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Patient wallet private key | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| KEK (file bytes and text) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

¹ The protected manifest stores the wrapped key and the KEK-sealed CID. That is its purpose, so these two
cells are not scanned. Every other table and column is scanned, including the encrypted receipts and the
sealed patient binding.

**Expected result met.** No surface holds prohibited clinical text, plaintext patient ids, encryption keys,
wallet keys or raw CIDs.
- The private IPFS objects are CCE1 ciphertext (58 envelopes = 29 versions × 2 nodes).
- The research export carries only the approved fields `effectivePeriod`, `medicationCodeableConcept` and
  `status`, without direct identifiers or notes.
- The patient's own view shows no note or identifier either, because the record listing shows a summary,
  not the raw resource.

## Scanner controls

These show that the scanners see real data:

| Control | Value |
|---|---|
| P01 versionIds found in the chain data (opaque ids are meant to be there) | 25 / 25 |
| Chain items scanned (tx inputs, log data and topics) | 261 |
| Gateway database cells scanned / cells containing the study purpose text | 2,777 / 1 |
| Log lines scanned / of which DEBUG / lines naming an anchored release | 276 / 203 / 7 |
| API exchanges scanned | 23 |
| Clinical marker present in decrypted storage | yes |

## Limits of this evidence

- **Logs.** The log scan reads every event the application emitted during the run, at INFO and, for
  `com.careconsent`, at DEBUG, which is the `dev` profile's level. It reads them through a Logback
  appender, so it sees the message, its arguments and each exception's class and message. It does not
  read the console pattern's own output, which adds a CID and hex mask on top
  (`logback-spring.xml`, covered by `LogRedactionIntegrationTest`).
- **Browser.** Browser surfaces (rendered pages, browser storage) are outside this backend run. The API
  bodies they display are covered.
- **Run size.** One run, P01 and P02 only. The 1,000-version O2 run (storage-acceptance.md) checks
  ciphertext-only storage for every version.
