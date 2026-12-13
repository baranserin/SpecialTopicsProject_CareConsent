# Manual run M11 — 2026-12-13, CC-13 retest with real MetaMask (raw read-only check)

`chain-gateway-readonly-check.log` is the unedited output of a read-only check made after the tester's
manual run (Run M11 in [../../manual-acceptance.md](../../manual-acceptance.md#run-m11--2026-12-13-cc-13-research-dashboard-retest-real-metamask)).
It sent no transaction and no write request: it read chain logs, balances and request status over JSON-RPC
(chain 8545) and, after a wallet sign-in per role, the researcher's request list, the patient's records and
the patient's receipt list from the gateway (8080), then logged both sessions out. Ids are shortened to 10
characters. It holds no token, key, encrypted receipt bytes or CID.

- Setup: the persistent manual setup (chain 8545 from its saved state, gateway `d29d2c7` with the manual
  database and KEK, IPFS 5001/5002), app on 5173 serving branch `fix/frontend-acceptance-closure` at
  `7c9f52f` (code identical to `8a724b8`). Backend and contracts in `d29d2c7` equal those of `main` `0e50e5d`.
- Before the run, the chain state, database, KEK and IPFS data were copied to a dated backup outside the
  repository (SHA-256 list kept with it); the clock catch-up of `chain:manual` added one empty block (68).

SHA-256 of the log:

```
f6d360a3f866d782f8ecadcf3933d1bdc5bc7a2828469cbc1c42d58bc3d2f9c9  chain-gateway-readonly-check.log
```
