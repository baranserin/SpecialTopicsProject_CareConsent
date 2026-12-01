/**
 * End-to-end checks for the patient and clinician pages against a REAL local chain.
 *
 * It drives a headless Chromium browser (Edge or Chrome) over the DevTools protocol, injects the
 * test-only wallet in ./wallet-shim.js and talks to a running Anvil node, so grants, revocations and
 * reverts are real transactions. No test framework or extra dependency is needed (Node 22+).
 *
 * Its OWN chain: by default the run starts a separate Anvil on 127.0.0.1:8546, deploys the contracts
 * there with Foundry, and stops it at the end. The chain you use by hand with MetaMask
 * (127.0.0.1:8545) is never touched, so its nonces and grants stay as they are. If an Anvil is
 * already listening on 8546 it is reused (and rolled back with evm_snapshot / evm_revert).
 *
 * Prerequisites (see frontend/README.md, "Tests"):
 *   1. Foundry (`anvil`, `forge`, `cast`) installed
 *   2. the dev server running:  npm run dev   (http://localhost:5173)
 *
 *   npm run test:e2e
 *
 * Optional environment variables:
 *   APP_URL, RPC_URL (an Anvil to reuse; 8545 is refused unless E2E_ALLOW_MANUAL_CHAIN=1),
 *   BROWSER_PATH, CAST_PATH, ANVIL_PATH, FORGE_PATH, DEBUG_PORT, E2E_SHOTS (folder for screenshots),
 *   CONSENT_MANAGER_ADDRESS
 */
