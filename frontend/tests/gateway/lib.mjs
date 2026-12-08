/**
 * Shared helpers for the real-stack browser harnesses (tests/gateway/flows.mjs): chain and gateway API
 * access with the local Anvil's unlocked development accounts, a live-mode Vite and a headless
 * Edge/Chrome with the test wallet (tests/e2e/wallet-shim.js). Test-only; never part of the app.
 */
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { AbiCoder, Interface, keccak256, sha256, toUtf8Bytes } from "ethers";

const env = process.env;
export const APP_URL = env.APP_URL ?? "http://localhost:5176";
export const ORIGIN = new URL(APP_URL).origin;
export const GATEWAY_URL = (env.GATEWAY_URL ?? "http://localhost:8083").replace(/\/+$/, "");
export const RPC_URL = env.RPC_URL ?? "http://127.0.0.1:8551";
export const DEBUG_PORT = Number(env.DEBUG_PORT ?? 9339);
export const FRONTEND = fileURLToPath(new URL("../../", import.meta.url));
export const REPO = fileURLToPath(new URL("../../../", import.meta.url));
export const fixture = (p) => readFileSync(join(REPO, "semantic", "fixtures", p), "utf8");

export const ADMIN = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266"; // Anvil #0
export const GATEWAY_SIGNER = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8"; // #1
export const PATIENT = "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC"; // #2, P01
export const CLINICIAN = "0x90F79bf6EB2c4f870365E785982E1f101E93b906"; // #3
export const RESEARCHER = "0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65"; // #4
export const PATIENT2 = "0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc"; // #5, P02 (test-only binding)
export const CLINICIAN2 = "0x976EA74026E726554dB657fA54763abd0C3a0aa9"; // #6 (test-only role)
export const REGISTRY = "0x5FbDB2315678afecb367f032d93F642f64180aa3";
export const CONSENT = "0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512";
export const SETTLEMENT = "0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0";

export const consent = new Interface([
  "function grantAccess(bytes32,address,uint8,bytes32,uint64)",
  "function revokeGrant(bytes32)",
  "function getGrant(bytes32) view returns (tuple(address owner,address grantee,uint8 purpose,bytes32 scopeCommitment,uint64 grantedAt,uint64 expiresAt,bool revoked,uint64 revokedAt))",
  "function getGrantStatus(bytes32) view returns (uint8)",
  "function getRelease(bytes32) view returns (tuple(bytes32 grantId,address gateway,address grantee,uint8 purpose,bytes32 receiptCommitment,uint64 recordedAt))",
  "event GrantCreated(bytes32 indexed grantId, address indexed owner, address indexed grantee, uint8 purpose, bytes32 scopeCommitment, uint64 expiresAt, uint64 grantedAt)",
  "event ReleaseRecorded(bytes32 indexed releaseId, bytes32 indexed grantId, address indexed grantee, uint8 purpose, bytes32 receiptCommitment, address gateway, uint64 recordedAt)",
]);
export const registry = new Interface(["function registerVersion(bytes32,bytes32,bytes32)"]);

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const lc = (s) => String(s).toLowerCase();
export const utf8Hex = (text) => "0x" + Buffer.from(text, "utf8").toString("hex");
export const scopeOf = (patient, ids) =>
  keccak256(AbiCoder.defaultAbiCoder().encode(["address", "bytes32[]"], [patient, [...ids].sort((a, b) => (BigInt(a) < BigInt(b) ? -1 : 1))]));
export const digestOf = (b64) => sha256(Buffer.from(b64, "base64"));

