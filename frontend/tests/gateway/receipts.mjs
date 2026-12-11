/**
 * Receipt compatibility (IR-03) against a REAL gateway, chain and private IPFS: TC-AUD-001, TC-AUD-002
 * H01-H08 and the "Receipt compatibility" row of docs/acceptance-test-plan.md, through the API, the
 * chain and the live-mode frontend.
 *
 * What must already run (nothing here starts or stops them), all separate from the manual setup:
 *   - a test gateway (dev profile, in-memory database) on GATEWAY_URL (default http://localhost:8083) with
 *     CC_CORS_ALLOWED_ORIGINS and careconsent.auth.default-origin = APP_URL's origin, and these extra
 *     test-only bindings:  careconsent.auth.roles.[Anvil #5]=patient, careconsent.records.patient-bindings.
 *     [Anvil #5]=P02, careconsent.auth.roles.[Anvil #6]=clinician
 *   - its two private IPFS nodes
 *   - a fresh Anvil on RPC_URL (default http://127.0.0.1:8551), contracts deployed, automine on.
 * 8545 / 8080 (the manual chain and gateway) are refused.
 *
 * This script starts and stops (by its own PID) a live-mode Vite on APP_URL (default
 * http://localhost:5176), a synthetic-mode Vite for the demo on DEMO_URL (default http://localhost:5177)
 * and a headless Edge/Chrome with the test wallet. It changes the test chain:
 * it pauses mining once (held confirmation) and removes then restores the gateway's allowlisting once
 * (rejected anchor). Nothing is deleted.
 *
 *   npm run test:receipts
 */
import { spawn } from "node:child_process";
import { connect } from "node:net";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { AbiCoder, Interface, keccak256, sha256, toUtf8Bytes } from "ethers";

const env = process.env;
const APP_URL = env.APP_URL ?? "http://localhost:5176";
const APP_PORT = new URL(APP_URL).port;
/** The demo exists only in the synthetic setup, so it gets its own dev server (VITE_USE_MOCK unset). */
const DEMO_URL = env.DEMO_URL ?? "http://localhost:5177";
const ORIGIN = new URL(APP_URL).origin;
const GATEWAY_URL = (env.GATEWAY_URL ?? "http://localhost:8083").replace(/\/+$/, "");
const RPC_URL = env.RPC_URL ?? "http://127.0.0.1:8551";
const PORT = Number(env.DEBUG_PORT ?? 9338);
const SHOTS = env.RECEIPT_SHOTS;
const FRONTEND = fileURLToPath(new URL("../../", import.meta.url));
const REPO = fileURLToPath(new URL("../../../", import.meta.url));
const fixture = (p) => readFileSync(join(REPO, "semantic", "fixtures", p), "utf8");

const ADMIN = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266"; // Anvil #0, deployer and ConsentManager admin
const GATEWAY_SIGNER = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8"; // Anvil #1
const PATIENT = "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC"; // #2, P01
const CLINICIAN = "0x90F79bf6EB2c4f870365E785982E1f101E93b906"; // #3
const RESEARCHER = "0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65"; // #4
const PATIENT2 = "0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc"; // #5, P02 (test-only binding)
const CLINICIAN2 = "0x976EA74026E726554dB657fA54763abd0C3a0aa9"; // #6 (test-only role)
const REGISTRY = "0x5FbDB2315678afecb367f032d93F642f64180aa3";
const CONSENT = "0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512";

const consent = new Interface([
  "function grantAccess(bytes32,address,uint8,bytes32,uint64)",
  "function setGatewayAuthorization(address,bool)",
  "function recordRelease(bytes32,bytes32,address,uint8,bytes32,bytes32)",
  "function getRelease(bytes32) view returns (tuple(bytes32 grantId,address gateway,address grantee,uint8 purpose,bytes32 receiptCommitment,uint64 recordedAt))",
  "function getGrant(bytes32) view returns (tuple(address owner,address grantee,uint8 purpose,bytes32 scopeCommitment,uint64 grantedAt,uint64 expiresAt,bool revoked,uint64 revokedAt))",
  "function verifyReceiptCommitment(bytes32,bytes32) view returns (bool)",
  "event ReleaseRecorded(bytes32 indexed releaseId, bytes32 indexed grantId, address indexed grantee, uint8 purpose, bytes32 receiptCommitment, address gateway, uint64 recordedAt)",
]);
const registry = new Interface(["function registerVersion(bytes32,bytes32,bytes32)"]);

const BROWSER_CANDIDATES = [
  env.BROWSER_PATH,
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].filter(Boolean);

