/**
 * CC-13 / TC-UI-002 U06: the Research requests page stays consistent after an export and its settlement,
 * against a REAL gateway, chain and IPFS.
 *
 * The reported case (runtime-validation-report.md, "Research dashboard synchronization"): after the
 * settlement at block 35 the export panel said "Paid" while the request list still said Approved,
 * Waiting 1, Settled 0, offered Export, the history said "No exports yet" and the page header showed
 * block 33. MetaMask's block tracker polls and MetaMask 13.59 answers eth_call, eth_getLogs and
 * eth_blockNumber from a per-block cache, so right after the gateway anchors the release (block N) and
 * settles it after the response (block N + 1), the wallet's "latest" can still be an earlier block. The
 * wallet shim models that with `freezeAt` (the tracker has not polled since that block).
 *
 * Checked, with the tracker frozen before the export (A) and with an up-to-date wallet (B):
 *  - right after the export answer: no Export button for that request, the release is in the history,
 *    and nothing on the page says "paid" before the chain holds the settlement;
 *  - once the panel says "Paid to the patient": the row is Settled, the Waiting/Settled counters, the
 *    "Paid to patients" total and the history agree, and the page header has reached the settlement block;
 *  - one release, one ResearchSettled, the patient gains the fee once; a second export is refused (403)
 *    and the settlement retry pays nothing more.
 *
 * Same isolated stack as flows.mjs (refuses 8080/8545/5173). Starts and stops its own Vite and browser.
 *
 *   npm run test:research-sync
 */
import { Interface, keccak256, toUtf8Bytes } from "ethers";
import {
  ADMIN, CONSENT, PATIENT, RESEARCHER, SETTLEMENT, api, apiSignIn, blockNumber, chainTime, check, consent, events, importAndRegister, lc,
  openBrowser, preflight, rpc, scopeOf, send, sleep, startApp, summary,
} from "./lib.mjs";

const settlement = new Interface([
  "function fundResearchRequest(bytes32,address,bytes32,uint256,uint64)",
  "function mintTestCredits(address,uint256)",
  "function creditBalances(address) view returns (uint256)",
  "function getRequestStatus(bytes32) view returns (uint8)",
  "event ResearchSettled(bytes32 indexed releaseId, bytes32 indexed requestId, bytes32 indexed grantId, address patient, address researcher, uint256 fee, address gateway, uint64 settledAt)",
]);
const call = async (fn, args) =>
  settlement.decodeFunctionResult(fn, await rpc("eth_call", [{ to: SETTLEMENT, data: settlement.encodeFunctionData(fn, args) }, "latest"]))[0];
const settledLogs = async () =>
  (await rpc("eth_getLogs", [{ address: SETTLEMENT, fromBlock: "0x0", toBlock: "latest", topics: [settlement.getEvent("ResearchSettled").topicHash] }]))
    .map((l) => ({ ...settlement.parseLog(l).args.toObject(), blockNumber: parseInt(l.blockNumber, 16) }));

const FEE = 10n; // the canonical 10-credit research fixture
const STUDY = "Synthetic dashboard synchronization study (research-sync)";

/** Funds a request over `ids`, sends its terms and creates the patient's Research grant (setup, not under test). */
async function prepare(rTok, ids, tag) {
  if (BigInt(await call("creditBalances", [RESEARCHER])) < FEE) await send(ADMIN, SETTLEMENT, settlement.encodeFunctionData("mintTestCredits", [RESEARCHER, 1000n]));
  const requestId = keccak256(toUtf8Bytes(`research-sync:${tag}:${Date.now()}:${Math.random()}`));
  const scope = scopeOf(PATIENT, ids);
  const expiresAt = (await chainTime()) + 7 * 86400;
  await send(RESEARCHER, SETTLEMENT, settlement.encodeFunctionData("fundResearchRequest", [requestId, PATIENT, scope, FEE, expiresAt]));
  const terms = await api(`/api/research-requests/${requestId}/terms`, { method: "POST", body: { studyPurpose: STUDY, fields: ["effectivePeriod", "medicationCodeableConcept"], versionIds: ids }, token: rTok });
  if (terms.status !== 200) throw new Error(`terms: ${terms.status} ${terms.text?.slice(0, 200)}`);
  const grantId = keccak256(toUtf8Bytes(`research-sync-grant:${tag}:${Date.now()}:${Math.random()}`));
  await send(PATIENT, CONSENT, consent.encodeFunctionData("grantAccess", [grantId, RESEARCHER, 2, scope, expiresAt]));
  return { requestId, grantId };
}

