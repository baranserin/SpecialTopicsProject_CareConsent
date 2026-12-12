# CareConsent Phase 4 environment setup and integrated smoke test

## 1. Executive summary

On **12 December 2026 (Europe/Istanbul)**, **Enes Malik Çolak** independently set up a Windows development stack and ran a synthetic Patient workflow. Frontend, contracts and backend builds completed. The live browser authenticated the Patient through a wallet challenge. The first FHIR import **failed** because the gateway reported an unconfigured KEK path. After changing the local KEK setting and restarting only the backend, the operator reported **25 encrypted record versions stored** and confirmed all 25 MetaMask registrations. An independent command-line and Python cross-check by the operator matched all **25 distinct on-chain ciphertext digests on each private Kubo node**, for **50 successful node-level comparisons**.

The smoke test provides evidence for the exercised sign-in, import, registration and ciphertext-matching path. Each node still has one unreadable recursive pin beyond the 25 matched envelopes. A fresh backend restart using the persisted KEK configuration alone, authenticated decryption, consent, protected release and settlement remain pending. This was a provisional development baseline with **no nominated final release candidate or formal acceptance verdict**. [Acceptance execution plan][plan] · [Integration readiness gates][readiness]

## 2. Revision, environment and evidence provenance

| Item | Evidence and value |
| --- | --- |
| Execution type | Independent local setup and integrated smoke test operated by Enes on Windows. Synthetic data and valueless local development accounts. Exact Windows build, Chrome version and MetaMask version were not supplied. |
| Branch and documentation HEAD | `docs/final-acceptance-validation` at `be78646ba4cdad5d0a1807063a8e60485da3a961`. Its parent is the Phase 1/2 documentation commit `d711d8ccfbe1e86260f5720035ae9b50726ced5b`. |
| Application baseline | `be1d0389e9c68643072ed7f0c23369ad5304e01b`. The tracked differences from this baseline to the execution HEAD are `docs/final/acceptance-execution-plan.md` and `docs/final/integration-readiness-assessment.md`. The operator reported a clean working tree after persisting local configuration. Codex independently found a clean tree before adding this report. |
| Toolchain reported by the operator | Git **2.56.1.windows.1**, Java and javac **21.0.13.1**, Node.js **24.22.0**, npm **11.19.1**, Python **3.12.10**, Foundry **1.10.0**, Kubo **0.43.1**. |
| Browser and roles | Separate Chrome profile with MetaMask. Anvil chain **31337**. Patient **#2**, Clinician **#3**, Researcher **#4** configured as development roles. The observed browser authentication was for Patient #2. Initial Patient balance **10,000 valueless development ETH**. |
| Fixture and dependency pins | `semantic/fixtures/valid/p01.fhir.json`, frontend lockfile at the application baseline and `forge-std` gitlink `f3dae6e6ee381f25eb6a246f7da9b85c91a68219`. Codex counted 26 fixture entries, comprising one Patient and 25 clinical resources. The SHA-256 of the committed Git fixture bytes is `c27c917351763276acd80a8102326d14115b80b1ada89600274017f24bee8f9b`. The uploaded bytes were not independently captured for this report. [Synthetic fixture][fixture] · [Frontend lockfile][lockfile] |

- **Operator-reported execution.** Versions, builds, service state, UI results, commands described as run, event counts and IPFS results come from Enes. The on-chain and IPFS observations are separate operator checks from the UI. The operator supplied the launch commands, registry query parameters and diagnostic method in Section 8 after the run. The original Python diagnostic script, raw transcripts, screenshots, per-pin diagnostics and transaction lists were not supplied.
- **Codex read-only verification.** Checked Git history and tracked diff, the `forge-std` pin, the backend ignore rule, fixture inventory and committed bytes, frontend lockfile, registry ABI and relevant source/configuration. Codex ran documentation checks without contacting the running services, reading local credentials or re-running any build or smoke test.
- **Source analysis and inference.** The KEK failure explanation and rollback boundaries are grounded in source. The unreadable pin has hypotheses only. Proposed commands and Phase 5 activities remain unexecuted in this review.

