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

const root = fileURLToPath(new URL("..", import.meta.url));
const h = (n) => "0x" + n.toString(16).padStart(64, "0");
const PATIENT = "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC";
const OTHER = "0x90F79bf6EB2c4f870365E785982E1f101E93b906";

// grantMemory reads localStorage; provide a minimal in-memory stand-in before it is imported.
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => void store.set(k, String(v)),
  removeItem: (k) => void store.delete(k),
};

let receipts, models, memory, dir;
before(async () => {
  dir = mkdtempSync(join(tmpdir(), "careconsent-logic-"));
  await build({
    absWorkingDir: root,
    entryPoints: { receipts: "src/chain/receipts.ts", models: "src/types/models.ts", memory: "src/chain/grantMemory.ts" },
    bundle: true,
    platform: "node",
    format: "esm",
    outdir: dir,
    outExtension: { ".js": ".mjs" },
    logLevel: "silent",
  });
  const load = (name) => import(pathToFileURL(join(dir, `${name}.mjs`)).href);
  [receipts, models, memory] = await Promise.all([load("receipts"), load("models"), load("memory")]);
});
after(() => dir && rmSync(dir, { recursive: true, force: true }));

const details = { versionIds: [h(1), h(2)], releasedAt: 1000, outcome: "released" };
const mkReceipt = (commitment) => ({
  releaseId: h(9), grantId: h(8), gateway: PATIENT, grantee: OTHER, purpose: 1,
  receiptCommitment: commitment, recordedAt: 1000, details,
});

test("receipt verification", async (t) => {
  const commitment = () => receipts.receiptDigest(details);
  await t.test("verified only when the chain commitment equals the receipt digest", () => {
    assert.equal(receipts.verifyRelease(commitment(), mkReceipt(commitment())).kind, "verified");
  });
  await t.test("no chain event is unverified, never verified", () => {
    assert.deepEqual(receipts.verifyRelease(null, mkReceipt(commitment())), { kind: "unverified", reason: "no-chain-event" });
  });
  await t.test("chain event without a receipt is unverified (no-details)", () => {
    assert.deepEqual(receipts.verifyRelease(commitment(), undefined), { kind: "unverified", reason: "no-details" });
  });
  await t.test("a receipt without details is unverified (no-details)", () => {
    assert.deepEqual(receipts.verifyRelease(commitment(), { ...mkReceipt(commitment()), details: undefined }), { kind: "unverified", reason: "no-details" });
  });
  await t.test("altered receipt details fail verification", () => {
    const altered = { ...mkReceipt(commitment()), details: { ...details, versionIds: [h(1)] } };
    assert.deepEqual(receipts.verifyRelease(commitment(), altered), { kind: "failed", reason: "receipt-altered" });
    assert.deepEqual(receipts.verifyRelease(null, altered), { kind: "failed", reason: "receipt-altered" });
  });
  await t.test("a different commitment on chain fails verification", () => {
    assert.deepEqual(receipts.verifyRelease(h(777), mkReceipt(commitment())), { kind: "failed", reason: "chain-mismatch" });
  });
  await t.test("hex comparison is case-insensitive", () => {
    assert.equal(receipts.verifyRelease(commitment().toUpperCase().replace("0X", "0x"), mkReceipt(commitment())).kind, "verified");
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
    memory.rememberGrant({ grantId: h(21), versionIds, labels: ["A", "B"], savedAt: 1 });
    assert.deepEqual(memory.recallGrant(h(21), PATIENT, scope())?.labels, ["A", "B"]);
  });
  await t.test("refuses a saved list when the on-chain commitment differs", () => {
    memory.rememberGrant({ grantId: h(22), versionIds, labels: ["A", "B"], savedAt: 1 });
    assert.equal(memory.recallGrant(h(22), PATIENT, h(999)), null);
  });
  await t.test("returns null for an unknown grant", () => assert.equal(memory.recallGrant(h(23), PATIENT, scope()), null));
});