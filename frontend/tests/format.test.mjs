/** Tests for the display helpers and the edge cases of scope matching. */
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
let format, scope, models, dir;

before(async () => {
  dir = mkdtempSync(join(tmpdir(), "careconsent-format-"));
  await build({
    absWorkingDir: root,
    entryPoints: { format: "src/components/format.ts", scope: "src/chain/scopeMatch.ts", models: "src/types/models.ts" },
    bundle: true, platform: "node", format: "esm", outdir: dir,
    outExtension: { ".js": ".mjs" }, logLevel: "silent",
    // ethers is CommonJS-aware under Node; this lets bundled code require built-ins.
    banner: { js: 'import { createRequire } from "node:module"; const require = createRequire(import.meta.url);' },
  });
  const load = (n) => import(pathToFileURL(join(dir, `${n}.mjs`)).href);
  [format, scope, models] = await Promise.all(["format", "scope", "models"].map(load));
});
after(() => rmSync(dir, { recursive: true, force: true }));

test("formatDate shows a dash for a missing or invalid date", () => {
  assert.equal(format.formatDate(""), "—");
  assert.equal(format.formatDate("not-a-date"), "—");
});

test("dates are shown in UTC", () => {
  assert.equal(format.formatDate("2026-03-05T23:30:00Z"), "05 Mar 2026");
  assert.match(format.formatEpoch(0), /01 Jan 1970.*00:00 UTC$/);
});

test("shortHex shortens long values only", () => {
  assert.equal(format.shortHex("0x1234567890abcdef"), "0x1234…cdef");
  assert.equal(format.shortHex("0x1234"), "0x1234");
});

test("scope matching handles empty, duplicate and over-limit lists", () => {
  const commitment = models.computeScopeCommitment(PATIENT, [h(1)]);
  assert.equal(scope.matchScopeSubset(PATIENT, [], commitment), null);
  assert.deepEqual(scope.matchScopeSubset(PATIENT, [h(1), h(1)], commitment), [h(1)]);
  assert.equal(scope.matchScopeSubset(PATIENT, [h(1), h(2)], commitment, 1), null);
});