## 3. Build verification

| Build | Operator-reported command or basis | Status | Observed output and limit |
| --- | --- | --- | --- |
| Frontend dependencies and build | From the root, `npm.cmd --prefix frontend ci` and `npm.cmd --prefix frontend run build`. | **PASS** | Clean dependency install completed and TypeScript/Vite build succeeded. Vite **5.4.21**, **2,424** modules transformed, **4.87 s**. Bundle-size warning above **500 kB**. npm reported **6** vulnerability findings, **2 moderate** and **4 high**. No forced upgrades were performed. [Package scripts][package] · [Lockfile][lockfile] |
| Contracts | Initialized `forge-std`. Ran `forge build` from `contracts/`. | **PASS** | **31** files compiled with Solidity **0.8.24** in **5.92 s**. Git confirms the pinned submodule revision. [Foundry settings][foundry] |
| Backend | From `backend/`, `.\mvnw.cmd clean package "-DskipTests"`. | **PASS** | Packaging succeeded in **52.392 s**. Tests were intentionally skipped. [Backend build instructions][backend-build] · [Wrapper pin][wrapper] |
| Broader verification suites | Foundry test, backend unit/integration/acceptance, frontend automated suites and portable Mode A. | **NOT EXECUTED** | This phase records build and smoke observations only. Python 3.12.10 was used for the operator's digest diagnostic. Portable Mode A in the acceptance plan specifies Python 3.13+. [Mode A plan][mode-a] |

## 4. Service configuration and verification

| Service | Configuration | Operator-reported observation |
| --- | --- | --- |
| Private Kubo | Repository PowerShell script, separate data root outside the checkout. APIs `127.0.0.1:5001` and `127.0.0.1:5002`. | Windows Execution Policy initially blocked the script. Process-scoped `RemoteSigned` allowed initialization and startup. Each node had one peer. The operator cross-checked mutual peer identities, verified loopback connections and observed empty public bootstrap lists on both nodes. [Private IPFS setup][ipfs-guide] · [PowerShell script][ipfs-script] |
| Anvil and contracts | Frontend `chain:manual`, RPC `http://127.0.0.1:8545`, chain ID **31337**. | Frontend launcher started Anvil and deployed contracts. Block **3** followed deployment. `deploy-local.ps1 -Check` checked RecordRegistry, ConsentManager and ResearchSettlement and confirmed gateway signer allowlisting. The existing deployments were reused when generating backend chain configuration. The script's `-Check` path exits before writing configuration. Codex verified that `backend/.env` is Git-ignored without opening it. [Manual chain launcher][manual-chain] · [Deployment script][deploy] |
| Gateway | Spring Boot `dev` profile, reported loopback binding at port **8080**, H2. | H2 connected, startup ABI compatibility checks succeeded and `GET /api/health` returned `{"status":"UP"}`. The handler reports process liveness. IPFS and KEK behaviour required separate workload observations. [Dev profile][dev] · [Startup ABI validation][chain-client] · [Health handler][health] |
| Frontend and MetaMask | `VITE_USE_MOCK=false`, gateway `http://localhost:8080`, UI `http://localhost:5173`, separate Chrome profile. | Vite ready in **357 ms**. Patient account and network verified, wallet connection and challenge signature succeeded, and the Patient dashboard displayed active blockchain and signed-in gateway status. [Live frontend setup][live-frontend] |

## 5. Integrated smoke test matrix

**Status usage.** PASS records an observed outcome within the stated smoke scope. FAIL preserves a deviation on its original attempt. PASS AFTER RETEST records a later successful attempt after a local intervention. PARTIAL records a mixed or narrower observation. NOT EXECUTED identifies missing execution at the stated boundary. The observations in this matrix are operator-reported.

