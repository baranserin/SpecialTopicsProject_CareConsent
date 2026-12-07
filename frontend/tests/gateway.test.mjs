/**
 * Logic tests for the gateway client (src/api/gateway.ts, src/api/records.ts, the gateway challenge in
 * src/wallet/wallet.ts). The real sources are bundled with esbuild in live mode (VITE_USE_MOCK=false);
 * `fetch` is replaced by a recorder, so these tests need no running gateway. The real gateway is
 * exercised by tests/gateway/run.mjs.
 *
 *   npm run test:logic
 */
import assert from "node:assert/strict";
import { test, before, after } from "node:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";

const root = fileURLToPath(new URL("..", import.meta.url));
const GW = "http://gw.test";
const PATIENT = "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC";
const OTHER = "0x90F79bf6EB2c4f870365E785982E1f101E93b906";
const h = (n) => "0x" + n.toString(16).padStart(64, "0");
const ZERO = h(0);

// Browser globals the sources read. Storage is recorded so the tests can prove the token is not kept there.
const stored = [];
const storage = { getItem: () => null, setItem: (k) => stored.push(k), removeItem: () => {} };
globalThis.localStorage = storage;
globalThis.sessionStorage = storage;
globalThis.window = { location: { host: "localhost:5175", origin: "http://localhost:5175" } };

/** Each test sets `reply`; every request is recorded in `calls`. */
let calls = [];
let reply = () => ({ status: 200, body: {} });
globalThis.fetch = async (url, init = {}) => {
  const call = { url: String(url), method: init.method ?? "GET", headers: init.headers ?? {}, body: init.body ? JSON.parse(init.body) : undefined };
  calls.push(call);
  const r = reply(call);
  if (r === "network") throw new TypeError("Failed to fetch");
  return new Response(r.status === 204 ? null : JSON.stringify(r.body ?? {}), { status: r.status, headers: { "content-type": "application/json" } });
};

let gw, records, models, wallet, receiptsApi, verifier, dir;
before(async () => {
  dir = mkdtempSync(join(tmpdir(), "careconsent-gateway-logic-"));
  await build({
    absWorkingDir: root,
    entryPoints: {
      gw: "src/api/gateway.ts",
      records: "src/api/records.ts",
      models: "src/types/models.ts",
      wallet: "src/wallet/wallet.ts",
      receiptsApi: "src/api/receipts.ts",
      verifier: "src/chain/receipts.ts",
    },
    bundle: true,
    // One shared copy of each module (the session token lives in src/api/gateway.ts).
    splitting: true,
    platform: "node",
    format: "esm",
    outdir: dir,
    outExtension: { ".js": ".mjs" },
    logLevel: "silent",
    define: { "import.meta.env": JSON.stringify({ VITE_USE_MOCK: "false", VITE_GATEWAY_URL: GW + "/" }) },
  });
  const load = (name) => import(pathToFileURL(join(dir, `${name}.mjs`)).href);
  [gw, records, models, wallet, receiptsApi, verifier] = await Promise.all(
    ["gw", "records", "models", "wallet", "receiptsApi", "verifier"].map(load),
  );
});
after(() => rmSync(dir, { recursive: true, force: true }));

const reset = () => {
  calls = [];
};

// ---------------------------------------------------------------------------
// HTTP client
// ---------------------------------------------------------------------------

test("a signed-in request sends the bearer token to the configured gateway; without a token nothing is sent", async () => {
  reset();
  gw.setGatewayToken(null);
  await assert.rejects(gw.gatewayFetch("/api/records"), gw.GatewayAuthError);
  assert.equal(calls.length, 0, "no request without a session");
  gw.setGatewayToken("tok-1");
  reply = () => ({ status: 200, body: [] });
  assert.deepEqual(await gw.gatewayFetch("/api/records"), []);
  assert.equal(calls[0].url, `${GW}/api/records`, "trailing slash of VITE_GATEWAY_URL removed");
  assert.equal(calls[0].headers.Authorization, "Bearer tok-1");
  assert.equal(stored.length, 0, "the token is never written to localStorage or sessionStorage");
});

