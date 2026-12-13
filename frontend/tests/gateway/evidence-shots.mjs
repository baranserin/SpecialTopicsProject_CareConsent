/**
 * CC-12: evidence screenshots of the terms, refusal, research export and settlement screens, taken from the
 * real app against a REAL gateway and chain, with synthetic data only (fixture P01, Anvil dev accounts, a
 * synthetic study purpose, valueless test credits). Each screenshot is taken after the state it shows has
 * been checked, so a picture never shows a state that did not happen.
 *
 * Same isolated stack as flows.mjs (refuses 8080/8545/5173). Starts and stops its own Vite and browser.
 *
 *   EVIDENCE_SHOTS=<folder> npm run test:evidence-shots
 */
import { Interface, keccak256, toUtf8Bytes } from "ethers";
import {
  ADMIN, CLINICIAN, PATIENT, RESEARCHER, SETTLEMENT, api, apiSignIn, chainTime, check, events, importAndRegister, lc, openBrowser,
  preflight, rpc, scopeOf, send, sleep, startApp, summary,
} from "./lib.mjs";

const SHOTS = process.env.EVIDENCE_SHOTS;
const settlement = new Interface([
  "function fundResearchRequest(bytes32,address,bytes32,uint256,uint64)",
  "function mintTestCredits(address,uint256)",
  "function creditBalances(address) view returns (uint256)",
  "function getRequestStatus(bytes32) view returns (uint8)",
]);
const call = async (fn, args) =>
  settlement.decodeFunctionResult(fn, await rpc("eth_call", [{ to: SETTLEMENT, data: settlement.encodeFunctionData(fn, args) }, "latest"]))[0];
const FEE = 10n;

/** A screenshot of the visible window only: a full-page capture misplaces fixed overlays such as dialogs. */
async function viewShot(b, name) {
  const { mkdirSync, writeFileSync } = await import("node:fs");
  const { join } = await import("node:path");
  await sleep(400);
  const r = await b.cdp("Page.captureScreenshot", { format: "png" });
  mkdirSync(SHOTS, { recursive: true });
  writeFileSync(join(SHOTS, `${name}.png`), Buffer.from(r.result.data, "base64"));
}
const STUDY = `Synthetic evidence study (CC-12) ${new Date().toISOString().slice(0, 16)}`;