| ID | Check and expected result | Observed result | Status |
| --- | --- | --- | --- |
| SMK-01 | Start both private Kubo nodes through the repository script. Check one mutual loopback peer and an empty public bootstrap list per node. | Initial execution-policy block. Both nodes initialized and started after the process-scoped policy change, with peer and bootstrap checks satisfied. | **PASS AFTER RETEST** |
| SMK-02 | Reach local chain 31337, find all three deployments and verify the gateway signer is allowlisted. | Reported deployment block 3, three contracts checked, allowlist true and deployed addresses reused for configuration. | **PASS** |
| SMK-03 | Start the dev gateway with a working H2 connection and packaged ABI compatibility. Confirm process liveness. | Reported H2 connection, startup check and JSON `UP`. | **PASS** |
| SMK-04 | Open live Patient UI and authenticate the correct MetaMask development role by wallet challenge. | Patient #2 wallet connected and signed in. Blockchain and gateway indicators were active. | **PASS** |
| SMK-05a | Import the P01 synthetic bundle and store its 25 clinical versions. | First import failed with `KEK path is not configured (CC_KEK_PATH)`. | **FAIL** |
| SMK-05b | Retry the same import after setting the local KEK path and restarting only the gateway. | UI reported 25 encrypted versions stored. The operator verified an existing KEK file of exactly 32 bytes. | **PASS AFTER RETEST** |
| SMK-06 | Register the 25 stored versions using Patient MetaMask and count unique ciphertext commitments on the registry. | 25 confirmations, 25 `VersionRegistered` events in blocks 4–28, 25 distinct digests, final block 28. | **PASS** |
| SMK-07a | Enumerate recursive pins and retrieve each object's bytes using the diagnostic. | Both inventories contained 26 pins and matched. The first Python diagnostic terminated on an HTTP 500 during IPFS `cat`. | **FAIL** |
| SMK-07b | Continue through the complete inventory, classify unreadable pins and match all registered digests on both nodes. | Adjusted diagnostic matched all 25 commitments and 25 CCE1 items per node. One pin on each node remained unreadable. | **PARTIAL** |
| SMK-08 | Use the saved `backend/.env` KEK setting after a fresh gateway restart with no process override and verify authenticated readback of existing data. | File size, path persistence in the ignored configuration and working-tree cleanliness were reported. Restart and authenticated readback were not tested. | **NOT EXECUTED** |
| SMK-09 | Exercise protected flows including other role sessions, consent transitions, release and receipt ordering, Research export and settlement. | No attributable observations for these flows in Phase 4. | **NOT EXECUTED** |

## 6. Initial failures, resolutions and retest history

### Windows PowerShell execution policy

The initial private-IPFS script invocation was blocked. The operator set the current PowerShell process to `RemoteSigned`, then initialized and started both nodes with the repository script. The peer and bootstrap checks passed after the retry. The process-scoped change applied to that shell session. [Private IPFS script][ipfs-script]

### Blank KEK configuration

1. **FAIL.** The initial Patient import of `semantic/fixtures/valid/p01.fhir.json` produced the backend error `KEK path is not configured (CC_KEK_PATH)`. The gateway liveness check had already succeeded.
2. **Local intervention.** The operator stopped only the backend, set `CC_KEK_PATH` to a dedicated local file outside the repository and restarted the gateway with the `dev` profile. The operator verified the file existed and had length **32 bytes**. The path was then saved in the ignored `backend/.env`. The operator reported a clean working tree.
3. **PASS AFTER RETEST.** The same synthetic bundle was imported and the UI reported 25 encrypted record versions stored. The successful test used the local setting. The repository setup source still contains the blank example. A fresh restart that relies exclusively on `backend/.env` remains **NOT EXECUTED**.

