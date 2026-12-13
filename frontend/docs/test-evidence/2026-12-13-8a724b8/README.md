# Frontend test run — 2026-12-13, commit `8a724b8` (acceptance-closure work on `main` `0e50e5d`)

Raw output of every automated frontend suite after the acceptance-closure changes (CC-13, IR-05, CC-11,
CC-12; see [../../acceptance-closure-frontend.md](../../acceptance-closure-frontend.md)). The logs are
unedited except two: in `03-build.log` the terminal colour codes were removed, and `02-typecheck.log`
records the exit code, because the type check prints nothing on success.

The logs contain counts, opaque ids, public Anvil development addresses, synthetic record names and
per-run synthetic markers only. They hold no private key, CID, KEK, wallet secret or real personal data.
The session-race logs show the first 9 characters of session tokens. Those tokens came from the
throwaway in-memory gateway and were logged out or ended with it.

- **Code under test:** `8a724b8`, the branch `fix/frontend-acceptance-closure` on `main` `0e50e5d` (PR #31
  merge). `509d3ee..0e50e5d` changes nothing in `backend/`, `contracts/`, `scripts/` or `semantic/`.
  Versions are listed in [environment.txt](environment.txt).
- **Stack:** isolated, as in the earlier runs.
  - Gateway jar built from `509d3ee` (SHA-256 `8972d47a…`) on 8083, with an in-memory database and its own
    throwaway KEK.
  - Fresh Anvil 8551 with contracts from `scripts/chain/deploy-local.sh`.
  - Private Kubo pair 5011/5012.
  - The end-to-end run started its own Anvil on 8546 against a synthetic-mode Vite on 5174.
  - The manual setup was not started or touched.
- **Order:** suites 01–04 ran first. They do not use the stack.
  - **First attempt at 05–15 (18:00 UTC).** My run script did not pass the stack addresses to
    `test:gateway`. It refused to start, with exit 2 and the message "no chain at 8549, no gateway at
    8081". No check ran.
  - **Second attempt (18:13 UTC).** Because `test:gateway` needs a fresh stack, the stack was restarted
    fresh and 05–15 were run again with the right addresses. That second attempt is the one recorded here.
    Every command in it exited with code 0.
  - The first attempt's logs of 05–15 were overwritten by the second attempt. Its refused `test:gateway`
    log was kept outside the repository.

| # | Command | Result | 2026-12-13 at `1d37e2e` | Log |
|---|---|---|---|---|
| 1 | `npm test` | **122 / 122** (+1: CC-13 display rule) | 121 / 121 | [01-logic.log](01-logic.log) |
| 2 | `npx tsc --noEmit` | **0 errors** | 0 errors | [02-typecheck.log](02-typecheck.log) |
| 3 | `npm run build` | **built** (one warning: a chunk above 500 kB) | same | [03-build.log](03-build.log) |
| 4 | `npm run test:e2e` | **278 / 278** | 278 / 278 | [04-e2e.log](04-e2e.log) |
| 5 | `npm run test:gateway` | **62 / 62** | 62 / 62 | [05-gateway.log](05-gateway.log) |
| 6 | `npm run test:receipts` | **59 / 59** | 59 / 59 | [06-receipts.log](06-receipts.log) |
| 7 | `npm run test:flows` (screenshots in `screenshots/flows`) | **82 / 82** | 82 / 82 | [07-flows.log](07-flows.log) |
| 8 | `npm run test:outage` (real IPFS outage) | **8 / 8** | 8 / 8 | [08-outage.log](08-outage.log) |
| 9 | `npm run test:anchor` | **8 / 8** | 8 / 8 | [09-anchor.log](09-anchor.log) |
| 10 | `npm run test:fields` | **12 / 12** | 12 / 12 | [10-fields.log](10-fields.log) |
| 11 | `npm run test:research-sync` (CC-13, new) | **15 / 15** | — | [11-research-sync.log](11-research-sync.log) |
| 12 | `npm run test:session-race` (CC-07 / IR-05, new) | **15 / 15** | — | [12-session-race.log](12-session-race.log) |
| 13 | `npm run test:leak-check` (CC-11, new) | **16 / 16** | — | [13-leak-check.log](13-leak-check.log) |
| 14 | `npm run test:evidence-shots` (CC-12, new; screenshots in `screenshots/cc12`) | **13 / 13** | — | [14-evidence-shots.log](14-evidence-shots.log) |
| 15 | `node tests/gateway/perf.mjs` (indicative, not TC-PERF-001) | 100 / 100 answered; p50 797 ms, **p95 957 ms**, max 1225 ms | p95 1304 ms | [15-perf-indicative.log](15-perf-indicative.log) |