/** Everything the page shows about one request and its export, read from the DOM. */
const snapshotJs = (requestId) => `(() => {
  const row = document.querySelector('tr[data-request-id="${lc(requestId)}"]');
  const panel = document.querySelector('section[data-release-id]');
  const rel = panel?.dataset.releaseId ?? null;
  const hist = rel ? document.querySelector('li[data-release-id="' + rel + '"]') : null;
  const count = (label) => { const b = [...document.querySelectorAll('.filters button')].find((x) => x.textContent.trim().startsWith(label)); return b ? Number(b.querySelector('.count')?.textContent ?? NaN) : null; };
  const stat = (label) => { const c = [...document.querySelectorAll('.stat-grid > *')].find((x) => x.textContent.includes(label)); return c ? c.innerText : null; };
  const head = /block (\\d+)/.exec(document.querySelector('.ph-marks')?.innerText ?? '');
  return {
    stage: row?.dataset.stage ?? null,
    badge: row?.querySelector('.status-badge')?.textContent.trim() ?? null,
    exportButtons: row ? [...row.querySelectorAll('button')].filter((x) => x.textContent.trim() === 'Export').length : -1,
    panelSettlement: panel?.dataset.settlement ?? null,
    panelAnchor: panel?.dataset.anchor ?? null,
    releaseId: rel,
    historyListed: !!hist,
    historyPaid: hist?.dataset.paid ?? null,
    noExportsYet: /No exports yet/.test(document.body.innerText),
    waiting: count('Waiting'),
    settled: count('Settled'),
    paidStat: stat('Paid to patients'),
    headerBlock: head ? Number(head[1]) : null,
  };
})()`;

/** One consistency rule for the whole page: what the panel says about the payment, the rest says too. */
function consistent(s, settledBefore) {
  const issues = [];
  if (s.exportButtons !== 0) issues.push(`Export button shown after the export (${s.exportButtons})`);
  if (!s.historyListed) issues.push(s.noExportsYet ? "history says 'No exports yet'" : "release missing from the history");
  if (s.panelSettlement === "settled") {
    if (s.stage !== "closed" || s.badge !== "Settled") issues.push(`panel Paid but row ${s.stage}/${s.badge}`);
    if (s.historyPaid !== "yes") issues.push(`panel Paid but history ${s.historyPaid}`);
    if (s.settled !== settledBefore + 1) issues.push(`panel Paid but Settled counter ${s.settled} (before ${settledBefore})`);
  } else if (s.historyPaid === "yes" || s.badge === "Settled") {
    issues.push(`list says paid (${s.badge}, history ${s.historyPaid}) but panel says ${s.panelSettlement}`);
  }
  return issues;
}

