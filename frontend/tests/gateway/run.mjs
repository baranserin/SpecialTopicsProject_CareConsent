/**
 * Integration checks against a REAL CareConsent gateway (backend/, docs/backend-api.md).
 *
 * What must already run (nothing here starts or stops them):
 *   - a test gateway (dev profile, in-memory database) on GATEWAY_URL (default http://localhost:8081),
 *     with CC_CORS_ALLOWED_ORIGINS including APP_URL's origin, pointed at the chain below.
 *     8080 is refused: that is the manual gateway, whose database must not receive test imports.
 *   - its two private IPFS nodes
 *   - an Anvil chain on RPC_URL (default http://127.0.0.1:8549) with the contracts deployed.
 *     8545, the chain MetaMask uses by hand, is refused.
 *
 * What this script starts and stops itself (by its own PID): a Vite dev server in live mode
 * (VITE_USE_MOCK=false) on APP_URL (default http://localhost:5175) and a headless Edge/Chrome with the
 * test wallet (../e2e/wallet-shim.js). Nothing is deleted; the browser profile stays in the temp folder.
 *
 * The chain is NOT rolled back: the gateway's manifest must keep matching it. Each run imports fresh
 * versions (new keys and ids), so runs can repeat.
 *
 *   npm run test:gateway
 */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Interface } from "ethers";

const env = process.env;
const APP_URL = env.APP_URL ?? "http://localhost:5175";
const APP_PORT = new URL(APP_URL).port;
const ORIGIN = new URL(APP_URL).origin;
const GATEWAY_URL = (env.GATEWAY_URL ?? "http://localhost:8081").replace(/\/+$/, "");
const RPC_URL = env.RPC_URL ?? "http://127.0.0.1:8549";
const PORT = Number(env.DEBUG_PORT ?? 9337);
/** Optional folder for screenshots of the new screens (desktop, tablet, phone). */
const SHOTS = env.GATEWAY_SHOTS;
const FRONTEND = fileURLToPath(new URL("../../", import.meta.url));
const REPO = fileURLToPath(new URL("../../../", import.meta.url));
const fixture = (p) => readFileSync(join(REPO, "semantic", "fixtures", p), "utf8");

const PATIENT = "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC"; // #2, bound to P01 in the dev profile
const CLINICIAN = "0x90F79bf6EB2c4f870365E785982E1f101E93b906"; // #3
const RESEARCHER = "0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65"; // #4
// Anvil #7: no role on the gateway. (#5 and #6 receive test-only roles in the receipts and flows stacks.)
const NO_ROLE = "0x14dC79964da2C08b23698B3D3cc7Ca32193d9955";

const BROWSER_CANDIDATES = [
  env.BROWSER_PATH,
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].filter(Boolean);

