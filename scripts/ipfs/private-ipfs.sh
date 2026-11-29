#!/usr/bin/env bash
# CareConsent — two-node private IPFS network for local development (Kubo).
#
#   scripts/ipfs/private-ipfs.sh init     create node-a and node-b, a shared swarm.key and peering
#   scripts/ipfs/private-ipfs.sh start    start both daemons (private network enforced)
#   scripts/ipfs/private-ipfs.sh status   show peers and API addresses
#   scripts/ipfs/private-ipfs.sh stop     stop both daemons
#   scripts/ipfs/private-ipfs.sh reset    stop and delete both nodes (all stored envelopes are lost)
#
# Node data and the swarm key live OUTSIDE the repository, in $CC_IPFS_ROOT
# (default: ~/.careconsent/ipfs). The swarm key is a secret and is never committed.
#
# Ports (all bound to 127.0.0.1 only):
#   node-a  API 5001  swarm 4001  gateway 8181
#   node-b  API 5002  swarm 4002  gateway 8182
# The backend reads the API ports from CC_IPFS_NODE_A_API / CC_IPFS_NODE_B_API.
set -euo pipefail

ROOT="${CC_IPFS_ROOT:-$HOME/.careconsent/ipfs}"
IPFS_BIN="${IPFS_BIN:-ipfs}"

# Git Bash on Windows rewrites arguments such as /ip4/127.0.0.1/... into Windows paths; turn that
# off and hand Kubo a native path for its repositories instead.
export MSYS_NO_PATHCONV=1 MSYS2_ARG_CONV_EXCL='*'
if command -v cygpath >/dev/null 2>&1; then
	ROOT="$(cygpath -m "$ROOT")"
fi
NODES=(a b)

api_port()     { [ "$1" = a ] && echo 5001 || echo 5002; }
swarm_port()   { [ "$1" = a ] && echo 4001 || echo 4002; }
gateway_port() { [ "$1" = a ] && echo 8181 || echo 8182; }
repo()         { echo "$ROOT/node-$1"; }
other()        { [ "$1" = a ] && echo b || echo a; }

on() { local node=$1; shift; IPFS_PATH="$(repo "$node")" "$IPFS_BIN" "$@"; }

need_ipfs() {
	command -v "$IPFS_BIN" >/dev/null 2>&1 || { echo "Kubo (ipfs) not found on PATH; see docs/backend-ipfs-setup.md" >&2; exit 1; }
}

make_swarm_key() {
	local key="$ROOT/swarm.key"
	if [ ! -f "$key" ]; then
		mkdir -p "$ROOT"
		{
			echo "/key/swarm/psk/1.0.0/"
			echo "/base16/"
			od -vN32 -An -tx1 /dev/urandom | tr -d ' \n'
			echo
		} > "$key"
		chmod 600 "$key" 2>/dev/null || true
		echo "created swarm key"
	fi
}

configure() {
	local n=$1
	# No public bootstrap peers, no autoconf (it would fetch public defaults), no delegated routers.
	on "$n" bootstrap rm --all >/dev/null
	on "$n" config --json AutoConf.Enabled false
	on "$n" config --json Routing.DelegatedRouters '[]'
	on "$n" config --json Ipns.DelegatedPublishers '[]'
	on "$n" config --json DNS.Resolvers '{}'
	on "$n" config Routing.Type dht
	# Loopback only. A private network (pnet) supports TCP only, so the other transports are off.
	on "$n" config Addresses.API "/ip4/127.0.0.1/tcp/$(api_port "$n")"
	on "$n" config Addresses.Gateway "/ip4/127.0.0.1/tcp/$(gateway_port "$n")"
	on "$n" config --json Addresses.Swarm "[\"/ip4/127.0.0.1/tcp/$(swarm_port "$n")\"]"
	on "$n" config --json Swarm.Transports.Network.QUIC false
	on "$n" config --json Swarm.Transports.Network.WebTransport false
	on "$n" config --json Swarm.Transports.Network.WebRTCDirect false
	on "$n" config --json Swarm.Transports.Network.Websocket false
	on "$n" config --json Swarm.RelayClient.Enabled false
	on "$n" config --json Swarm.RelayService.Enabled false
	on "$n" config --json Swarm.EnableHolePunching false
	on "$n" config --json AutoTLS.Enabled false
	on "$n" config --json Discovery.MDNS.Enabled false
	cp "$ROOT/swarm.key" "$(repo "$n")/swarm.key"
}

peer() {
	local n=$1 o
	o=$(other "$n")
	local id
	id=$(on "$o" config Identity.PeerID)
	on "$n" config --json Peering.Peers \
		"[{\"ID\":\"$id\",\"Addrs\":[\"/ip4/127.0.0.1/tcp/$(swarm_port "$o")\"]}]"
}

cmd_init() {
	need_ipfs
	make_swarm_key
	for n in "${NODES[@]}"; do
		if [ -f "$(repo "$n")/config" ]; then
			echo "node-$n already initialised"
		else
			IPFS_PATH="$(repo "$n")" "$IPFS_BIN" init --empty-repo >/dev/null
			echo "initialised node-$n"
		fi
		configure "$n"
	done
	for n in "${NODES[@]}"; do peer "$n"; done
	echo "private network ready in $ROOT"
}

running() { on "$1" swarm addrs local >/dev/null 2>&1; }

cmd_start() {
	need_ipfs
	for n in "${NODES[@]}"; do
		[ -f "$(repo "$n")/config" ] || { echo "run '$0 init' first" >&2; exit 1; }
		if running "$n"; then
			echo "node-$n already running"
			continue
		fi
		# LIBP2P_FORCE_PNET makes the daemon refuse to start without a swarm key.
		LIBP2P_FORCE_PNET=1 IPFS_PATH="$(repo "$n")" nohup "$IPFS_BIN" daemon >"$ROOT/node-$n.log" 2>&1 &
	done
	for n in "${NODES[@]}"; do
		for _ in $(seq 1 40); do running "$n" && break; sleep 0.5; done
		running "$n" || { echo "node-$n did not start; see $ROOT/node-$n.log" >&2; exit 1; }
		echo "node-$n up (API 127.0.0.1:$(api_port "$n"))"
	done
	for _ in $(seq 1 20); do
		[ -n "$(on a swarm peers 2>/dev/null)" ] && break
		on a swarm connect "/ip4/127.0.0.1/tcp/4002/p2p/$(on b config Identity.PeerID)" >/dev/null 2>&1 || true
		sleep 0.5
	done
	cmd_status
}

cmd_status() {
	for n in "${NODES[@]}"; do
		if running "$n"; then
			local peers
			peers=$(on "$n" swarm peers 2>/dev/null | wc -l | tr -d ' ')
			echo "node-$n: running, API 127.0.0.1:$(api_port "$n"), peers: $peers"
		else
			echo "node-$n: stopped"
		fi
	done
}

cmd_stop() {
	for n in "${NODES[@]}"; do
		if running "$n"; then on "$n" shutdown && echo "node-$n stopped"; else echo "node-$n not running"; fi
	done
}

cmd_reset() {
	cmd_stop || true
	sleep 1
	rm -rf "$(repo a)" "$(repo b)" "$ROOT/swarm.key" "$ROOT"/node-*.log
	echo "deleted both nodes and the swarm key"
}

case "${1:-}" in
	init) cmd_init ;;
	start) cmd_start ;;
	status) cmd_status ;;
	stop) cmd_stop ;;
	reset) cmd_reset ;;
	*) sed -n '2,9p' "$0"; exit 2 ;;
esac
