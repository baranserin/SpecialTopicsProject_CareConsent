# Private IPFS network for the CareConsent gateway

The gateway stores only encrypted record envelopes (`CCE1`, see `backend-architecture.md` D3), and
it stores each one on **two** Kubo nodes that form a **private** IPFS network (decision D10). This
page explains how to create, check and stop that network on a development machine.

## What the scripts set up

| | node-a | node-b |
|---|---|---|
| RPC API (used by the gateway) | `127.0.0.1:5001` | `127.0.0.1:5002` |
| Swarm (node-to-node) | `127.0.0.1:4001` | `127.0.0.1:4002` |
| HTTP gateway (not used by CareConsent) | `127.0.0.1:8181` | `127.0.0.1:8182` |

- **Private network:** both nodes share a random `swarm.key` and start with `LIBP2P_FORCE_PNET=1`,
  so they refuse to run without the key and cannot talk to the public IPFS network.
- **No public peers:** the bootstrap list is empty. AutoConf, delegated routers, mDNS, relays, hole
  punching and AutoTLS are off. Only TCP is enabled, the one transport a private network supports.
- **Loopback only:** every address is bound to `127.0.0.1`. The nodes are not reachable from other
  machines.
- **Peering:** each node lists the other in `Peering.Peers`, so they reconnect on their own.
- Gateway ports 8181/8182 avoid the backend's own port 8080.

Node data and the swarm key live **outside the repository**, in `CC_IPFS_ROOT`
(default `~/.careconsent/ipfs`, i.e. `C:\Users\<you>\.careconsent\ipfs` on Windows). The swarm key
is a secret: never commit or share it. `swarm.key` is also listed in `.gitignore` as a safeguard.

## Prerequisite

Kubo (the `ipfs` command) on `PATH`. Check with `ipfs version`. The scripts were tested with Kubo
0.43.1 on Windows 11. Downloads: <https://dist.ipfs.tech/#kubo>.

## Commands

From the repository root. Use **one** of the two scripts; they produce the same setup.

PowerShell:

```powershell
.\scripts\ipfs\private-ipfs.ps1 init     # once: creates both nodes, the swarm key and peering
.\scripts\ipfs\private-ipfs.ps1 start    # starts both daemons in the background
.\scripts\ipfs\private-ipfs.ps1 status   # running? how many peers?
.\scripts\ipfs\private-ipfs.ps1 stop
```

If PowerShell blocks the script, run it as
`powershell -ExecutionPolicy Bypass -File .\scripts\ipfs\private-ipfs.ps1 start`.

Git Bash / Linux / macOS:

```bash
scripts/ipfs/private-ipfs.sh init
scripts/ipfs/private-ipfs.sh start
scripts/ipfs/private-ipfs.sh status
scripts/ipfs/private-ipfs.sh stop
```

`reset` stops both nodes and deletes them together with the swarm key. Every envelope stored so
far is lost and the manifest entries pointing to them become unreadable.

## Checking that the network is private and healthy

`status` should print `peers: 1` for each node. By hand:

```bash
IPFS_PATH=~/.careconsent/ipfs/node-a ipfs swarm peers      # exactly one line: /ip4/127.0.0.1/tcp/4002/p2p/...
IPFS_PATH=~/.careconsent/ipfs/node-a ipfs bootstrap list   # empty
grep "private network" ~/.careconsent/ipfs/node-a.log      # "Swarm is limited to private network of peers with the swarm key"
```

(In PowerShell set `$env:IPFS_PATH = "$HOME\.careconsent\ipfs\node-a"` first.)

The backend has an opt-in integration test that checks the same things and does a real encrypted
round trip through both nodes:

```bash
cd backend
./mvnw test -Dgroups=ipfs -DexcludedGroups=
```

The normal `./mvnw test` skips it and uses an in-process fake Kubo API instead.

## How the gateway uses the nodes

`EncryptedObjectStore` (package `storage`):

1. `put(envelope)` accepts only well-formed `CCE1` envelopes. It adds the envelope on node-a
   (`/api/v0/add?pin=true&cid-version=1&raw-leaves=true`) and then pins the same CID on node-b
   (`/api/v0/pin/add`), which fetches it over the private network. If node-b does not confirm, the
   pin on node-a is rolled back and the call fails with `StorageUnavailableException` (`UNAVAILABLE`).
2. `get(cid)` reads from node-a and falls back to node-b. Digest verification against the manifest
   and the chain happens before decryption, in the storage pipeline (D6).
3. CIDs are kept only in the protected manifest. They never go on chain, into API responses or into
   logs. The `Cid` type prints `<cid>`, and the log filter masks any CID that slips through.

Timeouts: `CC_IPFS_CONNECT_TIMEOUT` (default `2s`) and `CC_IPFS_REQUEST_TIMEOUT` (default `30s`).

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| `node-a did not start` | See `~/.careconsent/ipfs/node-a.log` (`.err.log` for PowerShell). A port in use usually means a daemon is still running: run `stop`, or end the `ipfs.exe` process. |
| `peers: 0` | Run `start` again; it reconnects node-a to node-b. Both nodes must have the same `swarm.key`. |
| `invalid API address: "C:/Program Files/Git/ip4/..."` | Git Bash path conversion; the script disables it. If you call `ipfs` by hand from Git Bash, prefix the command with `MSYS_NO_PATHCONV=1`. |
| Gateway returns `UNAVAILABLE` on store | A node is down or did not confirm the pin. Check with `status`. |