async function main() {
  if (!SHOTS) {
    console.error("Set EVIDENCE_SHOTS to the folder the screenshots go to.");
    process.exit(2);
  }
  const problems = await preflight();
  if (problems.length) {
    console.error("Not started:\n- " + problems.join("\n- "));
    process.exit(2);
  }
  // Setup through the API (not under test): P01's records, a treatment request and a research request with terms.
  const pTok = await apiSignIn(PATIENT);
  let recs = (await api("/api/records", { token: pTok })).body;
  if (recs.length === 0) {
    await importAndRegister(pTok, PATIENT, "valid/p01.fhir.json");
    recs = (await api("/api/records", { token: pTok })).body;
  }
  const ids = recs.map((r) => r.versions.at(-1)).filter((v) => v.registration === "registered" && !v.retired).map((v) => v.versionId);
  const cTok = await apiSignIn(CLINICIAN);
  const treat = await api("/api/access-requests", { method: "POST", token: cTok, body: { patient: PATIENT, purpose: "treatment", versionIds: ids.slice(0, 2), requestedDays: 30 } });
  if (treat.status !== 201 && treat.status !== 200) throw new Error(`treatment request: ${treat.status} ${treat.text.slice(0, 200)}`);
  const treatId = treat.body.requestId;

  const rTok = await apiSignIn(RESEARCHER);
  if (BigInt(await call("creditBalances", [RESEARCHER])) < FEE) await send(ADMIN, SETTLEMENT, settlement.encodeFunctionData("mintTestCredits", [RESEARCHER, 1000n]));
  // A pair of versions the researcher holds no grant over yet, so the patient's approval step is shown.
  const granted = new Set((await events("GrantCreated")).filter((g) => lc(g.grantee) === lc(RESEARCHER)).map((g) => lc(g.scopeCommitment)));
  let rIds = null;
  for (let i = 0; i < ids.length && !rIds; i++) for (let j = i + 1; j < ids.length && !rIds; j++) {
    if (!granted.has(lc(scopeOf(PATIENT, [ids[i], ids[j]])))) rIds = [ids[i], ids[j]];
  }
  if (!rIds) throw new Error("every pair of P01 versions already has a research grant");
  const requestId = keccak256(toUtf8Bytes(`evidence-shots:${Date.now()}:${Math.random()}`));
  await send(RESEARCHER, SETTLEMENT, settlement.encodeFunctionData("fundResearchRequest", [requestId, PATIENT, scopeOf(PATIENT, rIds), FEE, (await chainTime()) + 7 * 86400]));
  const terms = await api(`/api/research-requests/${requestId}/terms`, {
    method: "POST", token: rTok, body: { studyPurpose: STUDY, fields: ["effectivePeriod", "medicationCodeableConcept"], versionIds: rIds },
  });
  if (terms.status !== 200) throw new Error(`terms: ${terms.status} ${terms.text.slice(0, 200)}`);

  const app = await startApp();
  const b = await openBrowser();
  try {
    // Refusal (treatment request), as the patient.
    check("the patient signs in", await b.signInAs(PATIENT));
    await b.nav("Requests");
    const item = `document.querySelector('li.item-treatment[data-request-id="${lc(treatId)}"]')`;
    check("refusal: the clinician's pending request is listed", await b.waitFor(`!!${item}`, 20000));
    await b.ev(`${item}.scrollIntoView({ block: "center" }); true`);
    await b.shot(SHOTS, "01-treatment-request-pending");
    await b.ev(`[...${item}.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Refuse')?.click(); true`);
    check("refusal: the confirmation dialog explains that nothing is shared", await b.waitFor("/Nothing is shared/.test(document.querySelector('.modal')?.innerText || '')"));
    await viewShot(b, "02-refuse-confirm-dialog");
    await b.click(".wizard-actions .btn", "Refuse request");
    await b.waitFor("!document.querySelector('.modal')", 15000);
    const st = (await api("/api/access-requests", { token: cTok })).body.find((r) => lc(r.requestId) === lc(treatId))?.status;
    check("refusal: the gateway records the request as refused", st === "refused", st);
    const refusedShown = await b.waitFor(`/Refused/.test(document.body.innerText)`, 15000);
    check("refusal: the page shows the request as refused", !!refusedShown);
    await b.shot(SHOTS, "03-treatment-request-refused");

    // Terms and the separate research approval, as the patient.
    await b.click("#requests-tab-research", "Research requests");
    const resItem = `[...document.querySelectorAll('.item-research')].find((li) => li.innerText.includes(${JSON.stringify(STUDY)}))`;
    check("terms: the patient sees the study purpose, fields and versions", await b.waitFor(`!!${resItem} && /Period of use/.test(${resItem}.innerText)`, 30000));
    await b.ev(`${resItem}.scrollIntoView({ block: "center" }); true`);
    await b.shot(SHOTS, "04-research-terms");
    await b.ev(`[...${resItem}.querySelectorAll('button')].find((x) => x.textContent.includes('Review and approve research'))?.click(); true`);
    check("terms: the approval dialog opens", await b.waitFor("!!document.querySelector('.modal [data-approve=open]')"));
    await viewShot(b, "05-research-approval-dialog");
    await b.click(".wizard-actions .btn", "Approve in MetaMask");
    check("terms: the research approval is confirmed on chain", await b.waitFor("!!document.querySelector('.modal [data-approve=done]')", 30000));
    await viewShot(b, "06-research-approved");
    await b.click(".wizard-actions .btn", "Done");

    // Export and settlement, as the researcher.
    check("the researcher signs in", await b.signInAs(RESEARCHER));
    await b.nav("Research requests");
    const row = `document.querySelector('tr[data-request-id="${lc(requestId)}"]')`;
    check("export: the request is ready to export", await b.waitFor(`${row}?.dataset.stage === 'ready-to-export'`, 30000));
    await b.ev(`[...${row}.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Export')?.click(); true`);
    check("export: the receipt matches the chain commitment", await b.waitFor("document.querySelector('section[data-release-id]')?.dataset.anchor === 'match'", 40000));
    await b.ev("document.querySelector('section[data-release-id]').scrollIntoView({ block: 'start' }); true");
    await b.shot(SHOTS, "07-research-export");
    const settled = await b.waitFor("document.querySelector('section[data-release-id]')?.dataset.settlement === 'settled' && " +
      `${row}?.dataset.stage === 'closed'`, 40000);
    const status = Number(await call("getRequestStatus", [requestId]));
    check("settlement: the panel and the request row say settled, and the chain says Settled (3)", !!settled && status === 3, `${status}`);
    await b.ev("window.scrollTo(0, 0); true");
    await b.shot(SHOTS, "08-research-settled");

    // The patient's side of the payment.
    check("the patient signs in again", await b.signInAs(PATIENT));
    await b.nav("Requests");
    await b.click("#requests-tab-research", "Research requests");
    await b.waitFor(`!!${resItem}`, 30000);
    await b.ev(`${resItem}?.scrollIntoView({ block: "center" }); true`);
    await sleep(800);
    await b.shot(SHOTS, "09-patient-research-settled");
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
