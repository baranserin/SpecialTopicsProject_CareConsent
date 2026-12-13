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
  requests: "src/api/requests.ts",
  research: "src/api/research.ts",
  scopeMatch: "src/chain/scopeMatch.ts",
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

// ---------------------------------------------------------------------------
// Access requests (S3, S5, FR-10, FR-14, IR-02)
// ---------------------------------------------------------------------------

const CLIN = "0x90f79bf6eb2c4f870365e785982e1f101e93b906";
const treatmentItem = (over = {}) => ({
  requestId: h(0xa0), kind: "treatment", requester: CLIN, requesterLabel: "Clinician 0x90f7…b906",
  patient: PATIENT.toLowerCase(), purpose: 1, versionIds: [h(1), h(2)], requestedAt: 1800000000, requestedDays: 30,
  status: "pending", grantId: null, scopeCommitment: null, studyPurpose: null, fields: null, expiresAt: null, fee: null, ...over,
});
const researchItem = (over = {}) => ({
  requestId: h(0xb0), kind: "research", requester: "0x15d34aaf54267db7d7c367839aaf71a00a2c6a65", requesterLabel: "Researcher 0x15d3…6a65",
  patient: PATIENT.toLowerCase(), purpose: 2, versionIds: [h(1)], requestedAt: 1800000000, requestedDays: null,
  status: "funded", grantId: null, scopeCommitment: h(0xc0), studyPurpose: "Synthetic antibiotic exposure study",
  fields: ["effectivePeriod", "medicationCodeableConcept"], expiresAt: 1800600000, fee: "50", ...over,
});

test("GET /api/access-requests is read with the session; treatment and research items keep their own fields", async () => {
  calls = [];
  M.gw.setGatewayToken("tok-req");
  reply = () => ({ status: 200, body: [treatmentItem(), researchItem()] });
  const [t, r] = await M.requests.loadAccessRequests();
  assert.equal(calls[0].url, `${GW}/api/access-requests`);
  assert.equal(calls[0].headers.Authorization, "Bearer tok-req");
  assert.equal(t.kind, "treatment");
  assert.equal(t.requestedDays, 30);
  assert.equal(t.fee, null);
  assert.equal(r.kind, "research");
  assert.equal(r.fee, 50n, "the fee is read as an exact integer of test credits");
  assert.equal(r.requestedDays, null);
  assert.deepEqual(r.fields, ["effectivePeriod", "medicationCodeableConcept"]);
});

test("every treatment state from the gateway is accepted: pending, refused, active, expired, revoked", () => {
  for (const status of ["pending", "refused", "active", "expired", "revoked"]) {
    assert.equal(M.requests.parseAccessRequests([treatmentItem({ status })])[0].status, status);
  }
});

test("an unreadable request refuses the whole list (never a partial list)", () => {
  const bad = [
    {}, [treatmentItem({ kind: "other" })], [treatmentItem({ status: "approved" })], [treatmentItem({ versionIds: [] })],
    [treatmentItem({ requester: "0x12" })], [treatmentItem({ purpose: 2 })], [researchItem({ status: "pending" })],
    [researchItem({ fee: "-5" })], [treatmentItem({ requestedDays: 0 })], [treatmentItem({ grantId: "0x1" })],
  ];
  for (const b of bad) assert.throws(() => M.requests.parseAccessRequests(b), M.gw.ServiceUnavailableError, JSON.stringify(b).slice(0, 80));
});

test("send, refuse and link call the documented endpoints with only the documented fields", async () => {
  M.gw.setGatewayToken("tok-req");
  calls = [];
  reply = () => ({ status: 201, body: treatmentItem() });
  await M.requests.createTreatmentRequest(PATIENT, [h(1), h(2)], 7);
  assert.equal(calls[0].url, `${GW}/api/access-requests`);
  assert.deepEqual(calls[0].body, { patient: PATIENT, purpose: "treatment", versionIds: [h(1), h(2)], requestedDays: 7 });
  calls = [];
  reply = () => ({ status: 200, body: treatmentItem({ status: "refused" }) });
  assert.equal((await M.requests.refuseRequest(h(0xa0))).status, "refused");
  assert.equal(calls[0].url, `${GW}/api/access-requests/${h(0xa0)}/refuse`);
  assert.equal(calls[0].method, "POST");
  calls = [];
  reply = () => ({ status: 200, body: treatmentItem({ status: "active", grantId: h(0x6a) }) });
  const linked = await M.requests.linkGrantToRequest(h(0xa0), h(0x6a));
  assert.equal(calls[0].url, `${GW}/api/access-requests/${h(0xa0)}/grant`);
  assert.deepEqual(calls[0].body, { grantId: h(0x6a) });
  assert.equal(linked.status, "active");
});

