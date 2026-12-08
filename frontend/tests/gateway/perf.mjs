/**
 * NFR-08, INDICATIVE run only (not TC-PERF-001): 100 authorised clinical queries against the isolated
 * test gateway, one at a time, T1–T5 in order, 20 cycles, timed at the client from submission to the
 * complete response with a monotonic clock. Reports every outcome and the nearest-rank p95 (the 95th of
 * the 100 sorted timings) against the approved threshold of 3 s.
 *
 * Why indicative: the official measurement needs the agreed integrated build, documented hardware and
 * settings and the pinned QF workload (docs/acceptance-test-plan.md §11, acceptance-test-fixtures.md
 * §10). The gateway owner runs it; this frontend run only shows the order of magnitude the interface
 * will see. Refuses the manual setup (8080/8545). Nothing is deleted.
 *
 *   node tests/gateway/perf.mjs
 */
import { performance } from "node:perf_hooks";
import { CLINICIAN, GATEWAY_URL, PATIENT, RPC_URL, api, apiGrant, apiSignIn, importAndRegister, preflight } from "./lib.mjs";

for (const u of [GATEWAY_URL, RPC_URL]) if (["8080", "8545"].includes(new URL(u).port)) throw new Error(`refusing the manual setup: ${u}`);

async function main() {
  const problems = await preflight();
  if (problems.length) {
    console.error("Not started:\n- " + problems.join("\n- "));
    process.exit(2);
  }
  const p1 = await apiSignIn(PATIENT);
  let records = (await api("/api/records", { token: p1 })).body ?? [];
  if (records.length === 0) {
    await importAndRegister(p1, PATIENT, "valid/p01.fhir.json");
    records = (await api("/api/records", { token: p1 })).body;
  }
  const ids = records.map((r) => r.versions[r.versions.length - 1].versionId);
  const grantId = await apiGrant(p1, PATIENT, CLINICIAN, ids);
  const cq = await apiSignIn(CLINICIAN);

  const runs = [];
  for (let cycle = 1; cycle <= 20; cycle++) {
    for (let pos = 1; pos <= 5; pos++) {
      const t = `T${pos}`;
      const t0 = performance.now();
      let status = 0;
      let code = "";
      try {
        const r = await api(`/api/queries/${t}`, { method: "POST", body: { grantId, patient: PATIENT }, token: cq });
        status = r.status;
        code = r.body?.code ?? "";
      } catch (e) {
        code = `error: ${e.message}`;
      }
      runs.push({ n: 5 * (cycle - 1) + pos, t, status, code, ms: performance.now() - t0 });
    }
  }
  const ok = runs.filter((r) => r.status === 200);
  const sorted = runs.map((r) => r.ms).sort((a, b) => a - b);
  const p95 = sorted[Math.ceil(0.95 * sorted.length) - 1];
  const p50 = sorted[Math.ceil(0.5 * sorted.length) - 1];
  for (const t of ["T1", "T2", "T3", "T4", "T5"]) {
    const xs = runs.filter((r) => r.t === t).map((r) => r.ms).sort((a, b) => a - b);
    console.log(`${t}: median ${xs[Math.ceil(xs.length / 2) - 1].toFixed(0)} ms, max ${xs[xs.length - 1].toFixed(0)} ms`);
  }
  console.log(`requests ${runs.length}, 200 OK ${ok.length}, other ${runs.length - ok.length} ${JSON.stringify(runs.filter((r) => r.status !== 200).slice(0, 5))}`);
  console.log(`p50 ${p50.toFixed(0)} ms, p95 (nearest rank) ${p95.toFixed(0)} ms, max ${sorted[sorted.length - 1].toFixed(0)} ms; threshold 3000 ms: ${p95 <= 3000 && ok.length === 100 ? "within (indicative)" : "NOT within"}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