async function scenario(b, rTok, ids, label, freeze) {
  const { requestId, grantId } = await prepare(rTok, ids, label);
  const patientBefore = BigInt(await call("creditBalances", [PATIENT]));
  const releasesBefore = (await events("ReleaseRecorded")).length;

  check(`${label}: the researcher signs in`, await b.signInAs(RESEARCHER));
  await b.nav("Research requests");
  await b.waitFor(`document.querySelector('tr[data-request-id="${lc(requestId)}"]')?.dataset.stage === 'ready-to-export'`, 30000);
  const before = await b.ev(snapshotJs(requestId));
  if (freeze) await b.ev(`window.__wallet.freezeAt = ${await blockNumber()}; true`);

  await b.ev(`[...document.querySelectorAll('tr[data-request-id="${lc(requestId)}"] button')].find(x => x.textContent.trim() === 'Export')?.click()`);
  await b.waitFor("document.querySelector('section[data-release-id]')?.dataset.anchor === 'match'", 40000);
  await sleep(300);
  const s1 = await b.ev(snapshotJs(requestId));
  const i1 = consistent(s1, before.settled);
  check(`${label}: right after the export answer the page is consistent (no Export button, release in the history, nothing paid before the chain says so)`,
    i1.length === 0, i1.join("; ") || JSON.stringify(s1));

  // The gateway settles after the response. The page should find the payment itself; a person would
  // otherwise press "Check payment" in the panel, as in the reported case.
  let s2 = null;
  let pressed = false;
  for (let i = 0; i < 40; i++) {
    s2 = await b.ev(snapshotJs(requestId));
    if (s2.panelSettlement === "settled") break;
    if (i === 20) { await b.click("section[data-release-id] .btn", "Check payment"); pressed = true; }
    await sleep(500);
  }
  await sleep(500);
  s2 = await b.ev(snapshotJs(requestId));
  const logs = (await settledLogs()).filter((e) => lc(e.requestId) === lc(requestId));
  const settleBlock = logs[0]?.blockNumber ?? Infinity;
  const i2 = consistent(s2, before.settled);
  check(`${label}: once the panel says 'Paid to the patient', the row, the Waiting/Settled counters and the history say so too`,
    s2.panelSettlement === "settled" && i2.length === 0, i2.join("; ") || JSON.stringify({ ...s2, pressed }));
  check(`${label}: the page found the settlement without a manual 'Check payment'`, s2.panelSettlement === "settled" && !pressed, JSON.stringify({ pressed }));
  check(`${label}: the page header has reached the settlement block`, s2.headerBlock !== null && s2.headerBlock >= settleBlock, `header ${s2.headerBlock}, settled in ${settleBlock}`);
  check(`${label}: Waiting went down and Settled up by one`, s2.waiting === before.waiting - 1 && s2.settled === before.settled + 1, JSON.stringify({ before: [before.waiting, before.settled], after: [s2.waiting, s2.settled] }));

  // No second export, no second payment.
  const again = await api("/api/research/exports", { method: "POST", body: { requestId, grantId }, token: rTok });
  const retry = s2.releaseId ? await api(`/api/research/exports/${s2.releaseId}/settlement`, { method: "POST", token: rTok }) : { status: 0 };
  const gain = BigInt(await call("creditBalances", [PATIENT])) - patientBefore;
  const settledAfter = (await settledLogs()).filter((e) => lc(e.requestId) === lc(requestId));
  check(`${label}: one release and one ResearchSettled; the patient gained ${FEE} once; a second export is refused (403) and the settlement retry pays nothing more`,
    (await events("ReleaseRecorded")).length === releasesBefore + 1 && settledAfter.length === 1 && gain === FEE && again.status === 403 &&
      retry.status === 200 && retry.body?.settlement === "settled" && BigInt(await call("creditBalances", [PATIENT])) - patientBefore === FEE &&
      Number(await call("getRequestStatus", [requestId])) === 3,
    JSON.stringify({ releases: (await events("ReleaseRecorded")).length - releasesBefore, settled: settledAfter.length, gain: String(gain), again: again.status, retry: retry.status }));

  if (freeze) {
    await b.ev("window.__wallet.freezeAt = null; true");
    await b.click("button.btn", "Refresh");
    await sleep(1500);
    const s3 = await b.ev(snapshotJs(requestId));
    const i3 = consistent(s3, before.settled);
    check(`${label}: after the wallet catches up and Refresh, the page is unchanged and consistent`, s3.panelSettlement === "settled" && i3.length === 0, i3.join("; ") || JSON.stringify(s3));
  }
}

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
  const latest = records.map((r) => r.versions[r.versions.length - 1].versionId);
  if (latest.length < 4) throw new Error("four record versions are needed");
  const rTok = await apiSignIn(RESEARCHER);

  const app = await startApp();
  const b = await openBrowser();
  try {
    await scenario(b, rTok, latest.slice(0, 2), "A (wallet tracker frozen before the export, like MetaMask)", true);
    await scenario(b, rTok, latest.slice(2, 4), "B (wallet up to date)", false);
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
