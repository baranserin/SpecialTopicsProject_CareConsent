#!/usr/bin/env bash
# CareConsent — start the whole local demo stack with one command (Git Bash, macOS, Linux).
#
#   scripts/demo/start-demo.sh            IPFS nodes, chain + contracts, gateway, then the frontend
#   scripts/demo/start-demo.sh --no-app   everything except the frontend (for API-only runs)
#
# Steps, in the order of docs/demo-script.md "Operator preflight":
#   1. the two private Kubo nodes (scripts/ipfs/private-ipfs.sh; init on first use), then their status
#   2. the chain on 127.0.0.1:8545: an Anvil already running there is used as it is; otherwise the
#      frontend's persistent manual chain is started (npm run chain:manual, state in frontend/.anvil/)
#   3. scripts/chain/deploy-local.sh: checks chain id 31337, bytecode and the gateway allowlist, and
#      writes the contract addresses to backend/.env
#   4. the gateway with the dev profile on :8080, waiting for GET /api/health = UP
#   5. the frontend through its own `npm start` (it sees the chain on 8545 and only starts Vite on
#      :5173), in live mode against the gateway: VITE_USE_MOCK=false, VITE_GATEWAY_URL
#
# Ctrl+C stops only what this command started; a chain or IPFS nodes that were already running stay up.
# Every key involved is a public Anvil development key or a local secret outside the repository.
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$HERE/../.." && pwd)"
RPC=http://127.0.0.1:8545
GATEWAY=http://localhost:8080
LOGS="$REPO/backend/data/demo"
WITH_APP=true
[ "${1:-}" = "--no-app" ] && WITH_APP=false

need() { command -v "$1" >/dev/null 2>&1 || { echo "$1 not found on PATH; see backend/README.md" >&2; exit 1; }; }
need ipfs; need anvil; need forge; need cast; need java; need curl
$WITH_APP && need npm

STARTED_PIDS=()
STARTED_IPFS=false
# Stops a background job and every process under it (Maven forks the gateway JVM; npm forks Anvil).
kill_tree() {
	local pid=$1
	if [ -r "/proc/$pid/winpid" ] && command -v taskkill >/dev/null 2>&1; then
		taskkill //F //T //PID "$(cat "/proc/$pid/winpid")" >/dev/null 2>&1 || true
	else
		pkill -TERM -P "$pid" 2>/dev/null || true
		kill "$pid" 2>/dev/null || true
	fi
}
CLEANED=false
cleanup() {
	$CLEANED && return
	CLEANED=true
	echo
	echo "Stopping what this command started ..."
	for pid in "${STARTED_PIDS[@]:-}"; do
		[ -n "$pid" ] && kill_tree "$pid"
	done
	if $STARTED_IPFS; then "$REPO/scripts/ipfs/private-ipfs.sh" stop || true; fi
}
trap cleanup EXIT
trap 'exit 130' INT TERM

chain_up() { curl -s -m 2 -X POST -H 'content-type: application/json' \
	-d '{"jsonrpc":"2.0","id":1,"method":"eth_chainId","params":[]}' "$RPC" | grep -q '"result"'; }
wait_for() { # wait_for <seconds> <description> <command...>
	local seconds=$1 what=$2; shift 2
	for _ in $(seq 1 "$seconds"); do "$@" && return 0; sleep 1; done
	echo "$what did not come up within ${seconds}s" >&2
	return 1
}

mkdir -p "$LOGS"

echo "== 1/5 private IPFS nodes"
if ! curl -s -m 2 -X POST http://127.0.0.1:5001/api/v0/id >/dev/null 2>&1; then
	[ -f "${CC_IPFS_ROOT:-$HOME/.careconsent/ipfs}/swarm.key" ] || "$REPO/scripts/ipfs/private-ipfs.sh" init
	"$REPO/scripts/ipfs/private-ipfs.sh" start
	STARTED_IPFS=true
fi
"$REPO/scripts/ipfs/private-ipfs.sh" status

echo "== 2/5 chain on $RPC"
if chain_up; then
	echo "Using the chain already running on $RPC (not restarted)."
else
	rm -f "$LOGS/chain.log"
	(cd "$REPO/frontend" && exec npm run chain:manual >"$LOGS/chain.log" 2>&1) &
	STARTED_PIDS+=($!)
	wait_for 120 "The manual chain" sh -c "curl -s -m 2 -X POST -H 'content-type: application/json' -d '{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"eth_chainId\",\"params\":[]}' '$RPC' | grep -q '\"result\"' && grep -q 'CareConsent manual chain on' '$LOGS/chain.log'"
	echo "Started the persistent manual chain (log: backend/data/demo/chain.log)."
fi

echo "== 3/5 contracts"
"$REPO/scripts/chain/deploy-local.sh"

echo "== 4/5 gateway on $GATEWAY (dev profile)"
if curl -s -m 2 "$GATEWAY/api/health" | grep -q '"UP"'; then
	echo "A gateway already answers on $GATEWAY; using it."
else
	(cd "$REPO/backend" && exec ./mvnw -q spring-boot:run -Dspring-boot.run.profiles=dev >"$LOGS/gateway.log" 2>&1) &
	STARTED_PIDS+=($!)
	wait_for 180 "The gateway" sh -c "curl -s -m 2 '$GATEWAY/api/health' | grep -q '\"UP\"'"
	echo "Gateway UP (log: backend/data/demo/gateway.log)."
fi

if ! $WITH_APP; then
	echo "Stack ready without the frontend. Ctrl+C stops what this command started."
	while true; do
		sleep 3600 &
		STARTED_PIDS+=($!)
		wait $!
	done
fi

echo "== 5/5 frontend (npm start, live mode)"
cd "$REPO/frontend"
[ -d node_modules ] || npm install
VITE_USE_MOCK=false VITE_GATEWAY_URL="$GATEWAY" npm start
