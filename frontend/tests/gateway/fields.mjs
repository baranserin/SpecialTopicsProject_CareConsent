/**
 * A research request whose fields the chosen records cannot hold, against a REAL gateway and chain.
 *
 * The manual case: "Medication (code)" asked for over two observations (Fatigue, Walking distance).
 * An Observation has no medicationCodeableConcept, so the gateway exports those versions with no
 * field value. Checked:
 *  - the patient sees a warning on the request and in the approval dialog before deciding;
 *  - the researcher's table says "Waiting for the patient" until a real Research grant exists, and
 *    offers no Export button before it;
 *  - with the grant, the real export carries only `version` and `resourceType` for those records
 *    (nothing invented), the release is anchored and the fee is settled once.
 *
 * Same isolated stack as flows.mjs (refuses 8080/8545/5173). Starts and stops its own Vite and browser.
 *
 *   npm run test:fields
 */
import { Interface, keccak256, toUtf8Bytes } from "ethers";
import {
  ADMIN, PATIENT, RESEARCHER, SETTLEMENT, api, apiSignIn, chainTime, check, events, importAndRegister, lc, openBrowser, preflight,
  rpc, scopeOf, send, sleep, startApp, summary,
} from "./lib.mjs";

const settlement = new Interface([
  "function fundResearchRequest(bytes32,address,bytes32,uint256,uint64)",
  "function mintTestCredits(address,uint256)",
  "function creditBalances(address) view returns (uint256)",
  "function getRequestStatus(bytes32) view returns (uint8)",
]);
const call = async (fn, args) =>
  settlement.decodeFunctionResult(fn, await rpc("eth_call", [{ to: SETTLEMENT, data: settlement.encodeFunctionData(fn, args) }, "latest"]))[0];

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
  const obs = records.filter((r) => r.resourceType === "Observation").slice(0, 2);
  const ids = obs.map((r) => r.versions[r.versions.length - 1].versionId);
  if (ids.length !== 2) throw new Error("two observations are needed");

  // Fund exactly as the page does: scope over the chosen versions, 50 test credits.
  const FEE = 50n;
  if (BigInt(await call("creditBalances", [RESEARCHER])) < FEE) await send(ADMIN, SETTLEMENT, settlement.encodeFunctionData("mintTestCredits", [RESEARCHER, 1000n]));
  const requestId = keccak256(toUtf8Bytes(`fields:${Date.now()}:${Math.random()}`));
  const scope = scopeOf(PATIENT, ids);
  await send(RESEARCHER, SETTLEMENT, settlement.encodeFunctionData("fundResearchRequest", [requestId, PATIENT, scope, FEE, (await chainTime()) + 7 * 86400]));
  const rTok = await apiSignIn(RESEARCHER);
  const STUDY = "Medication code over observations (fields test)";
  const terms = await api(`/api/research-requests/${requestId}/terms`, { method: "POST", body: { studyPurpose: STUDY, fields: ["medicationCodeableConcept"], versionIds: ids }, token: rTok });
  check("the gateway accepts Medication (code) over two observations as terms (it is an allowed field)", terms.status === 200, `${terms.status} ${terms.text?.slice(0, 160)}`);

  const app = await startApp();
  const b = await openBrowser();
  try {
    // Researcher: no grant yet, so no export.
    check("the researcher signs in", await b.signInAs(RESEARCHER));
    await b.nav("Research requests");
    const row = `tr[data-request-id="${lc(requestId)}"]`;
    await b.waitFor(`document.querySelector('${row}')?.dataset.stage === 'awaiting-approval'`, 30000);
    check("before the patient approves, the row reads 'Waiting for the patient' and has no Export button",
      /Waiting for the patient/.test(await b.text(`${row} .status-badge`)) &&
      (await b.ev(`[...document.querySelectorAll('${row} button')].filter(x => x.textContent.trim() === 'Export').length`)) === 0);
    const exportEarly = await api("/api/research/exports", { method: "POST", body: { requestId, grantId: "0x" + "00".repeat(32) }, token: rTok });
    check("an export without a Research grant is refused by the gateway", exportEarly.status >= 400 && exportEarly.status < 500, `${exportEarly.status}`);

    // Patient: the warning, then the approval through the page.
    check("the patient signs in", await b.signInAs(PATIENT));
    await b.nav("Requests");
    await b.click("#requests-tab-research", "Research requests");
    const item = `li.item-research[data-request-id="${lc(requestId)}"]`;
    await b.waitFor(`!!document.querySelector('${item} [data-field-warning=yes]')`, 30000);
    const warn = await b.text(`${item} [data-field-warning=yes]`);
    check("the patient sees that none of the two observations can hold Medication (code), named by their own record names",
      /None of these records can hold the requested fields/.test(warn) && obs.every((r) => warn.includes(r.title)), warn.slice(0, 200));
    const grantsBefore = (await events("GrantCreated")).length;
    await b.ev(`[...document.querySelectorAll('${item} button')].find(x => x.textContent.includes('Review and approve research'))?.click()`);
    await b.waitFor("!!document.querySelector('.modal [data-field-warning=dialog]')", 10000);
    const axe = await b.axe();
    check("a11y: the approval dialog with the field warning has no axe WCAG 2.1 A/AA violations", axe.length === 0, axe.slice(0, 3).join("; "));
    await b.click(".wizard-actions .btn", "Approve in MetaMask");
    const approved = await b.waitFor("!!document.querySelector('.modal [data-approve=done]')", 30000);
    const mine = (await events("GrantCreated")).slice(grantsBefore).filter((g) => lc(g.grantee) === lc(RESEARCHER));
    check("the approval creates exactly one Research grant (purpose 2) to the researcher over the funded commitment",
      approved && mine.length === 1 && Number(mine[0].purpose) === 2 && lc(mine[0].scopeCommitment) === lc(scope), JSON.stringify(mine.map((g) => String(g.purpose))));
    const grantId = mine[0]?.grantId;

    // Researcher: export through the page; the records carry no invented values.
    const patientBefore = BigInt(await call("creditBalances", [PATIENT]));
    check("the researcher signs in again", await b.signInAs(RESEARCHER));
    await b.nav("Research requests");
    await b.waitFor(`document.querySelector('${row}')?.dataset.stage === 'ready-to-export'`, 30000);
    check("with the Research grant the row reads 'Approved' and offers Export", /Approved/.test(await b.text(`${row} .status-badge`)));
    const exportsBefore = (await events("ReleaseRecorded")).length;
    await b.ev(`[...document.querySelectorAll('${row} button')].find(x => x.textContent.trim() === 'Export')?.click()`);
    const anchored = await b.waitFor("document.querySelector('section[data-release-id]')?.dataset.anchor === 'match'", 40000);
    const cells = await b.ev("[...document.querySelectorAll('.export-table tbody td[data-label=\"Medication (code)\"]')].map(td => td.textContent.trim())");
    check("the export shows two records with no Medication (code) value ('—'), and the receipt matches the chain",
      anchored && cells.length === 2 && cells.every((c) => c === "—") && (await events("ReleaseRecorded")).length === exportsBefore + 1, JSON.stringify(cells));
    const relId = await b.ev("document.querySelector('section[data-release-id]')?.dataset.releaseId");
    let settled = false;
    for (let i = 0; i < 20 && !settled; i++) {
      if ((await b.ev("document.querySelector('section[data-release-id]')?.dataset.settlement")) === "settled") settled = true;
      else {
        await b.click("section[data-release-id] .btn", "Check payment");
        await sleep(1000);
      }
    }
    const again = await api("/api/research/exports", { method: "POST", body: { requestId, grantId }, token: rTok });
    const gain = BigInt(await call("creditBalances", [PATIENT])) - patientBefore;
    check("the fee is settled once (status Settled, patient +50); a second export is refused",
      settled && Number(await call("getRequestStatus", [requestId])) === 3 && gain === FEE && again.status === 403,
      JSON.stringify({ settled, gain: String(gain), again: again.status, relId }));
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
