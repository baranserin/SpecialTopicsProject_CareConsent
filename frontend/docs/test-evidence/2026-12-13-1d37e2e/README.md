# Frontend test run — 2026-12-13, commit `1d37e2e` (current `main` + the final-evidence commits)

Raw output of every automated frontend suite, run once in this order on 2026-12-13 (16:35–16:49 UTC),
to confirm the frontend on the **current `main`** after the documentation, semantic and work-log changes
merged since the previous run. The logs are unedited except `03-build.log`, whose terminal colour codes
were removed, and `02-typecheck.log`, which records the exit code (the type check prints nothing on
success). They contain counts, opaque ids, public Anvil development addresses and synthetic record names
only: no private key, CID, KEK, wallet secret or real personal data.

- **Code under test:** `1d37e2e` = merge of `origin/main` `509d3ee` (PR #30, work log #55–58) into
  `docs/frontend-final-evidence`, whose four frontend commits are unchanged: `45b171d` (Activity keeps
  only its newest load), `d9c2606` (receipt test follows each answer), `2d47938` (2026-12-11 raw logs),
  `2e7c72c` (documentation). Working tree clean. `30ecf4a..509d3ee` changes no file in `frontend/`,
  `backend/`, `contracts/` or `scripts/`. Environment and versions: [environment.txt](environment.txt).
- **Stack:** isolated from the manual setup. Gateway built from `main` `509d3ee` (jar SHA-256
  `8972d47a…`, byte-identical to the 2026-12-11 build) on 8083 with an in-memory database and its own
  throwaway KEK; fresh Anvil 8551 (chain id 31337) with contracts from `scripts/chain/deploy-local.sh`;
  private Kubo pair 5011/5012. The end-to-end run started its own Anvil on 8546 against a synthetic-mode
  Vite on 5174. Chain 8545, gateway 8080, IPFS 5001/5002, app 5173 and the manual database and KEK were
  not started or touched.
- **Order on the stack:** `test:gateway` first (it needs a fresh stack), then receipts, flows, outage,
  anchor, fields and the timing run. Each suite starts its own Vite and headless Edge and stops them by
  their own process id. Every command exited with code 0.

| # | Command | Result | 2026-12-11 (`d9c2606`) | Log |
|---|---|---|---|---|
| 1 | `npm test` (logic, gateway client, integration) | **121 / 121** | 121 / 121 | [01-logic.log](01-logic.log) |
| 2 | `npx tsc --noEmit` | **0 errors** | 0 errors | [02-typecheck.log](02-typecheck.log) |
| 3 | `npm run build` | **built** (one warning: a chunk above 500 kB) | built, same warning | [03-build.log](03-build.log) |
| 4 | `npm run test:e2e` (`APP_URL=http://localhost:5174`, own Anvil 8546) | **278 / 278** | 278 / 278 | [04-e2e.log](04-e2e.log) |
| 5 | `npm run test:gateway` (`GATEWAY_URL=:8083 RPC_URL=:8551 APP_URL=:5176`) | **62 / 62** | 62 / 62 | [05-gateway.log](05-gateway.log) |
| 6 | `npm run test:receipts` | **59 / 59** | 59 / 59 | [06-receipts.log](06-receipts.log) |
| 7 | `npm run test:flows` | **82 / 82** | 82 / 82 | [07-flows.log](07-flows.log) |
| 8 | `npm run test:outage` (real IPFS outage, nodes stopped and restarted) | **8 / 8** | 8 / 8 | [08-outage.log](08-outage.log) |
| 9 | `npm run test:anchor` | **8 / 8** | 8 / 8 | [09-anchor.log](09-anchor.log) |
| 10 | `npm run test:fields` | **12 / 12** | 12 / 12 | [10-fields.log](10-fields.log) |
| 11 | `node tests/gateway/perf.mjs` (indicative, not TC-PERF-001) | 100 / 100 answered 200; p50 739 ms, **p95 1304 ms**, max 1900 ms | p95 713 ms | [11-perf-indicative.log](11-perf-indicative.log) |

**Total automated checks: 630 / 630 passed** (1 + 4–10), plus a clean type check and build — the same
result as 2026-12-11. The **names of the checks are identical** in both runs for every suite (compared
after removing the per-run details in brackets), so no check was added, dropped or relaxed. No `FAIL`
line occurs in any log.

The timing run came last on a stack already used by all suites (the outage grant held 75 versions). It
is slower than on 2026-12-11 (p95 1304 ms against 713 ms) but within the 3 s target; both are
indicative only. The official NFR-08 / TC-PERF-001 run belongs to the gateway owner.

Accessibility and layout are checks inside the suites above, as on 2026-12-11: 27 axe-core WCAG 2.1
A/AA checks with 0 violations, 79 layout checks (390–1440 px and 200 % zoom) and 7 keyboard checks.

These are **automated frontend checks**, not the project's 29 acceptance test cases (`docs/test-cases.md`).
Which acceptance cases may cite them is the integration owner's decision. The Activity fix and its
regression evidence (58 / 59 without the fix, 59 / 59 with it) are in
[../2026-12-11-d9c2606](../2026-12-11-d9c2606/README.md#receipt-test-the-refresh-wait-instability-fixed).

## SHA-256

```
44c0008ae749de190fc58c7ae478068058d9014f46e050142b1f51818bfc2bda  01-logic.log
cc8a7fda226bb5da06de15e4cc12b2670add5b6120e6584547678350c7cdd2ea  02-typecheck.log
ab79b14612addf0556832556b95df4d5ae9c544036464b9c834b210c2d57d8d0  03-build.log
25b46af21dbd3c6bde1b308a658f454f5ddcf8618e3e779d72192ef521bb3f72  04-e2e.log
a542051f8ca366348773be6c7ec12f6e55e50a0434cde7a41ee6a358e7d18afd  05-gateway.log
2a7b0af359bb2eecb84e5d815ec85230f743fc1a30c36fffdc602567d0edbfe1  06-receipts.log
af1d75d50eb0de4fb55f3db34a88e32e0792528dc05f5f8d0b0aa591b8d2a948  07-flows.log
9e36d9904af92103bcb5d11373da89064fd30c44f44e7fb1e02e723455e96164  08-outage.log
76eeb2ced42f31d380c70b27c8c9036394375abf091a8ee9438915b3fd652966  09-anchor.log
b1fb3171d16bf1422542bd17c9bac105ad934ee89a2859754acb2be8cec1ebd7  10-fields.log
724c7f167d3b62f9e7084814c15ee307e8ca1581ea30a7b2f5d2a2fc9fb56162  11-perf-indicative.log
9e006739c59f77887b5ca9d598611b37422773fe034a2bd826e54125e7a70b3a  environment.txt
```

## How to repeat

See [../../live-mode-setup.md](../../live-mode-setup.md#7-automated-gateway-checks-isolated-stack) for the
isolated stack, then from `frontend/`: the commands in the table, in that order, on a freshly started
stack. `test:gateway` must come first: it expects patient P01 without treatment requests.
