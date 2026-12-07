/**
 * Checks that the manual chain keeps its state across a save, a restart and a crash, so MetaMask's
 * nonces stay valid, and that after a stop its clock is brought forward to real time without
 * changing earlier blocks (scripts/manual-chain.mjs).
 *
 *   npm run test:chain
 *
 * Safety rules of this test:
 * - It runs only on ports 8547 and 8548 and refuses to start if either is in use. It never talks to
 *   8545 (the chain used with MetaMask) or 8546 (the end-to-end chain).
 * - Its state files live in a new folder under the OS temp directory, printed at the end and left in
 *   place. It deletes no file or folder.
 * - It stops only the processes it started, by their own PID.
 */
import { spawn, execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const bin = (n) => join(homedir(), ".foundry", "bin", process.platform === "win32" ? `${n}.exe` : n);
const FRONTEND = fileURLToPath(new URL("..", import.meta.url));
const CONTRACTS = fileURLToPath(new URL("../../contracts/", import.meta.url));
const SCRIPT = join(FRONTEND, "scripts", "manual-chain.mjs");
const DEPLOYER_KEY = "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80"; // Anvil #0 (public test key)
const PATIENT = "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC";
const CLINICIAN = "0x90F79bf6EB2c4f870365E785982E1f101E93b906";
const CM = "0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512";
const hex = (n) => "0x" + n.toString(16).padStart(64, "0");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const results = [];
const check = (name, ok, detail = "") => {
  results.push(!!ok);
  console.log(`${ok ? "PASS" : "FAIL"} - ${name}${detail ? `  [${detail}]` : ""}`);
};

const url = (port) => `http://127.0.0.1:${port}`;
async function rpc(port, method, params = []) {
  const res = await fetch(url(port), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
  return (await res.json()).result;
}
const up = (port) => rpc(port, "eth_chainId").then(() => true, () => false);
async function waitUp(port, want) {
  for (let i = 0; i < 120; i++) {
    if ((await up(port)) === want) return true;
    await sleep(250);
  }
  return false;
}
const cast = (...a) => execFileSync(bin("cast"), a, { encoding: "utf8" }).trim();
const send = (port, from, ...a) => cast("send", ...a, "--rpc-url", url(port), "--unlocked", "--from", from);
async function snapshot(port) {
  const logs = await rpc(port, "eth_getLogs", [{ fromBlock: "0x0", toBlock: "latest", address: CM }]);
  return {
    block: parseInt(await rpc(port, "eth_blockNumber"), 16),
    nonce: parseInt(await rpc(port, "eth_getTransactionCount", [PATIENT, "latest"]), 16),
    logs: logs.length,
    grant: Number(cast("call", CM, "getGrantStatus(bytes32)(uint8)", hex(0xa1), "--rpc-url", url(port))),
  };
}

/** Every process this test starts, so it can stop exactly those and nothing else. */
const started = new Set();
function track(child) {
  started.add(child.pid);
  child.on("exit", () => started.delete(child.pid));
  return child;
}
function stopPid(pid) {
  try {
    process.kill(pid);
  } catch {
    /* already gone */
  }
}

/** Starts `npm run chain:manual` for a test port and state file; returns the wrapper and Anvil PIDs. */
async function startManual(port, state, extraEnv = {}) {
  const child = track(spawn(process.execPath, [SCRIPT, "start"], { cwd: FRONTEND, env: { ...process.env, MANUAL_CHAIN_PORT: String(port), MANUAL_CHAIN_STATE: state, ...extraEnv } }));
  let out = "";
  child.stdout.on("data", (d) => (out += d));
  child.stderr.on("data", (d) => (out += d));
  for (let i = 0; i < 160 && !/Anvil PID: \d+/.test(out); i++) await sleep(250);
  const anvilPid = Number(out.match(/Anvil PID: (\d+)/)?.[1] ?? 0);
  if (anvilPid) started.add(anvilPid);
  return { child, anvilPid, out: () => out };
}
async function crash(port, m) {
  stopPid(m.anvilPid); // a hard stop, like a closed terminal or a crash: no clean shutdown
  started.delete(m.anvilPid);
  await waitUp(port, false);
  await sleep(500);
}
/** Waits past one --state-interval (5 s) so the latest blocks are on disk. */
const waitForSave = () => sleep(7000);

async function main() {
  for (const p of [8547, 8548]) {
    if (await up(p)) {
      console.error(`Port ${p} is in use. This test uses only 8547 and 8548 and will not touch a running chain there.`);
      process.exit(2);
    }
  }
  const dir = mkdtempSync(join(tmpdir(), "careconsent-chain-test-"));
  console.log(`  test folder (kept): ${dir}`);

  try {
    // ------------------------------------------------ 8548: migrate a running chain with chain:save
    const plain = track(spawn(bin("anvil"), ["--port", "8548", "--silent"], { stdio: "ignore" }));
    await waitUp(8548, true);
    execFileSync(bin("forge"), ["script", "script/DeployCareConsent.s.sol:DeployCareConsent", "--rpc-url", url(8548), "--private-key", DEPLOYER_KEY, "--broadcast"], { cwd: CONTRACTS, stdio: "ignore" });
    const now = Number(cast("block", "latest", "-f", "timestamp", "--rpc-url", url(8548)));
    send(8548, PATIENT, CM, "grantAccess(bytes32,address,uint8,bytes32,uint64)", hex(0xa1), CLINICIAN, "1", hex(0xb1), String(now + 30 * 86400));
    const before = await snapshot(8548);

    const stateA = join(dir, "migrated.json");
    execFileSync(process.execPath, [SCRIPT, "save"], { cwd: FRONTEND, env: { ...process.env, MANUAL_CHAIN_PORT: "8548", MANUAL_CHAIN_STATE: stateA }, stdio: "ignore" });
    check("chain:save leaves the running chain unchanged", JSON.stringify(await snapshot(8548)) === JSON.stringify(before), JSON.stringify(before));
    const refused = spawn(process.execPath, [SCRIPT, "start"], { cwd: FRONTEND, env: { ...process.env, MANUAL_CHAIN_PORT: "8548", MANUAL_CHAIN_STATE: stateA } });
    const refusedCode = await new Promise((r) => refused.on("exit", r));
    check("chain:manual refuses to start while a chain already answers on its port", refusedCode === 1);

    stopPid(plain.pid);
    await waitUp(8548, false);
    await sleep(500);
    let m = await startManual(8548, stateA);
    check("chain:manual continues from the saved state", /Continued from the saved state/.test(m.out()));
    const migrated = await snapshot(8548);
    check("after migrating: same block, nonce, event history and active grant", JSON.stringify(migrated) === JSON.stringify(before), `${JSON.stringify(before)} -> ${JSON.stringify(migrated)}`);

    send(8548, PATIENT, CM, "revokeGrant(bytes32)", hex(0xa1));
    const afterRevoke = await snapshot(8548);
    await waitForSave();
    await crash(8548, m);
    m = await startManual(8548, stateA);
    const afterCrash = await snapshot(8548);
    check("after a crash and restart: the newer transaction is still there (nonce, logs, revoked grant)", JSON.stringify(afterCrash) === JSON.stringify(afterRevoke) && afterCrash.grant === 3, `${JSON.stringify(afterRevoke)} -> ${JSON.stringify(afterCrash)}`);
    check("the next nonce the chain expects is the one MetaMask would use", afterCrash.nonce === before.nonce + 1, `nonce ${afterCrash.nonce}`);
    await crash(8548, m);

    // ------------------------------------------------ 8547: a brand-new manual chain
    const stateB = join(dir, "fresh.json");
    m = await startManual(8547, stateB);
    check("a new chain deploys the contracts", /contracts deployed/.test(m.out()) && (await rpc(8547, "eth_getCode", [CM, "latest"])) !== "0x");
    const t = Number(cast("block", "latest", "-f", "timestamp", "--rpc-url", url(8547)));
    send(8547, PATIENT, CM, "grantAccess(bytes32,address,uint8,bytes32,uint64)", hex(0xa1), CLINICIAN, "1", hex(0xb1), String(t + 30 * 86400));
    const fresh = await snapshot(8547);
    await waitForSave();
    await crash(8547, m);
    m = await startManual(8547, stateB);
    check("restarting the new chain keeps it and does not deploy again", /Continued from the saved state/.test(m.out()) && JSON.stringify(await snapshot(8547)) === JSON.stringify(fresh), JSON.stringify(fresh));
    check("a short restart leaves the clock alone (within the tolerance)", /Chain clock matches real time/.test(m.out()), m.out().match(/Chain clock.*/)?.[0]);

    // ------------------------------------------------ 8547: clock after the chain was stopped
    const block = (n) => rpc(8547, "eth_getBlockByNumber", [n, false]);
    const grantOf = () => cast("call", CM, "getGrant(bytes32)((address,address,uint8,bytes32,uint64,uint64,bool,uint64))", hex(0xa1), "--rpc-url", url(8547));
    const head0 = await block("latest");
    const grant0 = grantOf();
    await waitForSave();
    await crash(8547, m);
    await sleep(12000); // stopped for a while: Anvil would resume at the old block time
    m = await startManual(8547, stateB, { MANUAL_CHAIN_CLOCK_TOLERANCE: "5" });
    const wall = Math.floor(Date.now() / 1000);
    const head1 = await block("latest");
    const ts1 = parseInt(head1.timestamp, 16);
    check("after a stop, the clock is moved forward to real time", /Moved forward to/.test(m.out()) && Math.abs(ts1 - wall) <= 3, `chain ${ts1}, real ${wall}, before ${parseInt(head0.timestamp, 16)}`);
    check("the move adds exactly one empty block and no transaction", parseInt(head1.number, 16) === parseInt(head0.number, 16) + 1 && head1.transactions.length === 0);
    const old = await block(head0.number);
    check("earlier blocks keep their hash and timestamp", old.hash === head0.hash && old.timestamp === head0.timestamp);
    check("grants and nonces are unchanged by the clock move", grantOf() === grant0 && (await snapshot(8547)).nonce === fresh.nonce, grant0);
    const t2 = Number(cast("block", "latest", "-f", "timestamp", "--rpc-url", url(8547)));
    send(8547, PATIENT, CM, "grantAccess(bytes32,address,uint8,bytes32,uint64)", hex(0xa2), CLINICIAN, "1", hex(0xb1), String(t2 + 30 * 86400));
    const ts2 = Number(cast("block", "latest", "-f", "timestamp", "--rpc-url", url(8547)));
    check("a transaction after the move is dated at real time", Math.abs(ts2 - Math.floor(Date.now() / 1000)) <= 3, `block time ${ts2}`);
    await crash(8547, m);
  } catch (e) {
    check("the chain test completed without an unexpected error", false, e.message);
  } finally {
    for (const pid of [...started]) stopPid(pid);
  }

  const failed = results.filter((r) => !r).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed`);
  process.exit(failed ? 1 : 0);
}

main();