test("each failure becomes a distinct typed error with a fixed message, never the server's text", async () => {
  gw.setGatewayToken("tok-2");
  const leak = "stack trace with ipfs://bafy-secret-cid";
  const cases = [
    [403, gw.AccessDeniedError],
    [409, gw.IntegrityError],
    [503, gw.ServiceUnavailableError],
    [500, gw.ServiceUnavailableError],
  ];
  for (const [status, Err] of cases) {
    reply = () => ({ status, body: { code: "X", message: leak } });
    const e = await gw.gatewayFetch("/api/records").catch((x) => x);
    assert.ok(e instanceof Err, `${status} -> ${Err.name}`);
    assert.ok(!e.message.includes("bafy") && !e.message.includes("stack"), `${status}: server text not shown`);
  }
  reply = () => "network";
  assert.ok((await gw.gatewayFetch("/api/records").catch((x) => x)) instanceof gw.ServiceUnavailableError, "unreachable gateway = unavailable, not empty");
});

test("422 keeps only rule, field and message of each import error", async () => {
  gw.setGatewayToken("tok-3");
  reply = () => ({ status: 422, body: { code: "VALIDATION_FAILED", message: "x", errors: [{ rule: "R10", field: "Observation.valueQuantity.value", message: "quantity value is not numeric", extra: "dropped" }] } });
  const e = await gw.gatewayFetch("/api/records/import", { method: "POST", body: {} }).catch((x) => x);
  assert.ok(e instanceof gw.ValidationError);
  assert.deepEqual(e.errors, [{ rule: "R10", field: "Observation.valueQuantity.value", message: "quantity value is not numeric" }]);
});

test("401 on a signed-in request forgets the token and tells the app the session ended", async () => {
  gw.setGatewayToken("tok-4");
  let ended = 0;
  const off = gw.onGatewaySessionExpired(() => ended++);
  reply = () => ({ status: 401, body: { code: "UNAUTHENTICATED" } });
  await assert.rejects(gw.gatewayFetch("/api/records"), gw.GatewayAuthError);
  assert.equal(ended, 1);
  assert.equal(gw.hasGatewayToken(), false);
  off();
});

// ---------------------------------------------------------------------------
// Records
// ---------------------------------------------------------------------------

const version = (over = {}) => ({
  versionId: h(0xa1),
  owner: PATIENT.toLowerCase(),
  ciphertextDigest: h(0xd1),
  replacesVersionId: ZERO,
  registeredAt: 1764000000,
  retired: false,
  resourceType: "MedicationStatement",
  recordedAt: "2025-12-01T00:00:00Z",
  status: "completed",
  summary: "Ciprofloxacin, 2025-11-24 → 2025-12-01.",
  source: "Imported FHIR bundle (MedicationStatement/ms02)",
  registration: "registered",
  ...over,
});

test("GET /api/records maps onto HealthRecord; only registered versions keep clinical fields", () => {
  const list = records.parseGatewayRecords([
    { recordKey: h(0xa1), resourceType: "MedicationStatement", title: "Ciprofloxacin", versions: [version(), version({ versionId: h(0xa2), replacesVersionId: h(0xa1), registration: "pending", summary: "should not show", status: "x", recordedAt: "2025-01-01T00:00:00Z" })] },
  ]);
  assert.equal(list.length, 1);
  const [v1, v2] = list[0].versions;
  assert.equal(v1.summary, "Ciprofloxacin, 2025-11-24 → 2025-12-01.");
  assert.equal(v1.registration, "registered");
  assert.equal(v2.registration, "pending");
  assert.equal(v2.summary, "");
  assert.equal(v2.status, "");
  assert.equal(v2.recordedAt, "");
  assert.equal(v2.replacesVersionId, h(0xa1));
});

test("a malformed gateway answer is refused as unavailable, never shown partly", () => {
  const bad = [
    {},
    [{ recordKey: "k", resourceType: "Encounter", title: "", versions: [version()] }],
    [{ recordKey: "k", resourceType: "Condition", title: "", versions: [version({ versionId: "0x12" })] }],
    [{ recordKey: "k", resourceType: "Condition", title: "", versions: [version({ registration: "maybe" })] }],
    [{ recordKey: "k", resourceType: "Condition", title: "", versions: [] }],
  ];
  for (const b of bad) assert.throws(() => records.parseGatewayRecords(b), records.ServiceUnavailableError);
});

test("only registered (or synthetic) versions can be selected for sharing", () => {
  const base = { ...version(), versionId: h(1) };
  assert.equal(models.isSelectable({ ...base, registration: "registered" }), true);
  assert.equal(models.isSelectable({ ...base, registration: undefined }), true, "synthetic data keeps its behaviour");
  for (const r of ["pending", "mismatch", "integrity-failure"]) assert.equal(models.isSelectable({ ...base, registration: r }), false, r);
  assert.equal(models.isSelectable({ ...base, registration: "registered", retired: true }), false);
});

