<#
CareConsent - start the whole local demo stack with one command. PowerShell version of start-demo.sh;
both scripts do the same thing.

  .\scripts\demo\start-demo.ps1           IPFS nodes, chain + contracts, gateway, then the frontend
  .\scripts\demo\start-demo.ps1 -NoApp    everything except the frontend (for API-only runs)

Steps, in the order of docs/demo-script.md "Operator preflight":
  1. the two private Kubo nodes (scripts\ipfs\private-ipfs.ps1; init on first use), then their status
  2. the chain on 127.0.0.1:8545: an Anvil already running there is used as it is; otherwise the
     frontend's persistent manual chain is started (npm run chain:manual, state in frontend\.anvil\)
  3. scripts\chain\deploy-local.ps1: checks chain id 31337, bytecode and the gateway allowlist, and
     writes the contract addresses to backend\.env
  4. the gateway with the dev profile on :8080, waiting for GET /api/health = UP
  5. the frontend through its own `npm start` (it sees the chain on 8545 and only starts Vite on
     :5173), in live mode against the gateway: VITE_USE_MOCK=false, VITE_GATEWAY_URL

Ctrl+C stops only what this command started; a chain or IPFS nodes that were already running stay up.
#>
param([switch]$NoApp)
$ErrorActionPreference = 'Stop'

$Repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$Rpc = 'http://127.0.0.1:8545'
$Gateway = 'http://localhost:8080'
$Logs = Join-Path $Repo 'backend\data\demo'
New-Item -ItemType Directory -Force $Logs | Out-Null

foreach ($tool in @('ipfs', 'anvil', 'forge', 'cast', 'java') + $(if ($NoApp) { @() } else { @('npm') })) {
	if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) { throw "$tool not found on PATH; see backend\README.md" }
}

function Test-Chain {
	try {
		$r = Invoke-RestMethod -Uri $Rpc -Method Post -ContentType 'application/json' -TimeoutSec 2 `
			-Body '{"jsonrpc":"2.0","id":1,"method":"eth_chainId","params":[]}'
		return $null -ne $r.result
	} catch { return $false }
}
function Test-Gateway {
	try { return (Invoke-RestMethod -Uri "$Gateway/api/health" -TimeoutSec 2).status -eq 'UP' } catch { return $false }
}
function Test-Ipfs {
	$client = New-Object System.Net.Sockets.TcpClient
	try { $client.Connect('127.0.0.1', 5001); return $true } catch { return $false } finally { $client.Dispose() }
}
function Wait-For([int]$Seconds, [string]$What, [scriptblock]$Check) {
	for ($i = 0; $i -lt $Seconds; $i++) { if (& $Check) { return }; Start-Sleep -Seconds 1 }
	throw "$What did not come up within ${Seconds}s"
}

$started = @()
$startedIpfs = $false
try {
	Write-Host '== 1/5 private IPFS nodes'
	if (-not (Test-Ipfs)) {
		$root = if ($env:CC_IPFS_ROOT) { $env:CC_IPFS_ROOT } else { Join-Path $HOME '.careconsent\ipfs' }
		if (-not (Test-Path (Join-Path $root 'swarm.key'))) { & "$Repo\scripts\ipfs\private-ipfs.ps1" init }
		& "$Repo\scripts\ipfs\private-ipfs.ps1" start
		$startedIpfs = $true
	}
	& "$Repo\scripts\ipfs\private-ipfs.ps1" status

	Write-Host "== 2/5 chain on $Rpc"
	if (Test-Chain) {
		Write-Host "Using the chain already running on $Rpc (not restarted)."
	} else {
		Remove-Item "$Logs\chain.log", "$Logs\chain.err.log" -ErrorAction SilentlyContinue
		$chainProc = Start-Process npm.cmd -ArgumentList 'run', 'chain:manual' -WorkingDirectory "$Repo\frontend" `
			-RedirectStandardOutput "$Logs\chain.log" -RedirectStandardError "$Logs\chain.err.log" -PassThru -WindowStyle Hidden
		$started += $chainProc
		Wait-For 120 'The manual chain' {
			if ($chainProc.HasExited) { throw "The manual chain exited early (see backend\data\demo\chain.err.log)." }
			(Test-Chain) -and (Test-Path "$Logs\chain.log") -and (Select-String -Path "$Logs\chain.log" -Pattern 'CareConsent manual chain on' -Quiet)
		}
		Write-Host 'Started the persistent manual chain (log: backend\data\demo\chain.log).'
	}

	Write-Host '== 3/5 contracts'
	& "$Repo\scripts\chain\deploy-local.ps1"

	Write-Host "== 4/5 gateway on $Gateway (dev profile)"
	if (Test-Gateway) {
		Write-Host "A gateway already answers on $Gateway; using it."
	} else {
		$started += Start-Process "$Repo\backend\mvnw.cmd" -ArgumentList '-q', 'spring-boot:run', '-Dspring-boot.run.profiles=dev' `
			-WorkingDirectory "$Repo\backend" -RedirectStandardOutput "$Logs\gateway.log" -RedirectStandardError "$Logs\gateway.err.log" `
			-PassThru -WindowStyle Hidden
		Wait-For 180 'The gateway' { Test-Gateway }
		Write-Host 'Gateway UP (log: backend\data\demo\gateway.log).'
	}

	if ($NoApp) {
		Write-Host 'Stack ready without the frontend. Ctrl+C stops what this command started.'
		while ($true) { Start-Sleep -Seconds 3600 }
	}

	Write-Host '== 5/5 frontend (npm start, live mode)'
	Push-Location "$Repo\frontend"
	try {
		if (-not (Test-Path node_modules)) { npm.cmd install }
		$env:VITE_USE_MOCK = 'false'
		$env:VITE_GATEWAY_URL = $Gateway
		npm.cmd start
	} finally { Pop-Location }
} finally {
	Write-Host 'Stopping what this command started ...'
	foreach ($p in $started) {
		if ($p -and -not $p.HasExited) { & taskkill /PID $p.Id /T /F | Out-Null }
	}
	if ($startedIpfs) { & "$Repo\scripts\ipfs\private-ipfs.ps1" stop }
}
