/**
 * CC-07 / IR-05: a wallet sign-in whose gateway verification answer is delayed while the person changes
 * the MetaMask account or network, against a REAL gateway.
 *
 * The page holds the real POST /api/auth/verify answer (the gateway has already issued a session token
 * for account A) while the wallet switches to account B or to another network, then lets it through.
 * Checked:
 *  - no session is shown for A or B, and the page says the account or network changed;
 *  - the abandoned gateway session of A is ended: the page logs it out, and A's token is refused (401)
 *    afterwards, so it cannot be used by anyone;
 *  - no later request of the page carries A's token, and a fresh sign-in as B works and only ever
 *    sends B's token;
 *  - control: the same delay without a change signs in normally.
 *
 * Same isolated stack as flows.mjs (refuses 8080/8545/5173). Starts and stops its own Vite and browser.
 *
 *   npm run test:session-race
 */
import { CLINICIAN, GATEWAY_URL, PATIENT, APP_URL, api, check, openBrowser, preflight, sleep, startApp, summary } from "./lib.mjs";

/** In the page: delay the answer of POST /api/auth/verify while `__holdVerify` is true, and record tokens sent. */
const HOLD = `(() => {
  if (window.__holdInstalled) return true;
  window.__holdInstalled = true;
  window.__holdVerify = false;
  window.__verifyAnswers = [];
  window.__authHeaders = [];
  const orig = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input.url;
    const h = init?.headers ? new Headers(init.headers).get("Authorization") : null;
    if (url.startsWith(${JSON.stringify(GATEWAY_URL)})) window.__authHeaders.push({ path: url.slice(${GATEWAY_URL.length}), auth: h, at: Date.now() });
    const res = await orig(input, init);
    if (url.includes("/api/auth/verify")) {
      try { window.__verifyAnswers.push(await res.clone().json()); } catch { window.__verifyAnswers.push(null); }
      while (window.__holdVerify) await new Promise((r) => setTimeout(r, 50));
    }
    return res;
  };
  return true;
})()`;

const bearer = (t) => `Bearer ${t}`;
const tokenWorks = async (token) => (await api("/api/records", { token })).status;

/** Opens the sign-in page for `account` and gets as far as "Continue as …", with the hold installed. */
async function toContinue(b, account) {
  await b.cdp("Page.navigate", { url: `${APP_URL}/login` });
  await b.waitFor("document.readyState === 'complete'");
  await b.ev(`sessionStorage.setItem("shim-account", ${JSON.stringify(account)}); sessionStorage.removeItem("shim-connected"); true`);
  await b.cdp("Page.navigate", { url: `${APP_URL}/login` });
  await b.waitFor("!!document.querySelector('.login-cta')");
  await b.ev(HOLD);
  await b.click(".login-cta");
  return b.waitFor("/Continue as/.test(document.querySelector('.login-cta')?.textContent || '') && !document.querySelector('.login-cta').disabled", 20000);
}

async function raceCase(b, label, change, undo) {
  check(`${label}: the sign-in page is ready for the patient account`, await toContinue(b, PATIENT));
  await b.ev("window.__holdVerify = true; true");
  await b.click(".login-cta", "Continue as");
  const answered = await b.waitFor("window.__verifyAnswers.length > 0", 20000);
  const answer = await b.ev("window.__verifyAnswers[0]");
  const tokenA = answer?.token ?? null;
  check(`${label}: the gateway issued a session for the patient while its answer is held`, answered && typeof tokenA === "string" && (await tokenWorks(tokenA)) === 200);

  await b.ev(change);
  await sleep(800);
  const sentBefore = await b.ev("window.__authHeaders.length");
  await b.ev("window.__holdVerify = false; true");
  await b.waitFor("!document.querySelector('.login-cta')?.disabled", 15000);
  await sleep(2000);

  const path = await b.ev("location.pathname");
  const pageText = await b.ev("document.body.innerText");
  check(`${label}: no session is shown and the page says the account or network changed during sign-in`,
    /^\/login/.test(path) && /changed during sign-in/i.test(pageText), `${path}: ${pageText.slice(0, 160).replace(/\n/g, " ")}`);
  const after = (await b.ev("window.__authHeaders")).slice(sentBefore);
  const logout = after.find((r) => r.path === "/api/auth/logout" && r.auth === bearer(tokenA));
  check(`${label}: the page logs out the abandoned gateway session`, !!logout, JSON.stringify(after.map((r) => r.path)));
  const status = await tokenWorks(tokenA);
  check(`${label}: the abandoned token is refused by the gateway afterwards (401)`, status === 401, `${status}`);
  if (undo) await b.ev(undo);
  return tokenA;
}

async function main() {
  const problems = await preflight();
  if (problems.length) {
    console.error("Not started:\n- " + problems.join("\n- "));
    process.exit(2);
  }
  const app = await startApp();
  const b = await openBrowser();
  try {
    // 1. Account change while the verification answer is held.
    const tokenA = await raceCase(b, "account change", `sessionStorage.setItem("shim-permitted", JSON.stringify([${JSON.stringify(CLINICIAN)}])); window.__wallet.select(${JSON.stringify(CLINICIAN)}); true`);
    // A fresh sign-in as the new account works and never carries the old token.
    const start = await b.ev("window.__authHeaders.length");
    await b.waitFor("/Continue as/.test(document.querySelector('.login-cta')?.textContent || '') && !document.querySelector('.login-cta').disabled", 20000);
    await b.click(".login-cta", "Continue as");
    const inB = await b.waitFor("/^\\/clinician\\//.test(location.pathname)", 20000);
    await sleep(1500);
    const later = (await b.ev("window.__authHeaders")).slice(start);
    check("account change: a new sign-in as the clinician works", !!inB, await b.ev("location.pathname"));
    check("account change: no request after the change carries the patient's old token",
      later.length > 0 && later.every((r) => r.auth !== bearer(tokenA)), JSON.stringify(later.map((r) => [r.path, r.auth ? r.auth.slice(0, 16) : null])));
    const tokenB = (await b.ev("window.__verifyAnswers")).at(-1)?.token;
    check("account change: authenticated requests of the clinician's session carry the clinician's token",
      later.filter((r) => r.auth).every((r) => r.auth === bearer(tokenB)) && later.some((r) => r.auth === bearer(tokenB)));

    // 2. Network change while the verification answer is held (then back to the CareConsent chain).
    await raceCase(b, "network change", `window.__wallet.emit("chainChanged", "0x1"); true`, `window.__wallet.emit("chainChanged", "0x7a69"); true`);

    // 3. Control: the same delay without a change signs in normally.
    check("control: the sign-in page is ready", await toContinue(b, PATIENT));
    await b.ev("window.__holdVerify = true; true");
    await b.click(".login-cta", "Continue as");
    await b.waitFor("window.__verifyAnswers.length > 0", 20000);
    await sleep(1500);
    await b.ev("window.__holdVerify = false; true");
    const signedIn = await b.waitFor("/^\\/patient\\//.test(location.pathname)", 20000);
    const t = (await b.ev("window.__verifyAnswers")).at(-1)?.token;
    check("control: a delayed answer without a change signs in, and that session works", !!signedIn && (await tokenWorks(t)) === 200);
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