**Total: 690 / 690 automated checks passed** (1 and 4–14), plus a clean type check and build. That is the
earlier 630, plus 1 new logic test and 59 checks in the four new suites. No `FAIL` line occurs in any
log.

For suites 04–10 the check names are identical to the run at `1d37e2e`. They were compared after removing
the per-run details in brackets, so no check was dropped or relaxed. That includes `test:anchor`, whose
wallet stand-in (`tests/e2e/wallet-shim.js`) now also delays `eth_getLogs` and can freeze its block
tracker.

These are automated frontend checks, not verdicts on the project's acceptance test cases. Which cases may
cite them is decided under CC-01 and CC-16.

## Before and after the fixes

These runs were made before the full run, on the same kind of stack. The scenario and the checks are the
same before and after each fix.

| Log | Code | Result |
|---|---|---|
| [cc13-research-sync-before-fix-0e50e5d.log](before-after/cc13-research-sync-before-fix-0e50e5d.log) | `main` `0e50e5d` and the new test | **7 / 15**, exit 1 |
| [cc13-research-sync-after-fix.log](before-after/cc13-research-sync-after-fix.log) | with `630eb69` | **15 / 15** |
| [ir05-session-race-before-fix-630eb69.log](before-after/ir05-session-race-before-fix-630eb69.log) | `630eb69` and the new test, sign-in unfixed | **11 / 15**, exit 1 |
| [ir05-session-race-after-fix.log](before-after/ir05-session-race-after-fix.log) | with `878d425` | **15 / 15** |

## Dependency audit

The raw output is in [audit-full.json](audit-full.json) (6 findings: 2 moderate, 4 high) and
[audit-prod.json](audit-prod.json) (4 findings: 1 moderate, 3 high). The disposition is in
[../../dependency-audit.md](../../dependency-audit.md). All findings are still open.

## SHA-256