**Source-supported explanation.** The backend quick start copies `.env.example` to `.env`. The example supplies an explicit empty `CC_KEK_PATH=`. Spring imports the optional file as properties, while the `dev` profile uses `${CC_KEK_PATH:./data/dev.kek}`. A supplied blank can resolve the placeholder to an empty value in place of the default. `KeyService.kekPath()` rejects a null or blank value with the reported message, before it can look up or generate a KEK file. The key is loaded on first use. `StoragePipeline.store()` wraps the per-version key before it calls the IPFS object store. For a record that fails at the blank-path check, that call has yet to occur. A before/after inventory from the failed attempt was not supplied, so the report does not infer the complete persistent state of that attempt. [Windows quick start][backend-start] · [Example configuration][env-example] · [Spring configuration][base-config] · [Dev profile][dev] · [Key service][key-service] · [Storage pipeline][storage]

### First IPFS diagnostic

The first diagnostic ended on HTTP 500 during IPFS `cat`. The operator adjusted the diagnostic to count unreadable entries and continue, preserving the first failure. The retry completed the registered-digest comparisons. It still recorded one unreadable recursive pin on each node. The original diagnostic script and the diagnostic error body were not supplied.

## 7. Independent blockchain and IPFS observations

These observations were made by the operator independently of the browser outcome. The Codex source checks below corroborate the method and interpretation.

### RecordRegistry

The operator confirmed all **25 MetaMask transactions**. The registry's deployment baseline was block **3**, the final block was **28**, and the inclusive block range **4–28** yielded **25 `VersionRegistered` events** and **25 unique ciphertext digests**. The operator reported verifying the event signature against the registry ABI.

Codex independently checked that the tracked ABI and Solidity interface declare `VersionRegistered(bytes32,address,bytes32,bytes32,uint64)`. The ABI places the non-indexed `ciphertextDigest` in the event data. The indexed fields are `versionId`, `owner` and `replacesVersionId`. The digest to match comes from the event's `ciphertextDigest` field. [RecordRegistry ABI][registry-abi] · [Solidity event definition][registry-interface] · [RecordRegistry implementation][registry]

### Both private Kubo nodes

The initial inventory reported **26 recursive pins on each node** and **26 matching pins** between the inventories. The adjusted diagnostic produced the following counts.

| Node | Total recursive pins | Matching on-chain SHA-256 digests | Matching CCE1 envelopes | Missing on-chain digests | Extra readable pins | Unreadable pins |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 26 | 25 | 25 | 0 | 0 | 1 |
| B | 26 | 25 | 25 | 0 | 0 | 1 |

The result covers **25 registered versions**, each matched on both nodes. The **50 successful comparisons** count two observations per version. The method compares SHA-256 of the exact retrieved object bytes with the registry digest and separately checks the reported CCE1 header. The codec source defines a format byte, nonce and authentication tag boundary as well as the magic prefix. The smoke evidence establishes the reported header and byte matches. Authenticated decryption, tag validation with the original key, full payload readback and wrong-key/tamper controls are **NOT EXECUTED**. [Envelope codec][codec] · [Storage pipeline][storage] · [Kubo adapter][ipfs-client]

### Unreadable pin analysis

- **Known.** One of 26 recursive pins on each node remained unreadable, despite all 25 registered digests being present on each node. The original diagnostic encountered HTTP 500. No sanitised failure body, pin-type inspection, pre-import inventory or per-pin outcome mapping was supplied. The pin contents, the reason for the retrieval error and the origin of the extra inventory entry remain unresolved.
- **Source.** The setup script calls `ipfs init --empty-repo` when a node is initialized and reuses a node repository if configuration already exists. The gateway validates an envelope's layout before adding it to node A, confirms a pin on B, and then writes the protected manifest row. It attempts best-effort unpin after pin/manifest failures. That leaves a source-supported possibility of an orphaned pin after a failure late enough to reach storage. Such a residual pin alone would not explain why `cat` failed. The blank KEK path error occurs before IPFS add for the failing version, so it provides no evidence of that late failure. [Private IPFS script][ipfs-script] · [Encrypted object store][object-store] · [Kubo adapter][ipfs-client] · [Storage pipeline][storage]
- **Hypotheses for Phase 5.** The pin may represent pre-existing or independent content that the file-oriented diagnostic cannot read, an unavailable or incomplete pinned object, or a retrieval/API error unrelated to the object format. The evidence does not identify which. Compare per-pin results internally, record a sanitised Kubo error category and examine object type and local block availability through read-only observations. A future fresh setup should capture a recursive pin baseline before the first import. Preserve both current pin inventories and underlying data.

