# Running the frontend against the real gateway (live mode)

For a second team member to repeat the live flows (sign-in, import, registration, correction, requests,
clinical queries, receipts, research) (NFR-19), and to run the automated gateway suites. Gateway from
`main` (merged in PR #19; backend unchanged since `d29d2c7`). Checked on Windows 11: the manual setup on
2026-12-08 (manual runs M1, M9, M10), the isolated stack on 2026-12-11 and 2026-12-13 (all suites, see
[test-evidence/2026-12-13-8a724b8](test-evidence/2026-12-13-8a724b8/README.md)). Everything uses
synthetic data and Anvil's public development accounts.

Two separate setups, following `docs/demo-script.md` (8545 for the persistent manual chain, 5173 for
Vite, other ports for automated runs). Both use chain ID **31337**, as the demo script and the
acceptance plan require.

| | Manual (MetaMask, kept across restarts) | Automated gateway checks (throwaway) |
|---|---|---|
| Chain | `127.0.0.1:8545`, `npm run chain:manual` (state in `frontend/.anvil/`) | `127.0.0.1:8551`, plain `anvil`, fresh for each full run |
| Gateway | `localhost:8080`, H2 **file** database + KEK file kept outside the repository | `localhost:8083`, in-memory database, throwaway KEK |
| IPFS | private pair, API 5001/5002 | a second private pair, API 5011/5012 (swarm 4011/4012) |
| Frontend | `localhost:5173`, live mode | started by each suite: 5176 (live), 5177 (synthetic demo); e2e: 5174 + its own Anvil 8546 |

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

Check `main` out in its own folder, so your frontend branch stays as it is:

```bash
git fetch origin
git worktree add --detach ../CareConsent-gateway origin/main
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
- `-Duser.language=en`: the gateway on `main` lower-cases with `Locale.ROOT` (the Turkish-locale
  "regıstered" defect is fixed in the code); the flag is kept as a harmless safeguard and was used in
  every recorded run.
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

## 7. Automated gateway checks (isolated stack)

All suites except `test:e2e` need one isolated stack: a fresh Anvil on 8551, a test gateway on 8083 and a
second private IPFS pair on 5011/5012. Nothing of the manual setup is used; the suites refuse 8545, 8080,
5001/5002 and 5173.

```bash
# 1. a second IPFS pair (once): initialise with the project script into another folder, then move its ports
#    (PowerShell)  $env:CC_IPFS_ROOT='<ipfs-test-root>'; .\scripts\ipfs\private-ipfs.ps1 init
#    then for node-a / node-b (Git Bash needs MSYS_NO_PATHCONV=1):
#    IPFS_PATH=<root>/node-a ipfs config Addresses.API /ip4/127.0.0.1/tcp/5011   (node-b: 5012)
#    IPFS_PATH=<root>/node-a ipfs config --json Addresses.Swarm '["/ip4/127.0.0.1/tcp/4011"]'   (node-b: 4012)
#    and point each node's Peering at the other's swarm port; start both with LIBP2P_FORCE_PNET=1 ipfs daemon
# 2. a fresh chain and the contracts (from the gateway folder)
anvil --port 8551 --chain-id 31337                                   # separate terminal
CC_CHAIN_RPC_URL=http://127.0.0.1:8551 bash scripts/chain/deploy-local.sh
# 3. the test gateway (from backend/ of the gateway folder), with the test-only roles the receipt and flow suites use
CC_CHAIN_RPC_URL=http://127.0.0.1:8551 CC_DB_URL="jdbc:h2:mem:fe;DB_CLOSE_DELAY=-1" CC_KEK_PATH=<throwaway>/test.kek CC_IPFS_NODE_A_API=http://127.0.0.1:5011 CC_IPFS_NODE_B_API=http://127.0.0.1:5012 CC_CORS_ALLOWED_ORIGINS=http://localhost:5176 "C:/projeler/tools/jdk-21.0.13.1+2/bin/java" -Duser.language=en -Duser.country=US -jar target/gateway-0.0.1-SNAPSHOT.jar   --spring.profiles.active=dev --server.port=8083 --careconsent.auth.default-origin=http://localhost:5176   "--careconsent.auth.roles.[0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc]=patient"   "--careconsent.records.patient-bindings.[0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc]=P02"   "--careconsent.auth.roles.[0x976EA74026E726554dB657fA54763abd0C3a0aa9]=clinician"
# 4. the suites, from frontend/, test:gateway first (it expects P01 without treatment requests)
GATEWAY_URL=http://localhost:8083 RPC_URL=http://127.0.0.1:8551 APP_URL=http://localhost:5176 npm run test:gateway
npm run test:receipts && npm run test:flows
IPFS_EXE=<kubo>/ipfs.exe IPFS_PATH_A=<root>/node-a IPFS_PATH_B=<root>/node-b npm run test:outage
npm run test:anchor && npm run test:fields && node tests/gateway/perf.mjs
```

`deploy-local.sh` writes the addresses into `backend/.env` of the gateway folder; the manual gateway is
unaffected because its variables in section 5 take precedence. A throwaway KEK is created by the dev
profile on first use. `test:gateway` alone also runs against a gateway on 8081 / chain 8549 / app 5175
(its defaults); the other suites default to 8083 / 8551 / 5176.

Expected (2026-12-13 at `8a724b8`): gateway 62 / 62, receipts 59 / 59, flows
82 / 82, outage 8 / 8, anchor 8 / 8, fields 12 / 12, research-sync 15 / 15, session-race 15 / 15, leak-check 16 / 16,
evidence-shots 13 / 13 ([raw logs](test-evidence/2026-12-13-8a724b8/README.md)). Run `test:leak-check` after `test:receipts`
(it needs P02's records); `test:evidence-shots` needs `EVIDENCE_SHOTS=<folder>`. Pass
`STACK_PID_FILE=<stack pid file>` to `test:outage` so the restarted IPFS nodes can be stopped by PID.