// ---------------------------------------------------------------------------
// Research terms, export and settlement (S9, S10, K3, K4, TC-RES, TC-ERR-002/003)
// ---------------------------------------------------------------------------

const exportBody = (over = {}) => ({
  code: "OK", releaseId: h(0xe1), requestId: h(0xb0), grantId: h(0x6b), studyPurpose: "Synthetic antibiotic exposure study",
  fields: ["effectivePeriod", "medicationCodeableConcept"],
  records: [{ version: h(1), resourceType: "MedicationStatement", medicationCodeableConcept: { coding: [{ code: "J01XE01" }] }, effectivePeriod: { start: "2026-03-02", end: "2026-03-09" } }],
  provenance: {}, receipt: { receiptCommitment: h(0xe2), anchorBlock: 42, transactionHash: h(0xe3) }, settlement: "pending", notice: "…", ...over,
});

test("terms are sent once to the documented endpoint with the purpose trimmed, the fields and the funded versions", async () => {
  M.gw.setGatewayToken("tok-r");
  calls = [];
  reply = () => ({ status: 200, body: researchItem() });
  await M.research.sendTerms(h(0xb0), "  Synthetic antibiotic exposure study ", ["effectivePeriod"], [h(1)]);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, `${GW}/api/research-requests/${h(0xb0)}/terms`);
  assert.deepEqual(calls[0].body, { studyPurpose: "Synthetic antibiotic exposure study", fields: ["effectivePeriod"], versionIds: [h(1)] });
});

test("the study purpose follows the gateway rule (8–500 characters of plain text)", () => {
  assert.ok(M.research.checkStudyPurpose("short"));
  assert.equal(M.research.checkStudyPurpose("A real study purpose"), null);
  assert.ok(M.research.checkStudyPurpose("x".repeat(501)));
  assert.ok(M.research.checkStudyPurpose("bad control char"));
});

test("the field list offered equals the gateway's research allowlist and holds no direct identifier", () => {
  const ids = M.research.RESEARCH_FIELDS.map((f) => f.id).sort();
  assert.deepEqual(ids, ["abatementDateTime", "category", "clinicalStatus", "code", "criticality", "effectiveDateTime", "effectivePeriod", "interpretation", "medicationCodeableConcept", "onsetDateTime", "status", "valueQuantity", "verificationStatus"]);
  for (const bad of ["subject", "identifier", "name", "note", "patient"]) assert.ok(!ids.includes(bad));
});

test("research field check: a medication field gives no value for observations; only certain cases are reported", () => {
  const types = { a: "Observation", b: "Observation", c: "MedicationStatement", d: null };
  const typeOf = (v) => types[v] ?? null;
  const { versionsWithoutFields, FIELDS_BY_TYPE } = M.research;
  // The manual case: Medication (code) asked for over two observations (Fatigue, Walking distance).
  assert.deepEqual(versionsWithoutFields(["a", "b"], ["medicationCodeableConcept"], typeOf), ["a", "b"]);
  assert.deepEqual(versionsWithoutFields(["a", "c"], ["medicationCodeableConcept"], typeOf), ["a"]);
  assert.deepEqual(versionsWithoutFields(["a", "b"], ["code", "valueQuantity"], typeOf), []);
  // An unknown type is never reported (no guessing).
  assert.deepEqual(versionsWithoutFields(["d", "x"], ["criticality"], typeOf), []);
  // Every per-type field is one the gateway allows for research.
  const allowed = new Set(M.research.RESEARCH_FIELDS.map((f) => f.id));
  for (const fs of Object.values(FIELDS_BY_TYPE)) for (const f of fs) assert.ok(allowed.has(f), f);
});

test("a failed terms send always says the request stays funded; each failure class has its own text", () => {
  const msgs = [new M.gw.GatewayAuthError("x"), new M.gw.AccessDeniedError("x"), new M.gw.ValidationError("x"), new M.gw.ServiceUnavailableError("x")].map(M.research.termsErrorMessage);
  assert.equal(new Set(msgs).size, 4);
  for (const m of msgs.slice(0, 1).concat(msgs.slice(2))) assert.match(m, /stays funded/);
});

test("the export sends only requestId and grantId and is read strictly", async () => {
  M.gw.setGatewayToken("tok-r");
  calls = [];
  reply = () => ({ status: 200, body: exportBody() });
  const r = await M.research.runExport(h(0xb0), h(0x6b));
  assert.equal(calls[0].url, `${GW}/api/research/exports`);
  assert.deepEqual(calls[0].body, { requestId: h(0xb0), grantId: h(0x6b) });
  assert.equal(r.records.length, 1);
  assert.equal(r.settlement, "pending");
});

