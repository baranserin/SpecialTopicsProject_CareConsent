# CareConsent Gateway (backend)

**Module:** Encrypted storage and record verification — owner Bahattin Baran Serin, second member Hasan Samet Yurtbilir
**Epic:** Protect and verify stored record versions

The Spring Boot gateway sits between the React frontend and the private infrastructure. It encrypts
record versions with AES-256-GCM, stores the ciphertext on private IPFS nodes, registers nothing but
opaque identifiers and digests on chain, and enforces consent before any decryption or release.
Design decisions are recorded in [`docs/backend-architecture.md`](../docs/backend-architecture.md).

> **Status:** Phase 10 — complete gateway: wallet sign-in, FHIR import with encrypted two-node storage,
> consent scopes and access requests, scoped Jena template queries, research exports with settlement,
> and anchored release receipts. The O2 acceptance runs (1,000 round trips, ST-X01–ST-X20), the privacy
> scan (TC-SEC-001) and the latency run (TC-PERF-001) execute against the real stack; their results are
> in [`docs/test-reports/`](../docs/test-reports/).

## Quick start from scratch

A teammate with a fresh clone reaches a working demo in these steps (Windows PowerShell shown; Git
Bash uses the `.sh` scripts and `./mvnw`). Each step is explained in a section below.

