/**
 * TEST-ONLY wallet. Injected by tests/e2e/run.mjs before the page loads; it is never part of the app.
 *
 * It behaves like an EIP-1193 wallet (window.ethereum) for ONE well-known Anvil dev account (#2, the
 * patient, unless sessionStorage "shim-account" names another dev account) and forwards every
 * request to the test Anvil node (window.__SHIM_RPC, set by run.mjs), whose dev accounts are
 * unlocked, so no private key is needed anywhere. The test can set:
 *   window.__wallet.reject      = true -> the next sign/send is rejected (EIP-1193 error 4001)
 *   window.__wallet.failSend    = true -> sending a transaction fails with a generic JSON-RPC error
 *   window.__wallet.nonceOffset = n    -> transactions use (chain nonce + n) whatever the site asks,
 *                                         like a nonce edited by hand in MetaMask (a nonce gap)
 *   window.__wallet.staleNonce = n     -> like MetaMask 13.59 with old unconfirmed transactions in its
 *                                         own list: a transaction WITHOUT a nonce gets (chain nonce + n),
 *                                         a nonce supplied by the site is used as given
 *   window.__wallet.sent               -> the nonce each eth_sendTransaction carried from the site (or null)
 * sessionStorage "shim-slow-start" = "1" -> until the page connects, eth_accounts answers 3 s late (with the
 *                                         answer of the moment it was asked), like a slow wallet at page load
 *   window.__wallet.rejectAfter = n    -> the next n transactions are sent, the one after them is rejected
 *                                         (4001), like a person stopping half-way through a series
 *   window.__wallet.nextAccount = addr -> the next wallet_requestPermissions (account picker) picks addr
 * sessionStorage "shim-permitted" (JSON list) adds accounts the site may also use, like MetaMask after
 * several accounts were connected once: eth_accounts lists the selected account first, then the others,
 * and a signature or transaction from a permitted account is made with that account.
 *   window.__wallet.mostRecentFirst = true -> like real MetaMask: the account picker ADDS the picked
 *                                         account to the permitted ones and eth_accounts keeps the most
 *                                         recently used account first, so the picked one is not first
 *   window.__wallet.select(addr)       -> the person selects addr in the extension (moves it first)
 *   window.__wallet.permit(list)       -> the site's permitted accounts change in the extension
 *   window.__wallet.lagBlocks = n      -> like MetaMask's block tracker, which polls: "latest" (eth_blockNumber,
 *                                         and calls or block reads at "latest") is n blocks behind the node;
 *                                         a call at an explicit block number is answered by the node as is;
 *                                         eth_getLogs "up to latest" stops at that block too (MetaMask 13.59
 *                                         serves eth_call, eth_getLogs and eth_blockNumber from a per-block cache)
 *   window.__wallet.freezeAt = n       -> the tracker has not polled since block n: "latest" stays n until the
 *                                         test sets freezeAt = null (the tracker catches up)
 */(() => {
  const RPC = window.__SHIM_RPC || "http://127.0.0.1:8546";
  // Account #2 (patient) by default; a test switches account with sessionStorage "shim-account".
  let ACCT = sessionStorage.getItem("shim-account") || "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC";
  const L = {}; const w = (window.__wallet = { lagBlocks: 0, freezeAt: null, reject: false, failSend: false, nonceOffset: 0, staleNonce: 0, sent: [], rejectAfter: null, nextAccount: null, log: [] });
  const rpc = (method, params) => fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: Date.now(), method, params }) })
    .then(r => r.json()).then(j => { if (j.error) { const e = new Error(j.error.message); e.code = j.error.code; e.data = j.error.data; throw e; } return j.result; });
  const rejectErr = () => { const e = new Error("User rejected the request."); e.code = 4001; return e; };
  const permitted = () => { const extra = JSON.parse(sessionStorage.getItem("shim-permitted") || "[]"); return [ACCT, ...extra.filter(a => a.toLowerCase() !== ACCT.toLowerCase())]; };
  // MetaMask refuses a request from an account the site is not permitted to use (EIP-1193 4100).
  const fromOf = (addr) => { if (!addr) return ACCT; if (!permitted().some(a => a.toLowerCase() === String(addr).toLowerCase())) { const e = new Error("The requested account has not been authorized."); e.code = 4100; throw e; } return addr; };
  window.ethereum = {
    isMetaMask: true,
    request: async ({ method, params = [] }) => {
      w.log.push(method);
      const connected = sessionStorage.getItem("shim-connected") === "1";
      switch (method) {
        case "eth_requestAccounts": w.requested = true; sessionStorage.setItem("shim-connected", "1"); return permitted();
        case "eth_accounts": {
          const answer = connected ? permitted() : [];
          if (sessionStorage.getItem("shim-slow-start") === "1" && !w.requested) await new Promise((r) => setTimeout(r, 3000));
          return answer;
        }
        case "wallet_revokePermissions": sessionStorage.removeItem("shim-connected"); (L.accountsChanged || []).forEach(f => f([])); return null;
        case "wallet_switchEthereumChain": case "wallet_addEthereumChain": return null;
        case "wallet_requestPermissions":
          // MetaMask's account picker: the test sets __wallet.nextAccount to the account "picked".
          if (w.reject) throw rejectErr();
          sessionStorage.setItem("shim-connected", "1");
          if (w.nextAccount && w.mostRecentFirst) {
            const extra = JSON.parse(sessionStorage.getItem("shim-permitted") || "[]");
            sessionStorage.setItem("shim-permitted", JSON.stringify([...extra, w.nextAccount]));
            w.nextAccount = null;
            (L.accountsChanged || []).forEach(f => f(permitted()));
          } else if (w.nextAccount) {
            ACCT = w.nextAccount; w.nextAccount = null; sessionStorage.setItem("shim-account", ACCT);
            (L.accountsChanged || []).forEach(f => f([ACCT]));
          }
          return [{ parentCapability: "eth_accounts" }];
        case "personal_sign": if (w.reject) throw rejectErr(); return rpc("personal_sign", [params[0], fromOf(params[1])]);
        case "eth_sendTransaction":
          if (w.reject) throw rejectErr();
          if (w.rejectAfter !== null) { if (w.rejectAfter === 0) { w.rejectAfter = null; throw rejectErr(); } w.rejectAfter--; }
          if (w.failSend) { const e = new Error("Internal JSON-RPC error."); e.code = -32603; throw e; }
          w.sent.push(params[0]?.nonce ?? null);
          if (w.nonceOffset || (w.staleNonce && params[0]?.nonce == null)) {
            const next = parseInt(await rpc("eth_getTransactionCount", [ACCT, "latest"]), 16);
            return rpc(method, [{ ...params[0], from: ACCT, nonce: "0x" + (next + (w.nonceOffset || w.staleNonce)).toString(16) }]);
          }
          return rpc(method, [{ ...params[0], from: fromOf(params[0]?.from) }]);
        default: {
          if (w.lagBlocks > 0 || w.freezeAt != null) {
            const node = parseInt(await rpc("eth_blockNumber", []), 16);
            const head = w.freezeAt != null ? Math.min(w.freezeAt, node) : Math.max(0, node - w.lagBlocks);
            const tag = "0x" + head.toString(16);
            if (method === "eth_blockNumber") return tag;
            if ((method === "eth_call" || method === "eth_getBlockByNumber") && (params[1] === "latest" || params[0] === "latest")) {
              return rpc(method, method === "eth_call" ? [params[0], tag] : [tag, ...params.slice(1)]);
            }
            // MetaMask 13.59 also serves eth_getLogs from its per-block cache: logs "up to latest" are the
            // logs up to the block its tracker has seen. A filter by blockHash or explicit numbers is the node's.
            if (method === "eth_getLogs" && params[0] && !params[0].blockHash && (params[0].toBlock == null || params[0].toBlock === "latest")) {
              return rpc(method, [{ ...params[0], toBlock: tag }]);
            }
          }
          return rpc(method, params);
        }
      }
    },
    on: (ev, fn) => { (L[ev] = L[ev] || []).push(fn); },
    removeListener: (ev, fn) => { L[ev] = (L[ev] || []).filter(f => f !== fn); },
  };
  w.emit = (ev, arg) => (L[ev] || []).forEach(f => f(arg));
  w.select = (addr) => { ACCT = addr; sessionStorage.setItem("shim-account", addr); w.emit("accountsChanged", permitted()); };
  w.permit = (list) => { sessionStorage.setItem("shim-permitted", JSON.stringify(list)); if (!list.some(a => a.toLowerCase() === ACCT.toLowerCase())) ACCT = list[0]; w.emit("accountsChanged", permitted()); };
})();
