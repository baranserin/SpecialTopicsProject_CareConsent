# S6 run record — `<YYYY-MM-DD>` · candidate `<SHA>`

Rename this folder to the real date and short SHA before committing. Keep original failed or blocked attempts next to retests.

## Run header

| Field | Entry |
|---|---|
| Executor | Ayset Mammadova |
| Start / end (with UTC offset) | |
| `git rev-parse HEAD` and `git status --short --branch` | |
| OS, JDK, Maven wrapper, Foundry, Kubo, Node versions | |
| Chain ID (expect 31337), starting block / time | |
| Start command | `scripts/demo/start-demo.sh --no-app` |
| Health check (`/api/health` = UP) | |

## Files to put in this folder (sanitised: no keys, raw CIDs or setup paths)

| File | Content |
|---|---|
| `qf01-response.json` | Full `POST /api/queries/T1` response for QF01 |
| `qf02-response.json` | QF02 response, with receipt and provenance |
| `qf03-response.json` | QF03 `NO_MATCH` response |
| `qf04-response.json` | QF04 controlled boundary response |
| `n07-import.txt` | N07 import request/response and version count before/after |
| `semantic-run-all.txt` | Output of `semantic/run_all.sh` |
| `maven-query-tests.txt` | Output of `./mvnw test` (query and release tests) |
| `receipt-anchor-check.txt` | Receipt commitment vs on-chain anchor for QF02 |

## Step log

| Step | Command / action | Expected | Actual | Status | File |
|---|---|---|---|---|---|
| 1 | Start stack | Health UP | | | |
| 2 | Import and register P01 | 25 registrations | | | |
| 3 | Treatment grant for `ms01`, `ms04`, `ms05` | Grant confirmed | | | |
| 4 | T1 QF02 with `windowEnd` 2026-12-01 | `ms05`, `ms04` | | | |
| 5 | T1 QF01 | five rows in order | | | |
| 6 | T1 QF03 | `NO_MATCH` | | | |
| 7 | N07 import | R01, no registration | | | |
| 8 | Automated suites | all pass | | | |
