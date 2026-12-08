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
  APP_URL, CLINICIAN, CLINICIAN2, PATIENT, RESEARCHER, SETTLEMENT, api, apiGrant, apiSignIn, check, consentCall, events, importAndRegister, lc,
  openBrowser, preflight, revoke, rpc, scopeOf, sleep, startApp, summary,
} from "./lib.mjs";
import { Interface } from "ethers";

const settlementAbi = new Interface([
  "function creditBalances(address) view returns (uint256)",
  "function getRequestStatus(bytes32) view returns (uint8)",
  "event ResearchRequestFunded(bytes32 indexed requestId, address indexed researcher, address indexed patient, bytes32 scopeCommitment, uint256 fee, uint64 expiresAt, uint64 fundedAt)",
  "event ResearchSettled(bytes32 indexed releaseId, bytes32 indexed requestId, bytes32 indexed grantId, address patient, address researcher, uint256 fee, address gateway, uint64 settledAt)",
]);
const settlementCall = async (fn, args) =>
  settlementAbi.decodeFunctionResult(fn, await rpc("eth_call", [{ to: SETTLEMENT, data: settlementAbi.encodeFunctionData(fn, args) }, "latest"]))[0];
async function settlementEvents(name) {
  const logs = await rpc("eth_getLogs", [{ address: SETTLEMENT, fromBlock: "0x0", toBlock: "latest", topics: [settlementAbi.getEvent(name).topicHash] }]);
  return logs.map((l) => settlementAbi.parseLog(l).args.toObject());
}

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

    // The list is registered, but the wallet signature is declined, then the send fails: no grant exists,
    // and a registered list alone opens nothing at the gateway (its consent guard needs the grant on chain).
    b.unstub();
    const before = b.requests.length;
    const c0 = await apiSignIn(CLINICIAN);
    await b.ev(`(() => { const eth = window.ethereum; if (eth.__captured) return true; const orig = eth.request.bind(eth); window.__txData = [];
      eth.request = (a) => { if (a?.method === 'eth_sendTransaction') window.__txData.push(a.params?.[0]?.data ?? ''); return orig(a); }; eth.__captured = true; return true; })()`);
    for (const [mode, expect] of [["reject", /declined/], ["failSend", /could not be sent/]]) {
      const n0 = (await events("GrantCreated")).length;
      const sent0 = await b.ev("window.__txData.length");
      await b.ev(`window.__wallet.${mode} = true; true`);
      await b.click(".wizard-actions .btn", "Try again");
      const shown = await b.waitFor(`${expect}.test(document.querySelector('.modal')?.innerText || '')`, 20000);
      await b.ev(`window.__wallet.${mode} = false; true`);
      const data = await b.ev(`window.__txData[${sent0}] ?? ''`);
      const attempted = "0x" + data.slice(10, 74);
      const noGrant = data.length >= 74 && Number(await consentCall("getGrantStatus", [attempted])) === 0 && (await events("GrantCreated")).length === n0;
      const tried = await api("/api/queries/T1", { method: "POST", body: { grantId: attempted, patient: PATIENT }, token: c0 });
      check(`IR-02: list registered but the transaction ${mode === "reject" ? "declined in the wallet" : "could not be sent"}: no success, no grant on chain, and a query under that grant id is refused (403, no rows)`,
        shown && !/Permission created/.test(await b.text(".modal")) && noGrant && tried.status === 403 && !tried.body?.rows,
        `${shown} ${noGrant} ${tried.status}`);
    }
    const scopeFirst = b.requests.slice(before).findIndex((r) => r.path === "/api/scopes" && r.method === "POST");
    check("IR-02: the list was registered before the declined signature (one registration, no repeat on Try again)",
      scopeFirst >= 0 && b.requests.slice(before).filter((r) => r.path === "/api/scopes" && r.method === "POST").length === 1);

    // Try again: the wallet signs the registered list.
    await b.click(".wizard-actions .btn", "Try again");
    const created = await b.waitFor("/Permission created/.test(document.querySelector('.modal')?.innerText || '')", 30000);
    check("IR-02: Try again creates the grant ('Permission created')", created);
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

    // ============================================================ clinical queries T1–T5 (clinician, S6, S7, S12)
    // Setup through the API: one broad treatment grant over every current P01 version, one over the
    // allergies only (for an empty T1 answer) and one that expires in two minutes.
    const allCurrent = records.map((r) => r.versions[r.versions.length - 1].versionId);
    const allergies = records.filter((r) => r.versions.at(-1).resourceType === "AllergyIntolerance").map((r) => r.versions.at(-1).versionId);
    const broad = await apiGrant(p1, PATIENT, CLINICIAN, allCurrent);
    const allergyOnly = await apiGrant(p1, PATIENT, CLINICIAN, allergies);
    const shortLived = await apiGrant(p1, PATIENT, CLINICIAN, allergies, { seconds: 120 });
    const toRevoke = await apiGrant(p1, PATIENT, CLINICIAN, allergies);

    check("the clinician signs in to the live app", await b.signInAs(CLINICIAN));
    await b.nav("Clinical queries");
    await b.waitFor("document.querySelectorAll('input[name=grant]').length >= 5", 30000);
    check("Clinical queries: Run is enabled with the real gateway and the header shows the live gateway, not 'not available yet'",
      (await b.ev("[...document.querySelectorAll('button')].find(x => x.textContent.includes('Run question'))?.disabled === false")) === true && /Gateway · signed in/.test(await b.text(".ph-marks")) && !/not available yet/.test(await b.text("main")),
      await b.text(".ph-marks"));
    const pickGrant = (gid) => b.ev(`(()=>{const r=[...document.querySelectorAll('input[name=grant]')].find(i=>i.value.toLowerCase()===${JSON.stringify(lc(gid))});if(!r)return "NOT FOUND";r.click();return "ok"})()`);
    const pickTemplate = (t) => b.ev(`(()=>{const r=document.querySelector('input[name=template][value=${t}]');r.click();return "ok"})()`);
    const runInUi = async (gid, t) => {
      await pickGrant(gid);
      await pickTemplate(t);
      await sleep(200);
      await b.click("button.btn", "Run question");
      await b.waitFor("!!document.querySelector('[data-query-code], [data-query-failure]')", 60000);
      await b.waitFor("!document.querySelector('[data-anchor=checking]')", 20000);
      return b.ev(`(()=>{const ok=document.querySelector('[data-query-code]');const f=document.querySelector('[data-query-failure]');
        return { code: ok?.dataset.queryCode ?? null, release: ok?.dataset.releaseId ?? null, failure: f?.dataset.queryFailure ?? null,
          anchor: document.querySelector('[data-anchor]')?.dataset.anchor ?? null,
          versions: [...document.querySelectorAll('.query-table tbody tr td:first-child .mono')].map(e=>e.title.toLowerCase()),
          text: (ok||f)?.innerText ?? '' };})()`);
    };

    const cq = await apiSignIn(CLINICIAN);
    for (const t of ["T1", "T2", "T3", "T4", "T5"]) {
      const events0 = (await events("ReleaseRecorded")).length;
      const ui = await runInUi(broad, t);
      const direct = await api(`/api/queries/${t}`, { method: "POST", body: { grantId: broad, patient: PATIENT }, token: cq });
      const apiVersions = (direct.body?.rows ?? []).map((r) => lc(r.version));
      const rel = ui.release ? await consentCall("getRelease", [ui.release]).catch(() => null) : null;
      check(`${t} runs from the interface: ${ui.code}, the same rows (source versions) as the gateway API, anchored on chain and checked by the page`,
        ["OK", "NO_MATCH"].includes(ui.code) && ui.code === direct.body?.code && ui.versions.length === apiVersions.length && apiVersions.every((v) => ui.versions.includes(v)) &&
        ui.anchor === "match" && rel && lc(rel.grantId) === lc(broad) && (await events("ReleaseRecorded")).length === events0 + 2,
        `${ui.code} ui ${ui.versions.length} rows, api ${direct.body?.code} ${apiVersions.length} rows, anchor ${ui.anchor}`);
    }
    const t1 = await runInUi(broad, "T1");
    check("T1 shows the interval from chain time (12 months, end not included, UTC) and the versions searched",
      /end not included\), UTC, from chain time/.test(t1.text) && /\d+ record version\(s\) in this permission/.test(t1.text), t1.text.slice(0, 200));
    await b.shot(SHOTS, "queries-t1-result");
    await b.ev("document.querySelector('#q-result')?.closest('section')?.querySelector('details.tech')?.setAttribute('open','')");
    const axeResult = await b.axe();
    check("a11y: the query result (table, receipt, provenance) has no axe WCAG 2.1 A/AA violations", axeResult.length === 0, axeResult.slice(0, 3).join("; "));
    const wide = {};
    for (const w of [390, 768, 1024]) wide[w] = await b.viewport(w);
    await b.shot(SHOTS, "queries-t1-result-390");
    await b.viewport(1300);
    check("the query result fits at 390, 768 and 1024 px (no sideways scrolling)", Object.values(wide).every((v) => v === false), JSON.stringify(wide));

    const empty = await runInUi(allergyOnly, "T1");
    check("U02: an authorised question with no match says 'No matching records', not a denial or an error",
      empty.code === "NO_MATCH" && /No matching records/.test(empty.text) && /not a denial and not an error/.test(empty.text) && !/Access denied|unavailable/i.test(empty.text), empty.text.slice(0, 160));

    // Outage of the query endpoint: nothing released, a safe retry that works once it is back (S12, U04).
    b.stub((path, m) => path.startsWith("/api/queries/") && m === "POST", { status: 503, body: { code: "UNAVAILABLE" } });
    const events1 = (await events("ReleaseRecorded")).length;
    const down = await runInUi(allergyOnly, "T3");
    check("S12/U04: an unavailable gateway is shown as unavailable with a safe retry, without clinical fields",
      down.failure === "unavailable" && /no clinical data was released/i.test(down.text) && /try again safely/i.test(down.text) && !/Penicillin|Peanut|Latex/i.test(down.text), down.text.slice(0, 200));
    b.unstub();
    await b.click("[data-query-failure] button", "Try again");
    await b.waitFor("!!document.querySelector('[data-query-code]')", 60000);
    check("S12: Try again after the outage runs the question (the permission is checked again) and gives the real answer",
      ["OK", "NO_MATCH"].includes(await b.ev("document.querySelector('[data-query-code]')?.dataset.queryCode")) && (await events("ReleaseRecorded")).length === events1 + 1);

    b.stub((path, m) => path.startsWith("/api/queries/") && m === "POST", { status: 409, body: { code: "INTEGRITY" } });
    const integrity = await runInUi(allergyOnly, "T3");
    check("U05: an integrity failure has its own wording, never an empty or successful result", integrity.failure === "integrity" && /integrity check/.test(integrity.text) && !integrity.code);
    b.unstub();

    // Revoked after the page loaded: the gateway refuses, the page says why, nothing is released (U03).
    await revoke(PATIENT, toRevoke);
    const events2 = (await events("ReleaseRecorded")).length;
    const revoked = await runInUi(toRevoke, "T3");
    check("U03: a question under a permission revoked after the page loaded is refused as 'Permission revoked', with no clinical fields and no release",
      revoked.failure === "revoked" && /revoked this permission/.test(revoked.text) && !/Penicillin|Peanut|Latex/i.test(revoked.text) && (await events("ReleaseRecorded")).length === events2,
      revoked.text.slice(0, 160));

    // Expired by chain time after the page loaded.
    await rpc("evm_increaseTime", [180]);
    await rpc("evm_mine");
    const expired = await runInUi(shortLived, "T3");
    check("C05/U03: a question under a permission that expired by chain time is refused as 'Permission expired', with no release",
      expired.failure === "expired" && /permission ended on/.test(expired.text) && (await events("ReleaseRecorded")).length === events2, expired.text.slice(0, 160));
    await b.shot(SHOTS, "queries-expired");
    const axeFailure = await b.axe();
    check("a11y: the refused-question state has no axe WCAG 2.1 A/AA violations", axeFailure.length === 0, axeFailure.slice(0, 3).join("; "));

    // Role isolation through the API: another clinician cannot use this grant; the patient cannot query.
    const c2 = await apiSignIn(CLINICIAN2);
    const other = await api("/api/queries/T1", { method: "POST", body: { grantId: broad, patient: PATIENT }, token: c2 });
    const asPatient = await api("/api/queries/T1", { method: "POST", body: { grantId: broad, patient: PATIENT }, token: p1 });
    check("another clinician is refused (403) on this grant and gets no rows; a patient session cannot run queries (403)",
      other.status === 403 && !other.body?.rows && asPatient.status === 403, `${other.status} ${asPatient.status}`);

    // ============================================================ treatment requests C01–C05 (TC-CON-001, IR-02, S3, S5)
    const meds = records.filter((r) => r.versions.at(-1).resourceType === "MedicationStatement").map((r) => ({ id: r.versions.at(-1).versionId, title: r.title }));
    const a01 = allergies[0];
    const [ms04, ms05] = [meds[0], meds[1]];
    const clinicianRequests = async () => (await api("/api/access-requests", { token: cq })).body ?? [];
    const findReq = async (id) => (await clinicianRequests()).find((r) => lc(r.requestId) === lc(id));

    // C01: the clinician sends a request from the interface.
    await b.nav("Request access");
    await b.waitFor("!!document.querySelector('#ar-patient-input')", 20000);
    await b.type("#ar-patient-input", PATIENT);
    await b.waitFor("document.querySelectorAll('.pick-list input[type=checkbox]').length > 0", 30000);
    for (const v of [ms04.id, ms05.id]) await b.ev(`document.querySelector('.pick-list input[value="${v}"]')?.click()`);
    await sleep(200);
    await b.click("button.btn", "Send request");
    const sent = await b.waitFor("document.querySelector('[data-request-id]')?.dataset.requestId", 20000);
    const c01 = sent ? await findReq(sent) : null;
    check("C01: the clinician sends a treatment request from the interface; the gateway lists it as pending with exactly the chosen versions",
      c01 && c01.status === "pending" && c01.versionIds.length === 2 && [ms04.id, ms05.id].every((v) => c01.versionIds.map(lc).includes(lc(v))) && c01.requestedDays === 30,
      JSON.stringify(c01)?.slice(0, 200));
    const statusJson = JSON.stringify(await clinicianRequests());
    check("C01: the request status answer carries no clinical fields (no titles, codes or values)",
      !records.some((r) => statusJson.includes(r.title)) && !/J01|valueQuantity|medicationCodeableConcept/.test(statusJson));
    await b.shot(SHOTS, "c01-request-sent");
    check("C01: 'See your requests' opens the Sent requests tab of Patient access",
      (await b.ev("document.querySelector('#sent-heading')?.closest('section')?.querySelector('a[href$=\"access?tab=requests\"]') !== null")) === true);

    // Duplicate guard: the same patient, versions and duration again asks first; nothing is sent until confirmed.
    const countSame = async (ids, days) => (await clinicianRequests()).filter((r) => r.status === "pending" && !r.grantId && r.requestedDays === days && r.versionIds.length === ids.length && ids.every((v) => r.versionIds.map(lc).includes(lc(v)))).length;
    const pickAndSend = async (ids, dayLabel) => {
      await b.click("button.btn", "New request");
      await b.waitFor("!!document.querySelector('#ar-patient-input')", 20000);
      await b.type("#ar-patient-input", PATIENT);
      await b.waitFor("document.querySelectorAll('.pick-list input[type=checkbox]').length > 0", 30000);
      for (const v of ids) await b.ev(`document.querySelector('.pick-list input[value="${v}"]')?.click()`);
      if (dayLabel) await b.ev(`[...document.querySelectorAll('[role=radio]')].find(x => x.textContent.trim() === ${JSON.stringify(dayLabel)})?.click()`);
      await sleep(200);
      await b.click("button.btn", "Send request");
    };
    const posts = () => b.requests.filter((r) => r.method === "POST" && r.path === "/api/access-requests").length;
    const postsBefore = posts();
    await pickAndSend([ms04.id, ms05.id]);
    const dupShown = await b.waitFor("!!document.querySelector('[data-send=duplicate]')", 20000);
    check("duplicate guard: sending the same patient, versions and duration again warns first and sends nothing",
      dupShown && posts() === postsBefore && (await countSame([ms04.id, ms05.id], 30)) === 1, `posts ${posts() - postsBefore}`);
    await b.shot(SHOTS, "c01b-duplicate-warning");
    await b.click("[data-send=duplicate] .btn", "Send another request");
    const dupSent = await b.waitFor("!!document.querySelector('#sent-heading')", 20000);
    check("duplicate guard: a deliberate second request is still possible after confirming, and creates exactly one",
      dupSent && posts() === postsBefore + 1 && (await countSame([ms04.id, ms05.id], 30)) === 2, `posts ${posts() - postsBefore}`);
    const extra = await b.ev("document.querySelector('#sent-heading')?.closest('section')?.dataset.requestId");
    await api(`/api/access-requests/${extra}/refuse`, { method: "POST", token: p1 }); // tidy: keep one pending copy

    // Uncertain send: the answer is lost but the gateway stored it; Try again shows it instead of sending twice.
    b.stub((path, m) => path === "/api/access-requests" && m === "POST", { status: 503, body: { code: "UNAVAILABLE" } });
    await pickAndSend([a01], "1 day");
    const uncertain = await b.waitFor("!!document.querySelector('[data-send=uncertain]')", 20000);
    check("uncertain send: a send without a clear answer says it may or may not be stored and offers Try again",
      uncertain && /may or may not have been stored/.test(await b.text("[data-send=uncertain]")) && /Try again/.test(await b.text("button[type=submit]")));
    b.unstub();
    const storedMeanwhile = (await api("/api/access-requests", { method: "POST", body: { patient: PATIENT, purpose: "treatment", versionIds: [a01], requestedDays: 1 }, token: cq })).body;
    const postsRetry = posts();
    await b.click("button[type=submit]", "Try again");
    const recovered = await b.waitFor("!!document.querySelector('[data-send=recovered]')", 20000);
    check("uncertain send: Try again finds the request the gateway stored and does not send it a second time",
      recovered && posts() === postsRetry && lc(await b.ev("document.querySelector('#sent-heading')?.closest('section')?.dataset.requestId")) === lc(storedMeanwhile.requestId) && (await countSame([a01], 1)) === 1,
      `posts ${posts() - postsRetry}`);
    await api(`/api/access-requests/${storedMeanwhile.requestId}/refuse`, { method: "POST", token: p1 });
    // The double-click guard: two clicks in the same moment send one request.
    await b.click("button.btn", "New request");
    await b.waitFor("!!document.querySelector('#ar-patient-input')", 20000);
    await b.type("#ar-patient-input", PATIENT);
    await b.waitFor("document.querySelectorAll('.pick-list input[type=checkbox]').length > 0", 30000);
    await b.ev(`document.querySelector('.pick-list input[value="${a01}"]')?.click()`);
    await b.ev(`[...document.querySelectorAll('[role=radio]')].find(x => x.textContent.trim() === "7 days")?.click()`);
    await sleep(200);
    const postsDbl = posts();
    await b.ev("(() => { const f = document.querySelector('form.rq-form'); f.requestSubmit(); f.requestSubmit(); })()");
    await b.waitFor("!!document.querySelector('#sent-heading')", 20000);
    await sleep(600);
    const dblId = await b.ev("document.querySelector('#sent-heading')?.closest('section')?.dataset.requestId");
    check("in-flight guard: submitting twice at once sends one request", posts() === postsDbl + 1 && (await countSame([a01], 7)) === 1, `posts ${posts() - postsDbl}`);
    await api(`/api/access-requests/${dblId}/refuse`, { method: "POST", token: p1 });

    // C02: the patient refuses it in the interface.
    check("the patient signs in again", await b.signInAs(PATIENT));
    await b.nav("Requests");
    await b.waitFor(`!!document.querySelector('li[data-request-id="${lc(sent)}"]')`, 30000);
    // Readable names come from the patient's own records, loaded next to the requests.
    await b.waitFor(`(document.querySelector('li[data-request-id="${lc(sent)}"]')?.innerText || '').includes(${JSON.stringify(ms04.title)})`, 15000);
    const itemText = await b.text(`li[data-request-id="${lc(sent)}"]`);
    check("the patient's Requests page lists the real request with readable record names and no 'Demo data' label, header shows the live gateway",
      itemText.includes(ms04.title) && itemText.includes(ms05.title) && !/Demo data/.test(itemText) && /Gateway · signed in/.test(await b.text(".ph-marks")), itemText.slice(0, 160));
    await b.ev(`[...document.querySelectorAll('li[data-request-id="${lc(sent)}"] button')].find(x=>x.textContent.includes('Refuse'))?.click()`);
    await b.waitFor("!!document.querySelector('.modal')");
    await b.click(".modal .btn", "Refuse request");
    const refusedShown = await b.waitFor(`document.querySelector('[data-request-id="${lc(sent)}"]')?.dataset.status === 'refused'`, 20000);
    check("C02: refusing in the interface moves the request to 'Refused'; the gateway reports refused and no grant exists",
      refusedShown && (await findReq(sent))?.status === "refused" && !(await findReq(sent))?.grantId);

    // C03 + C04: a second request; the patient removes one version, approves, the chain holds the transaction.
    const r2 = (await api("/api/access-requests", { method: "POST", body: { patient: PATIENT, purpose: "treatment", versionIds: [ms04.id, ms05.id], requestedDays: 30 }, token: cq })).body;
    await b.click(".panel-head .btn", "Refresh");
    await b.waitFor(`!!document.querySelector('li[data-request-id="${lc(r2.requestId)}"] .btn')`, 20000);
    await b.ev(`[...document.querySelectorAll('li[data-request-id="${lc(r2.requestId)}"] button')].find(x=>x.textContent.includes('Review'))?.click()`);
    await b.waitFor(`[...document.querySelectorAll('.modal .check')].some(l => l.textContent.includes(${JSON.stringify(ms05.title)}))`, 15000);
    await b.ev(`[...document.querySelectorAll('.modal .check')].find(l=>l.textContent.includes(${JSON.stringify(ms05.title)}))?.querySelector('input').click()`);
    await sleep(200);
    await b.click(".wizard-actions .btn", "Continue");
    await sleep(200);
    b.stub((path, m) => path.endsWith("/grant") && m === "POST", { status: 503, body: { code: "UNAVAILABLE" } });
    await rpc("evm_setAutomine", [false]);
    const holdStart = Date.now();
    await b.click(".wizard-actions .btn", "Confirm in MetaMask");
    const inPool = await (async () => { for (let i = 0; i < 80; i++) { if (parseInt((await rpc("txpool_status")).pending, 16) > 0) return true; await sleep(150); } return false; })();
    const held = await findReq(r2.requestId);
    check("C03: while the approval waits for confirmation the dialog shows no success and the request is still pending without a grant",
      inPool && !/Permission created/.test(await b.text(".modal")) && held.status === "pending" && !held.grantId, `pool ${inPool}, ${held.status}`);
    const heldFor = Math.ceil((Date.now() - holdStart) / 1000) + 2;
    await rpc("evm_mine");
    await rpc("evm_setAutomine", [true]);
    await b.waitFor("/Permission created/.test(document.querySelector('.modal')?.innerText || '')", 30000);
    const linkFailed = await b.waitFor("!!document.querySelector('.modal [data-link=failed]')", 20000);
    check("IR-02: when linking fails after confirmation the dialog says the permission is on the chain and offers 'Try linking again'; the request is not yet linked",
      linkFailed && /Try linking again/.test(await b.text(".modal")) && !(await findReq(r2.requestId)).grantId);
    b.unstub();
    await b.click(".modal .btn", "Try linking again");
    const linked = await b.waitFor("!!document.querySelector('.modal [data-link=linked]')", 20000);
    const r2now = await findReq(r2.requestId);
    const g2 = r2now?.grantId ? await consentCall("getGrant", [r2now.grantId]) : null;
    // The 30-day option: the app sets the expiry from the next block's time when it sends the transaction;
    // here the block was held for `heldFor` seconds on purpose, so the grant can be up to that much shorter.
    const span = g2 ? Number(g2.expiresAt) - Number(g2.grantedAt) : -1;
    const parts = {
      linked: !!linked, active: r2now?.status === "active", onlyKept: !!g2 && lc(g2.scopeCommitment) === lc(scopeOf(PATIENT, [ms04.id])),
      grantee: !!g2 && lc(g2.grantee) === lc(CLINICIAN), treatment: !!g2 && Number(g2.purpose) === 1, thirtyDays: span <= 30 * 86400 && span >= 30 * 86400 - heldFor,
    };
    check("C04: after the retry the request is Active and linked to a grant that names only the kept version, to this clinician, for Treatment, the 30-day option",
      Object.values(parts).every(Boolean), JSON.stringify({ ...parts, span, heldFor }));
    await b.shot(SHOTS, "c04-approved-linked");
    await b.click(".wizard-actions .btn", "Done");
    const others = await Promise.all([sent, extra, storedMeanwhile.requestId, dblId].map(findReq));
    check("approving one request changes no other request (the refused ones stay refused, without a grant)",
      others.every((r) => r && r.status === "refused" && !r.grantId), JSON.stringify(others.map((r) => r?.status)));

    // C04: a grant naming a version that was not requested cannot be linked (a new request is needed).
    const r3 = (await api("/api/access-requests", { method: "POST", body: { patient: PATIENT, purpose: "treatment", versionIds: [ms04.id], requestedDays: 7 }, token: cq })).body;
    const g3 = await apiGrant(p1, PATIENT, CLINICIAN, [ms04.id, a01]);
    const link3 = await api(`/api/access-requests/${r3.requestId}/grant`, { method: "POST", body: { grantId: g3 }, token: p1 });
    check("C04: linking a grant that adds an unrequested version is refused (422); the request stays pending", link3.status === 422 && (await findReq(r3.requestId)).status === "pending", `${link3.status}`);

    // C05 and revocation as the clinician sees them.
    const r4 = (await api("/api/access-requests", { method: "POST", body: { patient: PATIENT, purpose: "treatment", versionIds: [a01], requestedDays: 1 }, token: cq })).body;
    const g4 = await apiGrant(p1, PATIENT, CLINICIAN, [a01], { seconds: 120 });
    await api(`/api/access-requests/${r4.requestId}/grant`, { method: "POST", body: { grantId: g4 }, token: p1 });
    const r5 = (await api("/api/access-requests", { method: "POST", body: { patient: PATIENT, purpose: "treatment", versionIds: [a01], requestedDays: 1 }, token: cq })).body;
    const g5 = await apiGrant(p1, PATIENT, CLINICIAN, [a01]);
    await api(`/api/access-requests/${r5.requestId}/grant`, { method: "POST", body: { grantId: g5 }, token: p1 });
    await revoke(PATIENT, g5);
    await rpc("evm_increaseTime", [180]);
    await rpc("evm_mine");
    const q4 = await api("/api/queries/T3", { method: "POST", body: { grantId: g4, patient: PATIENT }, token: cq });
    check("C05: the expired request's grant releases nothing (403, no rows)", q4.status === 403 && !q4.body?.rows, `${q4.status}`);

    check("the clinician signs in again", await b.signInAs(CLINICIAN));
    await b.nav("Patient access");
    await b.waitFor("!!document.querySelector('#access-tab-requests')", 30000);
    await b.ev("document.querySelector('#access-tab-requests').click()");
    await b.waitFor("document.querySelectorAll('.sent-table tbody tr').length >= 5", 30000);
    const pendingBadge = await b.ev("document.querySelector('#access-tab-requests .tab-alert')?.firstChild?.textContent ?? '0'");
    const gwPending = (await clinicianRequests()).filter((r) => r.kind === "treatment" && r.status === "pending" && !r.grantId).length;
    check("Patient access: the Sent requests tab shows the number of requests waiting for the patient", Number(pendingBadge) === gwPending, `${pendingBadge} vs ${gwPending}`);
    const order = await b.ev("JSON.stringify([...document.querySelectorAll('.sent-table tbody tr')].map(tr => tr.dataset.requestId))");
    const gwOrder = (await clinicianRequests()).filter((r) => r.kind === "treatment").sort((x, y) => y.requestedAt - x.requestedAt).map((r) => lc(r.requestId));
    check("Patient access: sent requests are listed newest first", JSON.stringify(JSON.parse(order)) === JSON.stringify(gwOrder));
    // The approved count needs the permissions from the chain; it reads "checking…" until they are there.
    await b.waitFor(`!['checking', undefined].includes(document.querySelector('tr[data-request-id="${lc(r2.requestId)}"] [data-requested]')?.dataset.approved)`, 30000);
    const counts2 = await b.ev(`JSON.stringify((() => { const c = document.querySelector('tr[data-request-id="${lc(r2.requestId)}"] [data-requested]'); return c ? [c.dataset.requested, c.dataset.approved] : null; })())`);
    check("Patient access: a partly approved request shows Requested 2 and Approved 1 (worked out from the chain commitment)", counts2 === JSON.stringify(["2", "1"]), counts2);
    const states = await b.ev("Object.fromEntries([...document.querySelectorAll('.sent-table tbody tr')].map(tr => [tr.dataset.requestId, tr.dataset.status + '|' + tr.querySelector('.badge').textContent]))");
    const st = (id) => states[lc(id)] ?? "";
    check("S5: 'Requests you sent' shows Pending, Refused, Active, Expired and Revoked from the gateway, each worded",
      /^refused\|Refused$/.test(st(sent)) && /^active\|Active$/.test(st(r2.requestId)) && /^pending\|Pending$/.test(st(r3.requestId)) && /^expired\|Expired$/.test(st(r4.requestId)) && /^revoked\|Revoked$/.test(st(r5.requestId)),
      JSON.stringify(states).slice(0, 300));
    const sentText = await b.text(".sent-table");
    check("S5: the clinician's request list shows no clinical fields", !records.some((r) => sentText.includes(r.title)) && /Gateway · signed in/.test(await b.text(".ph-marks")));
    const axeSent = await b.axe();
    check("a11y: Patient access with the request list has no axe WCAG 2.1 A/AA violations", axeSent.length === 0, axeSent.slice(0, 3).join("; "));
    const narrow = await b.viewport(390);
    await b.shot(SHOTS, "s5-sent-requests-390");
    await b.viewport(1300);
    check("the request list fits at 390 px", narrow === false);

    // ============================================================ research: terms, approval, export, settlement (S9, S10, TC-RES)
    const STUDY = "Synthetic antibiotic exposure study (flows)";
    const resVersions = [ms04.id, ms05.id];
    const fundedBefore = (await settlementEvents("ResearchRequestFunded")).length;
    check("the researcher signs in", await b.signInAs(RESEARCHER));
    await b.nav("New request");
    await b.waitFor("!!document.querySelector('#rq-patient-input')", 20000);
    await b.type("#rq-patient-input", PATIENT);
    await b.waitFor(`!!document.querySelector('.pick-list input[value="${resVersions[0]}"]')`, 30000);
    for (const v of resVersions) await b.ev(`document.querySelector('.pick-list input[value="${v}"]')?.click()`);
    await b.type("#rq-purpose", STUDY);
    for (const f of ["medicationCodeableConcept", "effectivePeriod"]) await b.ev(`document.querySelector('.pick-list input[value="${f}"]')?.click()`);
    await sleep(200);
    const axeNew = await b.axe();
    check("a11y: New research request with the terms fields has no axe WCAG 2.1 A/AA violations", axeNew.length === 0, axeNew.slice(0, 3).join("; "));
    b.stub((path, m) => path.endsWith("/terms") && m === "POST", { status: 503, body: { code: "UNAVAILABLE" } });
    await b.click("button.btn", "Fund in MetaMask");
    const termsFailed = await b.waitFor("!!document.querySelector('[data-terms=failed]')", 40000);
    const funded = (await settlementEvents("ResearchRequestFunded")).filter((e) => lc(e.researcher) === lc(RESEARCHER));
    const reqId = funded.at(-1)?.requestId;
    check("K3: when the terms cannot be sent after funding, the page says the request stays funded and offers 'Send terms again'",
      termsFailed && /stays funded/.test(await b.text("[data-terms=failed]")) && funded.length === fundedBefore + 1, `${funded.length}`);
    check("after funding, a summary replaces the form: request id, fee in escrow and a 'View your request' link to Research requests",
      (await b.ev(`(() => { const sec = document.querySelector('section[data-funded]'); const a = [...(sec?.querySelectorAll('a') ?? [])].find(x => x.textContent.trim() === 'View your request');
        return !!sec && sec.dataset.funded === '${lc(reqId)}' && !document.querySelector('form.rq-form') && /50 test credits/.test(sec.innerText) && !!a && a.getAttribute('href').endsWith('/requests'); })()`)) === true);
    const draftKeys = () => b.ev("JSON.stringify({ s: Object.keys(sessionStorage).filter(k => k.startsWith('careconsent.terms.')), l: Object.keys(localStorage).filter(k => k.startsWith('careconsent.terms.')) })").then(JSON.parse);
    const keysAfterFail = await draftKeys();
    check("terms draft: kept in this tab's sessionStorage under the researcher's address and the request id, nothing in localStorage",
      keysAfterFail.l.length === 0 && keysAfterFail.s.length === 1 && keysAfterFail.s[0] === `careconsent.terms.${lc(RESEARCHER)}.${lc(reqId)}`, JSON.stringify(keysAfterFail));
    // The in-page retry while the gateway is still down: still failed, still funded, no transaction.
    const sends = () => b.requests.filter((r) => r.path.endsWith("/terms")).length;
    await b.click("[data-terms=failed] .btn", "Send terms again");
    await b.waitFor("!!document.querySelector('[data-terms=failed]')", 20000);
    b.unstub();
    // A reload (a new sign-in in the same tab) keeps the draft; the retry from Research requests sends it.
    check("the researcher signs in again in the same tab (reload)", await b.signInAs(RESEARCHER));
    await b.nav("Research requests");
    const rowSel = `tr[data-request-id="${lc(reqId)}"]`;
    await b.waitFor(`document.querySelector('${rowSel}')?.dataset.stage === 'needs-terms' && [...document.querySelectorAll('${rowSel} button')].some(x => x.textContent.includes('Send terms again'))`, 30000);
    const sendsBefore = sends();
    const txBefore = (await b.ev("window.__wallet.log.filter(m => m === 'eth_sendTransaction').length"));
    await b.ev(`[...document.querySelectorAll('${rowSel} button')].find(x => x.textContent.includes('Send terms again'))?.click()`);
    const termsSent = await b.waitFor(`document.querySelector('${rowSel}')?.dataset.stage === 'awaiting-approval'`, 30000);
    const txAfter = (await b.ev("window.__wallet.log.filter(m => m === 'eth_sendTransaction').length"));
    const keysAfterSend = await draftKeys();
    check("terms draft: removed once the gateway holds the terms", keysAfterSend.s.length === 0 && keysAfterSend.l.length === 0, JSON.stringify(keysAfterSend));
    const rs = await api("/api/access-requests", { token: await apiSignIn(RESEARCHER) });
    const item = (rs.body ?? []).find((r) => lc(r.requestId) === lc(reqId));
    check("K3: after a reload the retry from Research requests sends the terms without funding again; the gateway holds exactly the purpose, fields and versions",
      termsSent && txAfter === txBefore && sends() === sendsBefore + 1 && (await settlementEvents("ResearchRequestFunded")).length === fundedBefore + 1 &&
      item?.studyPurpose === STUDY && JSON.stringify([...item.fields].sort()) === JSON.stringify(["effectivePeriod", "medicationCodeableConcept"]) &&
      item.versionIds.length === 2 && lc(item.scopeCommitment) === lc(scopeOf(PATIENT, resVersions)), JSON.stringify({ txBefore, txAfter, status: item?.status }));
    await b.shot(SHOTS, "r-terms-sent");

    // The patient sees the terms and approves research separately.
    check("the patient signs in again", await b.signInAs(PATIENT));
    await b.nav("Overview");
    const pendingApi = ((await api("/api/access-requests", { token: p1 })).body ?? []).filter((r) => r.kind === "treatment" && r.status === "pending" && !r.grantId).length;
    const shownWaiting = await b.waitFor("(() => { const t = document.querySelector('[data-waiting=treatment]')?.textContent; return t && t !== '…' ? t : false; })()", 20000);
    check("Overview counts the treatment requests waiting for the patient from the gateway (no 'not available yet' label)",
      String(shownWaiting) === String(pendingApi) && pendingApi > 0 && !/not available yet/.test(await b.text("main")), `${shownWaiting} vs ${pendingApi}`);
    await b.nav("Requests");
    // Treatment and research are separate tabs; each counts what waits for the patient's decision.
    // The badge is only shown above zero; its first text node is the number (the rest is screen-reader text).
    const tabCount = (id) => b.ev(`document.querySelector('#requests-tab-${id} .tab-alert')?.firstChild?.textContent?.trim() ?? '0'`);
    const fundedOpen = async () => {
      const ev = (await settlementEvents("ResearchRequestFunded")).filter((e) => lc(e.patient) === lc(PATIENT));
      const research = (await events("GrantCreated")).filter((g) => Number(g.purpose) === 2 && lc(g.owner) === lc(PATIENT));
      let n = 0;
      for (const e of ev) {
        const approved = research.some((g) => lc(g.grantee) === lc(e.researcher) && lc(g.scopeCommitment) === lc(e.scopeCommitment));
        if (!approved && Number(await settlementCall("getRequestStatus", [e.requestId])) === 1) n++;
      }
      return n;
    };
    const resOpenChain = await fundedOpen();
    await b.waitFor(`(document.querySelector('#requests-tab-research .tab-alert')?.firstChild?.textContent?.trim() ?? '0') === '${resOpenChain}'`, 20000);
    check("Requests has Treatment and Research tabs with the number waiting for a decision (treatment from the gateway, research from the chain)",
      (await b.ev("document.getElementById('requests-tab-treatment')?.getAttribute('aria-selected')")) === "true" &&
      (await b.ev("getComputedStyle(document.getElementById('requests-panel-research')).display === 'none' && !document.querySelector('#research-heading')?.getClientRects().length")) === true &&
      (await tabCount("treatment")) === String(pendingApi) && (await tabCount("research")) === String(resOpenChain),
      JSON.stringify({ t: await tabCount("treatment"), pendingApi, r: await tabCount("research"), resOpenChain }));
    await b.click("#requests-tab-research", "Research requests");
    await b.waitFor(`[...document.querySelectorAll('[data-terms=study-purpose]')].some(d => d.textContent.includes(${JSON.stringify(STUDY)}))`, 30000);
    const resItem = `[...document.querySelectorAll('.item-research')].find(li => li.innerText.includes(${JSON.stringify(STUDY)}))`;
    // Readable names come from the patient's own records, loaded next to the requests.
    await b.waitFor(`(${resItem}?.innerText || '').includes(${JSON.stringify(ms05.title)})`, 15000);
    const resText = await b.ev(`${resItem}?.innerText || ''`);
    check("the patient sees the study purpose, the fields and the requested versions by their own record names",
      resText.includes(ms04.title) && resText.includes(ms05.title) && /Medication \(code\)/.test(resText) && /Period of use/.test(resText), resText.slice(0, 200));
    const scopeCallsBefore = b.requests.filter((r) => r.path === "/api/scopes").length;
    await b.ev(`[...${resItem}.querySelectorAll('button')].find(x => x.textContent.includes('Review and approve research'))?.click()`);
    await b.waitFor("!!document.querySelector('.modal [data-approve=open]')");
    const axeApprove = await b.axe();
    check("a11y: the research approval dialog has no axe WCAG 2.1 A/AA violations", axeApprove.length === 0, axeApprove.slice(0, 3).join("; "));
    await b.click(".wizard-actions .btn", "Approve in MetaMask");
    const approved = await b.waitFor("!!document.querySelector('.modal [data-approve=done]')", 30000);
    const rGrants = (await events("GrantCreated")).filter((g) => lc(g.grantee) === lc(RESEARCHER));
    const rg = rGrants.at(-1) ? await consentCall("getGrant", [rGrants.at(-1).grantId]) : null;
    const rgId = rGrants.at(-1)?.grantId;
    check("S9: the research approval is a separate Research grant (purpose 2) to the researcher over exactly the funded commitment, ending with the request; no /api/scopes call",
      approved && rg && Number(rg.purpose) === 2 && lc(rg.grantee) === lc(RESEARCHER) && lc(rg.scopeCommitment) === lc(funded.at(-1).scopeCommitment) &&
      Number(rg.expiresAt) <= Number(funded.at(-1).expiresAt) && b.requests.filter((r) => r.path === "/api/scopes").length === scopeCallsBefore);
    await b.shot(SHOTS, "r-approved");
    await b.click(".wizard-actions .btn", "Done");
    const approvedMark = await b.waitFor(`document.querySelector('li.item-research[data-request-id="${lc(reqId)}"]')?.dataset.approved === 'yes'`, 20000);
    const approveButtons = await b.ev(`[...document.querySelectorAll('li.item-research[data-request-id="${lc(reqId)}"] button')].filter(x => x.textContent.includes('approve research')).length`);
    check("after approving, the request reads 'Approved, waiting for the export' and offers no second approval (no duplicate grant)",
      approvedMark && approveButtons === 0 && /Approved, waiting for the export/.test(await b.text(`li.item-research[data-request-id="${lc(reqId)}"]`)));

    // Treatment and research never substitute for each other.
    const rTok = await apiSignIn(RESEARCHER);
    const tGrant = await apiGrant(p1, PATIENT, RESEARCHER, resVersions, { purpose: 1 });
    const wrongPurpose = await api("/api/research/exports", { method: "POST", body: { requestId: reqId, grantId: tGrant }, token: rTok });
    const researchAsQuery = await api("/api/queries/T5", { method: "POST", body: { grantId: rgId, patient: PATIENT }, token: cq });
    check("S9: a Treatment grant over the same versions cannot be used for the export (403), and the Research grant cannot answer a clinical query (403)",
      wrongPurpose.status === 403 && researchAsQuery.status === 403, `${wrongPurpose.status}/${researchAsQuery.status}`);

    // The researcher exports once from the interface; the patient is paid once.
    const patientBefore = BigInt(await settlementCall("creditBalances", [PATIENT]));
    check("the researcher signs in again", await b.signInAs(RESEARCHER));
    await b.nav("Research requests");
    await b.waitFor(`document.querySelector('tr[data-request-id="${lc(reqId)}"]')?.dataset.stage === 'ready-to-export'`, 30000);
    await b.ev(`[...document.querySelectorAll('tr[data-request-id="${lc(reqId)}"] button')].find(x => x.textContent.trim() === 'Export')?.click()`);
    const exported = await b.waitFor("document.querySelector('section[data-release-id]')?.dataset.anchor === 'match'", 40000);
    const relId = await b.ev("document.querySelector('section[data-release-id]')?.dataset.releaseId");
    const exportText = await b.text(".export-table");
    const rows = await b.ev("document.querySelectorAll('.export-table tbody tr').length");
    check("S9: the export runs from the interface; two records with only the approved fields are shown and the release is anchored with the same commitment",
      exported && rows === 2 && /J01/.test(exportText) && !records.some((r) => exportText.includes(r.title)) && !/Patient\/|subject|identifier/i.test(exportText) && !exportText.includes(PATIENT),
      JSON.stringify({ rows, text: exportText.slice(0, 200) }));
    let settled = false;
    for (let i = 0; i < 20 && !settled; i++) {
      if ((await b.ev("document.querySelector('section[data-release-id]')?.dataset.settlement")) === "settled") { settled = true; break; }
      await b.click("section[data-release-id] .btn", "Check payment");
      await sleep(1000);
    }
    const settledEvents = (await settlementEvents("ResearchSettled")).filter((e) => lc(e.requestId) === lc(reqId));
    const patientAfter = BigInt(await settlementCall("creditBalances", [PATIENT]));
    check("S10: the settlement shows 'Paid to the patient'; the chain holds one ResearchSettled for this request and release and the patient gained the fee once",
      settled && settledEvents.length === 1 && lc(settledEvents[0].releaseId) === lc(relId) && patientAfter - patientBefore === 50n && Number(await settlementCall("getRequestStatus", [reqId])) === 3 /* Settled */,
      JSON.stringify({ settled, n: settledEvents.length, gain: String(patientAfter - patientBefore) }));
    await b.shot(SHOTS, "r-exported-settled");

    // No second export, no second payment.
    const again = await api("/api/research/exports", { method: "POST", body: { requestId: reqId, grantId: rgId }, token: rTok });
    const retry = await api(`/api/research/exports/${relId}/settlement`, { method: "POST", token: rTok });
    const settledAfter = (await settlementEvents("ResearchSettled")).filter((e) => lc(e.requestId) === lc(reqId)).length;
    check("R10/TC-ERR-002: a second export is refused (403); the settlement retry reports settled and pays nothing more",
      again.status === 403 && retry.status === 200 && retry.body?.settlement === "settled" && settledAfter === 1 && BigInt(await settlementCall("creditBalances", [PATIENT])) === patientAfter,
      `${again.status}/${retry.status}/${retry.body?.settlement}/${settledAfter}`);
    await b.nav("New request");
    await b.nav("Research requests");
    await b.waitFor(`!!document.querySelector('li[data-release-id="${lc(relId)}"][data-paid=yes]')`, 30000);
    const stageNow = await b.ev(`document.querySelector('tr[data-request-id="${lc(reqId)}"]')?.dataset.stage`);
    const exportButtons = await b.ev(`[...document.querySelectorAll('tr[data-request-id="${lc(reqId)}"] button')].filter(x => x.textContent.trim() === 'Export').length`);
    check("after a reload the request is closed with no Export button, and the chain list shows the release as paid", stageNow === "closed" && exportButtons === 0, `${stageNow}`);
    const axeRes = await b.axe();
    check("a11y: Research requests with exports has no axe WCAG 2.1 A/AA violations", axeRes.length === 0, axeRes.slice(0, 3).join("; "));
    const overflow = [];
    for (const w of [390, 768, 1024]) overflow.push(await b.viewport(w));
    await b.shot(SHOTS, "r-requests-1024");
    await b.viewport(1300);
    check("Research requests fits at 390, 768 and 1024 px", overflow.every((o) => o === false), JSON.stringify(overflow));

    // Sign-out ends every unsent terms draft in the tab (account isolation on a shared browser).
    await b.ev(`sessionStorage.setItem("careconsent.terms.${lc(RESEARCHER)}.0x${"ab".repeat(32)}", JSON.stringify({ requestId: "0x${"ab".repeat(32)}", studyPurpose: "x", fields: [], versionIds: [] })); true`);
    await b.click(".account-btn, button[aria-haspopup=menu]");
    await b.waitFor("!!document.querySelector('.account-pop')");
    await b.ev(`[...document.querySelectorAll('.account-pop button')].find(x => x.textContent.includes('Sign out'))?.click()`);
    await b.waitFor("location.pathname === '/login' || location.pathname === '/'", 15000);
    await sleep(300);
    const keysAfterSignOut = await draftKeys();
    check("terms draft: sign-out removes every draft in the tab", keysAfterSignOut.s.length === 0 && keysAfterSignOut.l.length === 0, JSON.stringify(keysAfterSignOut));

    // The patient: a settled (closed) research request moves under a collapsed "Earlier research requests".
    check("the patient signs in again", await b.signInAs(PATIENT));
    await b.nav("Requests");
    await b.click("#requests-tab-research", "Research requests");
    const earlierSel = `details[data-earlier=research]`;
    await b.waitFor(`!!document.querySelector('${earlierSel} li.item-research[data-request-id="${lc(reqId)}"]')`, 30000);
    const earlierState = await b.ev(`(() => { const d = document.querySelector('${earlierSel}'); const li = d?.querySelector('li[data-request-id="${lc(reqId)}"]');
      const current = [...document.querySelectorAll('#requests-panel-research li.item-research[data-request-id="${lc(reqId)}"]')].filter(x => !x.closest('details'));
      return JSON.stringify({ open: d?.open, summary: d?.querySelector('summary')?.textContent, current: current.length, completed: /Completed/.test(li?.textContent || '') }); })()`).then(JSON.parse);
    check("a completed research request is listed under a collapsed 'Earlier research requests', not among the requests waiting for a decision",
      earlierState.open === false && /^Earlier research requests \(\d+\)$/.test(earlierState.summary) && earlierState.current === 0 && earlierState.completed, JSON.stringify(earlierState));
    const axeTabs = await b.axe();
    check("a11y: the patient's Research requests tab has no axe WCAG 2.1 A/AA violations", axeTabs.length === 0, axeTabs.slice(0, 3).join("; "));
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
