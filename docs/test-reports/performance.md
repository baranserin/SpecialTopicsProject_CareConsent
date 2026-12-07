# Release latency: TC-PERF-001 (O4, NFR-08)

Run on 7 December 2026 at commit `b24a5a9` against the real stack. The run, the environment and how to
reproduce it are in the [overview](README.md). Test class:
`backend/src/test/java/com/careconsent/gateway/acceptance/PerformanceAcceptanceTest.java`. Raw output:
[`tc-perf-001.csv`](runs/2026-12-07-b24a5a9/tc-perf-001.csv) holds all 100 timings with each request's
status, code, row count, release id, anchor block and transaction hash.
[`tc-perf-001.json`](runs/2026-12-07-b24a5a9/tc-perf-001.json) holds the summary and environment.

## Method

| Precondition | This run |
|---|---|
| Workload | Exactly `performanceWorkload` PERF-001…PERF-100 of `acceptance/fixtures/manifest.json`: 20 cycles of T1, T2, T3, T4, T5, all on grant "P01-full-Treatment" |
| Data and grant | `semantic/fixtures/valid/p01.fhir.json` was imported through the API, its 25 versions were registered by the patient's wallet, and one Treatment grant was signed on Anvil for all 25 to the clinician. All of this happened before timing |
| Path | Real HTTP over loopback to the gateway. Each request goes through: consent check at a chain snapshot, then fetching and verifying every scoped version on private Kubo against the manifest and the chain, then decryption, then the template on a new Jena dataset, then the consent recheck, then the sealed receipt, then `recordRelease` mined on Anvil, then the response |
| Clock | `System.nanoTime` in the client, from submission to the complete response body |
| Concurrency | 1 (sequential) |
| Warm-up | One request per template before the sample, recorded and excluded: 709, 369, 393, 383 and 386 ms |
| Chain | Anvil automine. The gateway polls for the receipt every 250 ms, the shipped default (not tuned for the run) |
| Cache | None in the gateway. Every request decrypts and verifies again |

## Result

| | Value |
|---|---|
| Requests complete | **100 / 100** (all 200 `OK`, no failure or timeout) |
| Receipts anchored | **100 / 100** (blocks 35–134) |
| Fastest / median / mean / slowest | 104.8 / 254.1 / 288.4 / 494.9 ms |
| **p95, nearest rank (95th of 100 sorted)** | **439.1 ms** |
| Threshold | ≤ 3,000 ms → **met** |

| Template | Expected fixture | Rows | Matches the fixture | min / median / max (ms) |
|---|---|---|---|---|
| T1 | QF01 | 5 | yes, 20 / 20 | 141.5 / 363.6 / 461.0 |
| T2 | QF05 | 2 | yes, 20 / 20 | 133.1 / 279.0 / 445.6 |
| T3 | QF07 | 1 | yes, 20 / 20 | 104.8 / 216.0 / 431.8 |
| T4 | QF09 | 3 | not comparable ² | 138.0 / 316.0 / 460.9 |
| T5 | QF10 | 4 | not comparable ² | 141.0 / 217.4 / 494.9 |

² For T4 and T5, the PERF rows name the QF09 and QF10 window `[2026-10-01, 2026-12-01)`. The gateway API
accepts only `windowEnd` and always queries the year before it (decision K2: a client can never send a
window start). These requests therefore ran over `[2025-12-01, 2026-12-01)`, and their rows cannot be
compared with QF09 and QF10. They are still authorised, content-bearing, anchored requests, as TC-PERF-001
requires, and all 20 cycles returned identical rows. QF09 and QF10 themselves pass exactly at the
template boundary (`QueryServiceTest`).

The sorting and the p95 rank are computed in the test from the raw timings, and can be recomputed from
the CSV.

## Limits of this evidence

- One local machine, loopback network, sequential requests. This is the setup O4 describes. It says
  nothing about concurrent load.
- Anvil mines instantly. On a chain with real block times, the anchoring wait adds at least one block
  time per request.