## 8. Operator commands and reproduction reference

### Commands and diagnostic method used by the operator

The operator supplied these details after the Phase 4 run. They document the method used for the observations in Section 7. The original diagnostic script and raw evidence artifacts were not supplied.

**Backend launch from `backend/`**

```powershell
.\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=dev" "-Dspring-boot.run.arguments=--server.address=127.0.0.1"
```

**Frontend launch from `frontend/`**

```powershell
$env:VITE_USE_MOCK = "false"
$env:VITE_GATEWAY_URL = "http://localhost:8080"
npm.cmd start
```

**Registry verification.** The operator used `cast logs` with the settings shown below to query the local RecordRegistry for blocks 4–28 and return JSON.

```powershell
cast logs --address 0x5FbDB2315678afecb367f032d93F642f64180aa3 --from-block 4 --to-block 28 --rpc-url http://127.0.0.1:8545 --json "VersionRegistered(bytes32,address,bytes32,bytes32,uint64)"
```

**IPFS diagnostic.** The operator used Python 3.12.10 and `urllib` to send POST requests to both local Kubo APIs at `127.0.0.1:5001` and `127.0.0.1:5002`. The diagnostic enumerated recursive pins with `/api/v0/pin/ls?type=recursive` and fetched each pinned object with `/api/v0/cat`. It computed `hashlib.sha256` over the exact response bytes, compared the digests with the registry values and checked for the `CCE1` prefix. After the initial HTTP 500, the operator added URL error handling around object retrieval so the diagnostic counted each unreadable pin and continued with the next pin.

### Setup reference and alternative reproduction commands

Use the following commands to prepare a future dedicated development environment. This reference includes a packaged-JAR launch and a direct Vite launch as alternatives to the operator's commands above. The alternatives were not executed as part of Phase 4. [Backend quick start][backend-start] · [Live frontend instructions][live-frontend] · [Demo preflight][demo]

From the repository root, record the revision and pin, then restore or build the components for an isolated setup.

```powershell
git status --short --branch
git rev-parse HEAD
git diff --name-status be1d038 HEAD
git submodule update --init -- contracts/lib/forge-std
git submodule status -- contracts/lib/forge-std
npm.cmd --prefix frontend ci
npm.cmd --prefix frontend run build

# In contracts/
forge build

# In backend/
.\mvnw.cmd clean package "-DskipTests"
```

In a dedicated PowerShell session at the root, set the data root to an operator-controlled directory outside the repository. Use the process-scoped policy command if the trusted repository script is blocked. The init and start commands apply to the isolated setup.

```powershell
$env:CC_IPFS_ROOT = '<private IPFS data root outside the checkout>'
Set-ExecutionPolicy -Scope Process -ExecutionPolicy RemoteSigned
.\scripts\ipfs\private-ipfs.ps1 init
.\scripts\ipfs\private-ipfs.ps1 start
.\scripts\ipfs\private-ipfs.ps1 status
```

For each node, use its local `IPFS_PATH` to check `ipfs swarm peers` and `ipfs bootstrap list`. Compare peer identities within the operator's session and publish only peer counts, mutual-match status and loopback/bootstrap outcomes. Keep raw output and private identifiers out of shared artifacts. [Private networking checks][ipfs-checks]

