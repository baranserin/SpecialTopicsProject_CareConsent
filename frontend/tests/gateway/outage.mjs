/**
 * S12 / U04 with a REAL storage outage: the isolated test gateway's two private IPFS nodes are shut down
 * while a clinician runs a question in the live-mode app, then started again.
 *
 * Expected: during the outage the page shows "Service unavailable" (not empty, not denied), no clinical
 * row reaches the page, the API answers 503 without rows, and no release is recorded on the chain. After
 * the nodes are back, "Try again" runs the question and exactly one release is recorded.
 *
 * Only the isolated stack is touched. The script refuses to run against the manual setup: gateway 8080,
 * chain 8545 or IPFS 5001/5002. It needs (all from the isolated stack, see flows.mjs):
 *   GATEWAY_URL (default http://localhost:8083), RPC_URL (default http://127.0.0.1:8551)
 *   IPFS_API_A / IPFS_API_B   the test nodes' API (default http://127.0.0.1:5011 and :5012)
 *   IPFS_EXE                  kubo binary used to start the nodes again
 *   IPFS_PATH_A / IPFS_PATH_B the test nodes' repositories (started with LIBP2P_FORCE_PNET=1)
 *   STACK_PID_FILE            optional: the stack's PID file, updated with the restarted nodes' PIDs
 * It starts and stops its own live-mode Vite on APP_URL and a headless browser. Nothing is deleted.
 *
 *   node tests/gateway/outage.mjs
 */
import { spawn } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import {
  CLINICIAN, GATEWAY_URL, PATIENT, RPC_URL, api, apiGrant, apiSignIn, check, events, importAndRegister, lc, openBrowser, preflight, sleep, startApp, summary,
} from "./lib.mjs";

const env = process.env;
const NODES = [
  { name: "ipfs-a", api: (env.IPFS_API_A ?? "http://127.0.0.1:5011").replace(/\/+$/, ""), repo: env.IPFS_PATH_A },
  { name: "ipfs-b", api: (env.IPFS_API_B ?? "http://127.0.0.1:5012").replace(/\/+$/, ""), repo: env.IPFS_PATH_B },
];
const MANUAL_PORTS = new Set(["8080", "8545", "5001", "5002", "5173"]);

function refuseManual() {
  const urls = [GATEWAY_URL, RPC_URL, ...NODES.map((n) => n.api)];
  const bad = urls.filter((u) => MANUAL_PORTS.has(new URL(u).port));
  if (bad.length) throw new Error(`refusing to run against the manual setup: ${bad.join(", ")}`);
  if (!env.IPFS_EXE || !existsSync(env.IPFS_EXE) || NODES.some((n) => !n.repo || !existsSync(n.repo))) {
    throw new Error("IPFS_EXE, IPFS_PATH_A and IPFS_PATH_B must name the isolated test nodes, so they can be started again");
  }
}

const nodeUp = async (n) => {
  try {
    return (await fetch(`${n.api}/api/v0/id`, { method: "POST", signal: AbortSignal.timeout(2000) })).ok;
  } catch {
    return false;
  }
};

async function stopNodes() {
  for (const n of NODES) {
    try {
      await fetch(`${n.api}/api/v0/shutdown`, { method: "POST", signal: AbortSignal.timeout(5000) });
    } catch {
      /* the connection may close while shutting down */
    }
  }
  for (let i = 0; i < 60; i++) {
    if (!(await nodeUp(NODES[0])) && !(await nodeUp(NODES[1]))) return true;
    await sleep(500);
  }
  return false;
}

async function startNodes() {
  const pids = {};
  for (const n of NODES) {
    const p = spawn(env.IPFS_EXE, ["daemon"], { env: { ...env, IPFS_PATH: n.repo, LIBP2P_FORCE_PNET: "1" }, detached: true, stdio: "ignore", windowsHide: true });
    p.unref();
    pids[n.name] = p.pid;
  }
  if (env.STACK_PID_FILE && existsSync(env.STACK_PID_FILE)) {
    const raw = readFileSync(env.STACK_PID_FILE, "utf8").replace(/^﻿/, "");
    writeFileSync(env.STACK_PID_FILE, JSON.stringify({ ...JSON.parse(raw), ...pids }, null, 2));
  }
  for (let i = 0; i < 120; i++) {
    if ((await nodeUp(NODES[0])) && (await nodeUp(NODES[1]))) return pids;
    await sleep(500);
  }
  return null;
}

