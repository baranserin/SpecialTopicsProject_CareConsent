/**
 * CC-11: planted synthetic marker. A unique, synthetic string is planted where the gateway stores free text
 * (the study purpose of a research request's terms), then every page of the unauthorized roles is opened in
 * the real app against a REAL gateway, and the marker is searched in three places:
 *   UI       - the rendered text of every page (document.body.innerText),
 *   storage  - localStorage, sessionStorage and cookies of the app's origin,
 *   network  - every response body the page received (gateway and chain RPC), as text and as UTF-8 hex.
 * Unauthorized here: a clinician (neither marker) and another patient (PATIENT must not see the marker planted
 * in the request to PATIENT2; PATIENT2 has no role in the frontend's dev account map, so it cannot sign in here).
 * Positive control: the target patient sees the marker and the requesting researcher receives it, so the search can
 * find it (a check that never finds anything proves nothing).
 * Error states: gateway error answers whose body carries the marker (500, 403, 400, 401 on sign-in) must not
 * put the server's text on the page or in storage.
 * After sign-out the authorized roles' browser storage holds neither the marker nor a gateway token.
 *
 * Scope: this checks what the FRONTEND shows, keeps and receives. Whether the gateway authorizes correctly
 * is the gateway's scope; its answers to the unauthorized roles are recorded here (network) as evidence.
 * Free text in an imported FHIR bundle (display, note) is reported separately: the gateway does not keep it.
 *
 *   npm run test:leak-check
 */
import { keccak256, toUtf8Bytes, Interface } from "ethers";
import {
  ADMIN, CLINICIAN, PATIENT, PATIENT2, RESEARCHER, SETTLEMENT, APP_URL,
  api, apiSignIn, chainTime, check, openBrowser, preflight, rpc, scopeOf, send, sleep, startApp, summary, utf8Hex,
} from "./lib.mjs";

const settlement = new Interface([
  "function fundResearchRequest(bytes32,address,bytes32,uint256,uint64)",
  "function mintTestCredits(address,uint256)",
  "function creditBalances(address) view returns (uint256)",
]);
const RUN = `${Date.now().toString(36).toUpperCase()}${Math.floor(Math.random() * 1e6)}`;
/** Planted in a request to PATIENT (the browser's own patient) and in one to PATIENT2 (whom no browser role may see). */
const MARK = `CCLEAKA${RUN}`;
const MARK2 = `CCLEAKB${RUN}`;
const hexOf = (m) => utf8Hex(m).slice(2).toLowerCase();
const FEE = 10n;

/** In every document: keep a copy of each response body the page receives. */
const RECORDER = `(() => {
  window.__bodies = [];
  const orig = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const res = await orig(input, init);
    const url = typeof input === "string" ? input : input.url;
    res.clone().text().then((t) => window.__bodies.push({ url, status: res.status, text: t })).catch(() => {});
    return res;
  };
})();`;

const has = (s, m = MARK) => {
  const t = String(s ?? "");
  return t.includes(m) || t.toLowerCase().includes(hexOf(m));
};

async function look(b, m = MARK) {
  const ui = await b.ev("document.body.innerText");
  const storage = await b.ev("JSON.stringify({ l: { ...localStorage }, s: { ...sessionStorage }, c: document.cookie })");
  const bodies = (await b.ev("window.__bodies")) ?? [];
  return { ui, storage, bodies, net: bodies.filter((x) => has(x.text, m)).map((x) => `${x.status} ${x.url.replace(/^https?:\/\/[^/]+/, "")}`) };
}

/** The text of the page with every tab panel opened in turn (hidden panels are not in innerText). */
async function pageText(b) {
  let text = await b.ev("document.body.innerText");
  const tabs = await b.ev(`document.querySelectorAll('[role="tab"]').length`);
  for (let i = 0; i < tabs; i++) {
    await b.ev(`(() => { document.querySelectorAll('[role="tab"]')[${i}]?.click(); return true; })()`);
    await sleep(600);
    text += "\n" + (await b.ev("document.body.innerText"));
  }
  return text;
}