/** personal_sign takes the message as hex, the way ethers/MetaMask send it. */
const utf8Hex = (text) => "0x" + Buffer.from(text, "utf8").toString("hex");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? "PASS" : "FAIL"} - ${name}${detail ? `  [${detail}]` : ""}`);
};

async function rpc(method, params = []) {
  const res = await fetch(RPC_URL, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
  const j = await res.json();
  if (j.error) throw new Error(j.error.message);
  return j.result;
}

/** Calls the gateway like the browser does (same Origin), returning status and parsed body. */
async function api(path, { method = "GET", body, token, origin = ORIGIN } = {}) {
  const headers = { Origin: origin };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(GATEWAY_URL + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  let json = null;
  try { json = await res.json(); } catch { /* 204 */ }
  return { status: res.status, body: json };
}

/** Wallet sign-in through the API, signing with the unlocked Anvil account (no private key here). */
async function apiSignIn(address) {
  const c = await api("/api/auth/challenge", { method: "POST", body: { address, chainId: 31337 } });
  if (c.status !== 200) return { status: c.status, challenge: c.body };
  const signature = await rpc("personal_sign", [utf8Hex(c.body.message), address]);
  const v = await api("/api/auth/verify", { method: "POST", body: { nonce: c.body.nonce, message: c.body.message, signature, challengeToken: c.body.challengeToken } });
  return { status: v.status, token: v.body?.token, role: v.body?.role, challenge: c.body, signature };
}

async function preflight() {
  const problems = [];
  if (new URL(RPC_URL).port === "8545") problems.push("refusing 127.0.0.1:8545: that is the chain MetaMask uses by hand. Use a separate test chain (default 8549).");
  if (new URL(GATEWAY_URL).port === "8080") problems.push("refusing localhost:8080: that is the manual gateway with the persistent database. Use a separate test gateway (default 8081).");
  try {
    if (parseInt(await rpc("eth_chainId"), 16) !== 31337) problems.push(`${RPC_URL} is not chain 31337`);
    else if ((await rpc("eth_getCode", ["0x5FbDB2315678afecb367f032d93F642f64180aa3", "latest"])) === "0x") problems.push(`no RecordRegistry on ${RPC_URL}: deploy the contracts first`);
  } catch {
    problems.push(`no chain at ${RPC_URL}`);
  }
  try {
    const h = await api("/api/health");
    if (h.body?.status !== "UP") problems.push(`gateway at ${GATEWAY_URL} is not UP`);
  } catch {
    problems.push(`no gateway at ${GATEWAY_URL}`);
  }
  try {
    await fetch(APP_URL);
    problems.push(`something already listens on ${APP_URL}; this script starts its own live-mode dev server there`);
  } catch { /* free, as wanted */ }
  const browser = BROWSER_CANDIDATES.find((p) => existsSync(p));
  if (!browser) problems.push("no Edge/Chrome found: set BROWSER_PATH");
  return { problems, browser };
}

async function main() {
  const { problems, browser } = await preflight();
  if (problems.length) {
    console.error("Cannot run the gateway integration checks:\n - " + problems.join("\n - "));
    process.exit(2);
  }

  // ---------------------------------------------------------------- API-level checks (TC-AUTH-002)
  const pat = await apiSignIn(PATIENT);
  check("A01 the patient signs in on the gateway with a wallet signature", pat.status === 200 && pat.role === "patient" && typeof pat.token === "string");
  const replay = await api("/api/auth/verify", { method: "POST", body: { nonce: pat.challenge.nonce, message: pat.challenge.message, signature: pat.signature, challengeToken: pat.challenge.challengeToken } });
  check("A04 replaying a used nonce is refused (401)", replay.status === 401, `status ${replay.status}`);
  const wrongChain = await api("/api/auth/challenge", { method: "POST", body: { address: PATIENT, chainId: 1 } });
  check("A06 a challenge for another chain is refused (422)", wrongChain.status === 422, `status ${wrongChain.status}`);
  {
    const c = await api("/api/auth/challenge", { method: "POST", body: { address: PATIENT, chainId: 31337 } });
    const sig = await rpc("personal_sign", [utf8Hex(c.body.message), CLINICIAN]);
    const v = await api("/api/auth/verify", { method: "POST", body: { nonce: c.body.nonce, message: c.body.message, signature: sig, challengeToken: c.body.challengeToken } });
    check("A07 a signature from a different account is refused (401)", v.status === 401, `status ${v.status}`);
  }
  {
    const c = await api("/api/auth/challenge", { method: "POST", body: { address: PATIENT, chainId: 31337 } });
    const sig = await rpc("personal_sign", [utf8Hex(c.body.message), PATIENT]);
    const v = await api("/api/auth/verify", { method: "POST", body: { nonce: c.body.nonce, message: c.body.message, signature: sig } });
    check("A08 verify without the challenge token is refused (422)", v.status === 422, `status ${v.status}`);
  }
  const stranger = await apiSignIn(NO_ROLE);
  check("a genuine signature from a wallet with no role gets no session (403)", stranger.status === 403 && !stranger.token, `status ${stranger.status}`);
  const clin = await apiSignIn(CLINICIAN);
  const res = await apiSignIn(RESEARCHER);
  check("clinician and researcher sign in with their own roles", clin.role === "clinician" && res.role === "researcher");
  const clinRecords = await api("/api/records", { token: clin.token });
  const resRecords = await api("/api/records", { token: res.token });
  check("a clinician cannot read a patient's record list (403, no data)", clinRecords.status === 403 && !Array.isArray(clinRecords.body), `status ${clinRecords.status}`);
  check("a researcher cannot read a patient's record list (403, no data)", resRecords.status === 403 && !Array.isArray(resRecords.body), `status ${resRecords.status}`);
  const noToken = await api("/api/records");
  check("no token, no records (401)", noToken.status === 401);
  const foreign = await api("/api/auth/challenge", { method: "POST", body: { address: PATIENT, chainId: 31337 }, origin: "http://evil.example" });
  check("a page on another origin cannot start a sign-in (CORS, 403)", foreign.status === 403, `status ${foreign.status}`);

  const before = await api("/api/records", { token: pat.token });
  const versionsBefore = (before.body ?? []).reduce((n, r) => n + r.versions.length, 0);

  // ---------------------------------------------------------------- live-mode app + browser
  const vite = spawn(process.execPath, [join(FRONTEND, "node_modules", "vite", "bin", "vite.js"), "--port", APP_PORT, "--strictPort"], {
    cwd: FRONTEND,
    env: { ...env, VITE_USE_MOCK: "false", VITE_RPC_URL: RPC_URL, VITE_GATEWAY_URL: GATEWAY_URL },
    stdio: "ignore",
  });
  let appUp = false;
  for (let i = 0; i < 80 && !appUp; i++) {
    try { appUp = (await fetch(APP_URL)).ok; } catch { await sleep(250); }
  }
  if (!appUp) {
    vite.kill();
    console.error(`the live-mode dev server did not start on ${APP_URL}`);
    process.exit(2);
  }

  const shim = `window.__SHIM_RPC = ${JSON.stringify(RPC_URL)};\n` + readFileSync(fileURLToPath(new URL("../e2e/wallet-shim.js", import.meta.url)), "utf8");
  const profile = mkdtempSync(join(tmpdir(), "careconsent-gateway-"));
  const proc = spawn(browser, ["--headless=new", "--disable-gpu", `--remote-debugging-port=${PORT}`, "--window-size=1300,900", `--user-data-dir=${profile}`, "about:blank"], { stdio: "ignore" });

  let ws;
  try {
    let pages;
    for (let i = 0; i < 60; i++) {
      try { pages = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); if (pages.find((t) => t.type === "page")) break; } catch { /* retry */ }
      await sleep(250);
    }
    ws = new WebSocket(pages.find((t) => t.type === "page").webSocketDebuggerUrl);
    await new Promise((r) => (ws.onopen = r));
    let id = 0;
    const pending = new Map();
    const requests = []; // gateway requests the page sent: { url, method, auth }
    ws.onmessage = (m) => {
      const d = JSON.parse(m.data);
      if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); }
      if (d.method === "Network.requestWillBeSent" && d.params.request.url.startsWith(GATEWAY_URL) && d.params.request.method !== "OPTIONS") {
        const r = d.params.request;
        requests.push({ url: r.url.slice(GATEWAY_URL.length), method: r.method, auth: r.headers.Authorization ?? r.headers.authorization ?? null });
      }
    };
    const send = (method, params = {}) => new Promise((resolve, reject) => {
      const i = ++id; const to = setTimeout(() => reject(new Error(`timeout ${method}`)), 30000);
      pending.set(i, (d) => { clearTimeout(to); resolve(d); });
      ws.send(JSON.stringify({ id: i, method, params }));
    });
    const ev = async (expression) => {
      const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
      return r.result?.exceptionDetails ? `EXC:${r.result.exceptionDetails.text}` : r.result?.result?.value;
    };
    const waitFor = async (expr, ms = 10000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const v = await ev(expr); if (v && !String(v).startsWith("EXC")) return v; await sleep(150); } return false; };
    const click = (sel, txt) => ev(`(()=>{const els=[...document.querySelectorAll(${JSON.stringify(sel)})];const el=${txt ? `els.find(e=>e.textContent.includes(${JSON.stringify(txt)}))` : "els[0]"};if(!el)return "NOT FOUND";el.click();return "ok"})()`);
    const nav = (label) => ev(`(()=>{const a=[...document.querySelectorAll(".sidebar .nav-link")].find(e=>e.textContent.includes(${JSON.stringify(label)}));if(!a)return "NOT FOUND";a.click();return "ok"})()`);
    const text = (sel) => ev(`document.querySelector(${JSON.stringify(sel)})?.innerText ?? ""`);
    const key = async (k) => {
      await send("Input.dispatchKeyEvent", { type: "rawKeyDown", key: k, code: k, windowsVirtualKeyCode: k === "Escape" ? 27 : 0 });
      await send("Input.dispatchKeyEvent", { type: "keyUp", key: k, code: k, windowsVirtualKeyCode: k === "Escape" ? 27 : 0 });
    };
    const paste = (value) => ev(`(()=>{const el=document.querySelector("#import-text");if(!el)return "NOT FOUND";Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,"value").set.call(el,${JSON.stringify(value)});el.dispatchEvent(new Event("input",{bubbles:true}));return "ok"})()`);
    const modalText = () => text(".modal");
    if (SHOTS) mkdirSync(SHOTS, { recursive: true });
    const shot = async (name) => {
      if (!SHOTS) return;
      const r = await send("Page.captureScreenshot", { format: "png" });
      writeFileSync(join(SHOTS, `${name}.png`), Buffer.from(r.result.data, "base64"));
    };
    /** Horizontal overflow of the page at the current width (0 = none). */
    const overflow = () => ev("document.documentElement.scrollWidth - document.documentElement.clientWidth");

    await send("Page.enable");
    await send("Runtime.enable");
    await send("Network.enable");
    await send("Page.addScriptToEvaluateOnNewDocument", { source: shim });
    await send("Page.navigate", { url: `${APP_URL}/login` });
    await waitFor("!!document.querySelector('.login-cta')");

    // ------------------------------------------------ sign-in through the real gateway (FR-01, FR-02)
    await click(".login-cta");
    // The same button first connects, then signs: wait until the page shows the connected account.
    await waitFor("/Connected as/.test(document.querySelector('main')?.innerText || '') && /Continue as/.test(document.querySelector('.login-cta')?.textContent || '') && !document.querySelector('.login-cta').disabled");
    await click(".login-cta", "Continue as");
    const inApp = await waitFor("!!document.querySelector('.sidebar')", 15000);
    const authCalls = requests.filter((r) => r.url.startsWith("/api/auth/")).map((r) => r.url);
    if (!inApp) console.log("  wallet log:", JSON.stringify(await ev("window.__wallet.log")), "gateway calls:", JSON.stringify(requests.map((r) => r.url)));
    check("the app signs in through the gateway: challenge, then verify", inApp && authCalls[0] === "/api/auth/challenge" && authCalls[1] === "/api/auth/verify", authCalls.join(" → "));
    check("the gateway's role opens the patient workspace", (await ev("location.pathname")).startsWith("/patient/"), await ev("location.pathname"));
    const stored = await ev("JSON.stringify({...localStorage, ...sessionStorage})");
    check("the session token is kept in memory only, not in browser storage", !/[A-Za-z0-9_-]{43}/.test(stored.replace(/0x[0-9a-fA-F]+/g, "")), `${stored.length} chars stored`);
    await click(".account-btn");
    const acct = (await waitFor("document.querySelector('.account-pop')?.innerText")) || "";
    check("the account menu says the session was verified by the gateway", /verified by the gateway/.test(acct), acct.replace(/\s+/g, " ").slice(0, 80));
    await click(".account-btn");

    // ------------------------------------------------ live pages without a gateway endpoint yet
    await waitFor("!!document.querySelector('.ov-records')", 15000);
    await waitFor("!/Reading your records/.test(document.querySelector('.ov-records')?.innerText || 'Reading your records')", 30000);
    const ovRecords = await text(".ov-records");
    // The empty state may say "Import a synthetic FHIR bundle"; what must not appear is synthetic data.
    const ovDemo = await ev("!!document.querySelector('.ov-records .source-demo')");
    check("Overview counts the patient's gateway records, not synthetic ones",
      /Gateway/.test(ovRecords) && !ovDemo && !/These records are synthetic/.test(ovRecords), ovRecords.replace(/\s+/g, " ").slice(0, 70));
    await nav("Requests");
    // The gateway now serves GET /api/access-requests: this patient has none, which is an empty state.
    await waitFor("/No treatment requests waiting/.test(document.querySelector('main')?.innerText || '')", 20000);
    const reqText = await text("main");
    check("Requests reads the live gateway: an empty list, not an outage, no demo data and no 'not offered yet' wording",
      /No treatment requests waiting/.test(reqText) && /Gateway · signed in/.test(await text(".ph-marks")) && !/Service unavailable/.test(reqText) &&
      !/Demo data|synthetic demo data/.test(reqText) && !/does not offer|not connected yet/.test(reqText));
    await nav("Activity");
    // The gateway on main serves GET /api/receipts (IR-03): Activity must read it, never fall back to
    // "not available yet". The receipt verification itself is checked in tests/gateway/receipts.mjs.
    await waitFor("!!document.querySelector('main li[data-release-id], main .state-empty') || /Receipt details are not available yet|could not be loaded/.test(document.querySelector('main')?.innerText || '')", 30000);
    const actText = await text("main");
    const readReceipts = requests.some((r) => r.url === "/api/receipts" && /^Bearer /.test(r.auth ?? ""));
    check("Activity reads GET /api/receipts with the session token and loads it (no 'not available yet', no load failure)",
      readReceipts && !/could not be loaded/.test(actText) && !/Receipt details are not available yet/.test(actText),
      readReceipts ? actText.replace(/\s+/g, " ").slice(0, 200) : "GET /api/receipts was not read with a session token");

    // ------------------------------------------------ records from the gateway (S1)
    await nav("My records");
    await waitFor("/Gateway · signed in/.test(document.querySelector('.ph-marks')?.innerText || '')");
    check("My records shows the live gateway session in its header", /Gateway · signed in · session ends/.test(await text(".ph-marks")));
    const recordsCall = requests.find((r) => r.url === "/api/records");
    check("records are read from GET /api/records with the bearer token", !!recordsCall && /^Bearer [A-Za-z0-9_-]+$/.test(recordsCall.auth ?? ""));
    await waitFor("!!document.querySelector('.records-actions .btn, .state-empty .btn')");
    check("the page offers Import records", (await click(".records-actions .btn, .state-empty .btn", "Import records")) === "ok");
    await waitFor("!!document.querySelector('#import-text')");

    // invalid bundle: field-specific error, nothing stored (TC-IMP-002)
    await paste(fixture("invalid/N01.json"));
    await click(".modal .btn", "Check and import");
    await waitFor("/failed import validation/.test(document.querySelector('.modal')?.innerText || '')");
    const n01 = await modalText();
    await shot("1-import-rejected");
    check("N01 is rejected with rule R02 on field Condition.subject", /R02/.test(n01) && /Condition\.subject/.test(n01), n01.match(/R\d\d[^\n]*/)?.[0] ?? "");
    const afterN01 = await api("/api/records", { token: pat.token });
    check("a rejected bundle stores nothing", afterN01.body.reduce((n, r) => n + r.versions.length, 0) === versionsBefore);

    // another patient's bundle (TC-IMP-003)
    await paste(fixture("valid/p02.fhir.json"));
    await click(".modal .btn", "Check and import");
    await waitFor("/another patient/.test(document.querySelector('.modal')?.innerText || '')");
    check("another patient's bundle is refused and nothing is stored", /belongs to another patient/.test(await modalText()));

    // valid bundle: 25 encrypted versions stored as pending
    const p01 = fixture("valid/p01.fhir.json");
    const clinicalCount = JSON.parse(p01).entry.filter((e) => e.resource.resourceType !== "Patient").length;
    await paste(p01);
    await click(".modal .btn", "Check and import");
    await waitFor("/stored \\d+ encrypted/.test(document.querySelector('.modal')?.innerText || '')", 60000);
    const storedText = await modalText();
    await shot("2-import-stored-pending");
    check(`the P01 bundle is stored as ${clinicalCount} encrypted versions, all pending`, new RegExp(`stored ${clinicalCount} encrypted`).test(storedText) && (storedText.match(/Pending registration/g) || []).length === clinicalCount);
    const afterImport = await api("/api/records", { token: pat.token });
    const pendingNow = afterImport.body.flatMap((r) => r.versions).filter((v) => v.registration === "pending");
    check("the gateway lists the new versions as pending, without clinical fields", pendingNow.length >= clinicalCount && pendingNow.every((v) => !v.summary && v.recordedAt === null));

    // register with the wallet (FR-08): the person stops after 5 confirmations, then continues later
    // from My records without importing again; a version registered meanwhile elsewhere is not sent twice.
    const chainNonce = async () => parseInt(await rpc("eth_getTransactionCount", [PATIENT, "latest"]), 16);
    const nonce0 = await chainNonce();
    await ev("window.__wallet.rejectAfter = 5");
    await click(".modal .btn", "on chain with MetaMask");
    await waitFor("/Not registered/.test(document.querySelector('.modal')?.innerText || '') && !/Registering…/.test(document.querySelector('.modal')?.innerText || '')", 60000);
    const partText = await modalText();
    check("stopping half-way leaves the confirmed versions registered and the rest pending", (partText.match(/gateway check matches/g) || []).length === 5 && (await chainNonce()) - nonce0 === 5 && /Register \d+ on chain with MetaMask/.test(partText), `${(await chainNonce()) - nonce0} sent`);
    await click(".modal .btn", "Register later");
    const stillPending = (await api("/api/records", { token: pat.token })).body.flatMap((r) => r.versions).filter((v) => v.registration === "pending");
    const resumeLabel = `Register pending records (${stillPending.length})`;
    await waitFor(`[...document.querySelectorAll('.records-actions .btn')].some(b => b.textContent === ${JSON.stringify(resumeLabel)})`, 15000);
    check("My records offers to continue: 'Register pending records (N)' next to Import records", stillPending.length === clinicalCount - 5 && (await ev(`[...document.querySelectorAll('.records-actions .btn')].map(b => b.textContent).join("|")`)) === `${resumeLabel}|Import records`, resumeLabel);

    for (const w of [390, 768]) {
      await send("Emulation.setDeviceMetricsOverride", { width: w, height: 860, deviceScaleFactor: 1, mobile: w < 700 });
      await sleep(400);
      const fit = await ev("(()=>{const b=[...document.querySelectorAll('.records-actions .btn')].map(x=>x.getBoundingClientRect());return b.length===2&&b.every(r=>r.left>=0&&r.right<=window.innerWidth)})()");
      check(`${w}px: both record actions fit the screen, without horizontal overflow`, fit === true && (await overflow()) <= 0, `overflow ${await overflow()}px`);
      await shot(`3a-register-pending-${w}`);
    }
    await send("Emulation.clearDeviceMetricsOverride");
    await sleep(300);

    // Meanwhile one pending version is registered outside this page (another tab): it must be skipped.
    const elsewhere = stillPending[0];
    const registry = new Interface(["function registerVersion(bytes32,bytes32,bytes32)"]);
    await rpc("eth_sendTransaction", [{ from: PATIENT, to: "0x5FbDB2315678afecb367f032d93F642f64180aa3", data: registry.encodeFunctionData("registerVersion", [elsewhere.versionId, elsewhere.ciphertextDigest, elsewhere.replacesVersionId ?? "0x" + "0".repeat(64)]) }]);
    await click(".records-actions .btn", "Register pending records");
    await waitFor("/Register pending records/.test(document.querySelector('.modal h3')?.textContent || '')");
    const resumeText = await modalText();
    check("the continue dialog lists exactly the pending versions, without a new import", (resumeText.match(/Pending registration/g) || []).length === stillPending.length && !(await ev("!!document.querySelector('#import-text')")), `${(resumeText.match(/Pending registration/g) || []).length} listed`);
    const nonce1 = await chainNonce();
    await click(".modal .btn", "on chain with MetaMask");
    await waitFor(`(document.querySelector('.modal')?.innerText.match(/gateway check matches/g) || []).length === ${stillPending.length}`, 120000);
    const regText = await modalText();
    await shot("3-import-registered");
    check(`each remaining version is registered once by the wallet; the one registered elsewhere is skipped (${stillPending.length - 1} transactions)`, (await chainNonce()) - nonce1 === stillPending.length - 1, `${(await chainNonce()) - nonce1} sent`);
    check(`in total each of the ${clinicalCount} versions was registered exactly once`, (await chainNonce()) - nonce0 === clinicalCount);
    check("after each confirmation the gateway confirms owner and digest match", (regText.match(/gateway check matches/g) || []).length === stillPending.length);
    await click(".modal .btn", "Close");
    await waitFor("(() => { const b = [...document.querySelectorAll('.records-actions .btn')].map(x => x.textContent); return b.includes('Import records') && !b.some(t => /Register pending records/.test(t)); })()", 30000);
    const leftAfter = (await api("/api/records", { token: pat.token })).body.flatMap((r) => r.versions).filter((v) => v.registration !== "registered");
    const buttonsAfter = await ev("[...document.querySelectorAll('.records-actions .btn')].map(b => b.textContent).join('|')");
    check("with nothing pending the continue button is gone", buttonsAfter === "Import records", `${buttonsAfter} · gateway not registered: ${JSON.stringify(leftAfter.map((v) => [v.versionId.slice(0, 10), v.registration]))}`);

    const afterReg = await api("/api/records", { token: pat.token });
    const all = afterReg.body.flatMap((r) => r.versions);
    const newest = all.filter((v) => pendingNow.some((p) => p.versionId === v.versionId));
    check("the gateway now reports those versions registered, with summaries from verified data", newest.length === clinicalCount && newest.every((v) => v.registration === "registered" && v.summary));
    for (const v of newest.slice(0, 3)) {
      const reg = await api(`/api/records/versions/${v.versionId}/registration`, { token: pat.token });
      if (!(reg.body?.registered && reg.body.ownerMatches && reg.body.digestMatches)) { check(`registration check ${v.versionId}`, false); break; }
    }

    // the list in the page: registered versions selectable
    await waitFor("document.querySelectorAll('.record-item').length > 0", 15000);
    const listState = await ev("({items: document.querySelectorAll('.record-item').length, enabled: [...document.querySelectorAll('.version-item input')].filter(i => !i.disabled).length, regText: document.querySelector('.version-list')?.innerText || ''})");
    check("the record list shows registered versions that can be selected for sharing", listState.items > 0 && listState.enabled > 0 && /Registered on the chain/.test(listState.regText), JSON.stringify({ items: listState.items, enabled: listState.enabled }));

    // ------------------------------------------------ correction (S11, FR-15)
    const sym0 = afterReg.body.find((r) => r.versions.some((v) => newest.some((n) => n.versionId === v.versionId) && /Observation\/sym0/.test(v.source)));
    const sym0v = sym0.versions[sym0.versions.length - 1];
    const bundle = JSON.parse(p01);
    const patientEntry = bundle.entry.find((e) => e.resource.resourceType === "Patient");
    const obs = structuredClone(bundle.entry.find((e) => e.resource.id === "sym0"));
    obs.resource.valueQuantity.value = 5;
    const correction = JSON.stringify({ resourceType: "Bundle", type: "collection", entry: [patientEntry, obs] });
    const opened = await ev(`(()=>{const el=document.querySelector('.record-item[data-record-key="${sym0.recordKey}"]');if(!el)return "NOT FOUND";el.click();return "ok"})()`);
    await sleep(300);
    // The record may hold older versions from earlier runs: correct its current one.
    const corrBtn = await ev(`(()=>{const b=[...document.querySelectorAll('.version-item')].find(li=>li.querySelector('[title="${sym0v.versionId}"]'))?.querySelector('.version-action');if(!b)return "NOT FOUND";b.click();return "ok"})()`);
    check("a registered current version offers Correct", opened === "ok" && corrBtn === "ok", `${opened}/${corrBtn}`);
    await waitFor("!!document.querySelector('#import-text')");
    check("the correction dialog says existing permissions do not include the correction", /existing permissions do not include the correction/.test(await modalText()));
    await paste(correction);
    await click(".modal .btn", "Check and store correction");
    await waitFor("/stored 1 encrypted/.test(document.querySelector('.modal')?.innerText || '')", 30000);
    const corrText = await modalText();
    check("the correction is stored as one new version linked to the corrected one", /corrects/.test(corrText) && corrText.includes(sym0v.versionId.slice(0, 6)));
    await click(".modal .btn", "Register later");
    await sleep(800);
    const afterCorr = await api("/api/records", { token: pat.token });
    const rec = afterCorr.body.find((r) => r.recordKey === sym0.recordKey);
    const newV = rec?.versions.find((v) => v.replacesVersionId === sym0v.versionId);
    check("the gateway lists the correction under the same record, pending, replacing the earlier version", !!newV && newV.registration === "pending" && newV.versionId !== sym0v.versionId && newV.ciphertextDigest !== sym0v.ciphertextDigest);
    check("the earlier version keeps its registration and digest", rec?.versions.find((v) => v.versionId === sym0v.versionId)?.registration === "registered");

    await waitFor(`!!document.querySelector('.version-item [title="${newV?.versionId}"]')`, 8000);
    const pendingRow = await ev(`(()=>{const li=[...document.querySelectorAll('.version-item')].find(l=>l.querySelector('[title="${newV?.versionId}"]'));return li?{disabled:li.querySelector('input').disabled,btn:li.querySelector('.version-action')?.textContent,text:li.innerText}:null})()`);
    check("a pending version cannot be ticked for sharing and offers Register", pendingRow?.disabled === true && pendingRow.btn === "Register", JSON.stringify(pendingRow && { disabled: pendingRow.disabled, btn: pendingRow.btn }));
    await ev(`[...document.querySelectorAll('.version-item')].find(l=>l.querySelector('[title="${newV?.versionId}"]')).querySelector('.version-action').click()`);
    await waitFor("/Register with MetaMask/.test(document.querySelector('.modal')?.innerText || '')");
    await click(".modal .btn", "Register with MetaMask");
    await waitFor("/gateway confirms the chain record matches/.test(document.querySelector('.modal')?.innerText || '')", 30000);
    check("registering the correction is confirmed and matches the gateway's copy", /gateway confirms the chain record matches/.test(await modalText()));
    await click(".modal .btn", "Close");
    // The list reloads from the gateway (which decrypts every version), so wait for the new state.
    await waitFor(`[...document.querySelectorAll('.version-item')].find(l=>l.querySelector('[title="${newV?.versionId}"]'))?.querySelector('.badge')?.textContent === "Current"`, 30000);
    const lifecycle = await ev(`(()=>{const get=(id)=>[...document.querySelectorAll('.version-item')].find(l=>l.querySelector('[title="'+id+'"]'))?.querySelector('.badge')?.textContent;return {old:get(${JSON.stringify(sym0v.versionId)}),new:get(${JSON.stringify(newV?.versionId)})}})()`);
    check("the list shows the correction as Current and the earlier version as Superseded", lifecycle.new === "Current" && lifecycle.old === "Superseded", JSON.stringify(lifecycle));
    await shot("4-records-desktop");
    for (const [w, label] of [[390, "phone"], [768, "tablet"]]) {
      await send("Emulation.setDeviceMetricsOverride", { width: w, height: 860, deviceScaleFactor: 1, mobile: w < 700 });
      await sleep(400);
      check(`${label} ${w}px: My records with gateway versions has no horizontal overflow`, (await overflow()) <= 0, `overflow ${await overflow()}px`);
      await shot(`5-records-${label}`);
      await click(".records-actions .btn", "Import records");
      await waitFor("!!document.querySelector('#import-text')");
      check(`${label} ${w}px: the import dialog fits the screen`, (await ev("(()=>{const r=document.querySelector('.modal').getBoundingClientRect();return r.left>=0&&r.right<=window.innerWidth})()")) === true);
      await shot(`6-import-${label}`);
      await key("Escape");
      await sleep(200);
    }
    await send("Emulation.clearDeviceMetricsOverride");
    const correctionOnChain = await api(`/api/records/versions/${newV?.versionId}/registration`, { token: pat.token });
    check("the chain links the correction to its predecessor (gateway registration check)", correctionOnChain.body?.registered === true && correctionOnChain.body.replacesVersionId === sym0v.versionId);

    // ------------------------------------------------ unavailable is not empty (S12, FR-27)
    await send("Network.setBlockedURLs", { urls: [`${GATEWAY_URL}/api/records`] });
    await nav("Overview");
    await sleep(500);
    await nav("My records");
    await waitFor("!!document.querySelector('.state-error')", 10000);
    const down = await text(".state-error");
    check("when the gateway cannot answer, the page says unavailable, not empty", /Service unavailable/.test(down) && /not an empty/.test(down) && (await ev("!document.querySelector('.state-empty')")) === true);
    await send("Network.setBlockedURLs", { urls: [] });

    // ------------------------------------------------ account change ends the gateway session (TC-AUTH-001 step 3)
    const tokenInUse = requests.filter((r) => r.url === "/api/records" && r.auth).pop()?.auth?.slice(7);
    const stillValid = await api("/api/records", { token: tokenInUse });
    check("the page's gateway token works while signed in", stillValid.status === 200);
    await ev(`window.__wallet.permit([${JSON.stringify(CLINICIAN)}])`);
    await waitFor("location.pathname === '/login'", 10000);
    await sleep(800);
    const loggedOut = requests.some((r) => r.url === "/api/auth/logout" && r.method === "POST");
    const after = await api("/api/records", { token: tokenInUse });
    check("changing the MetaMask account logs out on the gateway", loggedOut && (await ev("location.pathname")) === "/login");
    check("the old token no longer works on the gateway (401)", after.status === 401, `status ${after.status}`);

    // ------------------------------------------------ clinician and researcher pages with the gateway connected
    // Their missing features are not offered by the gateway yet; the gateway itself is connected, so no
    // page may say it is "not connected" (that wording belongs to the synthetic setup only).
    const liveWording = async (role, pages) => {
      await waitFor("/Continue as/.test(document.querySelector('.login-cta')?.textContent || '') && !document.querySelector('.login-cta').disabled", 10000);
      await click(".login-cta", "Continue as");
      const signedIn = await waitFor(`location.pathname.startsWith('/${role}/')`, 15000);
      check(`the ${role} signs in through the gateway with the ${role} role`, !!signedIn, await ev("location.pathname"));
      for (const page of pages) {
        await nav(page); await sleep(400);
        await waitFor("!document.querySelector('main .skeleton')", 15000);
        const said = await ev("(document.querySelector('.page-head')?.innerText || '') + ' ' + (document.querySelector('main')?.innerText || '') + ' ' + [...document.querySelectorAll('main [title]')].map(e => e.title).join(' ')");
        const wrong = said.match(/[^.]*not connected[^.]*/i)?.[0]?.trim();
        check(`${role} '${page}' does not call the connected gateway "not connected"`, !wrong, wrong?.slice(0, 140));
      }
    };
    // An active treatment permission for the clinician, so Clinical queries shows its run step (test chain only).
    const head = await rpc("eth_getBlockByNumber", ["latest", false]);
    const grantId = "0x" + Date.now().toString(16).padStart(64, "0");
    const consent = new Interface(["function grantAccess(bytes32,address,uint8,bytes32,uint64)"]);
    await rpc("eth_sendTransaction", [{ from: PATIENT, to: "0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512",
      data: consent.encodeFunctionData("grantAccess", [grantId, CLINICIAN, 1, "0x" + "5c".repeat(32), parseInt(head.timestamp, 16) + 86400]) }]);
    await liveWording("clinician", ["Patient access", "Clinical queries", "Request access"]);
    await nav("Clinical queries");
    await waitFor("!!document.querySelector('#run-why')", 15000);
    // The query service is connected: Run is enabled and nothing is requested until it is pressed
    // (running each template is covered by tests/gateway/flows.mjs).
    const queryCalls = requests.filter((r) => r.url.startsWith("/api/queries/")).length;
    check("Clinical queries is connected to the gateway: Run is enabled, the header shows the live gateway, and nothing is queried before Run",
      !/does not offer|not connected/.test(await text("main")) && /source version and the receipt/.test(await text("#run-why")) &&
      (await ev("document.querySelector('[aria-describedby=run-why]').disabled")) === false && /Gateway · signed in/.test(await text(".ph-marks")) &&
      queryCalls === 0, await text("#run-why"));
    await ev(`window.__wallet.permit([${JSON.stringify(RESEARCHER)}])`);
    await waitFor("location.pathname === '/login'", 10000);
    await liveWording("researcher", ["Research requests", "New request"]);
  } finally {
    try { ws?.close(); } catch { /* ignore */ }
    proc.kill();
    vite.kill();
  }
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed`);
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