const utf8Hex = (text) => "0x" + Buffer.from(text, "utf8").toString("hex");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const lc = (s) => String(s).toLowerCase();
const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? "PASS" : "FAIL"} - ${name}${detail ? `  [${detail}]` : ""}`);
};

async function rpc(method, params = []) {
  const res = await fetch(RPC_URL, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
  const j = await res.json();
  if (j.error) throw new Error(`${method}: ${j.error.message}`);
  return j.result;
}
async function send(from, to, data) {
  const hash = await rpc("eth_sendTransaction", [{ from, to, data }]);
  const r = await rpc("eth_getTransactionReceipt", [hash]);
  if (!r || r.status !== "0x1") throw new Error(`transaction failed: ${hash}`);
  return r;
}
const call = async (fn, args) => consent.decodeFunctionResult(fn, await rpc("eth_call", [{ to: CONSENT, data: consent.encodeFunctionData(fn, args) }, "latest"]))[0];
const chainTime = async () => parseInt((await rpc("eth_getBlockByNumber", ["latest", false])).timestamp, 16);
async function releaseEvents() {
  const logs = await rpc("eth_getLogs", [{ address: CONSENT, fromBlock: "0x0", toBlock: "latest", topics: [consent.getEvent("ReleaseRecorded").topicHash] }]);
  return logs.map((l) => ({ ...consent.parseLog(l).args.toObject(), blockNumber: parseInt(l.blockNumber, 16) }));
}

async function api(path, { method = "GET", body, token, origin = ORIGIN } = {}) {
  const headers = { Origin: origin };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(GATEWAY_URL + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* not JSON */ }
  return { status: res.status, body: json, text };
}
async function apiSignIn(address) {
  const c = await api("/api/auth/challenge", { method: "POST", body: { address, chainId: 31337 } });
  if (c.status !== 200) throw new Error(`challenge for ${address}: ${c.status}`);
  const signature = await rpc("personal_sign", [utf8Hex(c.body.message), address]);
  const v = await api("/api/auth/verify", { method: "POST", body: { nonce: c.body.nonce, message: c.body.message, signature, challengeToken: c.body.challengeToken } });
  if (v.status !== 200) throw new Error(`verify for ${address}: ${v.status}`);
  return v.body.token;
}

/** frontend/src/types/models.ts computeScopeCommitment: keccak256(abi.encode(patient, sortedVersionIds)). */
const scopeOf = (patient, ids) =>
  keccak256(AbiCoder.defaultAbiCoder().encode(["address", "bytes32[]"], [patient, [...ids].sort((a, b) => (BigInt(a) < BigInt(b) ? -1 : 1))]));
const digestOf = (b64) => sha256(Buffer.from(b64, "base64"));
const canonical = (b64) => Buffer.from(b64, "base64").toString("base64") === b64;

/** Imports a fixture, registers every version with the patient's wallet and returns the version ids. */
async function importAndRegister(token, patient, file) {
  const imported = await api("/api/records/import", { method: "POST", body: JSON.parse(fixture(file)), token });
  if (imported.status !== 200) throw new Error(`import ${file}: ${imported.status} ${imported.text.slice(0, 200)}`);
  for (const v of imported.body) await send(patient, REGISTRY, registry.encodeFunctionData("registerVersion", [v.versionId, v.ciphertextDigest, v.replacesVersionId]));
  return imported.body.map((v) => v.versionId);
}
/** POST /api/scopes, then the patient's wallet signs a Treatment grant to the clinician. */
async function grant(token, patient, clinician, versionIds) {
  const s = await api("/api/scopes", { method: "POST", body: { versionIds }, token });
  if (s.status !== 200) throw new Error(`scope: ${s.status} ${s.text.slice(0, 200)}`);
  const grantId = keccak256(toUtf8Bytes(`ir03:${patient}:${clinician}:${Date.now()}:${Math.random()}`));
  await send(patient, CONSENT, consent.encodeFunctionData("grantAccess", [grantId, clinician, 1, s.body.scopeCommitment, (await chainTime()) + 86400]));
  return { grantId, scopeCommitment: s.body.scopeCommitment };
}
const query = (token, template, grantId, patient) => api(`/api/queries/${template}`, { method: "POST", body: { grantId, patient }, token });

/** True once a recordRelease transaction waits in the mempool (mining paused). */
async function waitForPendingAnchor() {
  for (let i = 0; i < 80; i++) {
    const block = await rpc("eth_getBlockByNumber", ["pending", true]);
    if (block.transactions.some((t) => lc(t.to) === lc(CONSENT) && t.input.startsWith(consent.getFunction("recordRelease").selector))) return true;
    await sleep(250);
  }
  return false;
}

/**
 * H07: sends a query on a raw socket with mining paused, waits until the receipt anchor is in the
 * mempool, resets the connection (TCP RST) without reading, then mines. The gateway anchors and then
 * writes the answer to a broken connection, deterministically.
 */
async function interruptedQuery(token, template, grantId, patient) {
  const url = new URL(GATEWAY_URL);
  const body = JSON.stringify({ grantId, patient });
  const sock = connect(Number(url.port), url.hostname);
  await new Promise((r) => sock.once("connect", r));
  sock.pause(); // never read the answer
  sock.write(
    `POST /api/queries/${template} HTTP/1.1\r\nHost: ${url.host}\r\nOrigin: ${ORIGIN}\r\nAuthorization: Bearer ${token}\r\n` +
      `Content-Type: application/json\r\nContent-Length: ${Buffer.byteLength(body)}\r\nConnection: close\r\n\r\n${body}`,
  );
  const pendingAnchor = await waitForPendingAnchor();
  sock.resetAndDestroy(); // TCP RST: the gateway's write after the anchor fails
  await sleep(300);
  await rpc("evm_mine");
  return pendingAnchor;
}

async function preflight() {
  const problems = [];
  if (new URL(RPC_URL).port === "8545") problems.push("refusing 127.0.0.1:8545: that is the manual MetaMask chain.");
  if (new URL(GATEWAY_URL).port === "8080") problems.push("refusing localhost:8080: that is the manual gateway.");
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
  for (const u of [APP_URL, DEMO_URL]) {
    try {
      await fetch(u);
      problems.push(`something already listens on ${u}`);
    } catch { /* free */ }
  }
  const browser = BROWSER_CANDIDATES.find((p) => existsSync(p));
  if (!browser) problems.push("no Edge/Chrome found: set BROWSER_PATH");
  return { problems, browser };
}

async function main() {
  const { problems, browser } = await preflight();
  if (problems.length) {
    console.error("Cannot run the receipt checks:\n - " + problems.join("\n - "));
    process.exit(2);
  }

  // ================================================================ setup: two patients, two clinicians
  const p1 = await apiSignIn(PATIENT);
  const p2 = await apiSignIn(PATIENT2);
  const c1 = await apiSignIn(CLINICIAN);
  const c2 = await apiSignIn(CLINICIAN2);
  const r1 = await apiSignIn(RESEARCHER);
  const v1 = await importAndRegister(p1, PATIENT, "valid/p01.fhir.json");
  const v2 = await importAndRegister(p2, PATIENT2, "valid/p02.fhir.json");
  check("setup: P01 and P02 records imported and registered by their own wallets", v1.length > 0 && v2.length > 0, `${v1.length} + ${v2.length} versions`);
  const g1 = await grant(p1, PATIENT, CLINICIAN, v1);
  const g1b = await grant(p1, PATIENT, CLINICIAN2, v1.slice(0, Math.max(1, Math.floor(v1.length / 2))));
  const g2 = await grant(p2, PATIENT2, CLINICIAN, v2);

  // ================================================================ TC-AUD-001: anchored before transmission
  // Held confirmation: mining paused, the answer must not arrive until the receipt is mined.
  const eventsBefore = (await releaseEvents()).length;
  await rpc("evm_setAutomine", [false]);
  let held;
  const heldAnswer = query(c1, "T1", g1.grantId, PATIENT).then((r) => (held = r));
  const pendingAnchor = await waitForPendingAnchor();
  await sleep(1500);
  const answeredWhileHeld = held !== undefined;
  await rpc("evm_mine");
  await rpc("evm_setAutomine", [true]);
  await heldAnswer;
  check("TC-AUD-001 held confirmation: the anchor waits in the mempool and no answer is sent before it is mined",
    pendingAnchor && !answeredWhileHeld && held.status === 200, `pending=${pendingAnchor} answeredEarly=${answeredWhileHeld} status=${held.status}`);
  const rel1 = held.body?.releaseId;
  const anchoredBlock = held.body?.receipt?.anchorBlock;
  check("the released answer names its receipt commitment and anchor block", /^0x[0-9a-f]{64}$/.test(rel1 ?? "") && Number.isInteger(anchoredBlock), `${held.body?.code} ${rel1?.slice(0, 10)} block ${anchoredBlock}`);

  // Second recipient (CLINICIAN2), second template.
  const second = await query(c2, "T2", g1b.grantId, PATIENT);
  const rel2 = second.body?.releaseId;
  check("TC-AUD-001 a second local recipient's authorised release is anchored and answered", second.status === 200 && !!rel2, `status ${second.status} ${second.body?.code}`);
  // P02's own release (for H06).
  const third = await query(c1, "T1", g2.grantId, PATIENT2);
  const relP2 = third.body?.releaseId;
  check("setup: P02 has an anchored release of its own", third.status === 200 && !!relP2, `status ${third.status}`);

  // Rejected anchor: the contract refuses recordRelease (gateway not allowlisted). No clinical byte, no event.
  await send(ADMIN, CONSENT, consent.encodeFunctionData("setGatewayAuthorization", [GATEWAY_SIGNER, false]));
  const evBeforeReject = (await releaseEvents()).length;
  const rejected = await query(c1, "T3", g1.grantId, PATIENT);
  await send(ADMIN, CONSENT, consent.encodeFunctionData("setGatewayAuthorization", [GATEWAY_SIGNER, true]));
  const noRows = !/"rows"\s*:/.test(rejected.text) && !Array.isArray(rejected.body?.rows);
  check("TC-AUD-001 rejected anchor: no answer with clinical rows, and no ReleaseRecorded event",
    rejected.status !== 200 && noRows && (await releaseEvents()).length === evBeforeReject, `status ${rejected.status} code ${rejected.body?.code ?? "-"}`);

  // H07: the response write is interrupted after anchoring.
  const listBefore = (await api("/api/receipts", { token: p1 })).body.map((r) => r.releaseId);
  await rpc("evm_setAutomine", [false]);
  let interruptedAfterAnchor = false;
  try {
    interruptedAfterAnchor = await interruptedQuery(c1, "T4", g1.grantId, PATIENT);
  } finally {
    await rpc("evm_setAutomine", [true]);
  }
  let relH07 = null;
  for (let i = 0; i < 80 && !relH07; i++) {
    await sleep(250);
    const now = (await api("/api/receipts", { token: p1 })).body;
    const fresh = now.find((r) => !listBefore.includes(r.releaseId) && r.verification === "verified" && r.deliveryStatus !== "not-sent");
    if (fresh) relH07 = fresh.releaseId;
  }
  await sleep(1000); // let the write attempt finish and be recorded

  // ================================================================ TC-AUD-001 step 3 / H01: exact bytes = chain event
  const receipts1 = (await api("/api/receipts", { token: p1 })).body;
  const events = await releaseEvents();
  const byId = new Map(receipts1.map((r) => [lc(r.releaseId), r]));
  const anchored = receipts1.filter((r) => events.some((e) => lc(e.releaseId) === lc(r.releaseId)));
  check("every P01 release event of this run has a receipt in P01's history", [rel1, rel2].every((id) => byId.has(lc(id))));
  let allMatch = true;
  const mismatches = [];
  for (const r of anchored) {
    const ev = events.find((e) => lc(e.releaseId) === lc(r.releaseId));
    const onChain = await call("getRelease", [r.releaseId]);
    const g = await call("getGrant", [r.grantId]);
    const d = digestOf(r.encryptedReceipt);
    const block = await rpc("eth_getBlockByNumber", ["0x" + ev.blockNumber.toString(16), false]);
    const ok =
      canonical(r.encryptedReceipt) &&
      d === lc(r.receiptCommitment) &&
      d === lc(ev.receiptCommitment) &&
      (await call("verifyReceiptCommitment", [r.releaseId, d])) === true &&
      lc(r.grantee) === lc(ev.grantee) && lc(onChain.grantee) === lc(r.grantee) &&
      Number(r.purpose) === Number(ev.purpose) &&
      lc(ev.gateway) === lc(GATEWAY_SIGNER) && lc(r.gateway) === lc(GATEWAY_SIGNER) &&
      r.recordedAt === Number(ev.recordedAt) && r.recordedAt === parseInt(block.timestamp, 16) &&
      lc(scopeOf(PATIENT, r.details.versionIds)) === lc(g.scopeCommitment) &&
      r.details.releasedAt <= r.recordedAt && r.recordedAt - r.details.releasedAt < 300 &&
      r.verification === "verified";
    if (!ok) { allMatch = false; mismatches.push(r.releaseId.slice(0, 10)); }
  }
  check(`TC-AUD-001/H01 for each of ${anchored.length} anchored P01 receipts: sha256(exact encrypted bytes) = receipt commitment = ReleaseRecorded commitment = verifyReceiptCommitment; recipient, purpose, gateway, time and linked versions (scope commitment) match the chain`,
    anchored.length >= 2 && allMatch, mismatches.join(" "));
  check("the held release's event is in the block the answer named", events.find((e) => lc(e.releaseId) === lc(rel1))?.blockNumber === anchoredBlock);
  check("two different recipients appear in P01's anchored history", new Set(anchored.map((r) => lc(r.grantee))).size >= 2);
  check("the released answer's receipt commitment equals the one in the patient's receipt", lc(held.body?.receipt?.receiptCommitment) === lc(byId.get(lc(rel1))?.receiptCommitment));
  check("this run added exactly its four anchored releases to the chain (held, second recipient, P02, interrupted)", events.length - eventsBefore === 4, `${eventsBefore} → ${events.length}`);

  // H07 delivery-unconfirmed with the same anchored commitment.
  const h07 = relH07 ? byId.get(lc(relH07)) : null;
  check("H07 a response interrupted after anchoring is reported delivery-unconfirmed, with its commitment still matching the chain",
    h07?.deliveryStatus === "delivery-unconfirmed" && digestOf(h07.encryptedReceipt) === lc(events.find((e) => lc(e.releaseId) === lc(relH07))?.receiptCommitment),
    h07 ? `${h07.deliveryStatus}, verification ${h07.verification}, reset while anchor pending: ${interruptedAfterAnchor}` : "no new anchored receipt found");
  check("a completed response is reported released", byId.get(lc(rel1))?.deliveryStatus === "released" && byId.get(lc(rel2))?.deliveryStatus === "released");

  // Rejected anchor: listed as an attempt with no chain event, not sent.
  // The gateway may stop before the chain step (then it lists nothing); if it lists the attempt, it must
  // not claim it verified. H04 in the page is checked below with a receipt that has no chain event.
  const rejectedReceipt = receipts1.find((r) => !events.some((e) => lc(e.releaseId) === lc(r.releaseId)));
  check("H04 rejected attempt: either not listed, or listed as not sent with no chain event (never verified)",
    !rejectedReceipt || (rejectedReceipt.deliveryStatus === "not-sent" && rejectedReceipt.verification === "no-chain-event"),
    rejectedReceipt ? `listed: ${rejectedReceipt.deliveryStatus}/${rejectedReceipt.verification}` : "not listed by the gateway");

  // H06: another patient, a researcher, a clinician, no session.
  const receipts2 = (await api("/api/receipts", { token: p2 })).body;
  const p1Ids = receipts1.map((r) => lc(r.releaseId));
  check("H06 P02 sees only P02's receipt, none of P01's", receipts2.length >= 1 && receipts2.every((r) => !p1Ids.includes(lc(r.releaseId))) && receipts2.some((r) => lc(r.releaseId) === lc(relP2)));
  check("H06 P01 does not see P02's receipt", !p1Ids.includes(lc(relP2)));
  for (const [who, token] of [["researcher", r1], ["clinician", c1]]) {
    const r = await api("/api/receipts", { token });
    check(`H06 a ${who} is refused (403) without receipt fields`, r.status === 403 && !/encryptedReceipt|receiptCommitment/.test(r.text), `status ${r.status}`);
  }
  check("H06 no session: 401", (await api("/api/receipts")).status === 401);

  // H08: the old browser digest (JSON of details) does not match the event.
  const r1Receipt = byId.get(lc(rel1));
  const oldDigest = sha256(toUtf8Bytes(JSON.stringify({ versionIds: r1Receipt.details.versionIds, releasedAt: r1Receipt.details.releasedAt, outcome: "released" })));
  check("H08 the old JSON-of-details digest does not equal the anchored commitment", lc(oldDigest) !== lc(r1Receipt.receiptCommitment));

  // ================================================================ browser: live-mode Activity and Overview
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
  const demoVite = spawn(process.execPath, [join(FRONTEND, "node_modules", "vite", "bin", "vite.js"), "--port", new URL(DEMO_URL).port, "--strictPort"], {
    cwd: FRONTEND,
    // Synthetic setup; the gateway URL is set only so any request to it would be seen (none may be sent).
    env: { ...env, VITE_USE_MOCK: "true", VITE_RPC_URL: RPC_URL, VITE_GATEWAY_URL: GATEWAY_URL },
    stdio: "ignore",
  });
  const shim = `window.__SHIM_RPC = ${JSON.stringify(RPC_URL)};\n` + readFileSync(fileURLToPath(new URL("../e2e/wallet-shim.js", import.meta.url)), "utf8");
  const profile = mkdtempSync(join(tmpdir(), "careconsent-receipts-"));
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
    const requests = [];
    /** Changes the GET /api/receipts answer the page receives: (list) => list, or { status }. null = untouched. */
    let mutate = null;
    /** GET /api/receipts answers handed to the page so far (counted once each is fulfilled or let through). */
    let receiptsServed = 0;
    /** Network ids of the GET /api/receipts requests, in the order the page sent them. */
    const receiptOrder = [];
    /** Overlap control: the answer to request receiptOrder[index] is held for delayMs and changed by alter. */
    let overlapPlan = null;
    const cdp = (method, params = {}) => new Promise((resolve, reject) => {
      const i = ++id; const to = setTimeout(() => reject(new Error(`timeout ${method}`)), 30000);
      pending.set(i, (d) => { clearTimeout(to); resolve(d); });
      ws.send(JSON.stringify({ id: i, method, params }));
    });
    ws.onmessage = async (m) => {
      const d = JSON.parse(m.data);
      if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); }
      if (d.method === "Network.requestWillBeSent" && d.params.request.url.startsWith(GATEWAY_URL) && d.params.request.method !== "OPTIONS") {
        const path = d.params.request.url.slice(GATEWAY_URL.length);
        requests.push({ url: path, method: d.params.request.method });
        if (d.params.request.method === "GET" && path.startsWith("/api/receipts")) receiptOrder.push(d.params.requestId);
      }
      if (d.method === "Fetch.requestPaused") {
        const p = d.params;
        if (p.request.method !== "GET") return void cdp("Fetch.continueRequest", { requestId: p.requestId });
        // The change is fixed when the answer arrives, so a later `mutate` never alters an earlier request.
        let fn = mutate;
        if (overlapPlan && p.networkId && p.networkId === receiptOrder[overlapPlan.index]) {
          fn = overlapPlan.alter;
          await sleep(overlapPlan.delayMs);
        }
        if (!fn) {
          await cdp("Fetch.continueRequest", { requestId: p.requestId });
        } else {
          const orig = await cdp("Fetch.getResponseBody", { requestId: p.requestId });
          const text = orig.result.base64Encoded ? Buffer.from(orig.result.body, "base64").toString("utf8") : orig.result.body;
          const out = fn(JSON.parse(text));
          const status = out?.status ?? 200;
          const body = out?.status ? "{}" : JSON.stringify(out);
          await cdp("Fetch.fulfillRequest", { requestId: p.requestId, responseCode: status, responseHeaders: p.responseHeaders, body: Buffer.from(body).toString("base64") });
        }
        receiptsServed += 1;
      }
    };
    const ev = async (expression) => {
      const r = await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
      return r.result?.exceptionDetails ? `EXC:${r.result.exceptionDetails.text}` : r.result?.result?.value;
    };
    const waitFor = async (expr, ms = 15000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const v = await ev(expr); if (v && !String(v).startsWith("EXC")) return v; await sleep(150); } return false; };
    const click = (sel, txt) => ev(`(()=>{const els=[...document.querySelectorAll(${JSON.stringify(sel)})];const el=${txt ? `els.find(e=>e.textContent.includes(${JSON.stringify(txt)}))` : "els[0]"};if(!el)return "NOT FOUND";el.click();return "ok"})()`);
    const nav = (label) => ev(`(()=>{const a=[...document.querySelectorAll(".sidebar .nav-link")].find(e=>e.textContent.includes(${JSON.stringify(label)}));if(!a)return "NOT FOUND";a.click();return "ok"})()`);
    const text = (sel) => ev(`document.querySelector(${JSON.stringify(sel)})?.innerText ?? ""`);
    const row = (rid) => text(`li[data-release-id="${lc(rid)}"]`);
    const badge = (rid) => text(`li[data-release-id="${lc(rid)}"] .badges`);
    if (SHOTS) mkdirSync(SHOTS, { recursive: true });
    const shot = async (name) => {
      if (!SHOTS) return;
      const r = await cdp("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
      writeFileSync(join(SHOTS, `${name}.png`), Buffer.from(r.result.data, "base64"));
    };
    /** Waits (in this process) until `cond()` holds, up to ms. */
    const until = async (cond, ms = 30000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (cond()) return true; await sleep(100); } return cond(); };
    const settled = "!document.querySelector('main .state-loading, main .skeleton') && (document.querySelector('li[data-release-id]') || document.querySelector('main .state-error, main .state-empty')) ? true : false";
    /**
     * Re-reads Activity with the current `mutate`. Waits for the GET /api/receipts answer of THIS refresh to
     * reach the page, then for the page to finish loading: a fixed pause could read the previous variant.
     */
    const refreshActivity = async () => {
      const before = receiptsServed;
      if ((await click(".panel-head .btn", "Refresh")) !== "ok") return false;
      if (!(await until(() => receiptsServed > before))) return false;
      return waitFor(settled, 30000);
    };

    await cdp("Page.enable");
    await cdp("Runtime.enable");
    await cdp("Network.enable");
    await cdp("Fetch.enable", { patterns: [{ urlPattern: `${GATEWAY_URL}/api/receipts*`, requestStage: "Response" }] });
    await cdp("Page.addScriptToEvaluateOnNewDocument", { source: shim });
    await cdp("Page.navigate", { url: `${APP_URL}/login` });
    await waitFor("!!document.querySelector('.login-cta')");
    await click(".login-cta");
    await waitFor("/Continue as/.test(document.querySelector('.login-cta')?.textContent || '') && !document.querySelector('.login-cta').disabled");
    await click(".login-cta", "Continue as");
    check("the patient signs in to the live app through the test gateway", !!(await waitFor("location.pathname.startsWith('/patient/')", 20000)));

    // ---- H01 in the page: Activity and Overview agree
    await nav("Activity");
    await waitFor(`!!document.querySelector('li[data-release-id="${lc(rel1)}"]')`, 30000);
    const receiptCall = requests.find((r) => r.url === "/api/receipts");
    check("Activity reads GET /api/receipts from the gateway", !!receiptCall);
    for (const [label, rid] of [["held, first recipient", rel1], ["second recipient", rel2]]) {
      const t = await row(rid);
      check(`H01 Activity: the real release (${label}) is Verified, from the browser's own hash of the encrypted bytes`,
        /Verified/.test(await badge(rid)) && !/Not verified|failed/.test(await badge(rid)) && /equals the commitment confirmed on chain/.test(t) && !/Demo data/.test(t), (await badge(rid)).replace(/\s+/g, " "));
    }
    {
      // S8: the entry names the released versions by id, exactly the receipt's list (full id in the title).
      const shown = await ev(`[...document.querySelectorAll('li[data-release-id="${lc(rel1)}"] .version-ids li')].map(li => li.title.toLowerCase())`);
      const want = r1Receipt.details.versionIds.map(lc);
      check("S8 Activity lists the released record version ids of the real release, exactly the receipt's list",
        Array.isArray(shown) && shown.length === want.length && want.every((v) => shown.includes(v)) && /\d+ record version\(s\)/.test(await row(rel1)),
        `${JSON.stringify(shown)} vs ${JSON.stringify(want)}`);
    }
    if (relH07) {
      const t = await row(relH07);
      check("H07 Activity: the interrupted release stays Verified and says delivery was not confirmed",
        /^Verified$/.test((await badge(relH07)).trim()) && /delivery was not confirmed/.test(t), t.replace(/\s+/g, " ").slice(0, 160));
    }
    if (rejectedReceipt) {
      const t = await row(rejectedReceipt.releaseId);
      check("H04 Activity: the attempt with no chain event is Not verified, not sent, not labelled demo, with no invented time",
        /Not verified/.test(await badge(rejectedReceipt.releaseId)) && /No commitment for this receipt was found on chain/.test(t) && /not sent yet/.test(t) && !/Demo data/.test(t) && !/1970/.test(t),
        t.replace(/\s+/g, " ").slice(0, 200));
    }
    const actText = await text("main");
    check("Activity's header shows the live gateway session, not 'feature not available yet'",
      /Gateway · signed in/.test(await text(".ph-marks")) && !/not available yet|not connected/.test(await text(".ph-marks")), await text(".ph-marks"));
    check("H06 Activity shows none of P02's receipts", !(await ev(`!!document.querySelector('li[data-release-id="${lc(relP2)}"]')`)));
    check("Activity carries the 'a release does not mean anyone read the data' notice", /does not mean the person opened or read the data/.test(actText));
    await shot("1-activity-live");

    await nav("Overview");
    await waitFor(`!!document.querySelector('tr[data-release-id="${lc(rel1)}"]')`, 30000);
    await waitFor(`/Verified/.test(document.querySelector('tr[data-release-id="${lc(rel1)}"]')?.innerText || '')`, 15000);
    check("Overview's header shows the live gateway session, not 'feature not available yet'",
      /Gateway · signed in/.test(await text(".ph-marks")) && !/not available yet|not connected/.test(await text(".ph-marks")), await text(".ph-marks"));
    const ovRows = await ev(`[...document.querySelectorAll('tr[data-release-id]')].map(tr=>[tr.dataset.releaseId, tr.querySelector('td:last-child').innerText.trim()])`);
    await nav("Activity");
    await waitFor("!!document.querySelector('li[data-release-id]')", 30000);
    const actBadges = await ev(`Object.fromEntries([...document.querySelectorAll('li[data-release-id]')].map(li=>[li.dataset.releaseId, li.querySelector('.badges').innerText.trim()]))`);
    const agree = ovRows.length > 0 && ovRows.every(([rid, ov]) => {
      const a = actBadges[rid] ?? "";
      return (ov === "Verified" && a === "Verified") || (ov === "Not verified" && /Not verified/.test(a)) || (ov === "Check failed" && /failed/.test(a));
    });
    check(`Overview recent activity agrees with Activity for each of its ${ovRows.length} rows`, agree, JSON.stringify(ovRows.map(([r, v]) => [r.slice(0, 8), v])));

    // ---- overlapping loads: Activity loads twice when it opens (React StrictMode in the dev server runs the
    // effect twice). The FIRST load's receipts answer is held back and altered, so it finishes last. The page
    // must keep the newer load's result: an older, slower answer may never replace it.
    {
      await nav("Overview");
      await waitFor(`!!document.querySelector('tr[data-release-id="${lc(rel1)}"]')`, 30000);
      await sleep(1000);
      const index = receiptOrder.length;
      const servedBefore = receiptsServed;
      overlapPlan = {
        index,
        delayMs: 2500,
        alter: (list) => list.map((r) => {
          if (lc(r.releaseId) !== lc(rel1)) return r;
          const b = Buffer.from(r.encryptedReceipt, "base64"); b[b.length - 1] ^= 1;
          return { ...r, encryptedReceipt: b.toString("base64") };
        }),
      };
      await nav("Activity");
      const both = await until(() => receiptsServed >= servedBefore + 2, 30000);
      await waitFor(settled, 30000);
      // Give the held, older load time to finish; the badge must stay the newer load's answer throughout.
      const flipped = await waitFor(`!/^Verified$/.test((document.querySelector('li[data-release-id="${lc(rel1)}"] .badges')?.innerText || '').trim())`, 8000);
      const loads = receiptOrder.length - index;
      overlapPlan = null;
      check("overlapping Activity loads: an older, slower answer never replaces the newer one",
        both && loads >= 2 && !flipped && (await badge(rel1)).trim() === "Verified", `${loads} loads, badge ${(await badge(rel1)).trim()}`);
    }

    // ---- controlled variants on the same real receipts (the page gets a changed GET /api/receipts answer)
    const flipByte = (b64) => { const b = Buffer.from(b64, "base64"); b[b.length - 1] ^= 1; return b.toString("base64"); };
    const scenario = async (name, fn) => { mutate = fn; await refreshActivity(); const out = { badge: await badge(rel1), row: await row(rel1) }; return out; };

    let s = await scenario("delivery", (list) => list.map((r) => (lc(r.releaseId) === lc(rel1) ? { ...r, deliveryStatus: "delivery-unconfirmed" } : r)));
    check("Receipt compatibility: the same bytes with deliveryStatus delivery-unconfirmed still verify (status is not hashed)",
      s.badge.trim() === "Verified" && /delivery was not confirmed/.test(s.row), s.badge.trim());

    s = await scenario("H02", (list) => list.map((r) => (lc(r.releaseId) === lc(rel1) ? { ...r, encryptedReceipt: flipByte(r.encryptedReceipt) } : r)));
    check("H02 one changed byte in the encrypted receipt: Verification failed (receipt altered), never Verified",
      /Verification failed/.test(s.badge) && /do not match their own commitment/.test(s.row), s.badge.trim());

    s = await scenario("mismatch", (list) => list.map((r) => {
      if (lc(r.releaseId) !== lc(rel1)) return r;
      const other = Buffer.from("other encrypted receipt bytes").toString("base64");
      return { ...r, encryptedReceipt: other, receiptCommitment: digestOf(other) };
    }));
    check("chain mismatch: self-consistent bytes and commitment that differ from the chain fail (chain-mismatch)",
      /Verification failed/.test(s.badge) && /chain holds a different commitment/.test(s.row), s.badge.trim());

    // Padding variants need a padded receipt: use one of this patient's real anchored receipts that is.
    const padTarget = anchored.find((r) => r.encryptedReceipt.endsWith("=")) ?? r1Receipt;
    const tid = padTarget.releaseId;
    const orig = padTarget.encryptedReceipt;
    const padded = orig.endsWith("=");
    const variants = [
      ["padding removed", orig.replace(/=+$/, "")],
      ["extra padding", orig + "="],
      ["whitespace inserted", orig.slice(0, 8) + "\n" + orig.slice(8)],
      ["url-safe alphabet", orig.replace(/\+/g, "-").replace(/\//g, "_") === orig ? orig.slice(0, -4) + "-_-_" : orig.replace(/\+/g, "-").replace(/\//g, "_")],
      ["not base64", "%%%%" + orig.slice(4)],
    ];
    if (padded) {
      // Same bytes, non-canonical text: the last data character carries non-zero unused bits.
      const m = orig.match(/([A-Za-z0-9+/])(=+)$/);
      const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
      const bump = alphabet[alphabet.indexOf(m[1]) + 1];
      const nonCanon = orig.slice(0, -m[0].length) + bump + m[2];
      if (Buffer.from(nonCanon, "base64").equals(Buffer.from(orig, "base64"))) variants.push(["non-canonical (same bytes)", nonCanon]);
    }
    mutate = null;
    await refreshActivity();
    check("the receipt used for the base64 variants is real, padded and Verified unchanged", padded && (await badge(tid)).trim() === "Verified", `${tid.slice(0, 10)} ends ${orig.slice(-3)}`);
    for (const [label, value] of variants) {
      mutate = (list) => list.map((r) => (lc(r.releaseId) === lc(tid) ? { ...r, encryptedReceipt: value } : r));
      await refreshActivity();
      const b = await badge(tid);
      check(`base64 ${label}: refused as an altered receipt (no Verified)`, value !== orig && /Verification failed/.test(b) && /do not match their own commitment/.test(await row(tid)), b.trim());
    }

    s = await scenario("H03", (list) => list.map((r) => (lc(r.releaseId) === lc(rel1) ? { ...r, encryptedReceipt: null } : r)));
    check("H03 chain event kept, encrypted bytes removed: Not verified (receipt not available)", /Not verified/.test(s.badge) && /encrypted receipt is not available/.test(s.row), s.badge.trim());
    s = await scenario("H03b", (list) => list.filter((r) => lc(r.releaseId) !== lc(rel1)));
    check("H03 chain event kept, receipt missing from the list: Not verified", /Not verified/.test(s.badge) && /encrypted receipt is not available/.test(s.row), s.badge.trim());

    const ghost = "0x" + "ab".repeat(32);
    s = await scenario("nulls", (list) => [
      ...list.map((r) => (lc(r.releaseId) === lc(rel1) ? { ...r, gateway: null, recordedAt: null, details: null } : r)),
      { ...list.find((r) => lc(r.releaseId) === lc(rel1)), releaseId: ghost, gateway: null, recordedAt: null, details: null },
    ]);
    const ghostRow = await row(ghost);
    const all = await text("main");
    check("null gateway, recordedAt and details on a chain-backed receipt: still Verified from the bytes, time and gateway come from the chain",
      s.badge.trim() === "Verified" && !/1970/.test(s.row) && /Versions\s*Not available/.test(s.row), s.row.replace(/\s+/g, " ").slice(0, 160));
    check("H04 a receipt with no chain event and null gateway/recordedAt: Not verified, 'Not available', no 1970 date or zero address",
      /Time\s*Not available/.test(ghostRow) && !/1970/.test(all) && !/0x0{40}|0x0000…0000/.test(all) && /Not verified/.test(await badge(ghost)), ghostRow.replace(/\s+/g, " ").slice(0, 160));
    await shot("2-activity-null-fields");

    s = await scenario("503", () => ({ status: 503 }));
    const t503 = await text("main");
    check("receipts unavailable (503): the page says so and nothing is Verified", /could not be loaded/.test(t503) && !(await ev("[...document.querySelectorAll('main .badge-ok')].length")), (await text(".notice-info")).slice(0, 100));
    s = await scenario("404", () => ({ status: 404 }));
    check("receipts not offered (404): the page says the gateway does not offer them, nothing is Verified", /does not offer them/.test(await text("main")) && !(await ev("[...document.querySelectorAll('main .badge-ok')].length")));
    mutate = null;

    // H05: the chain cannot be read.
    await cdp("Network.setBlockedURLs", { urls: [`${RPC_URL}*`] });
    await refreshActivity();
    const h05 = await text("main");
    check("H05 chain unreachable: Activity says the release events could not be read, and claims nothing Verified",
      /could not be read from the chain/.test(h05) && !(await ev("[...document.querySelectorAll('main .badge-ok')].length")), h05.replace(/\s+/g, " ").slice(0, 140));
    await nav("Overview");
    await sleep(1500);
    check("H05 chain unreachable: Overview shows no Verified release either", !(await ev("[...document.querySelectorAll('main .badge-ok')].length")));
    await cdp("Network.setBlockedURLs", { urls: [] });
    await nav("Activity");
    await waitFor(`/Verified/.test(document.querySelector('li[data-release-id="${lc(rel1)}"] .badges')?.innerText || '')`, 30000);
    check("after the chain is back, the same release is Verified again", (await badge(rel1)).trim() === "Verified");

    // ---- demo: synthetic chain evidence, never the gateway, never mixed with real data
    const before = requests.length;
    let demoUp = false;
    for (let i = 0; i < 80 && !demoUp; i++) {
      try { demoUp = (await fetch(DEMO_URL)).ok; } catch { await sleep(250); }
    }
    check("the synthetic-mode dev server for the demo is up", demoUp);
    await cdp("Page.navigate", { url: `${DEMO_URL}/demo/patient/activity` });
    await waitFor("document.querySelectorAll('li[data-release-id]').length >= 5", 20000);
    const demoId = (l) => lc(sha256(toUtf8Bytes(`demo:release:${l}`)));
    const dB = async (l) => (await badge(demoId(l))).replace(/\s+/g, " ").trim();
    const dR = async (l) => (await row(demoId(l))).replace(/\s+/g, " ");
    check("demo: the delivery-unconfirmed receipt is Verified against a labelled synthetic commitment",
      /Demo data/.test(await dB("c")) && /Verified/.test(await dB("c")) && !/Not verified/.test(await dB("c")) && /delivery was not confirmed/.test(await dR("c")) && /Synthetic demo commitment \(not read from any chain\)/.test(await ev(`document.querySelector('li[data-release-id="${demoId("c")}"] details').textContent`)),
      await dB("c"));
    check("demo: released receipt 'a' Verified, 'b' without synthetic evidence Not verified, 'd' altered and 'e' mismatching fail",
      /Verified/.test(await dB("a")) && !/Not/.test(await dB("a")) && /Not verified/.test(await dB("b")) && /do not match their own commitment/.test(await dR("d")) && /different commitment/.test(await dR("e")));
    check("demo: every row is labelled Demo data and the page says the checks use made-up commitments",
      (await ev("[...document.querySelectorAll('li[data-release-id]')].every(li => /Demo data/.test(li.innerText))")) === true && /made-up demo commitments, not a chain/.test(await text("main")));
    const demoText = await ev("[...document.querySelectorAll('li[data-release-id]')].map(li => li.textContent).join(' ')");
    check("demo: no row claims a chain (no 'confirmed on chain', no 'The chain holds')",
      !/confirmed on chain|The chain holds/.test(demoText) && /No chain is read/.test(demoText));
    check("demo: none of the real receipts appear, and the demo sent no gateway request",
      !(await ev(`!!document.querySelector('li[data-release-id="${lc(rel1)}"]')`)) && requests.slice(before).length === 0, `${requests.slice(before).length} gateway requests`);
    await shot("3-activity-demo");
    await cdp("Page.navigate", { url: `${DEMO_URL}/demo/patient/overview` });
    await waitFor("document.querySelectorAll('tr[data-release-id]').length > 0", 20000);
    const demoOv = await ev(`Object.fromEntries([...document.querySelectorAll('tr[data-release-id]')].map(tr=>[tr.dataset.releaseId, tr.querySelector('td:last-child').innerText.trim()]))`);
    check("demo Overview agrees with demo Activity ('c' Verified, 'e' Check failed), each marked Demo",
      /Demo/.test(demoOv[demoId("c")] ?? "") && /Verified/.test(demoOv[demoId("c")] ?? "") && /Check failed/.test(demoOv[demoId("e")] ?? ""), JSON.stringify(Object.values(demoOv)));
  } finally {
    try { ws?.close(); } catch { /* ignore */ }
    proc.kill();
    vite.kill();
    demoVite?.kill();
  }
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed`);
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
