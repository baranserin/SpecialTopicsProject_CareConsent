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
  APP_URL, CLINICIAN, CLINICIAN2, PATIENT, api, apiGrant, apiSignIn, check, consentCall, events, importAndRegister, lc,
  openBrowser, preflight, revoke, rpc, scopeOf, sleep, startApp, summary,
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
    await b.waitFor("document.querySelectorAll('.sent-table tbody tr').length >= 5", 30000);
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
