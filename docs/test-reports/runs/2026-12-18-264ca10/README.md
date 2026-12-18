# CareConsent v1.0.1 verification · 18 December 2026

The tested code is [`264ca10aa800292c498eb205127222a70b52c1b9`](https://github.com/baranserin/SpecialTopicsProject_CareConsent/commit/264ca10aa800292c498eb205127222a70b52c1b9). Later commits add documentation and submission exports. The [consolidated report](../../README.md) separates this run from the earlier browser suites.

## Results

| Check | Result | Evidence |
|---|---|---|
| Maven | 452 default + 18 integration + 5 acceptance. No failures, errors or skips in the counted runs. | [Counts by class](backend-counts.csv) |
| Storage | 50 bundles, 1,000 verified round trips and 1,000 dual pins | [Storage results](tc-sto-001.json) and [repeat pair](tc-sto-001-repeat-pair.json) |
| Fault handling | 20 storage faults and three registry cases rejected | [Negative cases](tc-sto-002.json) |
| Privacy | No forbidden marker failures | [Marker matrix](tc-sec-001.json) |
| Performance | 100 completed, 100 anchored, p95 429.6 ms at rank 95. All 60 comparable fixtures matched. The other 40 used a different time window. | [Summary](tc-perf-001.json) and [samples](tc-perf-001.csv) |
| Contracts | 76 passed across 5 end-to-end, 35 consent, 13 registry and 23 settlement checks | `forge test --offline --summary` in contracts |
| Semantic | 39 reference checks and 30 unit tests passed | `python semantic/tools/check.py` and `python -m unittest discover -s semantic/tests` |
| Frontend | 122 logic checks passed and type checking succeeded | `npm.cmd test` and `npm.cmd run typecheck` in frontend |

## Reproduction notes

Use the [backend instructions](../../../../backend/README.md). Run `mvnw.cmd -o test` with a populated Maven cache and default settings. Use a separate shell and temporary configuration for the live groups. Each group used a fresh Anvil chain (31337), the three deployed contracts and two private Kubo nodes on ports 5001 and 5002. Integration used RPC port 18565 with `-Dgroups=ipfs,chain -DexcludedGroups=`. Acceptance used port 18567 with `-Dgroups=acceptance -DexcludedGroups=`. The JSON files record the environment and input digests.

An initial default run inherited the integration RPC port. The default configuration test expected 8545 and failed. The complete default suite was repeated in a clean checkout. An earlier acceptance run could not read the Git revision because the checkout belonged to another local account. Only the repeat with the recorded commit is included here. Neither repeat counts twice. The generated OpenAPI document matched the checked-in JSON after parsing.