async function main() {
  refuseManual();
  const problems = await preflight();
  if (problems.length) {
    console.error("Not started:\n- " + problems.join("\n- "));
    process.exit(2);
  }
  const p1 = await apiSignIn(PATIENT);
  let records = (await api("/api/records", { token: p1 })).body ?? [];
  if (records.length === 0) {
    await importAndRegister(p1, PATIENT, "valid/p01.fhir.json");
    records = (await api("/api/records", { token: p1 })).body;
  }
  const ids = records.map((r) => r.versions[r.versions.length - 1].versionId);
  const grantId = await apiGrant(p1, PATIENT, CLINICIAN, ids);
  const cq = await apiSignIn(CLINICIAN);
  console.log(`setup: grant ${grantId.slice(0, 10)} over ${ids.length} versions`);

  const app = await startApp();
  const b = await openBrowser();
  let restarted = null;
  try {
    check("the clinician signs in to the live app", await b.signInAs(CLINICIAN));
    await b.nav("Clinical queries");
    await b.waitFor(`!!document.querySelector('input[name=grant][value="${grantId}"]')`, 30000);
    await b.ev(`document.querySelector('input[name=grant][value="${grantId}"]').click()`);
    await b.ev("document.querySelector('input[name=template][value=T1]')?.click()");
    await sleep(300);

    const releases0 = (await events("ReleaseRecorded")).length;
    check("outage: both isolated IPFS nodes are shut down", await stopNodes());

    await b.click("button.btn", "Run question");
    const failure = await b.waitFor("document.querySelector('[data-query-failure]')?.dataset.queryFailure", 60000);
    const shown = await b.text(".result-anchor");
    const titles = records.map((r) => r.title).filter((t) => shown.includes(t));
    check("outage: the page shows 'Service unavailable' with Try again, not an empty answer or a denial",
      failure === "unavailable" && /Service unavailable/.test(shown) && /Try again/.test(shown) && !/No matching records|Access denied/.test(shown), `${failure}`);
    check("outage: no clinical row or record title reaches the page and no success is shown",
      titles.length === 0 && (await b.ev("!document.querySelector('[data-query-code]') && !document.querySelector('.query-table')")) === true, titles.join(", "));
    const apiDuring = await api("/api/queries/T1", { method: "POST", body: { grantId, patient: PATIENT }, token: cq });
    check("outage: the gateway answers 503 without rows", apiDuring.status === 503 && !apiDuring.body?.rows, `${apiDuring.status}`);
    check("outage: no release is recorded on the chain", (await events("ReleaseRecorded")).length === releases0);
    const shotDir = env.OUTAGE_SHOTS;
    await b.shot(shotDir, "outage-unavailable");

    restarted = await startNodes();
    check("outage over: both IPFS nodes answer again", !!restarted, JSON.stringify(restarted));
    await b.click(".result-anchor .btn", "Try again");
    const code = await b.waitFor("document.querySelector('[data-query-code]')?.dataset.queryCode", 60000);
    const rows = await b.ev("document.querySelectorAll('.query-table tbody tr').length");
    const releaseId = await b.ev("document.querySelector('[data-release-id]')?.dataset.releaseId");
    const after = await events("ReleaseRecorded");
    check("after the outage: Try again runs the question and shows the real answer, anchored on chain",
      (code === "OK" || code === "NO_MATCH") && after.length === releases0 + 1 && lc(after[after.length - 1].releaseId) === lc(releaseId),
      `${code}, ${rows} rows, releases +${after.length - releases0}`);
    await b.shot(shotDir, "outage-recovered");
  } finally {
    b.close();
    app.kill();
    if (!restarted && !(await nodeUp(NODES[0]))) restarted = await startNodes(); // never leave the stack without storage
  }
  process.exitCode = summary() ? 0 : 1;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