test("the import result gives the arguments for registerVersion", () => {
  const out = records.parseImported([{ versionId: h(5), ciphertextDigest: h(6), replacesVersionId: ZERO, resourceType: "Condition", sourceResource: "Condition/c01" }]);
  assert.deepEqual(out, [{ versionId: h(5), ciphertextDigest: h(6), replacesVersionId: ZERO, resourceType: "Condition", sourceResource: "Condition/c01" }]);
  assert.throws(() => records.parseImported([{ versionId: h(5), ciphertextDigest: "nope", resourceType: "Condition" }]));
});

test("a bundle is checked for shape before it is sent", () => {
  assert.match(records.readBundle("{").error, /not valid JSON/);
  assert.match(records.readBundle('{"resourceType":"Patient"}').error, /not a FHIR Bundle/);
  assert.match(records.readBundle("[]").error, /not a FHIR Bundle/);
  assert.match(records.readBundle('{"resourceType":"Bundle","entry":[]}').error, /no entries/);
  assert.ok("bundle" in records.readBundle('{"resourceType":"Bundle","entry":[{}]}'));
});

test("import, correction, list and registration check call the documented endpoints with the session token", async () => {
  calls = [];
  gw.setGatewayToken(null);
  await assert.rejects(records.importBundle({ resourceType: "Bundle", entry: [{}] }), /Sign in/, "no session, no request");
  assert.equal(calls.length, 0);
  gw.setGatewayToken("tok-rec");
  reply = (c) =>
    c.url.endsWith("/import")
      ? { status: 200, body: [{ versionId: h(7), ciphertextDigest: h(8), replacesVersionId: ZERO, resourceType: "Observation", sourceResource: "Observation/o1" }] }
      : c.url.endsWith("/corrections")
        ? { status: 200, body: { versionId: h(9), ciphertextDigest: h(10), replacesVersionId: h(7), resourceType: "Observation", sourceResource: "Observation/o1" } }
        : c.url.endsWith("/registration")
          ? { status: 200, body: { versionId: h(9), registered: true, ownerMatches: true, digestMatches: true, retired: false, registeredAt: 5 } }
          : { status: 200, body: [] };
  const bundle = { resourceType: "Bundle", entry: [{}] };
  assert.equal((await records.importBundle(bundle))[0].versionId, h(7));
  const corr = await records.importCorrection(h(7), bundle);
  assert.equal(corr.replacesVersionId, h(7));
  assert.deepEqual(await records.loadPatientRecords(), []);
  const reg = await records.checkRegistration(h(9));
  assert.equal(reg.registered && reg.ownerMatches && reg.digestMatches, true);
  assert.deepEqual(
    calls.map((c) => `${c.method} ${c.url.replace(GW, "")}`),
    ["POST /api/records/import", `POST /api/records/versions/${h(7)}/corrections`, "GET /api/records", `GET /api/records/versions/${h(9)}/registration`],
  );
  assert.ok(calls.every((c) => c.headers.Authorization === "Bearer tok-rec"));
  assert.deepEqual(calls[0].body, bundle);
});

// ---------------------------------------------------------------------------
// Gateway wallet challenge
// ---------------------------------------------------------------------------

const challenge = (over = {}) => {
  const nonce = "ab".repeat(16);
  const address = over.address ?? PATIENT;
  const host = over.host ?? "localhost:5175";
  const chainId = over.chainId ?? 31337;
  return {
    message: `${host} wants you to sign in with your Ethereum account:\n${address}\n\nSign in to CareConsent.\n\nURI: http://${host}\nVersion: 1\nChain ID: ${chainId}\nNonce: ${nonce}\nIssued At: 2026-12-06T10:00:00.000Z\nExpiration Time: 2026-12-06T10:05:00.000Z`,
    nonce,
    domain: host,
    uri: `http://${host}`,
    address,
    chainId,
    issuedAt: "2026-12-06T10:00:00.000Z",
    expiresAt: "2026-12-06T10:05:00.000Z",
    challengeToken: "ct-secret",
  };
};

test("a gateway challenge is signed only if it names this site, this account and this chain", async () => {
  const svc = wallet.createGatewayChallengeService();
  for (const bad of [challenge({ host: "evil.example" }), challenge({ address: OTHER }), challenge({ chainId: 1 })]) {
    reply = () => ({ status: 200, body: bad });
    await assert.rejects(svc.requestChallenge(PATIENT, 31337n), /does not match/);
  }
  reply = () => ({ status: 200, body: challenge() });
  calls = [];
  const c = await svc.requestChallenge(PATIENT, 31337n);
  assert.deepEqual(calls[0].body, { address: PATIENT, chainId: 31337 });
  assert.equal(calls[0].headers.Authorization, undefined, "the challenge is public");
  assert.equal(c.nonce, "ab".repeat(16));
  assert.ok(!c.message.includes("ct-secret"), "the challenge token is not part of the signed text");
});

