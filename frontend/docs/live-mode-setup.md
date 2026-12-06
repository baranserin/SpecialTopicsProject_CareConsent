# Running the frontend against the real gateway (live mode)

For a second team member to repeat the live sign-in, import, registration and correction flow
(NFR-19), and to run `npm run test:gateway`. Tested on Windows 11 on 2026-12-06 with the gateway at
`origin/gateway_api` `c9938a0`. Everything uses synthetic data and Anvil's public development accounts.

Two separate setups, following `docs/demo-script.md` (8545 for the persistent manual chain, 5173 for
Vite, other ports for automated runs). Both use chain ID **31337**, as the demo script and the
acceptance plan require.

| | Manual (MetaMask, kept across restarts) | Automated gateway checks (throwaway) |
|---|---|---|
| Chain | `127.0.0.1:8545`, `npm run chain:manual` (state in `frontend/.anvil/`) | `127.0.0.1:8549`, plain `anvil` |
| Gateway | `localhost:8080`, H2 **file** database + KEK file kept outside the repository | `localhost:8081`, in-memory database |
| Frontend | `localhost:5173`, live mode | `localhost:5175`, started by the test |

Never point the same MetaMask network at two chains: MetaMask numbers transactions per chain ID
(see "Nonces" below).

## 1. Tools (portable, nothing installed system-wide)

| Tool | Version | Where it came from |
|---|---|---|
| JDK | Temurin 21.0.13.1+2 (zip) | adoptium.net / `api.adoptium.net`, SHA-256 checked |
| Kubo (IPFS) | 0.43.1 (zip) | github.com/ipfs/kubo releases, SHA-512 checked |
| Foundry | `anvil`, `forge`, `cast` | as for the rest of the project |

Unzip them anywhere (here: `C:\projeler\tools`). An older Java on `PATH` is fine: the commands
below pass the JDK 21 path explicitly.

## 2. Gateway checkout

Check the gateway branch out in its own folder, so your frontend branch stays as it is:

```bash
git worktree add --detach ../CareConsent-gateway origin/gateway_api
cd ../CareConsent-gateway
git submodule update --init contracts/lib/forge-std
```

## 3. Private IPFS nodes (PowerShell, from the gateway folder)

```powershell
$env:CC_IPFS_ROOT = 'C:\projeler\tools\ipfs-data'
$env:IPFS_BIN     = 'C:\projeler\tools\kubo\ipfs.exe'
.\scripts\ipfs\private-ipfs.ps1 init     # once
.\scripts\ipfs\private-ipfs.ps1 start    # expect: node-a / node-b running, peers: 1
```

Stop them later with `.\scripts\ipfs\private-ipfs.ps1 stop`.

## 4. Manual chain (from `frontend/`)

```bash
npm run chain:manual      # Anvil on 8545 with its state in frontend/.anvil/; deploys only on a new chain
```

Back up `frontend/.anvil/manual-chain.json` before experiments. To stop it safely, run
`npm run chain:save` (reads only) and then stop that Anvil. Do not reset or roll it back.

## 5. Manual gateway (bash, from `backend/` of the gateway folder)

```bash
JAVA_HOME="C:/projeler/tools/jdk-21.0.13.1+2" ./mvnw -q -DskipTests package     # once
CC_CHAIN_RPC_URL="http://127.0.0.1:8545" CC_CHAIN_ID=31337 CC_DB_URL="jdbc:h2:file:C:/projeler/tools/manual-env/careconsent;AUTO_SERVER=FALSE" CC_KEK_PATH="C:/projeler/tools/manual-env/dev.kek" CC_CORS_ALLOWED_ORIGINS="http://localhost:5173" "C:/projeler/tools/jdk-21.0.13.1+2/bin/java" -Duser.language=en -Duser.country=US   -jar target/gateway-0.0.1-SNAPSHOT.jar --spring.profiles.active=dev
```

- The database and the KEK file live outside the repository and survive restarts. **Never delete the
  KEK**: it wraps every stored version's key, so without it the stored records cannot be read.
- `scripts/chain/deploy-local.sh --check` with `CC_CHAIN_RPC_URL=http://127.0.0.1:8545` confirms the
  contracts and the gateway allowlisting without sending a transaction. The variables above override
  `backend/.env`.
- `-Duser.language=en` is needed on a computer with a Turkish locale until the gateway uses
  `toLowerCase(Locale.ROOT)` (see `gateway-requests.md`); otherwise My records shows "unavailable".
- Check: `curl http://localhost:8080/api/health` → `{"status":"UP"}`.

## 6. Frontend (manual)

```bash
cd frontend
VITE_USE_MOCK=false VITE_GATEWAY_URL=http://localhost:8080 VITE_RPC_URL=http://127.0.0.1:8545   npx vite --port 5173 --strictPort
```

MetaMask: the local network `http://127.0.0.1:8545`, chain ID `31337`, with Anvil accounts #2
(patient P01), #3 (clinician) and #4 (researcher). Sign in as Patient, open **My records → Import
records** and choose `semantic/fixtures/valid/p01.fhir.json`, then register the versions with MetaMask.
To see a rejection, try `semantic/fixtures/invalid/N01.json`.

### Chain clock

The manual chain keeps real time across restarts: `npm run chain:manual` moves a clock that fell
behind while the chain was stopped forward to UTC (one empty block, nothing earlier changes). An
already running Anvil keeps the clock it had when it started; restart it through `chain:manual`
(after `npm run chain:save`) to bring it up to date.

### Nonces

MetaMask (13.59) numbers a transaction as the higher of the chain's next number and the end of the run
of its own *unconfirmed* transactions for that account and chain ID. A transaction that never reaches
a block (a stopped or different chain with the same chain ID, or one dropped from the node) stays
unconfirmed in MetaMask, and "Delete activity and nonce data" did not remove it here. So the app reads
the account's next nonce from the chain before every transaction and passes it to MetaMask, which uses
a nonce supplied by the site (checked with MetaMask 13.59 on an isolated chain). Only a nonce edited by
hand in MetaMask's advanced details can still open a gap; the app then says "MetaMask numbered this
transaction X, but the chain expects number Y". Whoever runs Anvil drops such a queued transaction with
`cast rpc anvil_dropTransaction <hash>`.

## 7. Automated gateway checks (separate gateway on 8081)

```bash
anvil --port 8549 --chain-id 31337                                   # separate terminal
CC_CHAIN_RPC_URL=http://127.0.0.1:8549 bash scripts/chain/deploy-local.sh   # from the gateway folder
# from backend/ of the gateway folder, separate terminal:
SERVER_PORT=8081 CC_CHAIN_RPC_URL="http://127.0.0.1:8549" CC_DB_URL="jdbc:h2:mem:cc-test;DB_CLOSE_DELAY=-1" CC_KEK_PATH="C:/projeler/tools/integration/dev.kek" CC_CORS_ALLOWED_ORIGINS="http://localhost:5173,http://localhost:5175" "C:/projeler/tools/jdk-21.0.13.1+2/bin/java" -Duser.language=en -Duser.country=US   -jar target/gateway-0.0.1-SNAPSHOT.jar --spring.profiles.active=dev
# then, from frontend/:
npm run test:gateway     # defaults: gateway 8081, chain 8549, app 5175; refuses 8080 and 8545
```

`deploy-local.sh` rewrites `backend/.env` for 8549; the manual gateway is unaffected because its
variables above take precedence. The default origin (5173) must stay in the allowed list, or the
gateway refuses to start.

Expected: `62/62 checks passed`.
