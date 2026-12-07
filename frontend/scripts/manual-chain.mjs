/**
 * The local chain you use by hand with MetaMask, made persistent.
 *
 * Why: MetaMask keeps its own record of each account's transactions. When a local chain is restarted
 * or rolled back, the chain forgets those transactions but MetaMask does not, so it numbers the next
 * transaction too high (a nonce gap) and the node queues it forever. Keeping the chain's state on
 * disk means a restart continues where it stopped: nonces, grants and event history stay, and MetaMask
 * and the chain keep agreeing.
 *
 *   npm run chain:manual    start Anvil on 127.0.0.1:8545 with its state saved in frontend/.anvil/,
 *                           deploying the contracts only on a brand-new chain
 *   npm run chain:save      copy the state of the Anvil already running on 8545 into that file
 *                           (read-only for the chain), so the next chain:manual continues from it
 *
 * Clock: Anvil restarts a saved chain at the time of its last block, so every hour the chain was
 * stopped would be missing from chain time (grants would show old dates and last longer than chosen).
 * On start the chain clock is therefore moved FORWARD to the real time, with one empty block, if it is
 * more than MANUAL_CHAIN_CLOCK_TOLERANCE seconds (default 60) behind. Earlier blocks, timestamps,
 * grants and nonces are not changed, and the clock is never moved back.
 *
 * Automated end-to-end checks never use this chain; they start their own on port 8546.
 * Development keys only (Anvil's public test accounts). Never use this with real funds.
 */
import { spawn, execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";

const PORT = Number(process.env.MANUAL_CHAIN_PORT ?? 8545);
const RPC = `http://127.0.0.1:${PORT}`;
// MANUAL_CHAIN_STATE points to another state file (used by tests, which keep their own folder).
const STATE = process.env.MANUAL_CHAIN_STATE
  ? process.env.MANUAL_CHAIN_STATE
  : join(fileURLToPath(new URL("../.anvil/", import.meta.url)), PORT === 8545 ? "manual-chain.json" : `manual-chain-${PORT}.json`);
const DIR = dirname(STATE);
const CONTRACTS_DIR = fileURLToPath(new URL("../../contracts/", import.meta.url));
const bin = (n) => process.env[`${n.toUpperCase()}_PATH`] ?? join(homedir(), ".foundry", "bin", process.platform === "win32" ? `${n}.exe` : n);
const DEPLOYER_KEY = "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80"; // Anvil account #0 (public)
const CONSENT_MANAGER = "0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512"; // fresh-Anvil default

async function rpc(method, params = []) {
  const res = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
  const j = await res.json();
  if (j.error) throw new Error(`${method}: ${j.error.message}`);
  return j.result;
}
const up = () => rpc("eth_chainId").then(() => true, () => false);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Copies the running chain's full state (blocks, logs, nonces, contracts) into the state file. */
async function save() {
  if (!(await up())) throw new Error(`no chain is running on ${RPC}`);
  const hex = await rpc("anvil_dumpState");
  const raw = Buffer.from(hex.slice(2), "hex");
  const json = raw[0] === 0x1f && raw[1] === 0x8b ? gunzipSync(raw) : raw;
  mkdirSync(DIR, { recursive: true });
  writeFileSync(STATE, json);
  const block = parseInt(await rpc("eth_blockNumber"), 16);
  console.log(`Saved the state of ${RPC} (block ${block}) to ${STATE}.`);
  console.log("Nothing on the chain was changed. Stop that Anvil when you are ready, then run: npm run chain:manual");
}

const CLOCK_TOLERANCE = Number(process.env.MANUAL_CHAIN_CLOCK_TOLERANCE ?? 60);
const utc = (s) => new Date(s * 1000).toISOString().replace(".000Z", "Z");

/**
 * Brings the chain clock up to the real time after a restart (see the header). Returns a line for the
 * start message. Never moves the clock back: a chain ahead of real time is only reported.
 */
async function syncClock() {
  const latest = await rpc("eth_getBlockByNumber", ["latest", false]);
  const chainTime = parseInt(latest.timestamp, 16);
  const now = Math.floor(Date.now() / 1000);
  const behind = now - chainTime;
  if (behind > CLOCK_TOLERANCE) {
    await rpc("anvil_setTime", [now]);
    await rpc("evm_mine", []);
    const head = await rpc("eth_getBlockByNumber", ["latest", false]);
    return (
      `Chain clock was ${behind} s behind real time (the chain was stopped). Moved forward to ${utc(parseInt(head.timestamp, 16))} ` +
      `with one empty block ${parseInt(head.number, 16)}; earlier blocks, grants and nonces are unchanged.`
    );
  }
  if (-behind > CLOCK_TOLERANCE) return `Warning: chain clock is ${-behind} s AHEAD of real time (${utc(chainTime)}); it was left as it is.`;
  return `Chain clock matches real time (${utc(chainTime)}).`;
}

async function start() {
  if (await up()) {
    throw new Error(
      `something already answers on ${RPC}. If it is the chain you use with MetaMask, keep it: run 'npm run chain:save' first, ` +
        "stop that Anvil, then run 'npm run chain:manual' to continue from the saved state.",
    );
  }
  mkdirSync(DIR, { recursive: true });
  const resumed = existsSync(STATE);
  // --state loads the file on start and writes it on exit; --state-interval also writes it every
  // few seconds, so even a closed terminal or a crash keeps the chain.
  const node = spawn(bin("anvil"), ["--port", String(PORT), "--chain-id", "31337", "--state", STATE, "--state-interval", "5"], { stdio: "inherit" });
  for (let i = 0; i < 80 && !(await up()); i++) await sleep(250);
  if (!(await up())) {
    node.kill();
    throw new Error("Anvil did not start");
  }
  const deployed = (await rpc("eth_getCode", [CONSENT_MANAGER, "latest"])) !== "0x";
  if (!deployed) {
    execFileSync(bin("forge"), ["script", "script/DeployCareConsent.s.sol:DeployCareConsent", "--rpc-url", RPC, "--private-key", DEPLOYER_KEY, "--broadcast"], { cwd: CONTRACTS_DIR, stdio: "ignore" });
  }
  const clock = await syncClock();
  const block = parseInt(await rpc("eth_blockNumber"), 16);
  console.log(
    `\nCareConsent manual chain on ${RPC} (chain 31337), block ${block}. ` +
      (resumed ? "Continued from the saved state." : deployed ? "New chain." : "New chain; contracts deployed.") +
      `\n${clock}` +
      `\nState file: ${STATE}\nAnvil PID: ${node.pid}\nStop with Ctrl+C. The next 'npm run chain:manual' continues from here, so MetaMask's nonces stay valid.\n`,
  );
  const stop = () => node.kill("SIGINT");
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  node.on("exit", (code) => process.exit(code ?? 0));
}

const cmd = process.argv[2] ?? "start";
(cmd === "save" ? save() : start()).catch((e) => {
  console.error(`manual chain: ${e.message}`);
  process.exit(1);
});