/** Signs in, opens every page in the role's sidebar, and returns what the browser showed, kept and received. */
async function visitAll(b, account, m = MARK) {
  const ok = await b.signInAs(account);
  if (!ok) return { ok: false, pages: [], ui: "", storage: "", net: [] };
  const links = await b.ev(`[...document.querySelectorAll(".sidebar .nav-link")].map((a) => a.getAttribute("href")).filter(Boolean)`);
  const pages = [];
  let ui = "";
  for (const href of links) {
    await b.ev(`(() => { const a = [...document.querySelectorAll(".sidebar .nav-link")].find((x) => x.getAttribute("href") === ${JSON.stringify(href)}); a?.click(); return true; })()`);
    await b.waitFor(`location.pathname === ${JSON.stringify(href)}`, 5000);
    await sleep(2500); // chain and gateway reads settle
    const text = await pageText(b);
    pages.push({ href, marker: has(text, m) });
    ui += "\n" + text;
  }
  const l = await look(b, m);
  return { ok: true, pages, ui, storage: l.storage, net: l.net, bodies: l.bodies };
}

async function plant(rTok, patient, mark) {
  // Setup through the API, not under test: a funded request to `patient` whose terms carry the marker.
  const recs = (await api("/api/records", { token: await apiSignIn(patient) })).body;
  const ids = recs.map((r) => r.versions.at(-1)).filter((v) => v.registration === "registered" && !v.retired).map((v) => v.versionId).slice(0, 2);
  if (ids.length === 0) throw new Error(`${patient} has no records: run flows.mjs and receipts.mjs first`);
  const bal = BigInt(await rpc("eth_call", [{ to: SETTLEMENT, data: settlement.encodeFunctionData("creditBalances", [RESEARCHER]) }, "latest"]));
  if (bal < FEE) await send(ADMIN, SETTLEMENT, settlement.encodeFunctionData("mintTestCredits", [RESEARCHER, 1000n]));
  const requestId = keccak256(toUtf8Bytes(`leak-check:${mark}`));
  await send(RESEARCHER, SETTLEMENT, settlement.encodeFunctionData("fundResearchRequest", [requestId, patient, scopeOf(patient, ids), FEE, (await chainTime()) + 7 * 86400]));
  const terms = await api(`/api/research-requests/${requestId}/terms`, {
    method: "POST", token: rTok,
    body: { studyPurpose: `Synthetic leak-check study ${mark}`, fields: ["effectivePeriod"], versionIds: ids },
  });
  if (terms.status !== 200) throw new Error(`terms: ${terms.status} ${terms.text?.slice(0, 200)}`);
  return requestId;
}

async function fhirFreeText() {
  // Free text in an imported bundle: is it kept and returned by the gateway? (gateway scope, informative)
  const t = await apiSignIn(PATIENT2);
  const bundle = { resourceType: "Bundle", type: "collection", entry: [
    { resource: { resourceType: "Patient", id: "P02", birthDate: "1975-01-30" } },
    { resource: { resourceType: "Condition", id: `leak${Date.now()}`, meta: { lastUpdated: "2026-11-06T09:00:00Z" },
      clinicalStatus: { coding: [{ code: "active" }] },
      code: { coding: [{ system: "https://careconsent.example/cs/demo-catalogue/v0.1", code: "LC-COND-001", display: `${MARK}-display` }], text: `${MARK}-text` },
      subject: { reference: "Patient/P02" }, note: [{ text: `${MARK}-note` }] } },
  ] };
  const imp = await api("/api/records/import", { method: "POST", body: bundle, token: t });
  const list = await api("/api/records", { token: t });
  return { importStatus: imp.status, importHas: has(imp.text), listHas: has(list.text) };
}