Start the manual chain from the root with `npm.cmd --prefix frontend run chain:manual`. In a second terminal at the root, run the deployment check and then generate backend configuration for the isolated chain if needed. The command without `-Check` can deploy if necessary and writes the chain settings. Prepare the ignored backend configuration with a nonblank `CC_KEK_PATH` referring to the dedicated local key file outside the repository. Keep the same KEK when reusing already encrypted data.

```powershell
.\scripts\chain\deploy-local.ps1 -Check
.\scripts\chain\deploy-local.ps1
git check-ignore --no-index backend/.env

# Reproduction reference from backend/ after packaging
java -jar .\target\gateway-0.0.1-SNAPSHOT.jar --spring.profiles.active=dev --server.address=127.0.0.1
```

For a separate live Vite terminal at the repository root, use the package's development script and matching local URLs.

```powershell
$env:VITE_USE_MOCK = 'false'
$env:VITE_GATEWAY_URL = 'http://localhost:8080'
$env:VITE_RPC_URL = 'http://127.0.0.1:8545'
npm.cmd --prefix frontend run dev -- --port 5173 --strictPort
```

Use `curl.exe --fail http://localhost:8080/api/health` for liveness. In the separate MetaMask profile, verify chain 31337 and Patient #2, sign the wallet challenge, open the live Patient workspace, import the synthetic P01 fixture and confirm the registration transactions. For evidence, record the actual before/after block interval and configured RecordRegistry on that run. Filter `eth_getLogs` on that registry and its ABI-derived event topic. Count event rows and distinct `ciphertextDigest` values. For each node, enumerate `POST /api/v0/pin/ls?type=recursive`, then retrieve each object using `POST /api/v0/cat?arg=<private-pin>`. Hash successful response bytes without text decoding, compare with the registry digests, check the CCE1 header and preserve a count of retrieval errors. Share aggregate counters only. Keep tokens, keys, CIDs, peer identities and record payloads within the operator's environment. [Package scripts][package] · [Gateway build metadata][pom] · [Live setup][live-frontend] · [Registry ABI][registry-abi] · [Kubo adapter][ipfs-client]

## 9. Open findings, discrepancies and Phase 5 readiness

| Open finding or discrepancy | Phase 5 action and evidence required |
| --- | --- |
| **Blank `CC_KEK_PATH` in the fresh setup workflow.** The quick-start copy path leaves an explicit blank, while the dev profile describes a usable default when the variable is absent. | Baran and Enes review the setup guidance with a clean isolated configuration. Preserve the original error and the successful local retest. Confirm evidence for the explicit nonblank configuration. |
| **Persisted KEK configuration restart is unverified.** Liveness and the 32-byte file check do not demonstrate successful reuse of that key. | On the designated test stack, restart only the gateway with no process-level `CC_KEK_PATH` override. Keep the same H2, IPFS and KEK. Verify authenticated readback of a previously registered synthetic version and the equivalent expected data using a sanitised result. |
| **One unreadable recursive pin per node.** The 25/25 match per node leaves a mixed inventory result. | Baran and Enes perform the read-only checks in Section 7 and retain the object/error classification if resolved. Keep the existing data and compare aggregates with a future fresh pre-import inventory. |
| **npm vulnerability summary and bundle warning.** Counts are **2 moderate and 4 high**, with no package/advisory inventory supplied. The bundle warning was above 500 kB. | Elif records a sanitised lockfile-scoped audit, affected packages and paths, and runtime versus development relevance. Review remediation and adjacent regression separately from the successful build. |
| **Setup documentation and readiness differ in places.** The backend quick-start manual PowerShell block joins the chain and deployment commands on one line. The demo preflight still describes protected services as awaiting integration. The reported loopback bind is a runtime observation, while the tracked gateway YAML configures the port. | Use separate terminals/commands and verify the loopback listener at the next preflight. Apply the merged integration assessment and acceptance plan to determine readiness for protected checks. The Phase 4 reproduction reference explicitly binds the gateway to loopback. |
| **Toolchain and evidence limits.** Foundry **1.10.0** was used against a quick-start reference to **1.9.0**. Python **3.12.10** sufficed for the reported digest diagnostic. Mode A has its own Python 3.13+ prerequisite and was not replayed. | Record the actual toolchain on the next run. Use the pinned and supported tools for the intended lane, and retain sanitised build, startup and diagnostic outputs with application/fixture pins. |
| **Protected workflow gates remain open.** Authenticated decryption, other role sessions, consent lifecycle, clinical release, receipt boundary and Research settlement remain unexecuted in this session. | After proving saved-key readback, verify Clinician and Researcher sign-in plus an unauthorised control. Then run consent scope, expiry/revocation, allowed/denied clinical release, confirmed receipt before the first protected byte and separate Research export/settlement in their prescribed order. Assign Elif to browser, Hasan to chain/settlement, Ayset to semantics and Baran to gateway/storage with Enes recording evidence. |
| **Formal acceptance and candidate approval remain pending.** | Let the team nominate a candidate and verify the required gates, attributable case runs and human review. Apply these smoke observations as supplemental evidence only. |