test("an export holding a field outside the approved list, another request or an unknown settlement is refused, never shown", () => {
  const bad = [
    exportBody({ records: [{ version: h(1), resourceType: "MedicationStatement", subject: { reference: "Patient/p01" } }] }),
    exportBody({ records: [{ version: h(1), identifier: [{ value: "MRN" }] }] }),
    exportBody({ requestId: h(0xb1) }), exportBody({ grantId: h(0x6c) }), exportBody({ code: "NO_MATCH" }),
    exportBody({ settlement: "paid" }), exportBody({ receipt: {} }), exportBody({ releaseId: "0x12" }),
  ];
  for (const b of bad) assert.throws(() => M.research.parseExport(b, h(0xb0), h(0x6b)), M.gw.ServiceUnavailableError);
});

test("export failures are classified: 403 denied (incl. a second export), 409 integrity, 422 invalid, 401 signed out, 503 unavailable", () => {
  const c = M.research.classifyExportFailure;
  assert.equal(c(new M.gw.AccessDeniedError("x")), "denied");
  assert.equal(c(new M.gw.IntegrityError("x")), "integrity");
  assert.equal(c(new M.gw.ValidationError("x")), "invalid");
  assert.equal(c(new M.gw.GatewayAuthError("x")), "signed-out");
  assert.equal(c(new M.gw.ServiceUnavailableError("x")), "unavailable");
});

test("the settlement retry posts to the release and accepts only the documented states", async () => {
  M.gw.setGatewayToken("tok-r");
  for (const settlement of ["pending", "settled", "withheld", "failed", "uncertain"]) {
    calls = [];
    reply = () => ({ status: 200, body: { releaseId: h(0xe1), requestId: h(0xb0), deliveryStatus: "released", settlement, transactionHash: null } });
    assert.equal((await M.research.checkSettlement(h(0xe1))).settlement, settlement);
    assert.equal(calls[0].url, `${GW}/api/research/exports/${h(0xe1)}/settlement`);
    assert.equal(calls[0].method, "POST");
  }
  reply = () => ({ status: 200, body: { releaseId: h(0xe1), settlement: "done" } });
  await assert.rejects(M.research.checkSettlement(h(0xe1)), M.gw.ServiceUnavailableError);
});

test("the researcher's stage follows chain and gateway facts: terms, then approval, then one export", () => {
  const st = (o) => M.research.researchStage({ funded: true, hasTerms: false, activeResearchGrant: false, exportRelease: false, ...o });
  assert.equal(st({}), "needs-terms");
  assert.equal(st({ activeResearchGrant: true }), "needs-terms", "a grant without terms cannot be exported");
  assert.equal(st({ hasTerms: true }), "awaiting-approval");
  assert.equal(st({ hasTerms: true, activeResearchGrant: true }), "ready-to-export");
  assert.equal(st({ hasTerms: true, activeResearchGrant: true, exportRelease: true }), "exported", "no second export button");
  assert.equal(st({ funded: false, hasTerms: true, activeResearchGrant: true }), "closed");
});

test("CC-13: the export panel says 'Paid' only when the page's chain data holds the settlement", () => {
  const d = M.research.displayedSettlement;
  assert.equal(d("settled", false), "pending", "a gateway 'settled' waits for the chain data the list is read from");
  assert.equal(d("pending", true), "settled", "the chain decides once it holds the settlement");
  assert.equal(d("settled", true), "settled");
  assert.equal(d("withheld", false), "withheld", "a withheld or failed payment is never hidden");
  assert.equal(d("failed", false), "failed");
  assert.equal(d("uncertain", false), "uncertain");
  assert.equal(d("settled", undefined), "settled", "without chain data the gateway's state is shown as is");
});

test("exported values are rendered readably", () => {
  const r = M.research.renderExportValue;
  assert.equal(r({ coding: [{ code: "J01XE01" }] }), "J01XE01");
  assert.equal(r({ start: "2026-03-02", end: "2026-03-09" }), "2026-03-02 – 2026-03-09");
  assert.equal(r({ value: 7.1, unit: "%" }), "7.1 %");
  assert.equal(r("completed"), "completed");
});

