# CareConsent Gateway (backend)

**Module:** Encrypted storage and record verification — owner Bahattin Baran Serin, second member Hasan Samet Yurtbilir
**Epic:** Protect and verify stored record versions

The Spring Boot gateway sits between the React frontend and the private infrastructure. It encrypts
record versions with AES-256-GCM, stores the ciphertext on private IPFS nodes, registers nothing but
opaque identifiers and digests on chain, and enforces consent before any decryption or release.
Design decisions are recorded in [`docs/backend-architecture.md`](../docs/backend-architecture.md).

> **Status:** Phase 4 — encrypted storage pipeline with a protected manifest: records are
> encrypted, pinned on both private IPFS nodes and verified before decryption. The chain adapter and
> sign-in follow in later phases. Apart from `GET /api/health` (and the `dev`-only round-trip demo),
> every endpoint currently answers `401`.

## Components

```
[React + MetaMask] ──HTTP──▶ [Spring Boot gateway  backend/]
                              ├─ auth/      wallet challenge sign-in + sessions
                              ├─ crypto/    AES-256-GCM envelopes, SHA-256 digests
                              ├─ keys/      key service (per-version DEK, wrapped by a KEK)
                              ├─ storage/   IPFS adapter (two private Kubo nodes, pinning)
                              ├─ manifest/  protected storage manifest (versionId → CID, wrapped key)
                              ├─ chain/     EVM adapter (web3j): RecordRegistry, ConsentManager, ResearchSettlement
                              ├─ semantic/  FHIR validation, RDF mapping, SHACL, scoped Jena queries
                              ├─ access/    access requests, scope manifests, consent checks
                              └─ release/   release pipeline, receipts, research settlement
[Anvil 31337] ◀── web3j ──┘    [IPFS node A] [IPFS node B]   (private network, swarm key)
```

## Prerequisites

| Tool | Version used | Needed from |
|---|---|---|
| JDK | 21 (Eclipse Temurin) | Phase 1 |
| Maven | none — the wrapper (`mvnw`) downloads Maven 3.10.0 | Phase 1 |
| Kubo (IPFS) | 0.43.1 | Phase 3 |
| Foundry (`anvil`, `forge`) | 1.9.0 | Phase 5 |

Windows install used by the team (any equivalent install works):

```powershell
winget install --id EclipseAdoptium.Temurin.21.JDK --exact
# Kubo:    https://github.com/ipfs/kubo/releases  → kubo_v0.43.1_windows-amd64.zip → put ipfs.exe on PATH
# Foundry: https://github.com/foundry-rs/foundry/releases → foundry_v1.9.0_win32_amd64.zip → put the .exe files on PATH
```

`mvnw` uses `JAVA_HOME`. If an older Java appears first on `PATH` (for example an Oracle Java 8
`java8path` entry), set `JAVA_HOME` to the JDK 21 folder before running the wrapper:

```powershell
$env:JAVA_HOME = "C:\Program Files\Eclipse Adoptium\jdk-21.0.13.10002-hotspot"   # adjust to your install
```

## Configuration

Nothing secret is committed. Values come from environment variables or from an optional
`backend/.env` file (git-ignored):

```bash
cp .env.example .env      # then fill in the values you need
```

