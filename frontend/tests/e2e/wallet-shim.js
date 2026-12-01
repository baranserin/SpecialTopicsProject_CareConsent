/**
 * TEST-ONLY wallet. Injected by tests/e2e/run.mjs before the page loads; it is never part of the app.
 *
 * It behaves like an EIP-1193 wallet (window.ethereum) for ONE well-known Anvil dev account (#2, the
 * patient, unless sessionStorage "shim-account" names another dev account) and forwards every
 * request to the local Anvil node, whose dev accounts are unlocked, so no private key is needed
 * anywhere. The test can set:
 *   window.__wallet.reject   = true  -> the next sign/send is rejected (EIP-1193 error 4001)
 *   window.__wallet.failSend = true  -> sending a transaction fails with a generic JSON-RPC error
 */(() => {
  const RPC = "http://127.0.0.1:8545";
  // Account #2 (patient) by default; a test switches account with sessionStorage "shim-account".
  const ACCT = sessionStorage.getItem("shim-account") || "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC";
  const L = {}; const w = (window.__wallet = { reject: false, failSend: false, log: [] });
  const rpc = (method, params) => fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: Date.now(), method, params }) })
    .then(r => r.json()).then(j => { if (j.error) { const e = new Error(j.error.message); e.code = j.error.code; e.data = j.error.data; throw e; } return j.result; });
  const rejectErr = () => { const e = new Error("User rejected the request."); e.code = 4001; return e; };
  window.ethereum = {
    isMetaMask: true,
    request: async ({ method, params = [] }) => {
      w.log.push(method);
      const connected = sessionStorage.getItem("shim-connected") === "1";
      switch (method) {
        case "eth_requestAccounts": sessionStorage.setItem("shim-connected", "1"); return [ACCT];
        case "eth_accounts": return connected ? [ACCT] : [];
        case "wallet_revokePermissions": sessionStorage.removeItem("shim-connected"); (L.accountsChanged || []).forEach(f => f([])); return null;
        case "wallet_switchEthereumChain": case "wallet_addEthereumChain": return null;
        case "personal_sign": if (w.reject) throw rejectErr(); return rpc("personal_sign", [params[0], params[1]]);
        case "eth_sendTransaction":
          if (w.reject) throw rejectErr();
          if (w.failSend) { const e = new Error("Internal JSON-RPC error."); e.code = -32603; throw e; }
          return rpc(method, [{ ...params[0], from: ACCT }]);
        default: return rpc(method, params);
      }
    },
    on: (ev, fn) => { (L[ev] = L[ev] || []).push(fn); },
    removeListener: (ev, fn) => { L[ev] = (L[ev] || []).filter(f => f !== fn); },
  };
  w.emit = (ev, arg) => (L[ev] || []).forEach(f => f(arg));
})();