test("terms drafts live in session storage under the researcher's address and are removed when a session ends", () => {
  const mapStorage = () => {
    const m = new Map();
    return {
      get length() { return m.size; },
      key: (i) => [...m.keys()][i] ?? null,
      getItem: (k) => (m.has(k) ? m.get(k) : null),
      setItem: (k, v) => m.set(k, String(v)),
      removeItem: (k) => m.delete(k),
      keys: () => [...m.keys()],
    };
  };
  const savedLocal = globalThis.localStorage, savedSession = globalThis.sessionStorage;
  const local = mapStorage(), session = mapStorage();
  globalThis.localStorage = local;
  globalThis.sessionStorage = session;
  try {
    const A = "0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65", B = "0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc";
    const d = { requestId: h(0xd1), studyPurpose: "Synthetic medication-use study", fields: ["medicationCodeableConcept"], versionIds: [h(1)] };
    M.research.saveTermsDraft(A, d);
    assert.equal(local.length, 0, "nothing is written to localStorage");
    assert.deepEqual(session.keys(), [`careconsent.terms.${A.toLowerCase()}.${h(0xd1)}`]);
    assert.deepEqual(M.research.loadTermsDraft(A.toLowerCase(), h(0xd1).toUpperCase().replace("0X", "0x")), d, "same researcher, any letter case");
    assert.equal(M.research.loadTermsDraft(B, h(0xd1)), null, "another account in the same browser does not get the draft");
    // A draft stored under one request id is never returned for another.
    session.setItem(`careconsent.terms.${A.toLowerCase()}.${h(0xd2)}`, JSON.stringify(d));
    assert.equal(M.research.loadTermsDraft(A, h(0xd2)), null);
    M.research.clearTermsDraft(A, h(0xd1));
    assert.equal(M.research.loadTermsDraft(A, h(0xd1)), null, "removed once the gateway has the terms");
    // Session end: every draft goes, including one an earlier build left in localStorage; other keys stay.
    M.research.saveTermsDraft(B, { ...d, requestId: h(0xd3) });
    local.setItem(`careconsent.terms.${h(0xd4)}`, JSON.stringify(d));
    local.setItem("unrelated", "1");
    M.research.clearAllTermsDrafts();
    assert.deepEqual(session.keys(), []);
    assert.deepEqual(local.keys(), ["unrelated"]);
  } finally {
    globalThis.localStorage = savedLocal;
    globalThis.sessionStorage = savedSession;
  }
});

test("duplicate guard: an identical pending request is found, anything else is not", () => {
  const base = { requestId: h(0xa1), kind: "treatment", patient: PATIENT, versionIds: [h(1), h(2)], requestedDays: 30, requestedAt: 100, status: "pending", grantId: null };
  const draft = { patient: PATIENT.toLowerCase(), versionIds: [h(2), h(1)], requestedDays: 30 };
  assert.equal(M.requests.findOpenDuplicate([base], draft)?.requestId, h(0xa1), "same patient, same versions in any order, same days");
  assert.equal(M.requests.findOpenDuplicate([{ ...base, requestedDays: 7 }], draft), null, "another duration is a different request");
  assert.equal(M.requests.findOpenDuplicate([{ ...base, versionIds: [h(1)] }], draft), null, "fewer versions is a different request");
  assert.equal(M.requests.findOpenDuplicate([{ ...base, status: "refused" }], draft), null, "an answered request is no duplicate");
  assert.equal(M.requests.findOpenDuplicate([{ ...base, grantId: h(0xf1) }], draft), null, "an approved request is no duplicate");
  assert.equal(M.requests.findOpenDuplicate([{ ...base, kind: "research" }], draft), null, "research requests are separate");
});

test("uncertain send: the retry adopts a request the gateway stored meanwhile, never an older one", () => {
  const old = { requestId: h(0xb1), kind: "treatment", patient: PATIENT, versionIds: [h(1)], requestedDays: 1, requestedAt: 50, status: "pending", grantId: null };
  const fresh = { ...old, requestId: h(0xb2), requestedAt: 60 };
  const draft = { patient: PATIENT, versionIds: [h(1)], requestedDays: 1 };
  const before = new Set([h(0xb1)]);
  assert.equal(M.requests.recordedSince(before, [old], draft), null, "nothing new: send again");
  assert.equal(M.requests.recordedSince(before, [old, fresh], draft)?.requestId, h(0xb2), "the stored one is shown instead of a second send");
  assert.equal(M.requests.recordedSince(before, [old, { ...fresh, requestedDays: 7 }], draft), null, "a different new request is not adopted");
  assert.deepEqual(M.requests.newestFirst([old, fresh]).map((r) => r.requestId), [h(0xb2), h(0xb1)]);
});

test("approved count: the subset of requested versions that reproduces the grant commitment", () => {
  const ids = [h(1), h(2), h(3)];
  const commit = (v) => M.models.computeScopeCommitment(PATIENT, v);
  assert.deepEqual(M.scopeMatch.matchScopeSubset(PATIENT, ids, commit([h(2)])), [h(2)], "one of three approved");
  assert.deepEqual(M.scopeMatch.matchScopeSubset(PATIENT, ids, commit(ids)), ids, "all approved");
  assert.equal(M.scopeMatch.matchScopeSubset(PATIENT, ids, commit([h(4)])), null, "a list outside the request is never claimed");
  assert.equal(M.scopeMatch.matchScopeSubset(PATIENT, ids, h(0x99)), null);
});