async function main() {
  const problems = await preflight();
  if (problems.length) {
    console.error("Not started:\n- " + problems.join("\n- "));
    process.exit(2);
  }
  console.log(`markers: ${MARK} (request to PATIENT), ${MARK2} (request to PATIENT2); synthetic, this run only`);
  const rTok = await apiSignIn(RESEARCHER);
  await plant(rTok, PATIENT, MARK);
  await plant(rTok, PATIENT2, MARK2);

  const app = await startApp();
  const b = await openBrowser();
  await b.cdp("Page.addScriptToEvaluateOnNewDocument", { source: RECORDER });
  try {
    // Positive control: the target patient sees the study purpose on a page (the researcher's request list
    // does not show it, so for the researcher only its arrival is checked).
    for (const [who, account] of [["target patient", PATIENT], ["requesting researcher", RESEARCHER]]) {
      const v = await visitAll(b, account);
      if (account === PATIENT) {
        check(`control, ${who}: the marker is shown on one of their pages`, v.ok && v.pages.some((p) => p.marker), JSON.stringify(v.pages));
        // Another patient: PATIENT must see nothing of the request to PATIENT2.
        const other = await look(b, MARK2);
        check("another patient: UI - no page shows the other patient's marker", v.ok && !has(v.ui, MARK2));
        check("another patient: storage - localStorage, sessionStorage and cookies hold no marker of the other patient", v.ok && !has(other.storage, MARK2));
        check("another patient: network - no response the page received carries the other patient's marker (gateway scope)", v.ok && other.net.length === 0, other.net.join(", "));
      }
      check(`control, ${who}: the marker reached the browser through the gateway`, v.net.some((n) => n.includes("/api/")), v.net.join(", "));
      // Sign-out ends the session: nothing of it stays in browser storage.
      await b.click(".account-btn");
      await sleep(300);
      await b.click(".account-pop button, .account-pop [role=menuitem]", "Sign out");
      await b.waitFor("/^\\/login/.test(location.pathname)", 8000);
      await sleep(800);
      const after = await look(b);
      check(`after sign-out, ${who}: browser storage holds neither the marker nor a gateway token`,
        /^\/login/.test(await b.ev("location.pathname")) && !has(after.storage) && !/bearer|token/i.test(after.storage), after.storage.slice(0, 200));
    }

    // Unauthorized role: a clinician sees neither marker.
    {
      const v = await visitAll(b, CLINICIAN);
      const net2 = (await look(b, MARK2)).net;
      check("clinician: signed in and opened every page of the role", v.ok && v.pages.length > 0, v.pages.map((p) => p.href).join(" "));
      check("clinician: UI - no page shows either marker", v.ok && !has(v.ui) && !has(v.ui, MARK2), v.pages.filter((p) => p.marker).map((p) => p.href).join(" "));
      check("clinician: storage - localStorage, sessionStorage and cookies hold no marker", v.ok && !has(v.storage) && !has(v.storage, MARK2));
      check("clinician: network - no response the page received carries either marker (gateway scope)", v.ok && v.net.length === 0 && net2.length === 0, [...v.net, ...net2].join(", "));
    }

    // Error states with the marker in the gateway's error body.
    const ok = await b.signInAs(PATIENT);
    const cases = [
      ["500 on the records list", (p, m) => m === "GET" && p.startsWith("/api/records"), 500, "Records"],
      ["403 on access requests", (p, m) => m === "GET" && p.startsWith("/api/access-requests"), 403, "Research"],
      ["400 on the release history", (p, m) => m === "GET" && p.startsWith("/api/releases"), 400, "Activity"],
    ];
    for (const [label, match, status] of cases) {
      b.stub(match, { status, body: { error: `${MARK}-error`, message: `${MARK}-message`, detail: `${MARK}-detail`, trace: `${MARK}-trace` } });
    }
    const links = ok ? await b.ev(`[...document.querySelectorAll(".sidebar .nav-link")].map((a) => a.getAttribute("href"))`) : [];
    let ui = "";
    for (const href of links) {
      await b.ev(`(() => { [...document.querySelectorAll(".sidebar .nav-link")].find((x) => x.getAttribute("href") === ${JSON.stringify(href)})?.click(); return true; })()`);
      await sleep(2500);
      ui += "\n" + (await b.ev("document.body.innerText"));
    }
    const stubbedHit = (await b.ev("window.__bodies")).filter((x) => x.text.includes(`${MARK}-message`)).length;
    const e1 = await look(b);
    check("error states: the stubbed error answers reached the page", ok && stubbedHit > 0, `${stubbedHit} answers`);
    check("error states: no page shows the server's error text (500, 403, 400)", ok && !ui.includes(`${MARK}-`), (ui.match(new RegExp(`${MARK}-\\w+`, "g")) ?? []).join(","));
    check("error states: browser storage holds none of the error text", ok && !e1.storage.includes(`${MARK}-`));
    b.unstub();

    // A refused sign-in whose body carries the marker.
    b.stub((p, m) => m === "POST" && p.startsWith("/api/auth/verify"), { status: 401, body: { error: `${MARK}-auth`, message: `${MARK}-auth-message` } });
    await b.signInAs(CLINICIAN);
    await sleep(1500);
    const loginText = await b.ev("document.body.innerText");
    check("error states: a refused sign-in shows the app's own wording, not the server's", /^\/login/.test(await b.ev("location.pathname")) && !loginText.includes(`${MARK}-auth`) && /did not accept this sign-in/i.test(loginText),
      loginText.slice(0, 160).replace(/\n/g, " "));
    b.unstub();
  } finally {
    b.close();
    app.kill();
  }

  const f = await fhirFreeText();
  console.log(`INFO - gateway scope: FHIR free text (display, code.text, note) in an imported bundle: import ${f.importStatus}, kept in the import answer: ${f.importHas}, returned by /api/records: ${f.listHas}`);
  process.exit(summary() ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
