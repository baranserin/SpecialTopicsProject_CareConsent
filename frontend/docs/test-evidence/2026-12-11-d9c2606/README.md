# Frontend test run — 2026-12-11, commit `d9c2606`

Raw output of every automated frontend suite, run once in this order on 2026-12-11 (18:37–18:47 UTC).
The logs are unedited except `03-build.log`, whose terminal colour codes were removed. They contain
counts, opaque ids, public Anvil development addresses and synthetic record names only: no private key,
CID, KEK, wallet secret or real personal data.

- **Code under test:** `d9c2606` = `origin/main` `30ecf4a` (PR #28 and #29 merged) plus two frontend
  commits: `45b171d` (Activity keeps only its newest load) and `d9c2606` (receipt test follows each
  answer). Working tree clean. Environment and versions: [environment.txt](environment.txt).
- **Stack:** isolated from the manual setup. Gateway built from `main` (backend identical to `d29d2c7`) on
  8083 with an in-memory database and its own throwaway KEK; fresh Anvil 8551 (chain id 31337) with
  contracts from `scripts/chain/deploy-local.sh`; private Kubo pair 5011/5012. The end-to-end run used
  its own Anvil on 8546 and a synthetic-mode Vite on 5174. Chain 8545, gateway 8080, IPFS 5001/5002, app
  5173 and the manual database and KEK were not started or touched.
- **Order on the stack:** `test:gateway` first (it needs a fresh stack), then receipts, flows, outage,
  anchor, fields and the timing run. Each suite starts its own Vite and headless Edge and stops them by
  their own process id.

| # | Command | Result | Log |
|---|---|---|---|
| 1 | `npm test` (logic, gateway client, integration) | **121 / 121** | [01-logic.log](01-logic.log) |
| 2 | `npx tsc --noEmit` | **0 errors** | [02-typecheck.log](02-typecheck.log) |
| 3 | `npm run build` | **built** (one warning: a chunk above 500 kB) | [03-build.log](03-build.log) |
| 4 | `npm run test:e2e` (`APP_URL=http://localhost:5174 RPC_URL=http://127.0.0.1:8546`) | **278 / 278** | [04-e2e.log](04-e2e.log) |
| 5 | `npm run test:gateway` (`GATEWAY_URL=:8083 RPC_URL=:8551 APP_URL=:5176`) | **62 / 62** | [05-gateway.log](05-gateway.log) |
| 6 | `npm run test:receipts` | **59 / 59** | [06-receipts.log](06-receipts.log) |
| 7 | `npm run test:flows` | **82 / 82** | [07-flows.log](07-flows.log) |
| 8 | `npm run test:outage` (real IPFS outage, nodes stopped and restarted) | **8 / 8** | [08-outage.log](08-outage.log) |
| 9 | `npm run test:anchor` | **8 / 8** | [09-anchor.log](09-anchor.log) |
| 10 | `npm run test:fields` | **12 / 12** | [10-fields.log](10-fields.log) |
| 11 | `node tests/gateway/perf.mjs` (indicative, not TC-PERF-001) | 100 / 100 answered 200; p50 647 ms, **p95 713 ms**, max 794 ms | [11-perf-indicative.log](11-perf-indicative.log) |

**Total automated checks: 630 / 630 passed** (1 + 4–10), plus a clean type check and build.

Accessibility and layout are not a separate command; they are checks inside the suites above:
27 axe-core WCAG 2.1 A/AA checks with 0 violations (e2e 19, flows 7, fields 1), 79 layout checks at
390, 768, 820, 1024 and 1440 px and 200 % zoom (e2e 70, gateway 6, flows 3) and 7 keyboard checks
(focus trap, Escape, focus return, Enter, tabs) in the e2e run.

The timing run came last, on a stack already used by all suites (the anchor run alone had reached block 129; the outage run's grant held 75 versions),
which is slower than the fresh-stack run of 2026-12-08 (p95 448 ms). Both are within the 3 s target and
both are indicative only: the official NFR-08 / TC-PERF-001 run belongs to the gateway owner.

These are **automated frontend checks**, not the project's 29 acceptance test cases (`docs/test-cases.md`).
Which acceptance cases may cite them is the integration owner's decision.

## Receipt test: the refresh-wait instability (fixed)

Before: `test:receipts` gave 49 / 58 twice on a reused stack; each controlled variant read the badge of
the previous one. Cause, found on 2026-12-11: Activity starts two loads when it opens (React StrictMode
runs the effect twice in the dev server) and did not discard an older load, so a slower, older answer
could replace a newer one. The same could happen in the app after another account signed in while a
load was still running. The test also waited a fixed 200 ms after Refresh.

- App fix `45b171d`: each Activity load is numbered and only the newest one updates the page.
- Test fix `d9c2606`: Refresh waits until the receipts answer of that refresh reached the page; the stub
  is fixed when the answer arrives. New check: two overlapping loads, the first held back 2.5 s and
  altered; the page must keep the newer result. No check was relaxed.

| Run | Result | Log |
|---|---|---|
| New check, app **without** the fix, fresh stack | 58 / 59: the overlap check failed ("2 loads, badge Verification failed") | [before-fix-fresh-stack.log](receipts-regression/before-fix-fresh-stack.log) |
| App with the fix, the same stack reused three more times | 59 / 59, 59 / 59, 59 / 59 | [1](receipts-regression/after-fix-reused-stack-1.log) · [2](receipts-regression/after-fix-reused-stack-2.log) · [3](receipts-regression/after-fix-reused-stack-3.log) |
| Final run above (fresh stack, after gateway) | 59 / 59 | [06-receipts.log](06-receipts.log) |

## SHA-256

```
96e0e877a6b235930f9b1e338540c1f8f2adb80ebe5c60cfc0b40666fcf3ce1f  01-logic.log
cc8a7fda226bb5da06de15e4cc12b2670add5b6120e6584547678350c7cdd2ea  02-typecheck.log
2ea226e394ec3329ef08ac1d2a84f300625b86daaac57b461845156daa912692  03-build.log
4b155c57fa78904aa65e65f667dc5206e1b9e47a49c9a596a520c226c1a89aa3  04-e2e.log
d48d87b4b3299aced594a40e179ad58f4fe0f3a55edbef41afd015c03c3c2590  05-gateway.log
b641384917589872b0b9636f57943b994e66405cc2e0ad96984db5450be970bf  06-receipts.log
a021b479d758cd8b1ef990a7afb0a2104ce8e5470233f41b635c3ac7f65749e3  07-flows.log
9f45c5adfb48e5830426541e6e1bc10883526bec1dcdcb718f09b2700a3b0cee  08-outage.log
76eeb2ced42f31d380c70b27c8c9036394375abf091a8ee9438915b3fd652966  09-anchor.log
b5b05bb31a231520ff0a15b35ae149e5052b645d14f032fa88cb4e514c7eead0  10-fields.log
73b2b5136d7a8962ed66d925197d19d31afbd66a80b95f80ded303ae6317c7f9  11-perf-indicative.log
504f7af842f3160a08be5e6c53812db368f70631122579ce4889aa27c552efb1  environment.txt
24c30bba50fbaa3dc42638a58ff98d3f092e2b07e8f8023380b4f939fd9e2995  receipts-regression/before-fix-fresh-stack.log
be8c44fb6cdc3d06187cc89f926d9d306767910bd1e19abc98414f13fc2f4499  receipts-regression/after-fix-reused-stack-1.log
6afcda0be96bfe1cce3a8ad4016fe56baa875d7dabbf40d64f3baf1de9feaac2  receipts-regression/after-fix-reused-stack-2.log
cb47600079ed08e715252f162e1cb80f20a14bb45d33c55e5e1645808aa58569  receipts-regression/after-fix-reused-stack-3.log
```

## How to repeat

See [../../live-mode-setup.md](../../live-mode-setup.md#7-automated-gateway-checks-isolated-stack) for the
isolated stack, then from `frontend/`: the commands in the table, in that order, on a freshly started
stack. `test:gateway` must come first: it expects patient P01 without treatment requests.