test("verify sends nonce, message, signature and challenge token once, and the role comes from the gateway", async () => {
  const svc = wallet.createGatewayChallengeService();
  reply = () => ({ status: 200, body: challenge() });
  const c = await svc.requestChallenge(PATIENT, 31337n);
  calls = [];
  reply = () => ({ status: 200, body: { token: "session-tok", tokenType: "Bearer", address: PATIENT, role: "clinician", chainId: 31337, signedInAt: "2026-12-06T10:01:00.000Z", expiresAt: "2026-12-06T10:31:00.000Z" } });
  const s = await svc.verify(c, "0xsig");
  assert.deepEqual(calls[0].body, { nonce: c.nonce, message: c.message, signature: "0xsig", challengeToken: "ct-secret" });
  assert.equal(s.verifiedBy, "gateway");
  assert.equal(s.role, "clinician", "the gateway's role, not the browser's guess");
  await assert.rejects(svc.verify(c, "0xsig"), /already used/, "the challenge token is single-use in the browser too");
});

test("gateway sign-in failures get their own fixed wording", async () => {
  const cases = [
    [403, /no CareConsent role/],
    [401, /did not accept this sign-in/],
    [422, /refused this sign-in request/],
    [503, /not reachable/],
  ];
  for (const [status, re] of cases) {
    const svc = wallet.createGatewayChallengeService();
    reply = () => ({ status: 200, body: challenge() });
    const c = await svc.requestChallenge(PATIENT, 31337n);
    reply = () => ({ status, body: { message: "server detail" } });
    await assert.rejects(svc.verify(c, "0xsig"), re);
  }
  const svc = wallet.createGatewayChallengeService();
  reply = () => ({ status: 200, body: challenge() });
  const c = await svc.requestChallenge(PATIENT, 31337n);
  reply = () => ({ status: 200, body: { token: "t", address: PATIENT, role: "admin", chainId: 31337 } });
  await assert.rejects(svc.verify(c, "0xsig"), /does not match/, "an unknown role is refused");
});

test("a gateway without the sign-in API is named as such; real sign-in failures keep their own wording", async () => {
  // The challenge is public on a gateway that offers wallet sign-in, so 401 there (its security filter
  // refusing an unknown path, as main's backend does before gateway_api), 404 or 405 mean "not offered".
  for (const status of [401, 404, 405]) {
    const svc = wallet.createGatewayChallengeService();
    reply = () => ({ status, body: { message: "server detail" } });
    const e = await svc.requestChallenge(PATIENT, 31337n).catch((x) => x);
    assert.match(e.message, /does not offer wallet sign-in/, `challenge ${status}`);
    assert.doesNotMatch(e.message, /did not accept|expired|already used/, `challenge ${status} is not called a rejected sign-in`);
  }
  // Other challenge failures stay what they are.
  for (const [status, re] of [[422, /refused this sign-in request/], [503, /not reachable/], [500, /could not complete the sign-in/]]) {
    const svc = wallet.createGatewayChallengeService();
    reply = () => ({ status, body: {} });
    await assert.rejects(svc.requestChallenge(PATIENT, 31337n), re, `challenge ${status}`);
  }
  const offline = wallet.createGatewayChallengeService();
  reply = () => "network";
  await assert.rejects(offline.requestChallenge(PATIENT, 31337n), /not reachable/, "no gateway at all is unreachable, not missing sign-in");
  // A real rejection comes from /verify after a valid challenge: still "did not accept".
  for (const status of [401, 404]) {
    const svc = wallet.createGatewayChallengeService();
    reply = () => ({ status: 200, body: challenge() });
    const c = await svc.requestChallenge(PATIENT, 31337n);
    reply = () => ({ status, body: {} });
    const e = await svc.verify(c, "0xsig").catch((x) => x);
    assert.doesNotMatch(e.message, /does not offer wallet sign-in/, `verify ${status} after a valid challenge is not "not offered"`);
  }
});

