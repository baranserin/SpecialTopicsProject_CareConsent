<#
CareConsent - two-node private IPFS network for local development (Kubo). PowerShell version of
private-ipfs.sh; both scripts create the same layout and can be used interchangeably.

  .\scripts\ipfs\private-ipfs.ps1 init     create node-a and node-b, a shared swarm.key and peering
  .\scripts\ipfs\private-ipfs.ps1 start    start both daemons (private network enforced)
  .\scripts\ipfs\private-ipfs.ps1 status   show peers and API addresses
  .\scripts\ipfs\private-ipfs.ps1 stop     stop both daemons
  .\scripts\ipfs\private-ipfs.ps1 reset    stop and delete both nodes (all stored envelopes are lost)

Node data and the swarm key live OUTSIDE the repository, in $env:CC_IPFS_ROOT
(default: $HOME\.careconsent\ipfs). The swarm key is a secret and is never committed.

Ports (all bound to 127.0.0.1 only):
  node-a  API 5001  swarm 4001  gateway 8181
  node-b  API 5002  swarm 4002  gateway 8182
#>
param(
	[Parameter(Position = 0)]
	[ValidateSet('init', 'start', 'status', 'stop', 'reset')]
	[string]$Action
)

$ErrorActionPreference = 'Stop'

$Root = if ($env:CC_IPFS_ROOT) { $env:CC_IPFS_ROOT } else { Join-Path $HOME '.careconsent\ipfs' }
$Ipfs = if ($env:IPFS_BIN) { $env:IPFS_BIN } else { 'ipfs' }
$Nodes = @{
	a = @{ Api = 5001; Swarm = 4001; Gateway = 8181; Other = 'b' }
	b = @{ Api = 5002; Swarm = 4002; Gateway = 8182; Other = 'a' }
}

function Repo([string]$n) { Join-Path $Root "node-$n" }

function On([string]$n) {
	# Runs ipfs against one node's repository; the remaining arguments are passed through.
	# Windows PowerShell 5.1 turns any native stderr line into an error record, so stderr is
	# collected quietly and the exit code decides success.
	$old = $ErrorActionPreference
	$ErrorActionPreference = 'Continue'
	$env:IPFS_PATH = Repo $n
	try { $out = & $Ipfs @args 2>$null; $code = $LASTEXITCODE }
	finally { Remove-Item Env:IPFS_PATH -ErrorAction SilentlyContinue; $ErrorActionPreference = $old }
	if ($code -ne 0) { throw "ipfs $($args -join ' ') failed on node-$n" }
	$out
}

function Test-Running([string]$n) {
	try { On $n swarm addrs local | Out-Null; return $true } catch { return $false }
}

function Assert-Ipfs {
	if (-not (Get-Command $Ipfs -ErrorAction SilentlyContinue)) {
		throw 'Kubo (ipfs) not found on PATH; see docs/backend-ipfs-setup.md'
	}
}

function New-SwarmKey {
	$key = Join-Path $Root 'swarm.key'
	if (-not (Test-Path $key)) {
		New-Item -ItemType Directory -Force $Root | Out-Null
		$bytes = New-Object byte[] 32
		[System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
		$hex = -join ($bytes | ForEach-Object { $_.ToString('x2') })
		[System.IO.File]::WriteAllText($key, "/key/swarm/psk/1.0.0/`n/base16/`n$hex`n")
		Write-Output 'created swarm key'
	}
}

# Kubo needs JSON passed as one argument; Windows PowerShell 5.1 strips embedded double quotes when
# calling native programs, so JSON values are escaped explicitly.
function Json([string]$s) { $s -replace '"', '\"' }

function Set-NodeConfig([string]$n) {
	$p = $Nodes[$n]
	On $n bootstrap rm --all | Out-Null
	On $n config --json AutoConf.Enabled false
	On $n config --json Routing.DelegatedRouters '[]'
	On $n config --json Ipns.DelegatedPublishers '[]'
	On $n config --json DNS.Resolvers '{}'
	On $n config Routing.Type dht
	On $n config Addresses.API "/ip4/127.0.0.1/tcp/$($p.Api)"
	On $n config Addresses.Gateway "/ip4/127.0.0.1/tcp/$($p.Gateway)"
	On $n config --json Addresses.Swarm (Json "[`"/ip4/127.0.0.1/tcp/$($p.Swarm)`"]")
	foreach ($t in 'QUIC', 'WebTransport', 'WebRTCDirect', 'Websocket') {
		On $n config --json "Swarm.Transports.Network.$t" false
	}
	On $n config --json Swarm.RelayClient.Enabled false
	On $n config --json Swarm.RelayService.Enabled false
	On $n config --json Swarm.EnableHolePunching false
	On $n config --json AutoTLS.Enabled false
	On $n config --json Discovery.MDNS.Enabled false
	Copy-Item (Join-Path $Root 'swarm.key') (Join-Path (Repo $n) 'swarm.key') -Force
}

function Set-Peering([string]$n) {
	$o = $Nodes[$n].Other
	$id = (On $o config Identity.PeerID).Trim()
	$peers = "[{`"ID`":`"$id`",`"Addrs`":[`"/ip4/127.0.0.1/tcp/$($Nodes[$o].Swarm)`"]}]"
	On $n config --json Peering.Peers (Json $peers)
}

