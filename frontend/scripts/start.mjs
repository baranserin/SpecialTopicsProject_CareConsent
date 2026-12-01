/**
 * One command for the demo:  npm start
 *
 * 1. The local chain: if a chain already answers on 127.0.0.1:8545 it is used as it is (never
 *    restarted or changed). Otherwise the persistent manual chain is started (scripts/manual-chain.mjs,
 *    state in frontend/.anvil/), deploying the contracts only on a brand-new chain.
 * 2. The app: the Vite dev server on http://localhost:5173.
 *
 * Ctrl+C stops only the processes this command started. Prerequisites: Node 22+, Foundry
 * (anvil, forge), and `npm install` once. The end-to-end checks keep using their own chain on 8546.
 *
 * Optional: MANUAL_CHAIN_PORT, MANUAL_CHAIN_STATE (see manual-chain.mjs), APP_PORT.
 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const FRONTEND = fileURLToPath(new URL("..", import.meta.url));
const PORT = Number(process.env.MANUAL_CHAIN_PORT ?? 8545);
const APP_PORT = Number(process.env.APP_PORT ?? 5173);
const RPC = `http://127.0.0.1:${PORT}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function rpc(method, params = []) {
  const res = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
  return (await res.json()).result;
}
const up = () => rpc("eth_chainId").then(() => true, () => false);

const started = [];
function stopAll() {
  for (const p of started.reverse()) {
    try {
      process.kill(p.pid);
    } catch {
      /* already gone */
    }
  }
}

async function main() {
  const vite = join(FRONTEND, "node_modules", "vite", "bin", "vite.js");
  if (!existsSync(vite)) throw new Error("dependencies are missing: run 'npm install' in frontend/ first");

  if (await up()) {
    const block = parseInt(await rpc("eth_blockNumber"), 16);
    console.log(`Chain: using the chain already running on ${RPC} (block ${block}); it is not restarted or changed.`);
  } else {
    const chain = spawn(process.execPath, [join(FRONTEND, "scripts", "manual-chain.mjs"), "start"], { cwd: FRONTEND, stdio: ["ignore", "pipe", "inherit"], env: process.env });
    started.push(chain);
    let out = "";
    chain.stdout.on("data", (d) => {
      out += d;
      process.stdout.write(d);
    });
    for (let i = 0; i < 240 && !/Anvil PID: (\d+)/.test(out); i++) await sleep(250);
    const anvilPid = Number(out.match(/Anvil PID: (\d+)/)?.[1] ?? 0);
    if (!anvilPid) throw new Error("the manual chain did not start; run 'npm run chain:manual' to see why");
    started.push({ pid: anvilPid });
  }

  const app = spawn(process.execPath, [vite, "--port", String(APP_PORT), "--strictPort"], { cwd: FRONTEND, stdio: "inherit", env: process.env });
  started.push(app);
  console.log(`App: http://localhost:${APP_PORT}  (Ctrl+C stops what this command started)`);
  console.log(`START PIDS: ${started.map((p) => p.pid).join(",")}`);
  app.on("exit", (code) => {
    stopAll();
    process.exit(code ?? 0);
  });
}

process.on("SIGINT", () => {
  stopAll();
  process.exit(0);
});
process.on("SIGTERM", () => {
  stopAll();
  process.exit(0);
});

main().catch((e) => {
  console.error(`start: ${e.message}`);
  stopAll();
  process.exit(1);
});