test("logout tells the gateway and forgets the token", async () => {
  const svc = wallet.createGatewayChallengeService();
  reply = () => ({ status: 200, body: challenge() });
  const c = await svc.requestChallenge(PATIENT, 31337n);
  reply = () => ({ status: 200, body: { token: "tok-logout", address: PATIENT, role: "patient", chainId: 31337, signedInAt: "x", expiresAt: "y" } });
  await svc.verify(c, "0xsig");
  calls = [];
  reply = () => ({ status: 204 });
  await wallet.gatewayLogout();
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, `${GW}/api/auth/logout`);
  assert.equal(calls[0].headers.Authorization, "Bearer tok-logout");
  await wallet.gatewayLogout();
  assert.equal(calls.length, 1, "nothing to log out the second time");
});

// ---------------------------------------------------------------------------
// GET /api/receipts (IR-03)
// ---------------------------------------------------------------------------

const AQID_DIGEST = "0x039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81";
const GATEWAY_ADDR = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";
const gatewayReceipt = (extra = {}) => ({
  releaseId: h(0xa1).toUpperCase().replace("0X", "0x"),
  grantId: h(0xb1),
  gateway: GATEWAY_ADDR,
  grantee: OTHER,
  purpose: 1,
  receiptCommitment: AQID_DIGEST,
  recordedAt: 1796000000,
  encryptedReceipt: "AQID",
  details: { versionIds: [h(1)], releasedAt: 1796000000, kind: "clinical-query", templateId: "T1", requestId: null },
  deliveryStatus: "released",
  // Fields the gateway adds that the browser does not rely on.
  settlement: null,
  verification: "verified",
  notice: "A receipt records an authorised gateway release attempt.",
  ...extra,
});

test("GET /api/receipts is called with the patient session and maps onto AccessReceipt", async () => {
  calls = [];
  gw.setGatewayToken("tok-rcpt");
  reply = () => ({ status: 200, body: [gatewayReceipt()] });
  const [r] = await receiptsApi.loadReceipts();
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, `${GW}/api/receipts`);
  assert.equal(calls[0].method, "GET");
  assert.equal(calls[0].headers.Authorization, "Bearer tok-rcpt");
  assert.equal(r.releaseId, h(0xa1));
  assert.equal(r.encryptedReceipt, "AQID");
  assert.equal(r.deliveryStatus, "released");
  assert.deepEqual(r.details, { versionIds: [h(1)], releasedAt: 1796000000 });
  assert.equal("verification" in r, false, "the gateway's own verdict is not taken over");
  assert.deepEqual(verifier.verifyRelease(AQID_DIGEST, r), { kind: "verified" });
});

test("receipts the gateway cannot fully describe keep null fields as absent, never invented", () => {
  const [r] = receiptsApi.parseGatewayReceipts([
    gatewayReceipt({ details: null, recordedAt: null, gateway: null, deliveryStatus: "not-sent" }),
  ]);
  assert.equal(r.details, undefined);
  assert.equal(r.recordedAt, null, "an unknown time stays unknown, never 0 (1970)");
  assert.equal(r.gateway, null, "an unknown gateway stays unknown, never the zero address");
  assert.equal(r.deliveryStatus, "not-sent");
  // The check still runs on the bytes alone.
  assert.deepEqual(verifier.verifyRelease(AQID_DIGEST, r), { kind: "verified" });
});

test("a malformed encryptedReceipt string reaches the verifier and fails there", () => {
  const [r] = receiptsApi.parseGatewayReceipts([gatewayReceipt({ encryptedReceipt: "AQI" })]);
  assert.deepEqual(verifier.verifyRelease(AQID_DIGEST, r), { kind: "failed", reason: "receipt-altered" });
});

test("a malformed receipts answer is refused as unavailable, never shown partly", () => {
  for (const body of [
    {},
    [gatewayReceipt({ releaseId: "0x12" })],
    [gatewayReceipt({ purpose: 3 })],
    [gatewayReceipt({ deliveryStatus: "delivered" })],
    [gatewayReceipt({ encryptedReceipt: 42 })],
    [gatewayReceipt({ details: { versionIds: "x", releasedAt: 1 } })],
  ]) {
    assert.throws(() => receiptsApi.parseGatewayReceipts(body), gw.ServiceUnavailableError, JSON.stringify(body).slice(0, 80));
  }
});

test("a gateway without the receipts endpoint (404) is 'not offered'; other failures keep their own type", async () => {
  gw.setGatewayToken("tok-rcpt-2");
  reply = () => ({ status: 404, body: {} });
  await assert.rejects(receiptsApi.loadReceipts(), gw.NotOfferedError);
  reply = () => ({ status: 403, body: {} });
  await assert.rejects(receiptsApi.loadReceipts(), gw.AccessDeniedError);
  reply = () => ({ status: 503, body: {} });
  await assert.rejects(receiptsApi.loadReceipts(), gw.ServiceUnavailableError);
});
