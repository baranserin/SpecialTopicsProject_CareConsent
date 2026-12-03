#!/usr/bin/env bash
# CareConsent — deploy the contracts to a local Anvil and point the backend at them.
#
#   scripts/chain/deploy-local.sh           deploy if needed, then write the addresses to backend/.env
#   scripts/chain/deploy-local.sh --check   only report what is deployed; change nothing
#
# Start the chain first, in another terminal, with either
#   anvil --chain-id 31337                  (state is lost when Anvil stops)
#   cd frontend && npm run chain:manual     (state kept in frontend/.anvil/, deploys on a new chain)
#
# The script runs contracts/script/DeployCareConsent.s.sol (owned by the contracts module; nothing in
# contracts/ is changed) only when the contracts are not on the chain yet. Anvil account #0 deploys,
# account #1 is the allowlisted gateway signer. Both keys are Anvil's PUBLIC development keys: never
# use this script against a network that holds anything of value.
#
# backend/.env is git-ignored. Only the CC_CHAIN_* / CC_*_ADDRESS / CC_GATEWAY_PRIVATE_KEY lines are
# written; every other line is kept as it is.
set -euo pipefail

RPC="${CC_CHAIN_RPC_URL:-http://127.0.0.1:8545}"
CHAIN_ID=31337
DEPLOYER_KEY=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80   # Anvil #0 (public)
GATEWAY_KEY=0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d    # Anvil #1 (public)
GATEWAY_ADDRESS=0x70997970C51812dc3A010C7d01b50e0d17dc79C8

# Addresses a fresh Anvil gives the three contracts when account #0 deploys them first (nonces 0-2).
DEFAULT_REGISTRY=0x5FbDB2315678afecb367f032d93F642f64180aa3
DEFAULT_CONSENT=0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512
DEFAULT_SETTLEMENT=0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$HERE/../.." && pwd)"
CONTRACTS="$REPO/contracts"
ENV_FILE="$REPO/backend/.env"

CHECK_ONLY=false
[ "${1:-}" = "--check" ] && CHECK_ONLY=true

need() { command -v "$1" >/dev/null 2>&1 || { echo "$1 not found on PATH (install Foundry 1.9.0, see backend/README.md)" >&2; exit 1; }; }
has_code() { [ "$(cast code "$1" --rpc-url "$RPC" 2>/dev/null)" != "0x" ]; }

need cast
need forge

actual_id="$(cast chain-id --rpc-url "$RPC" 2>/dev/null)" || {
	echo "No chain answers at $RPC. Start Anvil first (see the top of this script)." >&2
	exit 1
}
if [ "$actual_id" != "$CHAIN_ID" ]; then
	echo "The chain at $RPC has chain id $actual_id, expected $CHAIN_ID. Refusing to deploy." >&2
	exit 1
fi

registry=$DEFAULT_REGISTRY consent=$DEFAULT_CONSENT settlement=$DEFAULT_SETTLEMENT
if has_code "$registry" && has_code "$consent" && has_code "$settlement"; then
	echo "Contracts already deployed at the fresh-Anvil addresses; reusing them."
elif $CHECK_ONLY; then
	echo "Contracts are not deployed at the fresh-Anvil addresses."
	exit 1
else
	echo "Deploying with contracts/script/DeployCareConsent.s.sol ..."
	out="$(cd "$CONTRACTS" && forge script script/DeployCareConsent.s.sol:DeployCareConsent \
		--rpc-url "$RPC" --private-key "$DEPLOYER_KEY" --broadcast 2>&1)" || { echo "$out" >&2; exit 1; }
	pick() { echo "$out" | sed -n "s/.*$1 deployed at: *\(0x[0-9a-fA-F]\{40\}\).*/\1/p" | tail -1; }
	registry="$(pick RecordRegistry)" consent="$(pick ConsentManager)" settlement="$(pick ResearchSettlement)"
	if [ -z "$registry" ] || [ -z "$consent" ] || [ -z "$settlement" ]; then
		echo "$out" >&2
		echo "Could not read the deployed addresses from the forge output." >&2
		exit 1
	fi
fi

authorized="$(cast call "$consent" "authorizedGateways(address)(bool)" "$GATEWAY_ADDRESS" --rpc-url "$RPC")"
echo "RecordRegistry      $registry"
echo "ConsentManager      $consent"
echo "ResearchSettlement  $settlement"
echo "Gateway signer      $GATEWAY_ADDRESS (allowlisted: $authorized)"
if [ "$authorized" != "true" ]; then
	echo "The gateway signer is not allowlisted on this ConsentManager; recordRelease would revert." >&2
	exit 1
fi
$CHECK_ONLY && exit 0

# Rewrite only our keys in backend/.env, keeping every other line.
touch "$ENV_FILE"
tmp="$(mktemp)"
grep -vE '^(CC_CHAIN_RPC_URL|CC_CHAIN_ID|CC_RECORD_REGISTRY_ADDRESS|CC_CONSENT_MANAGER_ADDRESS|CC_RESEARCH_SETTLEMENT_ADDRESS|CC_GATEWAY_PRIVATE_KEY)=' "$ENV_FILE" > "$tmp" || true
{
	cat "$tmp"
	echo "CC_CHAIN_RPC_URL=$RPC"
	echo "CC_CHAIN_ID=$CHAIN_ID"
	echo "CC_RECORD_REGISTRY_ADDRESS=$registry"
	echo "CC_CONSENT_MANAGER_ADDRESS=$consent"
	echo "CC_RESEARCH_SETTLEMENT_ADDRESS=$settlement"
	echo "CC_GATEWAY_PRIVATE_KEY=$GATEWAY_KEY"
} > "$ENV_FILE"
rm -f "$tmp"
echo "Wrote the chain settings to backend/.env (git-ignored)."
