/**
 * Logic tests for the pure frontend rules. They bundle the real TypeScript sources with esbuild and
 * run them with Node's built-in test runner, so nothing is re-implemented here.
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
import { sha256, toUtf8Bytes } from "ethers";

const root = fileURLToPath(new URL("..", import.meta.url));
const h = (n) => "0x" + n.toString(16).padStart(64, "0");
const PATIENT = "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC";
const OTHER = "0x90F79bf6EB2c4f870365E785982E1f101E93b906";

// grantMemory removes a legacy localStorage key; a minimal stand-in lets the test watch it.
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => void store.set(k, String(v)),
  removeItem: (k) => void store.delete(k),
};

let receipts, models, memory, roles, view, queries, health, rview, rapi, dir;
before(async () => {
  dir = mkdtempSync(join(tmpdir(), "careconsent-logic-"));
  await build({
    absWorkingDir: root,
    entryPoints: {
      receipts: "src/chain/receipts.ts",
      models: "src/types/models.ts",
      memory: "src/chain/grantMemory.ts",
      roles: "src/app/roleRoutes.ts",
      view: "src/chain/grantView.ts",
      queries: "src/api/clinicalQueries.ts",
      health: "src/chain/txHealth.ts",
      rview: "src/chain/researchView.ts",
      rapi: "src/api/receipts.ts",
    },
    bundle: true,
    platform: "node",
    format: "esm",
    outdir: dir,
    outExtension: { ".js": ".mjs" },
    logLevel: "silent",
    // Synthetic mode (the default): src/api/receipts.ts serves its labelled demo receipts.
    define: { "import.meta.env": "{}" },
  });
  const load = (name) => import(pathToFileURL(join(dir, `${name}.mjs`)).href);
  [receipts, models, memory, roles, view, queries, health, rview, rapi] = await Promise.all(
    ["receipts", "models", "memory", "roles", "view", "queries", "health", "rview", "rapi"].map(load),
  );
});
after(() => dir && rmSync(dir, { recursive: true, force: true }));

// Receipt verification (IR-03): receiptCommitment = sha256(exact encrypted receipt bytes).
const B64 = "AQID"; // bytes 01 02 03
const B64_DIGEST = "0x039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81";
const details = { versionIds: [h(1), h(2)], releasedAt: 1000 };
const mkReceipt = (commitment, extra = {}) => ({
  releaseId: h(9), grantId: h(8), gateway: PATIENT, grantee: OTHER, purpose: 1,
  receiptCommitment: commitment, recordedAt: 1000, encryptedReceipt: B64, details, deliveryStatus: "released", ...extra,
});
const failed = (reason) => ({ kind: "failed", reason });
const unverified = (reason) => ({ kind: "unverified", reason });

test("receipt verification hashes the exact encrypted receipt bytes", async (t) => {
  await t.test("fixed vector: base64 AQID (01 02 03) hashes to the known SHA-256", () => {
    assert.equal(receipts.encryptedReceiptDigest(B64), B64_DIGEST);
  });
  await t.test("malformed or non-standard base64 gives no digest and does not throw", () => {
    for (const bad of ["", "AQI", "AQID=", "A?ID", "AQ ID", "AQ==AQID", "-_8=", "AQ\nID", "AQ=", "AQ===", "AQID====", "=AQI", null, undefined, 42]) {
      assert.equal(receipts.encryptedReceiptDigest(bad), null, JSON.stringify(bad));
    }
  });
  await t.test("non-canonical base64 (same bytes, non-zero unused bits) gives no digest", () => {
    // 0x01 is "AQ==" canonically and 01 02 is "AQI="; lenient decoders read "AR==" and "AQJ=" as the same bytes.
    assert.notEqual(receipts.encryptedReceiptDigest("AQ=="), null);
    assert.equal(receipts.encryptedReceiptDigest("AR=="), null);
    assert.notEqual(receipts.encryptedReceiptDigest("AQI="), null);
    assert.equal(receipts.encryptedReceiptDigest("AQJ="), null);
    assert.deepEqual(receipts.verifyRelease(B64_DIGEST, mkReceipt(B64_DIGEST, { encryptedReceipt: "AQJ=" })), failed("receipt-altered"));
  });
  await t.test("verified only when the chain commitment equals sha256 of the encrypted bytes", () => {
    assert.deepEqual(receipts.verifyRelease(B64_DIGEST, mkReceipt(B64_DIGEST)), { kind: "verified" });
  });
  await t.test("a different commitment on chain fails as chain-mismatch", () => {
    assert.deepEqual(receipts.verifyRelease(h(777), mkReceipt(B64_DIGEST)), failed("chain-mismatch"));
  });
  await t.test("bytes changed after the commitment was issued fail as receipt-altered, with or without a chain event", () => {
    const altered = mkReceipt(B64_DIGEST, { encryptedReceipt: "AQIE" });
    assert.deepEqual(receipts.verifyRelease(B64_DIGEST, altered), failed("receipt-altered"));
    assert.deepEqual(receipts.verifyRelease(null, altered), failed("receipt-altered"));
  });
  await t.test("malformed base64 fails as receipt-altered", () => {
    assert.deepEqual(receipts.verifyRelease(B64_DIGEST, mkReceipt(B64_DIGEST, { encryptedReceipt: "AQI" })), failed("receipt-altered"));
    assert.deepEqual(receipts.verifyRelease(null, mkReceipt(B64_DIGEST, { encryptedReceipt: "%%%%" })), failed("receipt-altered"));
  });
  await t.test("no chain event is unverified, never verified", () => {
    assert.deepEqual(receipts.verifyRelease(null, mkReceipt(B64_DIGEST)), unverified("no-chain-event"));
  });
  await t.test("a chain event without a receipt, or a receipt without encrypted bytes, is unverified (no-details)", () => {
    assert.deepEqual(receipts.verifyRelease(B64_DIGEST, undefined), unverified("no-details"));
    assert.deepEqual(receipts.verifyRelease(B64_DIGEST, mkReceipt(B64_DIGEST, { encryptedReceipt: undefined })), unverified("no-details"));
  });
  await t.test("decrypted details are not hashed: missing or different details do not change the result", () => {
    assert.deepEqual(receipts.verifyRelease(B64_DIGEST, mkReceipt(B64_DIGEST, { details: undefined })), { kind: "verified" });
    assert.deepEqual(receipts.verifyRelease(B64_DIGEST, mkReceipt(B64_DIGEST, { details: { versionIds: [h(3)], releasedAt: 5 } })), { kind: "verified" });
  });
  await t.test("deliveryStatus is not hashed: released and delivery-unconfirmed verify the same way", () => {
    for (const chain of [B64_DIGEST, h(777), null]) {
      const a = receipts.verifyRelease(chain, mkReceipt(B64_DIGEST, { deliveryStatus: "released" }));
      const b = receipts.verifyRelease(chain, mkReceipt(B64_DIGEST, { deliveryStatus: "delivery-unconfirmed" }));
      assert.deepEqual(a, b);
    }
    assert.deepEqual(receipts.verifyRelease(B64_DIGEST, mkReceipt(B64_DIGEST, { deliveryStatus: "delivery-unconfirmed" })), { kind: "verified" });
  });
  await t.test("the old JSON-of-details hash no longer verifies", () => {
    const old = sha256(toUtf8Bytes(JSON.stringify({ versionIds: details.versionIds, releasedAt: 1000, outcome: "released" })));
    assert.notEqual(receipts.verifyRelease(old, mkReceipt(old)).kind, "verified");
    assert.deepEqual(receipts.verifyRelease(old, mkReceipt(B64_DIGEST)), failed("chain-mismatch"));
  });
  await t.test("hex comparison is case-insensitive", () => {
    const upper = B64_DIGEST.toUpperCase().replace("0X", "0x");
    assert.deepEqual(receipts.verifyRelease(upper, mkReceipt(upper)), { kind: "verified" });
  });
});

test("synthetic demo receipts", async (t) => {
  const list = () => rapi.demoReceipts();
  const byStatus = (s) => list().filter((r) => r.deliveryStatus === s);
  await t.test("stand-in bytes are base64 of the labelled UTF-8 text and the commitment is their SHA-256", () => {
    const r = list().find((x) => x.deliveryStatus === "released" && receipts.encryptedReceiptDigest(x.encryptedReceipt) === x.receiptCommitment);
    assert.ok(r);
    assert.match(Buffer.from(r.encryptedReceipt, "base64").toString("utf8"), /^demo-encrypted-receipt:[a-z]$/);
    assert.equal(r.receiptCommitment, sha256(Buffer.from(r.encryptedReceipt, "base64")));
  });
  await t.test("one receipt was altered after its commitment and fails as receipt-altered", () => {
    const altered = list().filter((r) => receipts.verifyRelease(null, r).kind === "failed");
    assert.equal(altered.length, 1);
    assert.deepEqual(receipts.verifyRelease(altered[0].receiptCommitment, altered[0]), failed("receipt-altered"));
  });
  await t.test("the delivery-unconfirmed receipt is intact: it verifies against its own commitment", () => {
    const [r] = byStatus("delivery-unconfirmed");
    assert.ok(r);
    assert.deepEqual(receipts.verifyRelease(r.receiptCommitment, r), { kind: "verified" });
  });
  await t.test("without chain evidence nothing is verified", () => {
    for (const r of list()) assert.notEqual(receipts.verifyRelease(null, r).kind, "verified");
  });
  await t.test("against the synthetic demo commitments: a and c verified, b no chain event, d altered, e chain mismatch", () => {
    const evidence = rapi.demoChainEvidence();
    const idOf = (l) => sha256(toUtf8Bytes(`demo:release:${l}`)).toLowerCase();
    const receiptOf = (l) => list().find((r) => r.releaseId.toLowerCase() === idOf(l));
    const result = (l) => receipts.verifyRelease(evidence.get(idOf(l)) ?? null, receiptOf(l));
    assert.deepEqual(result("a"), { kind: "verified" });
    assert.deepEqual(result("b"), unverified("no-chain-event"));
    assert.deepEqual(result("c"), { kind: "verified" });
    assert.equal(receiptOf("c").deliveryStatus, "delivery-unconfirmed");
    assert.deepEqual(result("d"), failed("receipt-altered"));
    assert.deepEqual(result("e"), failed("chain-mismatch"));
  });
});

test("scope commitment", async (t) => {
  await t.test("ignores selection order", () => {
    assert.equal(models.computeScopeCommitment(PATIENT, [h(2), h(1)]), models.computeScopeCommitment(PATIENT, [h(1), h(2)]));
  });
  await t.test("differs per patient", () => {
    assert.notEqual(models.computeScopeCommitment(PATIENT, [h(1)]), models.computeScopeCommitment(OTHER, [h(1)]));
  });
  await t.test("rejects empty and duplicate lists", () => {
    assert.throws(() => models.computeScopeCommitment(PATIENT, []));
    assert.throws(() => models.computeScopeCommitment(PATIENT, [h(1), h(1)]));
  });
});

test("grant status", async (t) => {
  const g = { grantId: h(5), owner: PATIENT, grantee: OTHER, purpose: 1, scopeCommitment: h(6), grantedAt: 0, expiresAt: 100, revoked: false, revokedAt: 0 };
  await t.test("active before expiry", () => assert.equal(models.grantStatusAt(g, 99), models.GrantStatus.Active));
  await t.test("expired exactly at the expiry time", () => assert.equal(models.grantStatusAt(g, 100), models.GrantStatus.Expired));
  await t.test("revoked wins over expired", () => assert.equal(models.grantStatusAt({ ...g, revoked: true }, 500), models.GrantStatus.Revoked));
  await t.test("a missing grant is NotFound", () => assert.equal(models.grantStatusAt(undefined, 1), models.GrantStatus.NotFound));
});

test("grant memory only shows a version list that matches the chain", async (t) => {
  const versionIds = [h(11), h(12)];
  const scope = () => models.computeScopeCommitment(PATIENT, versionIds);
  await t.test("recalls a saved list whose commitment matches", () => {
    memory.rememberGrant({ grantId: h(21), versionIds, savedAt: 1 });
    assert.deepEqual(memory.recallGrant(h(21), PATIENT, scope())?.versionIds, versionIds);
  });
  await t.test("refuses a saved list when the on-chain commitment differs", () => {
    memory.rememberGrant({ grantId: h(22), versionIds, savedAt: 1 });
    assert.equal(memory.recallGrant(h(22), PATIENT, h(999)), null);
  });
  await t.test("returns null for an unknown grant", () => assert.equal(memory.recallGrant(h(23), PATIENT, scope()), null));
  await t.test("privacy: keeps only opaque ids, never a title, and writes nothing to browser storage", () => {
    store.clear();
    memory.rememberGrant({ grantId: h(24), versionIds, labels: ["Penicillin allergy"], savedAt: 1 });
    assert.deepEqual(Object.keys(memory.recallGrant(h(24), PATIENT, scope())).sort(), ["grantId", "savedAt", "versionIds"]);
    assert.equal(store.size, 0);
  });
  await t.test("privacy: ending the session forgets every grant and removes the legacy stored titles", () => {
    store.set(memory.LEGACY_STORAGE_KEY, JSON.stringify({ x: { labels: ["Penicillin allergy"] } }));
    memory.rememberGrant({ grantId: h(25), versionIds, savedAt: 1 });
    memory.clearGrantMemory();
    assert.equal(memory.recallGrant(h(25), PATIENT, scope()), null);
    assert.equal(memory.recallGrant(h(21), PATIENT, scope()), null);
    assert.equal(store.has(memory.LEGACY_STORAGE_KEY), false);
  });
  await t.test("labels come from the session's records; unknown ids stay opaque", () => {
    const records = [{ title: "Asthma", versions: [{ versionId: h(11) }, { versionId: h(12) }] }];
    assert.deepEqual(memory.versionLabels([h(12), h(13)], records), ["Asthma · version 2", `Version ${h(13).slice(0, 8)}…${h(13).slice(-6)}`]);
  });
});

test("role-based routing", async (t) => {
  await t.test("each role has its own home", () => {
    assert.equal(roles.roleHome("patient"), "/patient/overview");
    assert.equal(roles.roleHome("clinician"), "/clinician/access");
    assert.equal(roles.roleHome("gateway"), "/unsupported");
    assert.equal(roles.roleHome("unknown"), "/unsupported");
  });
  await t.test("a page asked for before sign-in is kept inside the own workspace", () => {
    assert.equal(roles.landingAfterSignIn("clinician", "/clinician/queries"), "/clinician/queries");
    assert.equal(roles.landingAfterSignIn("patient", "/patient/shared"), "/patient/shared");
  });
  await t.test("another role's page, the demo or a strange value falls back to the home", () => {
    assert.equal(roles.landingAfterSignIn("clinician", "/patient/records"), "/clinician/access");
    assert.equal(roles.landingAfterSignIn("patient", "/clinician/access"), "/patient/overview");
    assert.equal(roles.landingAfterSignIn("clinician", "/demo/patient/overview"), "/clinician/access");
    assert.equal(roles.landingAfterSignIn("clinician", "/clinicianx/access"), "/clinician/access");
    assert.equal(roles.landingAfterSignIn("clinician", "//evil.example/clinician/"), "/clinician/access");
    assert.equal(roles.landingAfterSignIn("clinician", undefined), "/clinician/access");
    assert.equal(roles.landingAfterSignIn("unknown", "/clinician/access"), "/unsupported");
  });
});

test("clinician permission view", async (t) => {
  const g = (id, expiresAt, revoked = false) => ({
    grant: { grantId: h(id), owner: PATIENT, grantee: OTHER, purpose: 1, scopeCommitment: h(6), grantedAt: 0, expiresAt, revoked, revokedAt: revoked ? 50 : 0 },
  });
  const now = 1000;
  const rows = [g(1, 5000), g(2, 1200), g(3, 900), g(4, 5000, true), g(5, 1000)].map((r) => ({ ...r, status: models.grantStatusAt(r.grant, now) }));
  await t.test("groups rows by on-chain status, with expiry exactly at chain time counted as expired", () => {
    const grp = view.groupByStatus(rows);
    assert.deepEqual(grp.active.map((r) => r.grant.grantId), [h(1), h(2)]);
    assert.deepEqual(grp.expired.map((r) => r.grant.grantId), [h(3), h(5)]);
    assert.deepEqual(grp.revoked.map((r) => r.grant.grantId), [h(4)]);
  });
  await t.test("ending soon lists only active permissions inside the window, soonest first", () => {
    assert.deepEqual(view.endingSoon(rows, now, 300).map((r) => r.grant.grantId), [h(2)]);
    assert.deepEqual(view.endingSoon(rows, now, 10000).map((r) => r.grant.grantId), [h(2), h(1)]);
  });
  await t.test("time left is worded from chain time", () => {
    assert.equal(view.timeLeft(now + 3 * 86400 + 5, now), "Ends in 3 days");
    assert.equal(view.timeLeft(now + 47 * 3600, now), "Ends in 47 hours");
    assert.equal(view.timeLeft(now + 3600, now), "Ends in 1 hour");
    assert.equal(view.timeLeft(now + 90, now), "Ends in 1 minute");
    assert.equal(view.timeLeft(now + 30, now), "Ends in under a minute");
    assert.equal(view.timeLeft(now, now), "Ended");
  });
});

test("clinical query templates", async (t) => {
  await t.test("exactly the five reviewed templates T1 to T5, and running them is not connected yet", () => {
    assert.deepEqual(queries.CLINICAL_TEMPLATES.map((q) => q.id), ["T1", "T2", "T3", "T4", "T5"]);
    assert.equal(queries.QUERY_SERVICE_CONNECTED, false);
  });
  await t.test("interval templates are T1, T4 and T5", () => {
    assert.deepEqual(queries.CLINICAL_TEMPLATES.filter((q) => q.usesInterval).map((q) => q.id), ["T1", "T4", "T5"]);
  });
  await t.test("the evaluation window matches the semantic fixtures: [2025-12-01, 2026-12-01) UTC", () => {
    const at = Date.UTC(2026, 11, 1, 9, 30) / 1000;
    const w = queries.evaluationWindow(at);
    assert.equal(new Date(w.start * 1000).toISOString(), "2025-12-01T00:00:00.000Z");
    assert.equal(new Date(w.end * 1000).toISOString(), "2026-12-01T00:00:00.000Z");
  });
});

test("why a sent transaction is not confirmed", async (t) => {
  const base = { txNonce: 0, latestNonce: 0, pendingNonce: 1, mined: false, elapsedMs: 2000 };
  await t.test("a normal pending transaction is just waiting", () => assert.deepEqual(health.judgePending(base), { kind: "waiting" }));
  await t.test("a mined transaction is left to the receipt", () => assert.deepEqual(health.judgePending({ ...base, mined: true, elapsedMs: 999999 }), { kind: "waiting" }));
  await t.test("nonce 7 on a chain expecting 0 is a nonce gap (the case seen after a chain rollback)", () => {
    assert.deepEqual(health.judgePending({ ...base, txNonce: 7, latestNonce: 0, pendingNonce: 0 }), { kind: "nonce-gap", expected: 0 });
  });
  await t.test("a higher nonce that the node can still execute next is not a gap", () => {
    assert.deepEqual(health.judgePending({ ...base, txNonce: 1, latestNonce: 0, pendingNonce: 2 }), { kind: "waiting" });
  });
  await t.test("a nonce already used on chain without a receipt means it was replaced", () => {
    assert.deepEqual(health.judgePending({ ...base, txNonce: 2, latestNonce: 3, pendingNonce: 3 }), { kind: "replaced" });
  });
  await t.test("long waits become slow, then time out", () => {
    assert.equal(health.judgePending({ ...base, elapsedMs: health.SLOW_AFTER_MS }).kind, "slow");
    assert.equal(health.judgePending({ ...base, elapsedMs: health.GIVE_UP_AFTER_MS }).kind, "timeout");
  });
  await t.test("an unreachable chain is reported, and times out after the limit", () => {
    assert.equal(health.judgePending({ ...base, latestNonce: null, pendingNonce: null }).kind, "unreachable");
    assert.equal(health.judgePending({ ...base, latestNonce: null, pendingNonce: null, elapsedMs: health.GIVE_UP_AFTER_MS }).kind, "timeout");
  });
  await t.test("the nonce-gap message names both numbers, says nothing changed and how to fix it", () => {
    const m = health.stuckMessage({ kind: "nonce-gap", expected: 0 }, 7);
    assert.match(m, /numbered this transaction 7, but the chain expects number 0/);
    assert.match(m, /Nothing was changed/);
    assert.match(m, /CareConsent gives MetaMask the number the chain expects/);
    assert.match(m, /custom nonce/);
    assert.match(m, /Try again and leave the nonce as proposed/);
    assert.doesNotMatch(m, /Delete activity and nonce data|Clear activity tab data/);
  });
  await t.test("the timeout message warns that it may still be confirmed", () => {
    assert.match(health.stuckMessage({ kind: "timeout" }, 0), /may still be confirmed later/);
  });
});

test("researcher ledger and form rules", async (t) => {
  const S = models.RequestStatus;
  const rows = [
    { status: S.Funded, fee: 40n }, { status: S.Funded, fee: 10n }, { status: S.Expired, fee: 25n },
    { status: S.Settled, fee: 30n }, { status: S.Refused, fee: 5n }, { status: S.Refunded, fee: 7n },
  ];
  await t.test("the ledger splits credits into waiting, refundable, paid and returned", () => {
    const l = rview.summarizeLedger(rows);
    assert.deepEqual(l.waiting, { count: 2, credits: 50n });
    assert.deepEqual(l.refundable, { count: 1, credits: 25n });
    assert.deepEqual(l.settled, { count: 1, credits: 30n });
    assert.deepEqual(l.returned, { count: 2, credits: 12n });
  });
  await t.test("only an expired, still funded request can be refunded", () => {
    assert.equal(rview.canRefund(S.Expired), true);
    for (const s of [S.Funded, S.Settled, S.Refused, S.Refunded, S.NotFound]) assert.equal(rview.canRefund(s), false);
  });
  await t.test("the fee is a whole number of credits between 1 and the balance", () => {
    assert.deepEqual(rview.parseFee(" 40 ", 100n), { ok: true, value: 40n });
    assert.deepEqual(rview.parseFee("100", 100n), { ok: true, value: 100n });
    assert.match(rview.parseFee("", 100n).error, /Enter a fee/);
    assert.match(rview.parseFee("1.5", 100n).error, /whole number/);
    assert.match(rview.parseFee("-3", 100n).error, /whole number/);
    assert.match(rview.parseFee("0", 100n).error, /at least 1/);
    assert.match(rview.parseFee("101", 100n).error, /higher than your balance of 100/);
  });
  await t.test("the patient is a valid address other than the researcher", () => {
    const r = rview.parsePatient(PATIENT.toLowerCase(), OTHER);
    assert.equal(r.ok, true);
    assert.equal(r.value, PATIENT);
    assert.match(rview.parsePatient("", OTHER).error, /Enter the patient/);
    assert.match(rview.parsePatient("0x1234", OTHER).error, /not a valid wallet address/);
    assert.match(rview.parsePatient(OTHER, OTHER).error, /your own/);
  });
  await t.test("the researcher lands on Research requests and keeps deep links in the own workspace", () => {
    assert.equal(roles.roleHome("researcher"), "/researcher/requests");
    assert.equal(roles.landingAfterSignIn("researcher", "/researcher/new"), "/researcher/new");
    assert.equal(roles.landingAfterSignIn("researcher", "/clinician/access"), "/researcher/requests");
  });
});

test("patient research payments (S10)", async (t) => {
  const pay = (req, fee, at) => ({ requestId: h(req), releaseId: h(req + 100), grantId: h(req + 200), researcher: OTHER, fee, settledAt: at, txHash: h(req + 300) });
  await t.test("totals the fees and lists the newest payment first", () => {
    const s = rview.summarizePayments([pay(1, 30n, 100), pay(2, 12n, 300), pay(3, 5n, 200)]);
    assert.equal(s.total, 47n);
    assert.deepEqual(s.payments.map((p) => p.settledAt), [300, 200, 100]);
    assert.deepEqual(s.paidMoreThanOnce, []);
  });
  await t.test("no payments is an empty history with a zero total", () => {
    assert.deepEqual(rview.summarizePayments([]), { payments: [], total: 0n, paidMoreThanOnce: [] });
  });
  await t.test("a request paid twice is reported, never hidden", () => {
    const dup = { ...pay(1, 30n, 400), requestId: h(1).toUpperCase().replace("0X", "0x") };
    assert.deepEqual(rview.summarizePayments([pay(1, 30n, 100), dup]).paidMoreThanOnce, [h(1).toLowerCase()]);
  });
});

test("synthetic record versions for a research request are development-only", async (t) => {
  // The real source, built once per environment: synthetic setup on Anvil, gateway mode, another chain.
  const variant = async (name, env) => {
    const out = mkdtempSync(join(tmpdir(), `careconsent-synth-${name}-`));
    await build({
      absWorkingDir: root,
      entryPoints: { research: "src/chain/research.ts" },
      bundle: true,
      platform: "node",
      format: "esm",
      outdir: out,
      outExtension: { ".js": ".mjs" },
      define: { "import.meta.env": JSON.stringify(env) },
      logLevel: "silent",
    });
    return import(pathToFileURL(join(out, "research.mjs")).href);
  };
  const dev = await variant("dev", { VITE_USE_MOCK: "true" });
  const gateway = await variant("gateway", { VITE_USE_MOCK: "false" });
  const otherChain = await variant("chain", { VITE_USE_MOCK: "true", VITE_CHAIN_ID: "11155111" });
  await t.test("offered for P01 in the synthetic setup on the local Anvil chain, as identifiers only", () => {
    const list = dev.syntheticVersionsFor(PATIENT);
    assert.ok(list.length > 0);
    for (const v of list) assert.deepEqual(Object.keys(v).sort(), ["registeredAt", "retired", "superseded", "versionId"]);
  });
  await t.test("never for another patient", () => assert.deepEqual(dev.syntheticVersionsFor(OTHER), []));
  await t.test("never with the gateway connected (VITE_USE_MOCK=false)", () => assert.deepEqual(gateway.syntheticVersionsFor(PATIENT), []));
  await t.test("never on a chain other than the local Anvil chain", () => assert.deepEqual(otherChain.syntheticVersionsFor(PATIENT), []));
});