```
f178e68e48b7f32b43fa37c5ae5a347b012291afb83cf3e1150622d01851df01  01-logic.log
cc8a7fda226bb5da06de15e4cc12b2670add5b6120e6584547678350c7cdd2ea  02-typecheck.log
c203b5ff00e1a52f7baf4cb81d6557fae6dab664b25dbd5a7ff36cf99c72a9cd  03-build.log
cbaca30366e745945bd3b43f17841ecd0577a6b31e18432f9b39cbf474b62c06  04-e2e.log
8fbc7b45d40e0d77c6b182b1b6e9fadbe5721d44edade86c2b6e93b5509f9c7c  05-gateway.log
dbb615e3e1d91e0fd9def80bf9f1847d22070e6352d3a888a5d97f694ce4e6ed  06-receipts.log
2541e8d327a513f956b20427068e0c5e3f1ca9932cb3bb677664e396aa826330  07-flows.log
b681998e5b7b5a4eb3b3e83da01be63df10860b0a9c6becb021bd033cb493d50  08-outage.log
76eeb2ced42f31d380c70b27c8c9036394375abf091a8ee9438915b3fd652966  09-anchor.log
6ec353d804bcb10b159e297eb4735ab4afc09fc45ce341c3d51889838c7bc137  10-fields.log
11fe35ad7eda3a0392e50b4acf03b7d3c0a209aa708b2a7b4b5351afe369b7df  11-research-sync.log
cb30b480e4ae0798b4d4833bc43dcf627968321645e063136ea3ad45b718bcab  12-session-race.log
e633d60aa993e398173b444712579f9d9c53066f5e778d76210670449a93c4b3  13-leak-check.log
da8f7b4e72e16890d30a32787fba035db14f5ab10ebf67e13aebc3f12e80dc82  14-evidence-shots.log
1b2772d850a7b716a7110ec7deec23860576924de83d8b6b9466e788e41dfbc1  15-perf-indicative.log
52384ffc354b988db742998282f9f52c15c6e8495c7259252ceb3600911f23cb  audit-full.json
208a38243b2c5aa5c9790d18d247c218d17cd1a091d5822892af05a84ffef561  audit-prod.json
50928b42172e60128e88f52a37d395925da2e605a549cf33a9ee84567956ba26  before-after/cc13-research-sync-after-fix.log
758d69769577aa883c39cbc580053eb5d63aac455d1e0276713b36ca5fd4590c  before-after/cc13-research-sync-before-fix-0e50e5d.log
f287ffbe576ba03ef95a6d1ec98d998a0d30acb166c99be1d9694bb95a5943a9  before-after/ir05-session-race-after-fix.log
ba564fb1b0a783edceb2ef9f66943f45b32a6dd84b2024a7253952acd49d2635  before-after/ir05-session-race-before-fix-630eb69.log
bce1636466e23d6b5ab3214af67c8c648d0908b30de17a4938415478dac2cb18  environment.txt
bec0621f5380ebcbddd0aaabbd5307fe8d25faa3cbd04ce55fecec91d18255bf  screenshots/cc12/01-treatment-request-pending.png
5cab6ba6a9ea15aba7e430c9587f1f9d6c3f379f198db9da80c60aa00469ebf4  screenshots/cc12/02-refuse-confirm-dialog.png
f8b6e839af37114ec4c34b455e62f70ffb066c1d074ebb59195a769ef661512b  screenshots/cc12/03-treatment-request-refused.png
ee1f6d9cb93e199ac7fff3961a161f8d88a87ae4dc9008b667e447f34cd7351b  screenshots/cc12/04-research-terms.png
7b8f91ad0aaad1c2cd4c55dd70e057e673e42edfedb9ce7712b8f635b1810964  screenshots/cc12/05-research-approval-dialog.png
828f582c66a62a9f8df913228be21bed3c40f4e9f364423902429ad73ff107d8  screenshots/cc12/06-research-approved.png
00fd4076d3cbde45003e4fcca34f430724c7921e70c78d9db9d50e8131504c19  screenshots/cc12/07-research-export.png
4bcb452e373e77f84b8bf6cfb8eb42649f8584bb21e8cc27aba10c94499909ae  screenshots/cc12/08-research-settled.png
73a942e827966d8e83aad0984e46cc18c29bc45b45e16a512c5cac3e9694bb40  screenshots/cc12/09-patient-research-settled.png
655ce7c07114450909d7b3d300a0a2bc768734ca73d55bb717aed90b0f58aaa2  screenshots/flows/c01-request-sent.png
f3fe6b4d9ecee5faef25d44ef2f8560036c0f93628a7c83ce7201ab10468100f  screenshots/flows/c01b-duplicate-warning.png
df354a18136fde3ae47148107d8a87267a35865c7c1b0148dbf724fadbc850f6  screenshots/flows/c04-approved-linked.png
83c4df069732f07657a80e0b625fa5550bf8298cf0956b0c1d025939aeffa519  screenshots/flows/ir02-scope-registered.png
a752a537c149f919742fd3263fcd31dc37a03c12cb1ba9afaaea0d1debeca87a  screenshots/flows/ir02-scope-unavailable.png
fcf81a054191018ab5e0715375ede2d5d957a3e471d9c9bffa567902b147250a  screenshots/flows/queries-expired.png
4b7394fb98f687d96d91a02894d544a79750cad5a4bf4a51d81ee38d81a2c3a7  screenshots/flows/queries-t1-result-390.png
a25ac3e99576fd45746c4446e451d348e59a4a1d9a1a3d5b45b3c951d4699fb4  screenshots/flows/queries-t1-result.png
db3b35467f783bde1ed9a7be03dbe9fb71708198a31eef4230ce6a218a394f9b  screenshots/flows/r-approved.png
34ed2a42a4644ac46fa86c1c229721ea0674e7c3a674d690afe99f4389b9e548  screenshots/flows/r-exported-settled.png
4ecbb2d54b2e4fe2d308ba1dff57cb052169c5434a30015fa3d2fb4294f49ba4  screenshots/flows/r-requests-1024.png
5613a47856da5a3b89ff238a394fa9829d1adf413d4037769a28517e1a743e8a  screenshots/flows/r-terms-sent.png
039c3b565dfe37c9ead2ac8f852032384133359e8a7d22c6e4a7efe958aefb02  screenshots/flows/s5-sent-requests-390.png
```
