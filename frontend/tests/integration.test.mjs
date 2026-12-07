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