| # | Step | Command (repository root unless noted) | Check |
|---|---|---|---|
| 1 | Install JDK 21, Kubo 0.43.1, Foundry 1.9.0, Node.js 22+ | see [Prerequisites](#prerequisites); after cloning run `git submodule update --init --recursive` | `java -version`, `ipfs version`, `anvil --version`, `node -v`, `contracts\lib\forge-std` non-empty |
| 2 | Create the private IPFS network (once) | `.\scripts\ipfs\private-ipfs.ps1 init` | swarm key under `~\.careconsent\ipfs` |
| 3 | Frontend dependencies (once) | `cd frontend; npm install` | `frontend\node_modules` exists |
| 4 | Backend settings (once) | `cd backend; copy .env.example .env` | step 5 fills the chain lines |
| 5 | **Everything at once** | `.\scripts\demo\start-demo.ps1` | IPFS status shows 1 peer per node, contracts listed, `Gateway UP`, app on http://localhost:5173 |

`start-demo` follows [`docs/demo-script.md`](../docs/demo-script.md) "Operator preflight": it starts both
IPFS nodes (unless running), uses the chain on 8545 or starts the frontend's persistent manual chain
(`npm run chain:manual`), deploys or reuses the contracts (`deploy-local`), starts the gateway with the
`dev` profile and waits for `GET /api/health`, then runs the frontend's own `npm start` in live mode
(`VITE_USE_MOCK=false`, `VITE_GATEWAY_URL=http://localhost:8080`). Ctrl+C stops only what it started.
Logs go to `backend/data/demo/` (git-ignored). `-NoApp` / `--no-app` leaves the frontend out.

The same stack by hand, one terminal each:

```powershell
.\scripts\ipfs\private-ipfs.ps1 start                                   # 1. IPFS nodes A (:5001) and B (:5002)
cd frontend; npm run chain:manual                                       # 2. Anvil on :8545, state kept in frontend\.anvil\
.\scripts\chain\deploy-local.ps1                                        # 3. contracts + backend\.env
cd backend; .\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=dev"  # 4. gateway on :8080
cd frontend; $env:VITE_USE_MOCK="false"; npm start                      # 5. app on :5173 (uses the running chain)
```

In MetaMask, add network `http://127.0.0.1:8545` (chain id 31337) and import the public development
accounts the `dev` profile maps to roles: Anvil #2 patient (bound to fixture patient `P01`), #3
clinician, #4 researcher (MetaMask and Anvil notes: [`frontend/README.md`](../frontend/README.md)). Then sign
in as the patient and import `semantic/fixtures/valid/p01.fhir.json`.

Smoke test without a browser:

```powershell
curl.exe http://localhost:8080/api/health                       # {"status":"UP"}
curl.exe http://localhost:8080/v3/api-docs -o openapi.json      # OpenAPI description (dev profile only)
.\scripts\ipfs\private-ipfs.ps1 status                          # node-a and node-b: running, peers: 1
.\scripts\chain\deploy-local.ps1 -Check                         # addresses + "allowlisted: true"
```

Common problems: `JAVA_HOME` pointing at an older Java (see below); port 8545, 5001/5002, 8080 or 5173
already in use by another program; contracts missing after a plain `anvil` was restarted (run
`deploy-local` again); a KEK lost from `backend/data/dev.kek` makes earlier records unreadable (delete
`backend/data/` and re-import: all data is synthetic).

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
| Foundry (`anvil`, `forge`, `cast`) | 1.9.0 | Phase 5 |
| Node.js + npm | 22 or later (frontend, manual chain) | demo |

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
| `CC_CHAIN_REQUEST_TIMEOUT`, `CC_CHAIN_RECEIPT_TIMEOUT`, `CC_CHAIN_POLL_INTERVAL` | One JSON-RPC call; waiting for a gateway transaction to be mined; receipt polling | `10s`, `30s`, `250ms` |
| `CC_IPFS_NODE_A_API`, `CC_IPFS_NODE_B_API` | Kubo RPC API of the two private nodes | `:5001`, `:5002` |
| `CC_IPFS_CONNECT_TIMEOUT`, `CC_IPFS_REQUEST_TIMEOUT` | Timeouts towards the IPFS nodes | `2s`, `30s` |
| `CC_KEK_PATH` | Key-encryption key file, outside the repository | empty (`./data/dev.kek` in `dev`) |
| `CC_DB_URL` | Manifest database | in-memory H2 (`./data/careconsent` in `dev`) |
| `CC_CORS_ALLOWED_ORIGINS` | Frontend origin | `http://localhost:5173` |

Profiles: the default profile uses an in-memory database (used by the tests); `dev` keeps data under
`backend/data/` (git-ignored).

### Resumable record imports (IR-04)

`POST /api/records/import` checkpoints each stored resource of an accepted FHIR bundle in `import_batch`
under a KEK-derived HMAC of `(ownerAddress, canonical bundle)` (no clinical fields or unkeyed hashes are
stored). If IPFS, the key service, or the database fails part-way through, the `503 UNAVAILABLE` response
reports `storedCount`, `totalCount`, and `storedVersionIds` (already visible as `pending` in
`GET /api/records`). Retrying the same bundle reuses the stored versions and completes only the missing
ones without creating duplicates. Single-resource corrections (`POST /api/records/versions/{id}/corrections`)
are outside batch recovery.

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

## Local chain (Anvil) and contracts

Start a local chain, then deploy the contracts and write their addresses into `backend/.env`
(from the repository root):

```bash
anvil --chain-id 31337                 # terminal 1 (or: cd frontend && npm run chain:manual, which keeps state)
scripts/chain/deploy-local.sh          # terminal 2 (PowerShell: .\scripts\chain\deploy-local.ps1)
scripts/chain/deploy-local.sh --check  # only report what is deployed
```

The script runs `contracts/script/DeployCareConsent.s.sol` (the contracts module's own script; nothing
in `contracts/` is changed) only if the contracts are not already on the chain, checks that the gateway
signer (Anvil #1) is allowlisted, and rewrites only the chain lines of `backend/.env`. On a fresh Anvil
the addresses are always `RecordRegistry 0x5FbD…0aa3`, `ConsentManager 0xe7f1…0512`,
`ResearchSettlement 0x9fE4…a6e0`. Anvil's keys are public development keys: never point this at a
network that holds anything of value.

## EVM adapter

`ChainClient` (package `chain`) is the gateway's only access to the chain. Function and error
definitions are read from `contracts/abi/*.json`, which Maven puts on the classpath under `abi/`
without copying them into this module. At startup the adapter checks that every function it uses
still has the expected parameter and return types, and refuses to start otherwise. Starting the
gateway never contacts the chain.

| Kind | Calls |
|---|---|
| Reads, through `client.snapshot()` | `versionExists`, `getVersion`, `verifyDigest`, `getGrant`, `getGrantStatus`, `isAccessAuthorized`, `releaseExists`, `verifyReceiptCommitment`, `authorizedGateways`, `getRequest`, `isReleaseSettled` |
| Writes, signed with the gateway key | `recordRelease`, `settleResearch` |

- **Time.** A `ChainSnapshot` is pinned to the latest block: every read of one snapshot sees the same
  chain state, and `snapshot.now()` is that block's timestamp. The gateway uses it, never its own
  clock, for every expiry decision, with the contracts' strict rule `now < expiresAt`.
- **Writes.** A transaction is first simulated with `eth_call` (a revert sends nothing), then signed
  locally for chain 31337 and sent. It counts as done only once its receipt is mined with status 1
  within `CC_CHAIN_RECEIPT_TIMEOUT`. A failed receipt is replayed to name the custom error.
- **Errors.** Reverts become `ChainRevertException` with the custom error name from the ABI (its
  arguments are dropped, so the message is safe to log). A node that is down, slow, on another chain id,
  or not configured becomes `ChainUnavailableException`.
- **Wallets.** Patient, clinician and researcher transactions (`registerVersion`, `grantAccess`,
  `revokeGrant`, `fundResearchRequest`, …) are signed in their own wallets and never pass through the
  gateway. The gateway holds no key but its own signer.
- **`ScopeCommitment.compute(patient, versionIds)`** = `keccak256(abi.encode(patient, sortedVersionIds))`
  with the frontend's rules (non-empty, no zero or duplicate ids, unsigned ascending order). The unit
  test pins vectors produced by the frontend's own `computeScopeCommitment` and checked with `cast`.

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
back to node B), compares `SHA-256(envelope)` with the manifest digest, and then checks the on-chain
registration (`RecordRegistry.getVersion`): the version must be registered, by the manifest owner,
with exactly that digest. Only then does it unwrap the DEK and decrypt. Any failure throws, and no
plaintext is returned. Because the chain is written by the patient's wallet, an envelope and manifest
digest replaced together are still caught.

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
record content. It reads the version back before any wallet could register it, so it is the one
caller of `loadUnanchored`, which skips only the on-chain check.

## Wallet sign-in

Package `auth/`. A wallet signs an EIP-4361-style challenge and receives a 30-minute bearer token
(details, request/response examples and frontend wiring: [`docs/backend-api.md`](../docs/backend-api.md)).

| Class | Role |
|---|---|
| `ChallengeMessage` | Builds the signing text exactly like the frontend's `buildChallengeMessage` |
| `WalletSignatures` | Recovers the signer of a `personal_sign` signature (web3j); the private key never reaches the gateway |
| `ChallengeService` | Issues challenges (nonce, domain, chain, 5-minute expiry, `challengeToken`) and verifies them once |
| `RoleDirectory` | Wallet → role from `careconsent.auth.roles` (dev: Anvil #2 patient, #3 clinician, #4 researcher) |
| `SessionStore` | In-memory sessions behind opaque tokens, stored only as hashes |
| `BearerTokenFilter` | `Authorization: Bearer` → `WalletSession` principal with `ROLE_PATIENT` / `ROLE_CLINICIAN` / `ROLE_RESEARCHER` |
| `AuthController` | `POST /api/auth/challenge`, `POST /api/auth/verify`, `GET /api/auth/session`, `POST /api/auth/logout` |

Without the `dev` profile no wallet has a role, so nobody can sign in.

### Error results

| Situation | HTTP | `code` |
|---|---|---|
| Invalid input | 422 | `VALIDATION_FAILED` |
| No, unknown or expired session token; failed sign-in | 401 | `UNAUTHENTICATED` |
| Wrong role for the endpoint; wallet without a role | 403 | `DENIED` |
| Digest mismatch (manifest or chain), version not registered on chain, failed authentication, malformed envelope or manifest entry | 409 | `INTEGRITY_FAILURE` |
| A contract refused (e.g. grant revoked or expired) | 403 | `DENIED` |
| IPFS, key service, manifest database or chain unavailable; gateway transaction not mined in time; gateway signer not allowlisted | 503 | `UNAVAILABLE` |

## Records

Packages `semantic/` and `records/`. A patient imports a FHIR R4 Bundle; each clinical resource becomes
an encrypted version whose `registerVersion` arguments are returned for the patient's wallet to sign
(details and examples: [`docs/backend-api.md`](../docs/backend-api.md#records)).

| Class | Role |
|---|---|
| `FhirImportValidator` | Rules R01–R13, ported line by line from `semantic/tools/semref.py` |
| `FhirRdfMapper` | FHIR → RDF per `semantic/mappings/fhir-to-rdf.md` v0.2 |
| `ShapesCheck` | Apache Jena SHACL with `semantic/shapes/` and the terminology catalogue |
| `HealthRecordImporter` | Validate → map → SHACL → patient binding → store; nothing is pinned on rejection |
| `PatientDirectory` | Wallet ↔ synthetic patient id (`careconsent.records.patient-bindings`; dev: Anvil #2 → `P01`) |
| `RecordsService` / `RecordsController` | `POST /api/records/import`, corrections, `GET /api/records`, registration status |

The build reads `semantic/shapes/*.ttl`, `semantic/ontology/*.ttl` and `semantic/queries/*.rq` in place
(no copies in `backend/`). Parity tests run against `semantic/fixtures/` and `acceptance/fixtures/`.

## Releases

Packages `access/` and `release/`. A clinician runs one of the five approved templates
(`POST /api/queries/{T1…T5}`), a researcher exports the approved fields of a funded request
(`POST /api/research/exports`), and a patient lists the anchored receipts (`GET /api/receipts`). Every
release is checked twice against the chain, prepared on a new in-memory Jena dataset that is always
closed, and sent only after its encrypted receipt's SHA-256 is mined by `recordRelease`. Research
settlement runs only after a completed response. Request/response examples, error codes and the state
machine: [`docs/backend-api.md`](../docs/backend-api.md#releases-queries-research-exports-and-receipts).
The OpenAPI description is served at `/v3/api-docs` in the `dev` profile and kept as
[`docs/backend-openapi.json`](../docs/backend-openapi.json).

## Build, test, run

From the `backend/` folder:

```bash
./mvnw test                                              # all tests (IPFS faked in-process, chain faked)
./mvnw test -Dgroups=ipfs -DexcludedGroups=              # IPFS client and pipeline round trip against the real private nodes
./mvnw test -Dgroups=chain -DexcludedGroups=             # EVM adapter against Anvil (start Anvil and run deploy-local first)
./mvnw test -Dgroups=acceptance -DexcludedGroups=        # O2, TC-SEC-001, TC-PERF-001 on the real stack (~4 min)
./mvnw spring-boot:run -Dspring-boot.run.profiles=dev    # start on http://localhost:8080
curl http://localhost:8080/api/health                    # {"status":"UP"}
```

The acceptance group needs both IPFS nodes and a **fresh** Anvil with the contracts deployed
(`anvil --chain-id 31337`, then `deploy-local`); each test class reverts the chain to its starting
snapshot when it ends. Results are written to `backend/target/acceptance/` (counts, timings and
environment only: no CID, key or clinical value) and summarised in
[`docs/test-reports/`](../docs/test-reports/).

On Windows PowerShell use `.\mvnw.cmd` instead of `./mvnw`.

## Privacy rules enforced by this module

- Raw IPFS CIDs, keys, nonces, clinical content and plaintext patient identifiers never go on chain.
  `ChainAnchoredPipelineIntegrationTest` (tag `chain`) runs a full store → register → grant → load →
  `recordRelease` flow on Anvil and scans every transaction input and event log for them.
- The same values never go into routine logs. Code logs only shortened identifiers
  (`Redact.hex8`), and every console line additionally passes through a converter that masks CIDs
  and truncates 32-byte hex values (`logback-spring.xml`).
- Error responses never include exception messages or stack traces.
- The application never asks for or stores a user's wallet private key. Sign-in sees only the public
  message and the signature; logs show at most a shortened address, never tokens or signatures
  (`AuthEndpointsTest`).
- Any failure of storage, the key service, digest verification, the chain or receipt anchoring
  fails closed: no clinical content is returned.
- Record listings show clinical fields only for versions that pass full verification, including the
  on-chain registration by the same wallet with the same digest. A rejected import stores and pins
  nothing, and the record payload never contains a birth date, name or gender.
