/**
 * The page's receipt check after a clinical query, against a REAL gateway and chain, with a wallet whose
 * view of the chain lags behind (MetaMask's block tracker polls, so right after the gateway anchors a
 * release in block N the wallet's "latest" can still be N − 1).
 *
 * Checked:
 *  - a real answer anchored in a block the wallet has not reached yet is still found and matches;
 *  - fabricated gateway answers are never "Verified": a changed commitment is a mismatch, an unknown
 *    release id is "not found", a release in a block the chain does not have is "not confirmed yet";
 *  - "Check again" only reads the chain: no new query is sent and no new release is recorded.
 *
 * Same isolated stack as flows.mjs (refuses 8080/8545). Starts and stops its own Vite and browser.
 *
 *   npm run test:anchor
 */
import { CLINICIAN, PATIENT, api, apiGrant, apiSignIn, blockNumber, check, events, importAndRegister, lc, openBrowser, preflight, sleep, startApp, summary } from "./lib.mjs";

const hex32 = (n) => "0x" + n.toString(16).padStart(64, "0");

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

  const app = await startApp();
  const b = await openBrowser();
  try {
    check("the clinician signs in to the live app", await b.signInAs(CLINICIAN));
    await b.nav("Clinical queries");
    await b.waitFor(`!!document.querySelector('input[name=grant][value="${grantId}"]')`, 30000);
    await b.ev(`document.querySelector('input[name=grant][value="${grantId}"]').click()`);
    await b.ev("document.querySelector('input[name=template][value=T2]').click()"); // Active conditions
    await sleep(300);
    const queryPosts = () => b.requests.filter((r) => r.method === "POST" && r.path.startsWith("/api/queries/")).length;
    const run = async () => {
      await b.click("button.btn", "Run question");
      await b.waitFor("!!document.querySelector('[data-query-code], [data-query-failure]')", 60000);
      await b.waitFor("!document.querySelector('[data-anchor=checking]')", 60000);
      return b.ev(`({ anchor: document.querySelector('[data-anchor]')?.dataset.anchor ?? null, badge: document.querySelector('[data-anchor]')?.textContent ?? '',
        head: document.querySelector('#q-result')?.closest('section')?.innerText ?? '' })`);
    };

    // 1. The reported case: the wallet is one block behind the gateway's anchor.
    await b.ev("window.__wallet.lagBlocks = 1");
    const before = (await events("ReleaseRecorded")).length;
    const lag = await run();
    const walletHead = await b.ev("window.ethereum.request({ method: 'eth_blockNumber' }).then((h) => parseInt(h, 16))");
    const anchorBlock = Number(/Recorded in block (\d+)/.exec(lag.head)?.[1] ?? -1);
    check("wallet one block behind the anchor: the receipt is found and matches the chain (no false 'not found')",
      walletHead < anchorBlock && lag.anchor === "match" && /Receipt matches the chain/.test(lag.badge) && (await events("ReleaseRecorded")).length === before + 1,
      `wallet head ${walletHead}, anchor block ${anchorBlock}, ${lag.anchor}`);

    // A real answer to alter: the same question through the API (records one more release).
    const real = (await api("/api/queries/T2", { method: "POST", body: { grantId, patient: PATIENT }, token: cq })).body;
    const fake = async (body) => {
      b.stub((path, m) => path.startsWith("/api/queries/") && m === "POST", { status: 200, body });
      const r = await run();
      b.unstub();
      return r;
    };

    // 2. A changed commitment for a real release.
    const mism = await fake({ ...real, receipt: { ...real.receipt, receiptCommitment: hex32(0xbad) } });
    check("a changed receipt commitment is shown as differing from the chain, never Verified", mism.anchor === "mismatch" && !/matches the chain/.test(mism.badge), mism.anchor);

    // 3. A release id the chain never recorded, claimed in a block that exists.
    const miss = await fake({ ...real, releaseId: hex32(0xfeed01) });
    check("an unknown release id is 'not found on the chain', never Verified", miss.anchor === "missing" && /not found/.test(miss.badge), miss.anchor);

    // 4. A release claimed in a block the chain does not have: not confirmed yet, never Verified or missing.
    await b.ev("window.__wallet.lagBlocks = 0");
    const future = (await blockNumber()) + 1000;
    const ahead = await fake({ ...real, releaseId: hex32(0xfeed02), receipt: { ...real.receipt, anchorBlock: future } });
    check("a release in a block the chain has not reached is 'not confirmed yet' with Check again, never Verified",
      ahead.anchor === "behind" && !/matches the chain/.test(ahead.badge) && /Check again/.test(ahead.head), `${ahead.anchor}: ${ahead.badge}`);

    // 5. Check again reads the chain only.
    const posts0 = queryPosts();
    const rel0 = (await events("ReleaseRecorded")).length;
    await b.click("#q-result ~ * button, [data-anchor] ~ button, .check-row button", "Check again");
    await b.waitFor("!document.querySelector('[data-anchor=checking]')", 60000);
    check("Check again sends no new query and records no new release", queryPosts() === posts0 && (await events("ReleaseRecorded")).length === rel0, `posts +${queryPosts() - posts0}`);
    check("after Check again the fabricated far-future release is still not Verified",
      (await b.ev("document.querySelector('[data-anchor]')?.dataset.anchor")) === "behind");
    check("the patient's grant and releases are untouched by the checks (only the two real queries were anchored)",
      (await events("ReleaseRecorded")).length === before + 2 && lc((await events("ReleaseRecorded")).at(-1).grantId) === lc(grantId));
  } finally {
    b.close();
    app.kill();
  }
  process.exitCode = summary() ? 0 : 1;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
