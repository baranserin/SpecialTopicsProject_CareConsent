/**
 * Frontend–gateway flows against a REAL gateway, chain and private IPFS, through the live-mode app in a
 * headless browser with the test wallet. Each section drives the user interface the way a person would
 * and then checks the gateway and the chain independently.
 *
 * What must already run (nothing here starts or stops them), all separate from the manual setup:
 *   - a test gateway built from main (dev profile, in-memory database) on GATEWAY_URL (default
 *     http://localhost:8083), CORS and careconsent.auth.default-origin = APP_URL's origin
 *     (default http://localhost:5176), with the test-only bindings of tests/gateway/receipts.mjs
 *   - its two private IPFS nodes
 *   - a FRESH Anvil on RPC_URL (default http://127.0.0.1:8551) with the contracts deployed
 * 8545 / 8080 / 5173 (the manual setup) are refused. This script starts and stops (by its own process)
 * a live-mode Vite on APP_URL and a headless Edge/Chrome. Nothing is deleted.
 *
 *   npm run test:flows
 */
import {
  APP_URL, CLINICIAN, PATIENT, api, apiSignIn, check, consentCall, events, importAndRegister, lc,
  openBrowser, preflight, scopeOf, sleep, startApp, summary,
} from "./lib.mjs";

const SHOTS = process.env.FLOW_SHOTS;

async function main() {
  const problems = await preflight();
  if (problems.length) {
    console.error("Not started:\n- " + problems.join("\n- "));
    process.exit(2);
  }

  // ---------------------------------------------------------------- setup (API, not under test here)
  // P01's records are imported and registered through the API: record import and registration in the
  // interface are covered by tests/gateway/run.mjs.
  const p1 = await apiSignIn(PATIENT);
  const imported = await importAndRegister(p1, PATIENT, "valid/p01.fhir.json");
  const records = (await api("/api/records", { token: p1 })).body;
  const current = (title) => {
    const r = records.find((x) => x.title.includes(title));
    return r.versions[r.versions.length - 1].versionId;
  };
  console.log(`setup: P01 imported and registered ${imported.length} versions`);

  const app = await startApp();
  const b = await openBrowser();
  try {
    // ============================================================ IR-02 scope registration (patient)
    check("the patient signs in to the live app", await b.signInAs(PATIENT));
    await b.nav("My records");
    await b.waitFor("document.querySelectorAll('.record-item').length > 0", 30000);
    const pick = async (title) => {
      await b.ev(`[...document.querySelectorAll('.record-item')].find(e => e.textContent.includes(${JSON.stringify(title)}))?.click()`);
      await sleep(250);
      await b.click(".version-item input");
      await sleep(200);
    };
    await pick("Amoxicillin");
    await pick("Ciprofloxacin");
    const chosen = [current("Amoxicillin"), current("Ciprofloxacin")];
    await b.click(".sharebar .btn", "Share selected records");
    await b.waitFor("!!document.querySelector('.modal')");
    await b.click(".wizard-actions .btn", "Continue");
    await b.click(".wizard-actions .btn", "Continue");
    await sleep(300);

    // The gateway cannot register the list: nothing may be signed.
    const grants0 = (await events("GrantCreated")).length;
    await b.ev("window.__wallet.log = []");
    b.stub((path, method) => path === "/api/scopes" && method === "POST", { status: 503, body: { code: "UNAVAILABLE" } });
    await b.click(".wizard-actions .btn", "Confirm in MetaMask");
    const failed = await b.waitFor("/nothing was signed/i.test(document.querySelector('.modal [role=alert]')?.innerText || '')", 15000);
    const walletCalls = await b.ev("window.__wallet.log.filter(m => m === 'eth_sendTransaction').length");
    check("IR-02: when the gateway cannot register the list, the dialog says nothing was signed and offers Try again",
      failed && /Try again/.test(await b.text(".wizard-actions")), await b.text(".modal [role=alert]"));
    check("IR-02: no transaction was sent to the wallet and no grant was created", walletCalls === 0 && (await events("GrantCreated")).length === grants0, `wallet sends ${walletCalls}`);
    await b.shot(SHOTS, "ir02-scope-unavailable");

    // Try again: the list is registered first, then the wallet signs.
    b.unstub();
    const before = b.requests.length;
    await b.click(".wizard-actions .btn", "Try again");
    const created = await b.waitFor("/Permission created/.test(document.querySelector('.modal')?.innerText || '')", 30000);
    check("IR-02: Try again registers the list and creates the grant ('Permission created')", created);
    const scopeCall = b.requests.slice(before).find((r) => r.path === "/api/scopes" && r.method === "POST");
    check("IR-02: POST /api/scopes carried exactly the selected versions and no owner field",
      scopeCall && scopeCall.body.versionIds.length === 2 && chosen.every((v) => scopeCall.body.versionIds.map(lc).includes(lc(v))) && Object.keys(scopeCall.body).length === 1,
      JSON.stringify(scopeCall?.body));
    const g = (await events("GrantCreated")).at(-1);
    check("IR-02: the grant on chain commits to that same list (scope commitment)", g && lc(g.scopeCommitment) === lc(scopeOf(PATIENT, chosen)) && lc(g.grantee) === lc(CLINICIAN));
    check("IR-02: the confirmation says the gateway holds exactly this list", /gateway holds exactly this list/.test(await b.text(".modal")));
    await b.shot(SHOTS, "ir02-scope-registered");
    await b.click(".wizard-actions .btn", "Done");

    // The gateway can now resolve the grant: a clinician query under it is answered (not 403).
    const c1 = await apiSignIn(CLINICIAN);
    const q = await api("/api/queries/T1", { method: "POST", body: { grantId: g.grantId, patient: PATIENT }, token: c1 });
    check("IR-02: a clinician query under the grant made in the interface is answered by the gateway",
      q.status === 200 && ["OK", "NO_MATCH"].includes(q.body?.code), `${q.status} ${q.body?.code ?? q.text.slice(0, 120)}`);
    const status = Number(await consentCall("getGrantStatus", [g.grantId]));
    check("the grant is Active on chain", status === 1, `status ${status}`);
  } finally {
    b.close();
    app.kill();
  }
  process.exit(summary() ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