import { spawn, execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const env = process.env;
const APP_URL = env.APP_URL ?? "http://localhost:5173";
const RPC_URL = env.RPC_URL ?? "http://127.0.0.1:8546";
const RPC_PORT = new URL(RPC_URL).port;
const PORT = Number(env.DEBUG_PORT ?? 9336);
const SHOTS = env.E2E_SHOTS;
const foundryBin = (name) => join(homedir(), ".foundry", "bin", process.platform === "win32" ? `${name}.exe` : name);
const CAST = env.CAST_PATH ?? foundryBin("cast");
const ANVIL = env.ANVIL_PATH ?? foundryBin("anvil");
const FORGE = env.FORGE_PATH ?? foundryBin("forge");
const CONTRACTS_DIR = fileURLToPath(new URL("../../../contracts/", import.meta.url));
// Anvil dev account #0 (public, well-known test key): deploys the contracts on the test chain only.
const DEPLOYER_KEY = "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";
// Default = ConsentManager address of the first deployment on a fresh Anvil (same default the app uses).
const CM = env.CONSENT_MANAGER_ADDRESS ?? "0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512";
// Public Anvil dev-account addresses (docs/contract-interface.md section 6). No keys are used.
const PATIENT = "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC"; // account #2
const GATEWAY = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8"; // account #1
const CLINICIAN = "0x90F79bf6EB2c4f870365E785982E1f101E93b906"; // account #3
const STRANGER = "0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc"; // account #5: not a known recipient

const BROWSER_CANDIDATES = [
  env.BROWSER_PATH,
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/microsoft-edge",
].filter(Boolean);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hex = (n) => "0x" + n.toString(16).padStart(64, "0");
const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? "PASS" : "FAIL"} - ${name}${detail ? `  [${detail}]` : ""}`);
};

async function rpc(method, params = []) {
  const res = await fetch(RPC_URL, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
  return (await res.json()).result;
}
const cast = (...args) => execFileSync(CAST, args, { encoding: "utf8" }).trim();
const castAs = (from, ...args) => cast("send", ...args, "--rpc-url", RPC_URL, "--unlocked", "--from", from);

const reachable = () => rpc("eth_chainId").then(() => true, () => false);

/** Starts a throwaway Anvil on the test port and deploys the contracts, unless one already runs there. */
async function startTestChain() {
  if (RPC_PORT === "8545" && env.E2E_ALLOW_MANUAL_CHAIN !== "1") {
    throw new Error("refusing to run on 127.0.0.1:8545, the chain MetaMask uses by hand (its nonces would no longer match). Use the default test chain, or set E2E_ALLOW_MANUAL_CHAIN=1");
  }
  if (await reachable()) return null; // reuse it; the run rolls its own changes back
  if (env.RPC_URL) throw new Error(`no Anvil at ${RPC_URL}`);
  if (!existsSync(ANVIL) || !existsSync(FORGE)) throw new Error(`anvil/forge not found (${ANVIL}, ${FORGE}): install Foundry or set ANVIL_PATH / FORGE_PATH`);
  const node = spawn(ANVIL, ["--port", RPC_PORT, "--silent"], { stdio: "ignore" });
  for (let i = 0; i < 40 && !(await reachable()); i++) await sleep(250);
  if (!(await reachable())) { node.kill(); throw new Error(`the test Anvil did not start on port ${RPC_PORT}`); }
  execFileSync(FORGE, ["script", "script/DeployCareConsent.s.sol:DeployCareConsent", "--rpc-url", RPC_URL, "--private-key", DEPLOYER_KEY, "--broadcast"], { cwd: CONTRACTS_DIR, stdio: "ignore" });
  console.log(`  started a separate test chain on ${RPC_URL} and deployed the contracts`);
  return node;
}

async function preflight() {
  const problems = [];
  try {
    if (parseInt(await rpc("eth_chainId"), 16) !== 31337) problems.push(`${RPC_URL} is not a chain with id 31337`);
    else if ((await rpc("eth_getCode", [CM, "latest"])) === "0x") problems.push(`no contract at ${CM}: deploy with contracts/script/DeployCareConsent.s.sol on a fresh Anvil`);
  } catch {
    problems.push(`Anvil is not reachable at ${RPC_URL}: start it with 'anvil'`);
  }
  try { await fetch(APP_URL); } catch { problems.push(`the app is not reachable at ${APP_URL}: start it with 'npm run dev'`); }
  if (!existsSync(CAST)) problems.push(`cast not found at ${CAST}: install Foundry or set CAST_PATH`);
  const browser = BROWSER_CANDIDATES.find((p) => existsSync(p));
  if (!browser) problems.push("no Edge/Chrome found: set BROWSER_PATH");
  if (typeof WebSocket === "undefined") problems.push("Node 22 or newer is required (global WebSocket)");
  return { problems, browser };
}

async function main() {
  let testChain = null;
  try {
    testChain = await startTestChain();
  } catch (e) {
    console.error(`Cannot run the end-to-end checks:\n - ${e.message}`);
    process.exit(2);
  }
  const { problems, browser } = await preflight();
  if (problems.length) {
    testChain?.kill();
    console.error("Cannot run the end-to-end checks:\n - " + problems.join("\n - "));
    process.exit(2);
  }
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  // The test wallet talks to the test chain, never to the manual one.
  const shim = `window.__SHIM_RPC = ${JSON.stringify(RPC_URL)};\n` + readFileSync(fileURLToPath(new URL("./wallet-shim.js", import.meta.url)), "utf8");
  const profile = mkdtempSync(join(tmpdir(), "careconsent-e2e-"));
  const snapshot = await rpc("evm_snapshot");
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
    let id = 0; const pending = new Map();
    ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };
    const send = (method, params = {}) => new Promise((resolve, reject) => {
      const i = ++id; const to = setTimeout(() => reject(new Error(`timeout ${method}`)), 20000);
      pending.set(i, (d) => { clearTimeout(to); resolve(d); });
      ws.send(JSON.stringify({ id: i, method, params }));
    });
    const ev = async (expression) => {
      const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
      return r.result?.exceptionDetails ? `EXC:${r.result.exceptionDetails.text}` : r.result?.result?.value;
    };
    const shot = async (name) => {
      if (!SHOTS) return;
      const r = await send("Page.captureScreenshot", { format: "png" });
      writeFileSync(join(SHOTS, `${name}.png`), Buffer.from(r.result.data, "base64"));
    };
    const waitFor = async (expr, ms = 8000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const v = await ev(expr); if (v && !String(v).startsWith("EXC")) return v; await sleep(150); } return false; };
    const click = (sel, text) => ev(`(()=>{const els=[...document.querySelectorAll(${JSON.stringify(sel)})];const el=${text ? `els.find(e=>e.textContent.includes(${JSON.stringify(text)}))` : "els[0]"};if(!el)return "NOT FOUND";el.click();return "ok"})()`);
    const nav = (label) => ev(`(()=>{const a=[...document.querySelectorAll(".sidebar .nav-link")].find(e=>e.textContent.includes(${JSON.stringify(label)}));if(!a)return "NOT FOUND";a.click();return "ok"})()`);
    const stat = (label) => ev(`(()=>{const c=[...document.querySelectorAll(".stat-card")].find(x=>x.getAttribute("aria-label")===${JSON.stringify(label)});return c?parseInt(c.querySelector(".stat-value").textContent,10):-1})()`);
    const text = (sel) => ev(`document.querySelector(${JSON.stringify(sel)})?.innerText ?? ""`);
    // Enter needs a real keyDown with text so the browser fires the click; other keys use rawKeyDown.
    const key = async (k, code, vk, txt) => {
      await send("Input.dispatchKeyEvent", txt ? { type: "keyDown", key: k, code, windowsVirtualKeyCode: vk, text: txt } : { type: "rawKeyDown", key: k, code, windowsVirtualKeyCode: vk });
      await send("Input.dispatchKeyEvent", { type: "keyUp", key: k, code, windowsVirtualKeyCode: vk });
    };
    const keydownListenersOnDocument = async () => {
      const doc = await send("Runtime.evaluate", { expression: "document" });
      const l = await send("DOMDebugger.getEventListeners", { objectId: doc.result.result.objectId });
      return (l.result?.listeners ?? []).filter((x) => x.type === "keydown").length;
    };
    const blockNow = async () => parseInt(String(await text(".netstatus-label")).match(/block (\d+)/)?.[1] ?? "-1", 10);
    const guide = () => text(".how-now strong");
    const go = async (url) => { await send("Page.navigate", { url }); await sleep(1800); };
    const count = async (n) => parseInt(await ev(`document.querySelector("#grp-${n} .count")?.textContent ?? (document.querySelector(".group") ? "-1" : "0")`), 10);
    const signIn = async () => {
      await waitFor("!!document.querySelector('.login-cta')");
      await click(".login-cta", "Connect MetaMask");
      await waitFor("!!document.querySelector('.login-account')");
      await click(".login-cta", "Sign in");
      return waitFor("!!document.querySelector('.sidebar')", 10000);
    };
    const pickTwo = async () => {
      await ev("document.querySelectorAll('.record-item')[0].click()"); await sleep(150);
      await click(".version-item input");
      await ev("document.querySelectorAll('.record-item')[1].click()"); await sleep(200);
      await click(".version-item input"); await sleep(200);
    };
    const openDialogToReview = async () => {
      await click(".sharebar .btn", "Share selected records");
      await waitFor("!!document.querySelector('.modal')");
      await click(".wizard-actions .btn", "Continue"); await click(".wizard-actions .btn", "Continue"); await sleep(250);
    };
    const confirmShare = async () => {
      await click(".wizard-actions .btn", "Confirm in MetaMask");
      return waitFor("/Permission created/.test(document.querySelector('.modal')?.innerText||'')", 30000);
    };

    await send("Page.enable");
    await send("DOMDebugger.enable").catch(() => undefined);
    await send("Page.addScriptToEvaluateOnNewDocument", { source: shim });
    await go(APP_URL);

    // ---------------------------------------------------------------- sign-in and chrome
    check("signs in as the patient on Anvil (sidebar visible)", await signIn());
    await sleep(1200); await shot("01-home");
    const chipHeight = await ev("document.querySelector('.netstatus-chip')?.getBoundingClientRect().height");
    check("network status is a compact chip in the topbar (<= 40px)", chipHeight && chipHeight <= 40, `height ${chipHeight}`);
    check("network chip shows the chain and block number", /Anvil \(local\) · block \d+/.test(await text(".netstatus-label")), await text(".netstatus-label"));
    check("after sign-in the patient lands on the Overview", (await ev("document.querySelector('.sidebar .nav-link[aria-current=page]')?.textContent.trim()")) === "Overview" && /Overview/.test(await text("h1")));
    await waitFor("document.querySelectorAll('.stat-card .skeleton').length === 0");
    check("Overview has four summary cards, each labelled as chain data", (await ev("document.querySelectorAll('.stat-card .source-chain').length")) === 4);
    const ovActive0 = await stat("Active permissions"), ovReleases0 = await stat("Releases recorded"), ovPeople0 = await stat("People with access");
    check("Overview keeps permissions and people as separate numbers (people never exceed permissions)", ovActive0 >= 0 && ovPeople0 >= 0 && ovPeople0 <= ovActive0, `permissions ${ovActive0}, people ${ovPeople0}`);
    check("Overview has a compact welcome strip", (await ev("document.querySelector('.welcome')?.getBoundingClientRect().height")) <= 90 && /Welcome back/.test(await text(".welcome")));
    check("Overview separates synthetic records from versions registered on the chain", /not registered on the chain/.test(await text(".ov-records")) && (await ev("!!document.querySelector('.ov-records .source-demo') && !!document.querySelector('.ov-records .onchain-note .source-chain')")) === true);
    const block0 = await blockNow();

    await nav("Shared with others"); await waitFor("!!document.querySelector('.group, .state-empty')");
    const base = { active: await count(1), expired: await count(2), revoked: await count(3) };
    console.log(`  baseline grants active/expired/revoked: ${JSON.stringify(base)}`);
    check("Overview active count equals the Shared with others page", ovActive0 === base.active, `overview ${ovActive0}, grants page ${base.active}`);
    await nav("My records"); await sleep(500);

    // ---------------------------------------------------------------- selection and step guide
    await pickTwo();
    check("selection bar says 2 record versions selected", /2 record versions selected/.test(await text(".sharebar")));
    check("guide is on step 2 after selecting", (await guide()) === "Choose who and how long", await guide());
    check("share button reads 'Share selected records'", (await text(".sharebar-actions .btn:not(.btn-outline)")).trim() === "Share selected records");
    await click(".sharebar .btn", "Share selected records"); await waitFor("!!document.querySelector('.modal')");
    check("exactly one document keydown listener while the dialog is open (no duplicate Escape handler)", (await keydownListenersOnDocument()) === 1, `listeners ${await keydownListenersOnDocument()}`);
    check("guide stays on step 2 while choosing recipient and duration", (await guide()) === "Choose who and how long", await guide());
    await click(".wizard-actions .btn", "Continue"); await click(".wizard-actions .btn", "Continue"); await sleep(300);
    check("guide moves to step 3 on the review step", (await guide()) === "Confirm with your wallet", await guide());
    const dialogText = await text(".modal");
    check("review shows recipient, purpose, versions and expiry", /Recipient/.test(dialogText) && /Purpose/.test(dialogText) && /Treatment/.test(dialogText) && /Record versions \(2\)/.test(dialogText) && /Access ends/.test(dialogText));
    check("technical details are collapsed", (await ev("document.querySelector('.modal details.tech')?.open === false")) === true);
    await shot("02-review");

    // ---------------------------------------------------------------- rejection and errors
    await ev("window.__wallet.reject = true");
    await click(".wizard-actions .btn", "Confirm in MetaMask");
    await waitFor("/declined/.test(document.querySelector('.modal')?.innerText||'')");
    check("rejected signature says it was declined and nothing changed", /declined[\s\S]*Nothing was changed/.test(await text(".modal")));
    check("rejection keeps the dialog and the selection", (await ev("!!document.querySelector('.modal') && !!document.querySelector('.sharebar')")) === true);
    check("button offers 'Try again'", /Try again/.test(await text(".wizard-actions")));
    await shot("03-rejected");
    await ev("window.__wallet.reject = false; window.__wallet.failSend = true");
    await click(".wizard-actions .btn", "Try again");
    await waitFor("/could not be sent/.test(document.querySelector('.modal')?.innerText||'')");
    check("generic send failure says the transaction could not be sent", /could not be sent/.test(await text(".modal")));
    await ev("window.__wallet.failSend = false");

    // ---------------------------------------------------------------- nonce gap (chain rolled back under MetaMask)
    const gapPool0 = await rpc("txpool_status");
    await ev("window.__wallet.nonceOffset = 7");
    await click(".wizard-actions .btn", "Try again");
    const gapShown = await waitFor("/numbered this transaction/.test(document.querySelector('.modal')?.innerText||'')", 15000);
    const gapText = await text(".modal");
    check("a nonce gap ends the wait with a clear message instead of waiting forever", gapShown && /chain expects number \d+/.test(gapText) && /Nothing was changed/.test(gapText) && /Clear activity tab data/.test(gapText), gapText.match(/MetaMask numbered[^.]*\./)?.[0] ?? "no message");
    check("after a nonce gap the dialog is not stuck: it offers 'Try again' and shows no success", /Try again/.test(await text(".wizard-actions")) && !/Permission created/.test(gapText));
    check("the gapped transaction really was queued on the node (not mined)", parseInt((await rpc("txpool_status")).queued, 16) === parseInt(gapPool0.queued, 16) + 1);
    await shot("03b-nonce-gap");
    await ev("window.__wallet.nonceOffset = 0");
    await rpc("anvil_dropAllTransactions");

    // ---------------------------------------------------------------- success, refresh, clearing
    check("grant is confirmed on chain ('Permission created')", await (async () => { await click(".wizard-actions .btn", "Try again"); return waitFor("/Permission created/.test(document.querySelector('.modal')?.innerText||'')", 30000); })());
    await sleep(1500);
    const block1 = await blockNow();
    check("block number in the network bar refreshed after the transaction", block1 > block0, `block ${block0} -> ${block1}`);
    check("guide shows all three steps done after success", (await ev("document.querySelectorAll('.how-step.how-done').length")) === 3);
    check("selection is still shown until Done", (await ev("!!document.querySelector('.sharebar')")) === true);
    await shot("04-success");
    await click(".wizard-actions .btn", "Done"); await sleep(400);
    check("selection is cleared after Done", (await ev("!document.querySelector('.sharebar')")) === true);
    check("guide is back on step 1", (await guide()) === "Pick what to share", await guide());

    // ---------------------------------------------------------------- active grant and activity
    await nav("Shared with others"); await waitFor("!!document.querySelector('.group')");
    check("Active group gained the new grant", (await count(1)) === base.active + 1, `active ${base.active} -> ${await count(1)}`);
    check("Shared with others shows the known recipient by name", /Dr\. Clinician/.test(await text(".item-grant-active")));
    const peopleDom = await ev("new Set([...document.querySelectorAll('.item-grant-active .recipient')].map(e => e.title.split(' · ').pop().toLowerCase())).size");
    await nav("Overview"); await waitFor("document.querySelectorAll('.stat-card .skeleton').length === 0");
    check("Overview shows the new grant without a reload", (await stat("Active permissions")) === ovActive0 + 1, `overview ${ovActive0} -> ${await stat("Active permissions")}`);
    check("People with access equals the distinct recipients of active permissions", (await stat("People with access")) === peopleDom, `overview ${await stat("People with access")}, permissions page ${peopleDom}`);
    await nav("Shared with others"); await waitFor("!!document.querySelector('.group')");
    const activeText = await text(".item-grant-active");
    check("active grant lists purpose, items and expiry", /Treatment/.test(activeText) && /version/.test(activeText) && /Expires/.test(activeText));
    await shot("05-active");
    const [grantId, scope] = JSON.parse(await ev("JSON.stringify([...document.querySelectorAll('.item-grant-active details.tech dd.mono')].map(e=>e.getAttribute('title')))"));

    castAs(GATEWAY, CM, "recordRelease(bytes32,bytes32,address,uint8,bytes32,bytes32)", hex(0xabc01), grantId, CLINICIAN, "1", scope, hex(0xdef01));
    await nav("Activity"); await waitFor("!!document.querySelector('.item-list')"); await sleep(800);
    const realRow = await ev("[...document.querySelectorAll('.item')].find(i=>!i.innerText.includes('Demo data'))?.innerText ?? ''");
    await nav("Overview"); await waitFor("document.querySelectorAll('.stat-card .skeleton').length === 0"); await sleep(400);
    check("Overview counts the real gateway release", (await stat("Releases recorded")) === ovReleases0 + 1, `releases ${ovReleases0} -> ${await stat("Releases recorded")}`);
    check("Overview recent activity shows it as not verified, never verified", /Not verified/.test(await text(".ov-activity")) && !/\bVerified\b/.test((await text(".ov-activity")).replace(/Not verified/g, "")));
    await nav("Activity"); await waitFor("!!document.querySelector('.item-list')"); await sleep(400);
    check("activity shows the real on-chain release without a Demo badge", /Released to/.test(realRow), realRow.split("\n")[0]);
    check("a real release without receipt details is 'Not verified', never 'Verified'", /Not verified/.test(realRow) && !/\bVerified\b/.test(realRow.replace("Not verified", "")));
    check("activity wording does not claim the recipient read the data", /does not mean the person opened/.test(await text(".panel-head")));
    await shot("06-activity");

    // ---------------------------------------------------------------- revoke: revert, refresh, states
    await nav("Shared with others"); await waitFor("!!document.querySelector('.item-grant-active')");
    await click(".item-grant-active .btn", "Stop sharing"); await waitFor("!!document.querySelector('.modal')");
    check("revoke dialog states the future-only effect and that copies are not recalled", /refuses every new request/.test(await text(".modal")) && /not recalled/.test(await text(".modal")));
    castAs(PATIENT, CM, "revokeGrant(bytes32)", grantId); // revoke behind the page's back, so the UI's own attempt reverts
    await click(".modal .btn-danger", "Stop sharing in MetaMask");
    await waitFor("/already been revoked/.test(document.querySelector('.modal')?.innerText||'')");
    check("contract revert is decoded ('already been revoked', Nothing was changed)", /already been revoked[\s\S]*Nothing was changed/.test(await text(".modal")));
    await shot("07-revert");
    await click(".modal .btn-outline", "Keep sharing"); await click(".panel-head .btn", "Refresh"); await sleep(1500);
    check("revoked grant moved from Active to Revoked", (await count(3)) === base.revoked + 1 && (await count(1)) === base.active, `active ${await count(1)}, revoked ${await count(3)}`);
    check("revoked grant shows 'Revoked on'", /Revoked on/.test(await text(".item-grant-revoked")));
    await shot("08-revoked");

    // A slow confirmation: the node stops mining, the page says it is taking long, then it confirms.
    await nav("My records"); await sleep(600); await pickTwo(); await openDialogToReview();
    await rpc("evm_setAutomine", [false]);
    await click(".wizard-actions .btn", "Confirm in MetaMask");
    const slowShown = await waitFor("/taking longer than usual/.test(document.querySelector('.modal')?.innerText||'')", 25000);
    check("a slow confirmation says it is taking longer and shows nothing as changed", slowShown && !/Permission created/.test(await text(".modal")));
    check("a valid slow transaction is not reported as a nonce gap", !/numbered this transaction/.test(await text(".modal")));
    await shot("08b-slow");
    await rpc("evm_setAutomine", [true]); await rpc("evm_mine");
    check("the slow transaction is confirmed once the node mines it", await waitFor("/Permission created/.test(document.querySelector('.modal')?.innerText||'')", 20000));
    await click(".wizard-actions .btn", "Done");
    await nav("Shared with others"); await waitFor("!!document.querySelector('.item-grant-active')");
    await ev("window.__wallet.reject = true");
    await click(".item-grant-active .btn", "Stop sharing"); await waitFor("!!document.querySelector('.modal')");
    await click(".modal .btn-danger", "Stop sharing in MetaMask");
    await waitFor("/declined/.test(document.querySelector('.modal')?.innerText||'')");
    check("a rejected revoke says nothing was changed", /Nothing was changed/.test(await text(".modal")));
    await ev("window.__wallet.reject = false");
    await click(".modal .btn-outline", "Keep sharing");

    castAs(PATIENT, CM, "grantAccess(bytes32,address,uint8,bytes32,uint64)", hex(0x5eed02), STRANGER, "1", hex(0x5c0be1), String(Math.floor(Date.now() / 1000) + 3600));
    await rpc("evm_increaseTime", [40 * 24 * 3600]); await rpc("evm_mine");
    await click(".panel-head .btn", "Refresh"); await sleep(1500);
    check("Expired group gained grants after the end date passed", (await count(2)) > base.expired, `expired ${base.expired} -> ${await count(2)}`);
    check("an expired grant has no stop-sharing button", (await ev("!document.querySelector('.item-grant-expired .btn')")) === true);
    check("an unknown wallet is labelled as unknown, never given a name", (await ev("[...document.querySelectorAll('.item-grant-expired')].some(e => /Unknown wallet/.test(e.innerText))")) === true);
    await shot("09-expired");

    // ---------------------------------------------------------------- page refresh
    await go(APP_URL); await sleep(800);
    const afterReload = await ev("({badge: !!document.querySelector('.login-account'), shell: !!document.querySelector('.sidebar'), signin: location.pathname === '/login'})");
    check("after a reload the wallet is restored but sign-in is required again", afterReload.badge && !afterReload.shell && afterReload.signin, JSON.stringify(afterReload));
    await signIn(); await sleep(800);
    check("after signing in again the selection is empty and the page is the Overview", (await ev("!document.querySelector('.sharebar')")) === true && (await ev("document.querySelector('.sidebar .nav-link[aria-current=page]')?.textContent.trim()")) === "Overview");
    await nav("Shared with others"); await waitFor("!!document.querySelector('.group')");
    check("the item list of a grant survives a reload (browser copy matches the chain)", /version/.test(await text(".item-grant-revoked")));

    // ---------------------------------------------------------------- sign-in page and demo isolation
    await ev("document.querySelector('.account-btn').click()"); await sleep(200);
    await ev("[...document.querySelectorAll('.account-pop .menu-item')].find(b=>b.textContent.includes('Sign out')).click()"); await sleep(600);
    check("signing out returns to the sign-in page", (await ev("location.pathname")) === "/login");
    check("the sign-in page offers the demo as an option, not by default", (await ev("!!document.querySelector('.login-demo-btn')")) === true && (await ev("location.pathname")) === "/login");
    check("the demo button is visible without scrolling, right under the primary action", (await ev("(()=>{const d=document.querySelector('.login-demo-btn').getBoundingClientRect();const c=document.querySelector('.login-cta').getBoundingClientRect();return d.top>=c.bottom && d.bottom<=window.innerHeight})()")) === true);
    await go(APP_URL + "/demo/patient/records"); await sleep(1000);
    check("the demo shows its ribbon and synthetic records", /demo/i.test(await text(".demo-ribbon")) && (await ev("document.querySelectorAll('.record-item').length")) > 0);
    await nav("Overview"); await sleep(700);
    check("the demo Overview has a welcome note and only demo-labelled cards", /demo/i.test(await text(".welcome")) && (await ev("document.querySelectorAll('.stat-card .source-demo').length")) === 4 && (await ev("document.querySelectorAll('.stat-card .source-chain').length")) === 0);
    check("the demo notice is a labelled landmark", (await ev("document.querySelector('section.demo-ribbon[aria-label]') !== null")) === true);
    await nav("My records"); await sleep(600);
    const walletCalls = await ev("window.__wallet.log.length");
    const chainCalls = await ev(`performance.getEntriesByType('resource').filter(e=>e.name.includes(':${RPC_PORT}')).length`);
    check("the demo makes no wallet request and no chain call", walletCalls === 0 && chainCalls === 0, `wallet calls ${walletCalls}, chain calls ${chainCalls}`);
    await pickTwo(); await openDialogToReview();
    check("in the demo the sharing dialog cannot send (explains why)", /demo/i.test(await text(".modal")) && (await ev("[...document.querySelectorAll('.wizard-actions .btn')].find(b=>b.textContent.includes('Confirm')).disabled")) === true);
    await key("Escape", "Escape", 27); await sleep(250);
    await nav("Shared with others"); await sleep(500);
    check("the demo cannot read permissions (they come from the chain)", /Sign in to see what you shared/.test(await text(".state")));
    check("the demo still made no wallet request after using it", (await ev("window.__wallet.log.length")) === 0);
    await go(APP_URL + "/patient/records");
    check("the demo role grants no access to the live workspace", (await ev("location.pathname")) === "/login");
    await signIn(); await sleep(600);

    // ---------------------------------------------------------------- keyboard
    await nav("My records"); await sleep(500);
    await ev("document.getElementById('record-search').focus()");
    await send("Input.insertText", { text: "diab" }); await sleep(250);
    check("typing in the search box filters the list", /1 of 6 records shown/.test(await text(".toolbar + p")), await text(".toolbar + p"));
    check("a clear-search control is visible while a query exists", (await ev("!!document.querySelector('.search-clear')")) === true);
    await key("Escape", "Escape", 27); await sleep(250);
    check("Escape clears the search", (await ev("document.getElementById('record-search').value")) === "");
    await pickTwo();
    await ev("[...document.querySelectorAll('.sharebar .btn')].find(b=>b.textContent.includes('Share selected records')).focus()");
    await key("Enter", "Enter", 13, "\r");
    check("Enter on the focused button opens the dialog", await waitFor("!!document.querySelector('.modal')"));
    let inside = true; const trail = [];
    for (let i = 0; i < 14; i++) {
      await key("Tab", "Tab", 9);
      const where = await ev("(()=>{const a=document.activeElement;return (document.querySelector('.modal').contains(a)?'in:':'OUT:')+(a.getAttribute('aria-label')||a.textContent||a.tagName).trim().slice(0,16)})()");
      trail.push(where); if (!String(where).startsWith("in:")) inside = false;
    }
    check("Tab stays inside the dialog (focus trap)", inside, trail.slice(0, 5).join(" > "));
    await key("Escape", "Escape", 27); await sleep(300);
    check("one Escape closes the dialog and returns focus to the opener", (await ev("!document.querySelector('.modal') && /Share selected/.test(document.activeElement.textContent||'')")) === true);
    check("no keydown listener is left on the document after closing", (await keydownListenersOnDocument()) === 0, `listeners ${await keydownListenersOnDocument()}`);
    await ev("[...document.querySelectorAll('.sharebar .btn')].find(b=>b.textContent.includes('Clear')).click()");

    // ---------------------------------------------------------------- layouts: mobile, tablet, 200% zoom
    const layouts = [
      { name: "mobile 390px", width: 390, height: 844, dpr: 1, mobile: true },
      { name: "tablet portrait 768px", width: 768, height: 1024, dpr: 1 },
      { name: "tablet 820px", width: 820, height: 1180, dpr: 1 },
      { name: "tablet landscape 1024px", width: 1024, height: 768, dpr: 1 },
      { name: "200% zoom on a 1280px window (640 CSS px)", width: 640, height: 450, dpr: 2 },
      { name: "200% zoom on a 1024px window (512 CSS px)", width: 512, height: 400, dpr: 2 },
    ];
    for (const L of layouts) {
      await send("Emulation.setDeviceMetricsOverride", { width: L.width, height: L.height, deviceScaleFactor: L.dpr, mobile: !!L.mobile });
      await sleep(500);
      if (L.mobile) {
        await ev("window.scrollTo(0,0)"); await sleep(200);
        check("mobile: the navigation drawer is closed by default", (await ev("document.querySelector('.sidebar').getBoundingClientRect().right <= 1")) === true);
        await ev("document.querySelector('.menu-btn').click()"); await sleep(350);
        check("mobile: the menu button opens the drawer", (await ev("document.querySelector('.sidebar').classList.contains('is-open') && document.querySelector('.sidebar').getBoundingClientRect().left >= -1")) === true);
        let drawerInside = true;
        for (let i = 0; i < 9; i++) { await key("Tab", "Tab", 9); if ((await ev("document.querySelector('.sidebar').contains(document.activeElement)")) !== true) drawerInside = false; }
        check("mobile: Tab stays inside the open drawer", drawerInside);
        await key("Escape", "Escape", 27); await sleep(350);
        check("mobile: Escape closes the drawer and returns focus to the menu button", (await ev("!document.querySelector('.sidebar').classList.contains('is-open') && document.activeElement === document.querySelector('.menu-btn')")) === true);
        await ev("document.querySelector('.menu-btn').click()"); await sleep(300);
        await nav("Requests"); await sleep(500);
        check("mobile: choosing a page closes the drawer and shows that page", (await ev("!document.querySelector('.sidebar').classList.contains('is-open') && /Requests/.test(document.querySelector('h1')?.textContent||'')")) === true);
        await nav("Overview"); await waitFor("document.querySelectorAll('.stat-card .skeleton').length === 0"); await sleep(500);
        check("mobile: the account button has an accessible name although its text is hidden", /^Account menu, \w+/.test(await ev("document.querySelector('.account-btn').getAttribute('aria-label') || ''")));
        check("mobile: the topbar has no breadcrumb that could be clipped", (await ev("getComputedStyle(document.querySelector('.crumbs')).display")) === "none");
        check("mobile: the Overview activity table stacks into labelled rows", (await ev("getComputedStyle(document.querySelector('.table-stack td')).display")) === "flex");
      }
      for (const v of ["Overview", "My records", "Requests", "Shared with others", "Activity"]) {
        await nav(v); await sleep(700);
        const over = await ev("document.documentElement.scrollWidth - document.documentElement.clientWidth");
        check(`${L.name}: no horizontal overflow on '${v}'`, over <= 1, `overflow ${over}px`);
      }
      await nav("My records"); await sleep(500); await pickTwo();
      await ev("window.scrollTo(0, document.body.scrollHeight)"); await sleep(250);
      const covered = await ev("(()=>{const bar=document.querySelector('.sharebar').getBoundingClientRect();const last=document.querySelector('.demo-tools').getBoundingClientRect();return last.bottom - bar.top})()");
      check(`${L.name}: the selection bar does not cover the end of the page`, covered <= 1, `overlap ${Math.round(covered)}px`);
      await click(".sharebar .btn", "Share selected records"); await waitFor("!!document.querySelector('.modal')"); await sleep(300);
      const fit = await ev("(()=>{const r=document.querySelector('.modal').getBoundingClientRect();const c=document.querySelector('.modal-close').getBoundingClientRect();return {over:document.documentElement.scrollWidth-document.documentElement.clientWidth, inX:r.left>=-1&&r.right<=window.innerWidth+1, closeVisible:c.top>=0&&c.right<=window.innerWidth+1}})()");
      check(`${L.name}: the sharing dialog fits and its close button is reachable`, fit.over <= 1 && fit.inX && fit.closeVisible, JSON.stringify(fit));
      await shot(`10-${L.width}x${L.height}@${L.dpr}-dialog`);
      await key("Escape", "Escape", 27); await sleep(250);
      await ev("[...document.querySelectorAll('.sharebar .btn')].find(b=>b.textContent.includes('Clear')).click()");
    }
    await send("Emulation.clearDeviceMetricsOverride");

    // ---------------------------------------------------------------- accessibility basics (patient)
    // A light structural audit (no axe-core dependency): one h1, named controls, labelled fields,
    // images with alt text, aria-current on the open page, no duplicate ids, a skip link.
    const a11y = async () => JSON.parse(await ev(`(()=>{const p=[];const vis=e=>e.getClientRects().length>0;
      const h1=document.querySelectorAll("main h1").length; if(h1!==1)p.push("h1 count "+h1);
      for(const el of document.querySelectorAll("button, a[href], [role=button]")){ if(!vis(el))continue;
        const name=(el.getAttribute("aria-label")||el.textContent||el.getAttribute("title")||"").trim(); if(!name)p.push("unnamed "+el.tagName+"."+el.className);}
      for(const el of document.querySelectorAll("input:not([type=hidden]), select, textarea")){ if(!vis(el))continue;
        const ok=el.getAttribute("aria-label")||el.getAttribute("aria-labelledby")||el.closest("label")||(el.id&&document.querySelector('label[for="'+el.id+'"]')); if(!ok)p.push("unlabelled "+el.tagName+"#"+el.id);}
      for(const img of document.querySelectorAll("img")) if(!img.hasAttribute("alt"))p.push("img without alt");
      if(!document.querySelector(".sidebar .nav-link[aria-current=page]"))p.push("no aria-current");
      const ids=[...document.querySelectorAll("[id]")].map(e=>e.id); const dup=ids.filter((x,i)=>ids.indexOf(x)!==i); if(dup.length)p.push("duplicate ids "+dup.join(","));
      if(!document.querySelector("a.skip-link[href='#main']"))p.push("no skip link");
      return JSON.stringify(p);})()`));
    for (const v of ["Overview", "My records", "Requests", "Shared with others", "Activity"]) {
      await nav(v); await sleep(700);
      const problems = await a11y();
      check(`a11y: '${v}' has one h1, named controls, labelled fields and the current page marked`, problems.length === 0, problems.slice(0, 3).join("; "));
    }

    // ---------------------------------------------------------------- clinician workspace (chain only)
    await ev("document.querySelector('.account-btn').click()"); await sleep(200);
    await ev("[...document.querySelectorAll('.account-pop .menu-item')].find(b=>b.textContent.includes('Sign out')).click()"); await sleep(500);
    await ev(`sessionStorage.setItem("shim-account", ${JSON.stringify(CLINICIAN)})`);
    await go(APP_URL + "/clinician/queries");
    check("a clinician link before sign-in leads to the sign-in page", (await ev("location.pathname")) === "/login");
    check("clinician signs in", await signIn());
    await sleep(800);
    check("after sign-in the clinician returns to the page they asked for", (await ev("location.pathname")) === "/clinician/queries");
    check("the sidebar is the clinician workspace with its own pages", /Clinician workspace/.test(await text(".workspace-label")) &&
      (await ev("[...document.querySelectorAll('.sidebar .nav-link')].map(a=>a.textContent.trim()).join('|')")) === "Patient access|Clinical queries|Request access");
    // In-app navigation (no reload, the session stays) to a patient page and to the patient demo.
    const pushPath = (path) => ev(`history.pushState({}, "", ${JSON.stringify(path)}); dispatchEvent(new PopStateEvent("popstate"));`);
    await pushPath("/patient/records"); await sleep(600);
    check("a signed-in clinician opening a patient page is sent to the clinician workspace", (await ev("location.pathname")) === "/clinician/access", await ev("location.pathname"));
    check("the patient records were never rendered for the clinician", (await ev("!document.querySelector('.record-item')")) === true);
    await waitFor("!!document.querySelector('.perm-table, .state-empty')", 10000);
    await waitFor("document.querySelectorAll('.stat-card .skeleton').length === 0");

    const filterCount = (label) => ev(`parseInt([...document.querySelectorAll('.filters button')].find(b=>b.textContent.startsWith(${JSON.stringify(label)}))?.querySelector('.count').textContent ?? '-1', 10)`);
    const cBase = { active: await stat("Active permissions"), expired: await stat("Expired"), revoked: await stat("Revoked") };
    console.log(`  clinician baseline active/expired/revoked: ${JSON.stringify(cBase)}`);
    check("clinician summary cards are all labelled as chain data", (await ev("document.querySelectorAll('.stat-card .source-chain').length")) === 4);
    check("the cards and the filter counts agree", (await filterCount("Active")) === cBase.active && (await filterCount("Expired")) === cBase.expired && (await filterCount("Revoked")) === cBase.revoked);
    check("permissions that ended earlier in this run show as Expired", cBase.expired >= 1, `expired ${cBase.expired}`);

    const now = Number(cast("block", "latest", "-f", "timestamp", "--rpc-url", RPC_URL));
    castAs(PATIENT, CM, "grantAccess(bytes32,address,uint8,bytes32,uint64)", hex(0xc1a1), CLINICIAN, "1", hex(0x5c01), String(now + 30 * 86400 + 600));
    castAs(PATIENT, CM, "grantAccess(bytes32,address,uint8,bytes32,uint64)", hex(0xc1a2), CLINICIAN, "1", hex(0x5c02), String(now + 30 * 86400));
    castAs(PATIENT, CM, "revokeGrant(bytes32)", hex(0xc1a2));
    castAs(PATIENT, CM, "grantAccess(bytes32,address,uint8,bytes32,uint64)", hex(0xc1a3), STRANGER, "1", hex(0x5c03), String(now + 30 * 86400));
    castAs(GATEWAY, CM, "recordRelease(bytes32,bytes32,address,uint8,bytes32,bytes32)", hex(0xc1e1), hex(0xc1a1), CLINICIAN, "1", hex(0x5c01), hex(0xc1d1));
    await click(".page-head-actions .btn", "Refresh"); await sleep(1500);
    await waitFor("document.querySelectorAll('.stat-card .skeleton').length === 0");
    check("a new permission appears as Active and a revoked one as Revoked", (await stat("Active permissions")) === cBase.active + 1 && (await stat("Revoked")) === cBase.revoked + 1,
      `active ${await stat("Active permissions")}, revoked ${await stat("Revoked")}`);
    check("a permission given to someone else is not listed", (await ev(`!document.querySelector('[title="${hex(0xc1a3)}"]')`)) === true);
    const newRow = await ev(`(()=>{const r=document.querySelector('[title="${hex(0xc1a1)}"]')?.closest('tr');return r?{text:r.innerText,btn:!!r.querySelector('a.btn'),rel:r.querySelector('td[data-label=Releases]').textContent}:null})()`);
    check("the active row names the patient, shows chain-time expiry, its release and an Open queries link",
      !!newRow && /Patient P01/.test(newRow.text) && /Ends in 30 days/.test(newRow.text) && newRow.rel === "1" && newRow.btn, newRow ? newRow.text.replace(/\s+/g, " ").slice(0, 140) : "row missing");
    const revRow = await ev(`(()=>{const r=document.querySelector('[title="${hex(0xc1a2)}"]')?.closest('tr');return r?{text:r.innerText,btn:!!r.querySelector('a.btn, button')}:null})()`);
    check("the revoked row says when it was revoked and offers no action", !!revRow && /Revoked \d/.test(revRow.text) && /No new releases/.test(revRow.text) && !revRow.btn);
    await click(".filters button", "Expired"); await sleep(200);
    check("the Expired filter shows only expired permissions", (await ev("[...document.querySelectorAll('.perm-table tbody .badge')].every(b=>b.textContent==='Expired')")) === true &&
      (await ev("document.querySelectorAll('.perm-table tbody tr').length")) === cBase.expired);
    check("the filter state is exposed with aria-pressed", (await ev("document.querySelector('.filters button[aria-pressed=true]')?.textContent.startsWith('Expired')")) === true);
    await click(".filters button", "All"); await sleep(200);
    check("pending and refused requests are labelled as gateway data that is not connected", /not connected/.test(await text("section[aria-labelledby=req-heading]")));
    const noHealth = (t) => !/Amoxicillin|Metformin|diabetes|Sulfonamide|\bmg\b/i.test(t);
    check("the permissions page shows no health data", noHealth(await text("main")));
    let problems = await a11y();
    check("a11y: 'Patient access' passes the structural audit", problems.length === 0, problems.slice(0, 3).join("; "));
    await shot("11-clinician-access");

    await ev(`document.querySelector('[title="${hex(0xc1a1)}"]').closest('tr').querySelector('a.btn').click()`); await sleep(1200);
    await waitFor("!!document.querySelector('#grant-select')");
    check("Open queries selects that permission", (await ev("new URLSearchParams(location.search).get('grant')")) === hex(0xc1a1) && (await ev("document.querySelector('#grant-select').value")) === hex(0xc1a1));
    check("the five reviewed questions are offered, with no free query text", (await ev("document.querySelectorAll('.template input[type=radio]').length")) === 5 && (await ev("!document.querySelector('main textarea')")) === true);
    check("running a question is disabled and the page says the query service is not connected",
      (await ev("[...document.querySelectorAll('main .btn')].find(b=>b.textContent.includes('Run question')).disabled")) === true && /not connected/.test(await text(".notice-warn")));
    check("the interval comes from chain time and excludes its end", /end not included/.test(await text("section[aria-labelledby=q-run]")));
    await click(".template", "Active allergies"); await sleep(150);
    check("an allergy question has no interval", /Current status, no interval/.test(await text("section[aria-labelledby=q-run]")));
    check("the queries page shows no health data", noHealth(await text("main")));
    problems = await a11y();
    check("a11y: 'Clinical queries' passes the structural audit", problems.length === 0, problems.slice(0, 3).join("; "));
    await shot("12-clinician-queries");

    await nav("Request access"); await sleep(600);
    check("the request page shows the clinician's own address", (await text(".addr-full")).toLowerCase() === CLINICIAN.toLowerCase());
    check("sending a request is disabled until the gateway is connected", (await ev("[...document.querySelectorAll('main .btn')].find(b=>b.textContent.includes('Send request')).disabled")) === true);
    problems = await a11y();
    check("a11y: 'Request access' passes the structural audit", problems.length === 0, problems.slice(0, 3).join("; "));

    castAs(PATIENT, CM, "revokeGrant(bytes32)", hex(0xc1a1));
    await nav("Patient access"); await sleep(400); await nav("Clinical queries"); await sleep(1500);
    check("after the patient revokes, the question page denies access (no active treatment permission)", /No active treatment permission/.test(await text("main .state")), await text("main .state"));

    for (const L of layouts.filter((x) => [390, 768, 1024, 640].includes(x.width))) {
      await send("Emulation.setDeviceMetricsOverride", { width: L.width, height: L.height, deviceScaleFactor: L.dpr, mobile: !!L.mobile });
      await sleep(400);
      for (const v of ["Patient access", "Clinical queries", "Request access"]) {
        if (L.mobile) { await ev("document.querySelector('.menu-btn').click()"); await sleep(300); }
        await nav(v); await sleep(700);
        const over = await ev("document.documentElement.scrollWidth - document.documentElement.clientWidth");
        check(`${L.name}: no horizontal overflow on clinician '${v}'`, over <= 1, `overflow ${over}px`);
      }
    }
    await send("Emulation.clearDeviceMetricsOverride");
    await ev('sessionStorage.removeItem("shim-account")');
  } catch (e) {
    check("end-to-end run completed without an unexpected error", false, e.message);
  } finally {
    // Queued transactions survive evm_revert, so the pool is emptied first.
    await rpc("evm_setAutomine", [true]).catch(() => undefined);
    await rpc("anvil_dropAllTransactions").catch(() => undefined);
    await rpc("evm_revert", [snapshot]).catch(() => undefined);
    try { ws?.close(); } catch { /* ignore */ }
    proc.kill();
    testChain?.kill();
    await sleep(300);
    try { rmSync(profile, { recursive: true, force: true }); } catch { /* browser may still hold the folder; the OS temp folder is cleaned later */ }
  }

  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed`);
  process.exit(failed ? 1 : 0);
}

main();
