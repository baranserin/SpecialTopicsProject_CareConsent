# Live Backend Acceptance Run — 2026-12-18

Sanitised outputs from the live-stack backend acceptance run (`-Dgroups=acceptance -DexcludedGroups=`) executed on 18 December 2026 against an isolated dual private Kubo pair and a fresh dedicated Anvil (`chainId 31337`). These files contain counts, timings, opaque shortened version prefixes, and environment metadata only — no private keys, session tokens, raw IPFS CIDs, clinical values, or `.env` secrets.

## Run metadata

| Field | Value |
|---|---|
| Executor | Bahattin Baran Serin |
| Date / time (UTC) | `2026-12-18T14:05:05Z` – `2026-12-18T14:06:49Z` (`17:05`–`17:06 +03:00`) |
| Base commit (`git rev-parse HEAD`) | `bc9a488b6cffb446874626cc69711d4ca72c6fca` (`main`) + uncommitted backend/demo candidate updates (S9 per-request grant binding, S7 concurrent `TC-QRY-003`, S12 real-Anvil `ChainOutageAndRetryIntegrationTest`, `start-demo` cold-start fix, `.env.example` `CC_KEK_PATH` fix) |
| Command | `.\mvnw.cmd test "-Dgroups=acceptance" "-DexcludedGroups="` |
| Tools | Eclipse Adoptium JDK `21.0.13.1`, Spring Boot `4.1.2`, Kubo `0.43.1`, Foundry/Anvil `1.9.0`, Node.js `v24.15.0`, Python `3.14.3` |
| Machine | Windows 11 `10.0` amd64, 16 logical processors, JVM max heap `3,936 MiB` |
| Inputs | `acceptance/fixtures/manifest.json` (`d43fbf67…0e46`), `acceptance/fixtures/storage-negative-manifest.json` (`960e3b56…a41a`), `semantic/fixtures/valid/p01.fhir.json`, `p02.fhir.json` |

## Results summary

| File | Case | Outcome |
|---|---|---|
| [`tc-sto-001.json`](tc-sto-001.json) | `TC-STO-001` | 50 bundles / **1,000 / 1,000** encrypted round trips (250 per FHIR type), 1,000/1,000 dual-pinned, 1,000/1,000 manifest + registry digest & owner checks before unwrap/decrypt, 1,000 distinct DEKs/nonces/CIDs/digests |
| [`tc-sto-001-repeat-pair.json`](tc-sto-001-repeat-pair.json) | `TC-STO-001` repeat pair | Byte-identical payload yields distinct `versionId`, CID, nonce, ciphertext, and DEK |
| [`tc-sto-002.json`](tc-sto-002.json) | `TC-STO-002` | **20 / 20** ST-X variants (`ST-X01..ST-X10` digest gate `409`, `ST-X11..ST-X20` AES-GCM auth `409`) and **3 / 3** registry subcases (`409`/`409`/`503`, 0 unwrap/decrypt calls) rejected with 0 receipts/tx/settlements and clean control recovery |
| [`tc-sec-001.json`](tc-sec-001.json) | `TC-SEC-001` | **0 / 78** forbidden matches across 10 marker classes × 8 surfaces (58 IPFS envelopes, 3,155 DB cells, 276 log lines incl. 203 DEBUG, 261 chain items, 23 API exchanges) |
| [`tc-perf-001.json`](tc-perf-001.json) · [`tc-perf-001.csv`](tc-perf-001.csv) | `TC-PERF-001` | **100 / 100** complete, **100 / 100** anchored receipts; `min = 157.5 ms`, `median = 214.2 ms`, `mean = 236.0 ms`, **nearest-rank p95 = 409.3 ms** (rank 95; threshold `<= 3,000 ms`), `max = 478.4 ms` |

Surefire counts for this run: `StorageAcceptanceTest` `3/3` (97.9 s), `PrivacyAcceptanceTest` `1/1` (4.7 s), `PerformanceAcceptanceTest` `1/1` (46.7 s) — **5 / 5 passed, 0 failures, 0 errors, 0 skipped**.