function Invoke-Init {
	Assert-Ipfs
	New-SwarmKey
	foreach ($n in 'a', 'b') {
		if (Test-Path (Join-Path (Repo $n) 'config')) {
			Write-Output "node-$n already initialised"
		}
		else {
			On $n init --empty-repo | Out-Null
			Write-Output "initialised node-$n"
		}
		Set-NodeConfig $n
	}
	foreach ($n in 'a', 'b') { Set-Peering $n }
	Write-Output "private network ready in $Root"
}

function Invoke-Start {
	Assert-Ipfs
	foreach ($n in 'a', 'b') {
		if (-not (Test-Path (Join-Path (Repo $n) 'config'))) { throw "run 'init' first" }
		if (Test-Running $n) { Write-Output "node-$n already running"; continue }
		# LIBP2P_FORCE_PNET makes the daemon refuse to start without a swarm key.
		$env:IPFS_PATH = Repo $n
		$env:LIBP2P_FORCE_PNET = '1'
		try {
			Start-Process -FilePath (Get-Command $Ipfs).Source -ArgumentList 'daemon' -WindowStyle Hidden `
				-RedirectStandardOutput (Join-Path $Root "node-$n.log") `
				-RedirectStandardError (Join-Path $Root "node-$n.err.log") | Out-Null
		}
		finally {
			Remove-Item Env:IPFS_PATH, Env:LIBP2P_FORCE_PNET -ErrorAction SilentlyContinue
		}
	}
	foreach ($n in 'a', 'b') {
		$up = $false
		for ($i = 0; $i -lt 40 -and -not $up; $i++) { $up = Test-Running $n; if (-not $up) { Start-Sleep -Milliseconds 500 } }
		if (-not $up) { throw "node-$n did not start; see $(Join-Path $Root "node-$n.err.log")" }
		Write-Output "node-$n up (API 127.0.0.1:$($Nodes[$n].Api))"
	}
	$idB = (On b config Identity.PeerID).Trim()
	for ($i = 0; $i -lt 20; $i++) {
		if (On a swarm peers) { break }
		try { On a swarm connect "/ip4/127.0.0.1/tcp/4002/p2p/$idB" | Out-Null } catch { }
		Start-Sleep -Milliseconds 500
	}
	Invoke-Status
}

function Invoke-Status {
	foreach ($n in 'a', 'b') {
		if (Test-Running $n) {
			$count = @(On $n swarm peers | Where-Object { $_ }).Count
			Write-Output "node-${n}: running, API 127.0.0.1:$($Nodes[$n].Api), peers: $count"
		}
		else {
			Write-Output "node-${n}: stopped"
		}
	}
}

function Invoke-Stop {
	foreach ($n in 'a', 'b') {
		if (Test-Running $n) { On $n shutdown; Write-Output "node-$n stopped" }
		else { Write-Output "node-$n not running" }
	}
}

function Invoke-Reset {
	Invoke-Stop
	Start-Sleep -Seconds 1
	foreach ($item in (Repo 'a'), (Repo 'b'), (Join-Path $Root 'swarm.key')) {
		if (Test-Path $item) { Remove-Item -Recurse -Force $item }
	}
	Get-ChildItem $Root -Filter 'node-*.log' -ErrorAction SilentlyContinue | Remove-Item -Force
	Write-Output 'deleted both nodes and the swarm key'
}

switch ($Action) {
	'init' { Invoke-Init }
	'start' { Invoke-Start }
	'status' { Invoke-Status }
	'stop' { Invoke-Stop }
	'reset' { Invoke-Reset }
	default { Get-Help $MyInvocation.MyCommand.Path; exit 2 }
}