const results = [];
export function check(name, ok, detail = "") {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? "PASS" : "FAIL"} - ${name}${detail ? `  [${String(detail).replace(/\s+/g, " ").slice(0, 300)}]` : ""}`);
}
export function summary() {
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  return failed.length === 0;
}

export async function rpc(method, params = []) {
  const res = await fetch(RPC_URL, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
  const j = await res.json();
  if (j.error) throw new Error(`${method}: ${j.error.message}`);
  return j.result;
}
export async function send(from, to, data) {
  const hash = await rpc("eth_sendTransaction", [{ from, to, data }]);
  const r = await rpc("eth_getTransactionReceipt", [hash]);
  if (!r || r.status !== "0x1") throw new Error(`transaction failed: ${hash}`);
  return r;
}
export const consentCall = async (fn, args) =>
  consent.decodeFunctionResult(fn, await rpc("eth_call", [{ to: CONSENT, data: consent.encodeFunctionData(fn, args) }, "latest"]))[0];
export const chainTime = async () => parseInt((await rpc("eth_getBlockByNumber", ["latest", false])).timestamp, 16);
export const blockNumber = async () => parseInt(await rpc("eth_blockNumber"), 16);
export async function events(name, fromBlock = 0) {
  const ev = consent.getEvent(name);
  const logs = await rpc("eth_getLogs", [{ address: CONSENT, fromBlock: "0x" + fromBlock.toString(16), toBlock: "latest", topics: [ev.topicHash] }]);
  return logs.map((l) => ({ ...consent.parseLog(l).args.toObject(), blockNumber: parseInt(l.blockNumber, 16) }));
}

export async function api(path, { method = "GET", body, token, origin = ORIGIN } = {}) {
  const headers = { Origin: origin };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(GATEWAY_URL + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* not JSON */ }
  return { status: res.status, body: json, text };
}
export async function apiSignIn(address) {
  const c = await api("/api/auth/challenge", { method: "POST", body: { address, chainId: 31337 } });
  if (c.status !== 200) throw new Error(`challenge for ${address}: ${c.status}`);
  const signature = await rpc("personal_sign", [utf8Hex(c.body.message), address]);
  const v = await api("/api/auth/verify", { method: "POST", body: { nonce: c.body.nonce, message: c.body.message, signature, challengeToken: c.body.challengeToken } });
  if (v.status !== 200) throw new Error(`verify for ${address}: ${v.status}`);
  return v.body.token;
}
/** Imports a fixture through the API, registers every version with the patient's wallet, returns the imported versions. */
export async function importAndRegister(token, patient, file) {
  const imported = await api("/api/records/import", { method: "POST", body: JSON.parse(fixture(file)), token });
  if (imported.status !== 200) throw new Error(`import ${file}: ${imported.status} ${imported.text.slice(0, 200)}`);
  for (const v of imported.body) await send(patient, REGISTRY, registry.encodeFunctionData("registerVersion", [v.versionId, v.ciphertextDigest, v.replacesVersionId]));
  return imported.body;
}

const BROWSER_CANDIDATES = [
  env.BROWSER_PATH,
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].filter(Boolean);

/** Refuses the manual setup and checks that the test stack runs. Returns a list of problems (empty = ok). */
export async function preflight() {
  const problems = [];
  if (new URL(RPC_URL).port === "8545") problems.push("refusing 127.0.0.1:8545: that is the manual MetaMask chain.");
  if (new URL(GATEWAY_URL).port === "8080") problems.push("refusing localhost:8080: that is the manual gateway.");
  if (new URL(APP_URL).port === "5173") problems.push("refusing localhost:5173: that is the manual frontend.");
  try {
    if (parseInt(await rpc("eth_chainId"), 16) !== 31337) problems.push(`${RPC_URL} is not chain 31337`);
    else if ((await rpc("eth_getCode", [CONSENT, "latest"])) === "0x") problems.push(`no ConsentManager on ${RPC_URL}`);
  } catch {
    problems.push(`no chain at ${RPC_URL}`);
  }
  try {
    if ((await api("/api/health")).body?.status !== "UP") problems.push(`gateway at ${GATEWAY_URL} is not UP`);
  } catch {
    problems.push(`no gateway at ${GATEWAY_URL}`);
  }
  try {
    await fetch(APP_URL);
    problems.push(`something already listens on ${APP_URL}`);
  } catch { /* free */ }
  if (!BROWSER_CANDIDATES.find((p) => existsSync(p))) problems.push("no Edge/Chrome found: set BROWSER_PATH");
  return problems;
}

/** Starts a live-mode Vite on APP_URL (killed by the caller through the returned process). */
export async function startApp() {
  const proc = spawn(process.execPath, [join(FRONTEND, "node_modules", "vite", "bin", "vite.js"), "--port", new URL(APP_URL).port, "--strictPort"], {
    cwd: FRONTEND,
    env: { ...env, VITE_USE_MOCK: "false", VITE_RPC_URL: RPC_URL, VITE_GATEWAY_URL: GATEWAY_URL },
    stdio: "ignore",
  });
  for (let i = 0; i < 80; i++) {
    try { if ((await fetch(APP_URL)).ok) return proc; } catch { await sleep(250); }
  }
  proc.kill();
  throw new Error(`the live-mode dev server did not start on ${APP_URL}`);
}

/**
 * Opens a headless browser with the test wallet. Returns page helpers. `stub(match, reply)` makes the
 * page's gateway requests that match `(path, method)` get `reply` ({status, body}) without reaching the
 * gateway (like an outage of one endpoint); `unstub()` removes all stubs.
 */
export async function openBrowser() {
  const browser = BROWSER_CANDIDATES.find((p) => existsSync(p));
  const profile = mkdtempSync(join(tmpdir(), "careconsent-flows-"));
  const proc = spawn(browser, ["--headless=new", "--disable-gpu", `--remote-debugging-port=${DEBUG_PORT}`, "--window-size=1300,900", `--user-data-dir=${profile}`, "about:blank"], { stdio: "ignore" });
  let pages;
  for (let i = 0; i < 60; i++) {
    try { pages = await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json`)).json(); if (pages.find((t) => t.type === "page")) break; } catch { /* retry */ }
    await sleep(250);
  }
  const ws = new WebSocket(pages.find((t) => t.type === "page").webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  const pending = new Map();
  const requests = [];
  let stubs = [];
  const cdp = (method, params = {}) => new Promise((resolve, reject) => {
    const i = ++id;
    const to = setTimeout(() => reject(new Error(`timeout ${method}`)), 30000);
    pending.set(i, (d) => { clearTimeout(to); resolve(d); });
    ws.send(JSON.stringify({ id: i, method, params }));
  });
  ws.onmessage = async (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); }
    if (d.method === "Network.requestWillBeSent" && d.params.request.url.startsWith(GATEWAY_URL) && d.params.request.method !== "OPTIONS") {
      let body;
      try { body = d.params.request.postData ? JSON.parse(d.params.request.postData) : undefined; } catch { body = undefined; }
      requests.push({ path: d.params.request.url.slice(GATEWAY_URL.length), method: d.params.request.method, body, at: Date.now() });
    }
    if (d.method === "Fetch.requestPaused") {
      const p = d.params;
      const path = p.request.url.slice(GATEWAY_URL.length);
      const s = p.request.method === "OPTIONS" ? null : stubs.find((x) => x.match(path, p.request.method));
      if (!s) return void cdp("Fetch.continueRequest", { requestId: p.requestId });
      const headers = [
        { name: "Content-Type", value: "application/json" },
        { name: "Access-Control-Allow-Origin", value: ORIGIN },
        { name: "Access-Control-Allow-Headers", value: "Authorization, Content-Type" },
      ];
      await cdp("Fetch.fulfillRequest", { requestId: p.requestId, responseCode: s.reply.status, responseHeaders: headers, body: Buffer.from(JSON.stringify(s.reply.body ?? {})).toString("base64") });
    }
  };
  const ev = async (expression) => {
    const r = await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    return r.result?.exceptionDetails ? `EXC:${r.result.exceptionDetails.text}` : r.result?.result?.value;
  };
  const waitFor = async (expr, ms = 15000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) { const v = await ev(expr); if (v && !String(v).startsWith("EXC")) return v; await sleep(150); }
    return false;
  };
  const click = (sel, txt) => ev(`(()=>{const els=[...document.querySelectorAll(${JSON.stringify(sel)})].filter(e=>!e.disabled);const el=${txt ? `els.find(e=>e.textContent.includes(${JSON.stringify(txt)}))` : "els[0]"};if(!el)return "NOT FOUND";el.click();return "ok"})()`);
  const nav = (label) => ev(`(()=>{const a=[...document.querySelectorAll(".sidebar .nav-link")].find(e=>e.textContent.includes(${JSON.stringify(label)}));if(!a)return "NOT FOUND";a.click();return "ok"})()`);
  const text = (sel) => ev(`document.querySelector(${JSON.stringify(sel)})?.innerText ?? ""`);
  /** Sets an input's value the way React notices it. */
  const type = (sel, value) => ev(`(()=>{const el=document.querySelector(${JSON.stringify(sel)});if(!el)return "NOT FOUND";const proto=el.tagName==="TEXTAREA"?HTMLTextAreaElement.prototype:el.tagName==="SELECT"?HTMLSelectElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,"value").set.call(el,${JSON.stringify(value)});el.dispatchEvent(new Event(el.tagName==="SELECT"?"change":"input",{bubbles:true}));return "ok"})()`);

  await cdp("Page.enable");
  await cdp("Runtime.enable");
  await cdp("Network.enable");
  await cdp("Fetch.enable", { patterns: [{ urlPattern: `${GATEWAY_URL}/api/*`, requestStage: "Request" }] });
  const shim = `window.__SHIM_RPC = ${JSON.stringify(RPC_URL)};\n` + readFileSync(join(FRONTEND, "tests", "e2e", "wallet-shim.js"), "utf8");
  await cdp("Page.addScriptToEvaluateOnNewDocument", { source: shim });

  /** Signs in to the live app with `address` (a fresh page load, so a new gateway session). */
  const signInAs = async (address) => {
    await cdp("Page.navigate", { url: `${APP_URL}/login` });
    await waitFor("document.readyState === 'complete'");
    await ev(`sessionStorage.setItem("shim-account", ${JSON.stringify(address)}); sessionStorage.removeItem("shim-connected"); true`);
    await cdp("Page.navigate", { url: `${APP_URL}/login` });
    await waitFor("!!document.querySelector('.login-cta')");
    await click(".login-cta");
    await waitFor("/Continue as/.test(document.querySelector('.login-cta')?.textContent || '') && !document.querySelector('.login-cta').disabled", 20000);
    await click(".login-cta", "Continue as");
    return waitFor("/^\\/(patient|clinician|researcher)\\//.test(location.pathname)", 20000);
  };
  const shot = async (dir, name) => {
    if (!dir) return;
    const r = await cdp("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
    const { writeFileSync, mkdirSync } = await import("node:fs");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, `${name}.png`), Buffer.from(r.result.data, "base64"));
  };
  const AXE = readFileSync(join(FRONTEND, "node_modules", "axe-core", "axe.min.js"), "utf8");
  /** axe-core WCAG 2.1 A/AA + best practice on the settled page; returns the violations (empty = none). */
  const axe = async () => {
    if ((await ev("typeof window.axe")) !== "object") await cdp("Runtime.evaluate", { expression: AXE });
    await waitFor("document.getAnimations().filter(a => a.effect && a.effect.getTiming().iterations !== Infinity && a.playState === 'running').length === 0", 3000);
    return JSON.parse(await ev(`axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"] } })
      .then(r => JSON.stringify(r.violations.map(v => v.id + " (" + v.impact + ") x" + v.nodes.length + ": " + v.nodes[0].target.join(" "))))`));
  };
  /** Sets the viewport width (390 phone, 768 tablet, 1300 desktop) and returns whether the page overflows sideways. */
  const viewport = async (width) => {
    await cdp("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile: width < 700 });
    await sleep(400);
    return ev("document.documentElement.scrollWidth > window.innerWidth + 1");
  };
  const close = () => { try { ws.close(); } catch { /* closed */ } proc.kill(); };
  return {
    cdp, ev, waitFor, click, nav, text, type, signInAs, shot, close, requests, axe, viewport,
    stub: (match, reply) => stubs.push({ match, reply }),
    unstub: () => { stubs = []; },
  };
}

/** Setup only (not under test): POST /api/scopes, then the patient's wallet grants `grantee` access for `seconds`. */
export async function apiGrant(token, patient, grantee, versionIds, { purpose = 1, seconds = 86400 } = {}) {
  const s = await api("/api/scopes", { method: "POST", body: { versionIds }, token });
  if (s.status !== 200) throw new Error(`scope: ${s.status} ${s.text.slice(0, 200)}`);
  const grantId = keccak256(toUtf8Bytes(`flows:${patient}:${grantee}:${Date.now()}:${Math.random()}`));
  const scope = scopeOf(patient, versionIds);
  await send(patient, CONSENT, consent.encodeFunctionData("grantAccess", [grantId, grantee, purpose, scope, (await chainTime()) + seconds]));
  return grantId;
}
export const revoke = (patient, grantId) => send(patient, CONSENT, consent.encodeFunctionData("revokeGrant", [grantId]));
