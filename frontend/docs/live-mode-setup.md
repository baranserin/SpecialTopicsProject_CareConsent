# Running the frontend against the real gateway (live mode)

For a second team member to repeat the live sign-in, import, registration and correction flow
(NFR-19), and to run `npm run test:gateway`. Tested on Windows 11 on 2026-12-06 with the gateway at
`origin/gateway_api` `c9938a0`. Everything uses synthetic data and Anvil's public development accounts.

Your MetaMask chain on `127.0.0.1:8545` is not used here: this setup runs its own chain on **8549**.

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

## 4. Test chain and contracts (bash, from the gateway folder)

```bash
anvil --port 8549 --chain-id 31337            # separate terminal
CC_CHAIN_RPC_URL=http://127.0.0.1:8549 bash scripts/chain/deploy-local.sh
```

The script writes the chain settings to `backend/.env` (git-ignored).

## 5. Gateway (bash, from `backend/` of the gateway folder)

```bash
JAVA_HOME="C:/projeler/tools/jdk-21.0.13.1+2" ./mvnw -q -DskipTests package
CC_DB_URL="jdbc:h2:mem:cc;DB_CLOSE_DELAY=-1" \
CC_KEK_PATH="C:/projeler/tools/integration/dev.kek" \
CC_CORS_ALLOWED_ORIGINS="http://localhost:5173,http://localhost:5175" \
"C:/projeler/tools/jdk-21.0.13.1+2/bin/java" -Duser.language=en -Duser.country=US \
  -jar target/gateway-0.0.1-SNAPSHOT.jar --spring.profiles.active=dev
```

- `-Duser.language=en` is needed on a computer with a Turkish locale until the gateway uses
  `toLowerCase(Locale.ROOT)` (see `gateway-requests.md`); otherwise My records shows "unavailable".
- The in-memory database forgets stored records when the gateway stops. The chain keeps its
  registrations, so start a fresh chain when you restart the gateway, or import again.
- Check: `curl http://localhost:8080/api/health` → `{"status":"UP"}`.

## 6. Frontend

```bash
cd frontend
# .env.local
#   VITE_USE_MOCK=false
#   VITE_GATEWAY_URL=http://localhost:8080
#   VITE_RPC_URL=http://127.0.0.1:8549
npm run dev
```

In MetaMask, add the network `http://127.0.0.1:8549` (chain 31337) and import Anvil account #2
(patient P01) for this test network only. Sign in as Patient, open **My records → Import records** and
choose `semantic/fixtures/valid/p01.fhir.json`. Then register the versions with MetaMask. To see a
rejection, try `semantic/fixtures/invalid/N01.json`.

## 7. Automated checks

```bash
cd frontend
npm run test:gateway     # needs steps 3–5 running; starts its own app on :5175 and a headless browser
```

Expected: `47/47 checks passed`.
