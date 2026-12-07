/**
 * Logic tests for the gateway features wired after IR-03: scope registration (IR-02), and the modules
 * added on later branches. The real sources are bundled with esbuild in live mode (VITE_USE_MOCK=false);
 * `fetch` is replaced by a recorder, so no gateway runs. The real gateway is exercised by
 * tests/gateway/flows.mjs.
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
const h = (n) => "0x" + n.toString(16).padStart(64, "0");

const storage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
globalThis.localStorage = storage;
globalThis.sessionStorage = storage;
globalThis.window = { location: { host: "localhost:5175", origin: "http://localhost:5175" } };

let calls = [];
let reply = () => ({ status: 200, body: {} });
globalThis.fetch = async (url, init = {}) => {
  const call = { url: String(url), method: init.method ?? "GET", headers: init.headers ?? {}, body: init.body ? JSON.parse(init.body) : undefined };
  calls.push(call);
  const r = reply(call);
  if (r === "network") throw new TypeError("Failed to fetch");
  return new Response(r.status === 204 ? null : JSON.stringify(r.body ?? {}), { status: r.status, headers: { "content-type": "application/json" } });
};

const M = {};
let dir;
const ENTRIES = {
  gw: "src/api/gateway.ts",
  models: "src/types/models.ts",
  scopes: "src/api/scopes.ts",
  queries: "src/api/clinicalQueries.ts",
};
before(async () => {
  dir = mkdtempSync(join(tmpdir(), "careconsent-integration-logic-"));
  await build({
    absWorkingDir: root,
    entryPoints: ENTRIES,
    bundle: true,
    splitting: true,
    platform: "node",
    format: "esm",
    outdir: dir,
    outExtension: { ".js": ".mjs" },
    logLevel: "silent",
    define: { "import.meta.env": JSON.stringify({ VITE_USE_MOCK: "false", VITE_GATEWAY_URL: GW + "/" }) },
  });
  for (const name of Object.keys(ENTRIES)) M[name] = await import(pathToFileURL(join(dir, `${name}.mjs`)).href);
});
after(() => rmSync(dir, { recursive: true, force: true }));

// ---------------------------------------------------------------------------
// Scope registration (IR-02)
// ---------------------------------------------------------------------------

test("scope registration posts the selected list with the patient session and accepts the matching commitment", async () => {
  calls = [];
  M.gw.setGatewayToken("tok-scope");
  const ids = [h(2), h(1)];
  const commitment = M.models.computeScopeCommitment(PATIENT, ids);
  reply = () => ({ status: 200, body: { scopeCommitment: commitment, patient: PATIENT.toLowerCase(), versionIds: [h(1), h(2)] } });
  const r = await M.scopes.registerScope(PATIENT, ids);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, `${GW}/api/scopes`);
  assert.equal(calls[0].method, "POST");
  assert.equal(calls[0].headers.Authorization, "Bearer tok-scope");
  assert.deepEqual(calls[0].body, { versionIds: ids }, "only the version list is sent, never an owner field");
  assert.equal(r.scopeCommitment, commitment);
});

test("a different commitment from the gateway stops before signing", async () => {
  M.gw.setGatewayToken("tok-scope");
  reply = () => ({ status: 200, body: { scopeCommitment: h(9), patient: PATIENT, versionIds: [h(1)] } });
  await assert.rejects(M.scopes.registerScope(PATIENT, [h(1)]), M.scopes.ScopeMismatchError);
});

test("an unreadable scope answer is refused as unavailable", async () => {
  M.gw.setGatewayToken("tok-scope");
  for (const body of [{}, { scopeCommitment: "0x12", versionIds: [] }, { scopeCommitment: h(1), versionIds: ["x"] }]) {
    reply = () => ({ status: 200, body });
    await assert.rejects(M.scopes.registerScope(PATIENT, [h(1)]), M.gw.ServiceUnavailableError);
  }
});

test("each scope failure has its own wording, and every one says nothing was signed", async () => {
  M.gw.setGatewayToken("tok-scope");
  const seen = new Set();
  for (const [status, type] of [[403, M.gw.AccessDeniedError], [422, M.gw.ValidationError], [503, M.gw.ServiceUnavailableError], [401, M.gw.GatewayAuthError]]) {
    M.gw.setGatewayToken("tok-scope");
    reply = () => ({ status, body: {} });
    const e = await M.scopes.registerScope(PATIENT, [h(1)]).catch((x) => x);
    assert.ok(e instanceof type, `${status}`);
    const msg = M.scopes.scopeErrorMessage(e);
    assert.match(msg, /Nothing was signed|nothing was signed/);
    seen.add(msg);
  }
  reply = () => "network";
  M.gw.setGatewayToken("tok-scope");
  const unreachable = M.scopes.scopeErrorMessage(await M.scopes.registerScope(PATIENT, [h(1)]).catch((x) => x));
  assert.equal(seen.size, 4, "403, 422, 503 and 401 each get their own wording");
  assert.ok(seen.has(unreachable), "an unreachable gateway is worded as unavailable, like 503");
});

// ---------------------------------------------------------------------------
// Clinical queries (S6, S7, S12, TC-QRY-002)
// ---------------------------------------------------------------------------

const GRANT = h(0x6a);
const queryAnswer = (over = {}) => ({
  code: "OK", releaseId: h(0x77), templateId: "T1", grantId: GRANT, patient: PATIENT,
  window: { start: "2025-12-08T00:00:00Z", end: "2026-12-08T00:00:00Z" },
  columns: ["version", "code", "label", "status", "periodStart", "periodEnd", "recordedAt"],
  rows: [{ version: h(1), code: "J01CA04", label: "Amoxicillin", status: "completed", periodStart: "2026-03-02T00:00:00Z", recordedAt: "2026-03-02T09:00:00Z" }],
  provenance: { activity: "urn:x", type: "cc:QueryActivity", used: [h(1), h(2)], wasDerivedFrom: [h(1)] },
  receipt: { receiptCommitment: h(0x88), anchorBlock: 42, transactionHash: "0xabc" },
  notice: "…",
  ...over,
});

test("a query sends only the grant and the patient to POST /api/queries/{T} and reads the anchored answer", async () => {
  calls = [];
  M.gw.setGatewayToken("tok-q");
  reply = () => ({ status: 200, body: queryAnswer() });
  const r = await M.queries.runTemplate("T1", GRANT, PATIENT);
  assert.equal(calls[0].url, `${GW}/api/queries/T1`);
  assert.equal(calls[0].method, "POST");
  assert.deepEqual(calls[0].body, { grantId: GRANT, patient: PATIENT }, "no window, query text or other field is sent");
  assert.equal(r.code, "OK");
  assert.equal(r.rows.length, 1);
  assert.equal(r.rows[0].periodEnd, undefined, "a value that is not recorded stays absent");
  assert.equal(r.receipt.anchorBlock, 42);
  assert.deepEqual(r.provenance.used, [h(1), h(2)]);
});

test("NO_MATCH is an empty answer with its own code, not a denial", async () => {
  M.gw.setGatewayToken("tok-q");
  reply = () => ({ status: 200, body: queryAnswer({ code: "NO_MATCH", rows: [], templateId: "T2", window: null, columns: ["version", "code", "label", "status", "onsetAt", "recordedAt"] }) });
  const r = await M.queries.runTemplate("T2", GRANT, PATIENT);
  assert.equal(r.code, "NO_MATCH");
  assert.deepEqual(r.rows, []);
  assert.equal(r.window, null);
});

test("an answer that is malformed, for another question or grant, or with extra columns is refused as a whole", () => {
  const bad = [
    queryAnswer({ code: "MAYBE" }),
    queryAnswer({ templateId: "T2" }),
    queryAnswer({ grantId: h(0x6b) }),
    queryAnswer({ releaseId: "0x1" }),
    queryAnswer({ rows: [{ version: h(1), subject: "Patient/P01" }] }),
    queryAnswer({ rows: [{ version: h(1), label: 5 }] }),
    queryAnswer({ code: "NO_MATCH" }),
    queryAnswer({ code: "OK", rows: [] }),
    queryAnswer({ receipt: { anchorBlock: 1 } }),
    queryAnswer({ provenance: { used: ["x"] } }),
  ];
  for (const b of bad) assert.throws(() => M.queries.parseQueryResult(b, "T1", GRANT), M.gw.ServiceUnavailableError, JSON.stringify(b).slice(0, 80));
});

test("query failures are told apart: revoked, expired, denied, unavailable, integrity, invalid and signed out", async () => {
  const G = M.models.GrantStatus;
  const run = async (status) => {
    M.gw.setGatewayToken("tok-q");
    reply = () => (status === "network" ? "network" : { status, body: { code: "X" } });
    return M.queries.runTemplate("T1", GRANT, PATIENT).catch((e) => e);
  };
  const denied = await run(403);
  assert.deepEqual(M.queries.classifyQueryFailure(denied, { status: G.Revoked, revokedAt: 100, expiresAt: 200 }), { kind: "revoked", at: 100 });
  assert.deepEqual(M.queries.classifyQueryFailure(denied, { status: G.Expired, revokedAt: 0, expiresAt: 200 }), { kind: "expired", at: 200 });
  assert.deepEqual(M.queries.classifyQueryFailure(denied, { status: G.Active, revokedAt: 0, expiresAt: 200 }), { kind: "denied" });
  assert.deepEqual(M.queries.classifyQueryFailure(denied, null), { kind: "denied" });
  assert.equal(M.queries.classifyQueryFailure(await run(503), null).kind, "unavailable");
  assert.equal(M.queries.classifyQueryFailure(await run("network"), null).kind, "unavailable");
  assert.equal(M.queries.classifyQueryFailure(await run(409), null).kind, "integrity");
  assert.equal(M.queries.classifyQueryFailure(await run(422), null).kind, "invalid");
  assert.equal(M.queries.classifyQueryFailure(await run(401), null).kind, "signed-out");
});

test("the query service counts as connected only with a real gateway", () => {
  assert.equal(M.queries.QUERY_SERVICE_CONNECTED, true);
});
