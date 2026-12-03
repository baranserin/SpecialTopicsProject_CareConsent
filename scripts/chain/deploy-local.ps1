<#
CareConsent - deploy the contracts to a local Anvil and point the backend at them. PowerShell version
of deploy-local.sh; both scripts do the same thing.

  .\scripts\chain\deploy-local.ps1           deploy if needed, then write the addresses to backend\.env
  .\scripts\chain\deploy-local.ps1 -Check    only report what is deployed; change nothing

Start the chain first, in another terminal, with either
  anvil --chain-id 31337                     (state is lost when Anvil stops)
  cd frontend; npm run chain:manual          (state kept in frontend\.anvil\, deploys on a new chain)

Anvil account #0 deploys, account #1 is the allowlisted gateway signer. Both keys are Anvil's PUBLIC
development keys: never use this script against a network that holds anything of value.
backend\.env is git-ignored; only the chain lines are rewritten, every other line is kept.
#>
param([switch]$Check)

$ErrorActionPreference = 'Stop'

$Rpc = if ($env:CC_CHAIN_RPC_URL) { $env:CC_CHAIN_RPC_URL } else { 'http://127.0.0.1:8545' }
$ChainId = '31337'
$DeployerKey = '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80'  # Anvil #0 (public)
$GatewayKey = '0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d'   # Anvil #1 (public)
$GatewayAddress = '0x70997970C51812dc3A010C7d01b50e0d17dc79C8'
$Defaults = [ordered]@{
	RecordRegistry     = '0x5FbDB2315678afecb367f032d93F642f64180aa3'
	ConsentManager     = '0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512'
	ResearchSettlement = '0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0'
}

$Repo = Resolve-Path (Join-Path $PSScriptRoot '..\..')
$Contracts = Join-Path $Repo 'contracts'
$EnvFile = Join-Path $Repo 'backend\.env'

foreach ($tool in 'cast', 'forge') {
	if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) {
		throw "$tool not found on PATH (install Foundry 1.9.0, see backend\README.md)"
	}
}

function Invoke-Quiet([string]$exe, [string[]]$arguments) {
	# Windows PowerShell 5.1 turns native stderr into error records; collect it quietly instead.
	$old = $ErrorActionPreference
	$ErrorActionPreference = 'Continue'
	try { $out = & $exe @arguments 2>&1 | ForEach-Object { "$_" } }
	finally { $ErrorActionPreference = $old }
	return @{ Ok = ($LASTEXITCODE -eq 0); Out = ($out -join "`n") }
}

$id = Invoke-Quiet 'cast' @('chain-id', '--rpc-url', $Rpc)
if (-not $id.Ok) { throw "No chain answers at $Rpc. Start Anvil first (see the top of this script)." }
if ($id.Out.Trim() -ne $ChainId) { throw "The chain at $Rpc has chain id $($id.Out.Trim()), expected $ChainId. Refusing to deploy." }

function Test-Code([string]$address) {
	$code = Invoke-Quiet 'cast' @('code', $address, '--rpc-url', $Rpc)
	return $code.Ok -and $code.Out.Trim() -ne '0x'
}

$addresses = [ordered]@{}
foreach ($k in $Defaults.Keys) { $addresses[$k] = $Defaults[$k] }
$deployed = ($Defaults.Values | Where-Object { -not (Test-Code $_) }).Count -eq 0
if ($deployed) {
	Write-Host 'Contracts already deployed at the fresh-Anvil addresses; reusing them.'
}
elseif ($Check) {
	Write-Host 'Contracts are not deployed at the fresh-Anvil addresses.'
	exit 1
}
else {
	Write-Host 'Deploying with contracts/script/DeployCareConsent.s.sol ...'
	Push-Location $Contracts
	try {
		$run = Invoke-Quiet 'forge' @('script', 'script/DeployCareConsent.s.sol:DeployCareConsent',
			'--rpc-url', $Rpc, '--private-key', $DeployerKey, '--broadcast')
	}
	finally { Pop-Location }
	if (-not $run.Ok) { Write-Host $run.Out; throw 'forge script failed' }
	foreach ($k in $Defaults.Keys) {
		$m = [regex]::Matches($run.Out, "$k deployed at:\s*(0x[0-9a-fA-F]{40})")
		if ($m.Count -eq 0) { Write-Host $run.Out; throw "Could not read the $k address from the forge output." }
		$addresses[$k] = $m[$m.Count - 1].Groups[1].Value
	}
}

$auth = Invoke-Quiet 'cast' @('call', $addresses.ConsentManager, 'authorizedGateways(address)(bool)', $GatewayAddress, '--rpc-url', $Rpc)
$authorized = $auth.Out.Trim()
foreach ($k in $addresses.Keys) { Write-Host ('{0,-20}{1}' -f $k, $addresses[$k]) }
Write-Host ('{0,-20}{1} (allowlisted: {2})' -f 'Gateway signer', $GatewayAddress, $authorized)
if ($authorized -ne 'true') { throw 'The gateway signer is not allowlisted on this ConsentManager; recordRelease would revert.' }
if ($Check) { exit 0 }

$keep = @()
if (Test-Path $EnvFile) {
	$keep = Get-Content $EnvFile | Where-Object {
		$_ -notmatch '^(CC_CHAIN_RPC_URL|CC_CHAIN_ID|CC_RECORD_REGISTRY_ADDRESS|CC_CONSENT_MANAGER_ADDRESS|CC_RESEARCH_SETTLEMENT_ADDRESS|CC_GATEWAY_PRIVATE_KEY)='
	}
}
$lines = @($keep) + @(
	"CC_CHAIN_RPC_URL=$Rpc",
	"CC_CHAIN_ID=$ChainId",
	"CC_RECORD_REGISTRY_ADDRESS=$($addresses.RecordRegistry)",
	"CC_CONSENT_MANAGER_ADDRESS=$($addresses.ConsentManager)",
	"CC_RESEARCH_SETTLEMENT_ADDRESS=$($addresses.ResearchSettlement)",
	"CC_GATEWAY_PRIVATE_KEY=$GatewayKey"
)
# ASCII without BOM so Spring reads the first key correctly.
[System.IO.File]::WriteAllLines($EnvFile, [string[]]$lines, (New-Object System.Text.ASCIIEncoding))
Write-Host 'Wrote the chain settings to backend\.env (git-ignored).'