| Variable | Purpose | Default |
|---|---|---|
| `CC_CHAIN_RPC_URL`, `CC_CHAIN_ID` | Local Anvil node | `http://127.0.0.1:8545`, `31337` |
| `CC_*_ADDRESS` | Deployed contract addresses | empty |
| `CC_GATEWAY_PRIVATE_KEY` | Allowlisted gateway signer (Anvil account #1) | empty |
| `CC_IPFS_NODE_A_API`, `CC_IPFS_NODE_B_API` | Kubo RPC API of the two private nodes | `:5001`, `:5002` |
| `CC_IPFS_CONNECT_TIMEOUT`, `CC_IPFS_REQUEST_TIMEOUT` | Timeouts towards the IPFS nodes | `2s`, `30s` |
| `CC_KEK_PATH` | Key-encryption key file, outside the repository | empty (`./data/dev.kek` in `dev`) |
| `CC_DB_URL` | Manifest database | in-memory H2 (`./data/careconsent` in `dev`) |
| `CC_CORS_ALLOWED_ORIGINS` | Frontend origin | `http://localhost:5173` |

Profiles: the default profile uses an in-memory database (used by the tests); `dev` keeps data under
`backend/data/` (git-ignored).

### Key-encryption key (KEK)

The KEK is a file of exactly 32 random bytes. It wraps every per-version data key, so losing it
makes every stored record unreadable.

- `dev` profile: if `CC_KEK_PATH` (default `./data/dev.kek`) does not exist, a random KEK is created
  there on first use. `backend/data/` is git-ignored and `*.kek` files are never committed.
- Any other profile: the KEK must already exist. A missing, unreadable or wrongly sized KEK makes
  every store and release fail closed (`UNAVAILABLE`); the gateway itself still starts and reports
  health. To create one by hand:

  ```bash
  openssl rand -out /secure/place/careconsent.kek 32
  ```

On Linux/macOS a generated KEK is made owner-only (`rw-------`). On Windows it inherits the
permissions of the folder it is created in, so keep it inside your own user profile.

## Private IPFS nodes

The gateway stores encrypted envelopes on two local Kubo nodes forming a private network. Create
and start them once from the repository root (details: [`docs/backend-ipfs-setup.md`](../docs/backend-ipfs-setup.md)):

```powershell
.\scripts\ipfs\private-ipfs.ps1 init
.\scripts\ipfs\private-ipfs.ps1 start
```

(`scripts/ipfs/private-ipfs.sh init|start|status|stop` in Git Bash.)

## Storage pipeline

`StoragePipeline` (package `storage`) is the only path by which a record version is stored or read
back:

| Step | `store(owner, plaintext, resourceType, mappingVersion, replacesVersionId)` |
|---|---|
| 1 | Validate the input (owner address, FHIR type `AllergyIntolerance` / `Condition` / `MedicationStatement` / `Observation`, mapping version, payload ≤ 16 MiB) |
| 2 | New `versionId`, new 256-bit DEK, DEK wrapped under the KEK (AAD = versionId) |
| 3 | Encrypt into a CCE1 envelope (AES-256-GCM, AAD = versionId), zero the DEK |
| 4 | `ciphertextDigest = SHA-256(envelope)` |
| 5 | Pin the envelope on both IPFS nodes |
| 6 | Insert the manifest row. The CID is sealed under the KEK. If the insert fails, the pins are removed |
| → | Returns `{versionId, ciphertextDigest, replacesVersionId}`, the arguments the patient's wallet passes to `registerVersion` |

`load(versionId)` reads the manifest row, recovers the CID, fetches the envelope (node A, falling
back to node B), and compares `SHA-256(envelope)` with the manifest digest **before** it unwraps the
DEK and decrypts. Any failure throws, and no plaintext is returned.

A **correction** (S11) passes `replacesVersionId`. It becomes a new version with a fresh key, nonce,
digest and CID, and the predecessor's row is never modified. The predecessor must be a version of the
same owner and resource type. An unknown version and another patient's version get the same refusal.

The manifest lives in the `storage_manifest` table (`src/main/resources/schema.sql`): H2 in memory
for tests, `backend/data/careconsent.mv.db` in `dev`. Rows are append-only except `retired`.

### Round-trip demo (`dev` profile only)

With both IPFS nodes running and the gateway started in `dev`:

```bash
curl -X POST http://localhost:8080/api/dev/storage/roundtrip -H "Content-Type: application/json" -d '{
  "ownerAddress": "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC",
  "resourceType": "Observation",
  "record": {"resourceType": "Observation", "id": "syn-1", "status": "final", "code": {"text": "synthetic heart rate"}}
}'
# {"versionId":"0x…","ciphertextDigest":"0x…","replacesVersionId":"0x000…","plaintextBytes":…,"roundTripMatches":true}
```

Add `"replacesVersionId": "<versionId from the first call>"` to demonstrate a correction. The
endpoint exists only in the `dev` profile, answers loopback callers only, and returns no CID, key or
record content.

### Error results

| Situation | HTTP | `code` |
|---|---|---|
| Invalid input | 422 | `VALIDATION_FAILED` |
| Digest mismatch, failed authentication, malformed envelope or manifest entry | 409 | `INTEGRITY_FAILURE` |
| IPFS, key service or manifest database unavailable | 503 | `UNAVAILABLE` |

## Build, test, run

From the `backend/` folder:

```bash
./mvnw test                                              # all tests (IPFS faked in-process)
./mvnw test -Dgroups=ipfs -DexcludedGroups=              # IPFS client and pipeline round trip against the real private nodes
./mvnw spring-boot:run -Dspring-boot.run.profiles=dev    # start on http://localhost:8080
curl http://localhost:8080/api/health                    # {"status":"UP"}
```

On Windows PowerShell use `.\mvnw.cmd` instead of `./mvnw`.

## Privacy rules enforced by this module

- Raw IPFS CIDs, keys, nonces, clinical content and plaintext patient identifiers never go on chain.
- The same values never go into routine logs. Code logs only shortened identifiers
  (`Redact.hex8`), and every console line additionally passes through a converter that masks CIDs
  and truncates 32-byte hex values (`logback-spring.xml`).
- Error responses never include exception messages or stack traces.
- The application never asks for or stores a user's wallet private key.
- Any failure of storage, the key service, digest verification, the chain or receipt anchoring
  fails closed: no clinical content is returned.