**Phase 5 readiness.** The exercised local stack is ready for targeted preflight follow-up. Admission to protected Mode C starts with persisted KEK/readback verification, confirmed wallet roles and the allowed/denied controls. Instrument consent, key use, query cleanup, receipt confirmation and transport before executing security-boundary and settlement scenarios. The 29 formal acceptance cases retain their recorded classifications and candidate verdicts. [Integration gate criteria][readiness] · [Acceptance execution plan][plan] · [Case catalogue][cases]

[plan]: acceptance-execution-plan.md
[mode-a]: acceptance-execution-plan.md#2-test-environment-preparation
[readiness]: integration-readiness-assessment.md#7-integration-entry-and-exit-gates
[cases]: ../test-cases.md
[demo]: ../demo-script.md#operator-preflight
[fixture]: ../../semantic/fixtures/valid/p01.fhir.json
[lockfile]: ../../frontend/package-lock.json
[package]: ../../frontend/package.json
[foundry]: ../../contracts/foundry.toml
[backend-build]: ../../backend/README.md#build-test-run
[backend-start]: ../../backend/README.md#quick-start-from-scratch
[pom]: ../../backend/pom.xml
[wrapper]: ../../backend/.mvn/wrapper/maven-wrapper.properties
[ipfs-guide]: ../backend-ipfs-setup.md
[ipfs-checks]: ../backend-ipfs-setup.md#checking-that-the-network-is-private-and-healthy
[ipfs-script]: ../../scripts/ipfs/private-ipfs.ps1
[manual-chain]: ../../frontend/scripts/manual-chain.mjs
[deploy]: ../../scripts/chain/deploy-local.ps1
[dev]: ../../backend/src/main/resources/application-dev.yml
[base-config]: ../../backend/src/main/resources/application.yml
[env-example]: ../../backend/.env.example
[chain-client]: ../../backend/src/main/java/com/careconsent/gateway/chain/ChainClient.java
[health]: ../../backend/src/main/java/com/careconsent/gateway/api/HealthController.java
[live-frontend]: ../../frontend/docs/live-mode-setup.md
[key-service]: ../../backend/src/main/java/com/careconsent/gateway/keys/KeyService.java
[storage]: ../../backend/src/main/java/com/careconsent/gateway/storage/StoragePipeline.java
[registry-abi]: ../../contracts/abi/RecordRegistry.json
[registry-interface]: ../../contracts/src/interfaces/IRecordRegistry.sol
[registry]: ../../contracts/src/RecordRegistry.sol
[codec]: ../../backend/src/main/java/com/careconsent/gateway/crypto/EnvelopeCodec.java
[ipfs-client]: ../../backend/src/main/java/com/careconsent/gateway/storage/IpfsClient.java
[object-store]: ../../backend/src/main/java/com/careconsent/gateway/storage/EncryptedObjectStore.java
