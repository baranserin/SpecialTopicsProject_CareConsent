# CareConsent
### Patient-Controlled Health Data and Auditable Sharing

**SEN0401 — Special Topics: Blockchain · Fall 2026–2027 (2026-09-14 to 2026-12-22)**
**[v1.0.1](https://github.com/baranserin/SpecialTopicsProject_CareConsent/releases/tag/v1.0.1)** · [Demo](docs/demo-script.md) · **Proposal vs. Final:** [`docs/final/proposal-vs-final.md`](docs/final/proposal-vs-final.md) · **Test Report:** [`docs/test-reports/README.md`](docs/test-reports/README.md)

CareConsent is a local academic prototype for patient-controlled health-data sharing. Patients import synthetic FHIR R4 chronic-care records (validated with SHACL and mapped to RDF), store AES-256-GCM encrypted envelopes on two private IPFS (Kubo) nodes, register integrity digests on a local EVM chain (Anvil), grant or revoke explicit recipient/purpose/version/expiry permissions with MetaMask, inspect verifiable release receipts, and approve separately compensated research exports using valueless test credits.

---

## Quick Start & Live Demo (Windows PowerShell)

Prerequisites: **JDK 21** (Eclipse Temurin), **Kubo `0.43.1`**, **Foundry `1.9.0`** (`anvil`, `forge`, `cast`), **Node.js 22+**, and **Python 3** (for semantic checks). Full tool installation and manual-terminal instructions are in [`backend/README.md`](backend/README.md).

```powershell
# 1. Clone with submodules (contracts/lib/forge-std)
git clone --branch v1.0.1 --recurse-submodules https://github.com/baranserin/SpecialTopicsProject_CareConsent.git
cd SpecialTopicsProject_CareConsent

# 2. One-time setup: private IPFS network, frontend deps, backend dev config
.\scripts\ipfs\private-ipfs.ps1 init
Push-Location frontend; npm.cmd install; Pop-Location
Copy-Item backend\.env.example backend\.env

# 3. Start the complete local stack (2 private IPFS nodes, persistent Anvil 31337, contracts, dev gateway, live Vite frontend)
.\scripts\demo\start-demo.ps1
```

Verify in a second PowerShell window:

```powershell
Invoke-RestMethod -Uri 'http://localhost:8080/api/health'   # {"status":"UP"}
.\scripts\ipfs\private-ipfs.ps1 status                     # node-a & node-b: running, peers: 1
.\scripts\chain\deploy-local.ps1 -Check                    # 3 contracts + allowlisted: true
```

Open `http://localhost:5173` (started with `VITE_USE_MOCK=false`, `VITE_GATEWAY_URL=http://localhost:8080`) and connect MetaMask to `http://127.0.0.1:8545` (Chain ID `31337`) using Anvil's public development accounts (#2 Patient `P01`, #3 Clinician, #4 Researcher; see [`frontend/README.md`](frontend/README.md) and [`docs/demo-script.md`](docs/demo-script.md)). On macOS/Linux/Git Bash, run `scripts/demo/start-demo.sh`.

---

## Verification Summary & Evidence Links

**v1.0.1** · [Test report](docs/test-reports/README.md) · [Results for the tested commit](docs/test-reports/runs/2026-12-18-264ca10/)

The consolidated report counts 1,310 passing checks. The release verification reran 742 checks on `264ca10`. The other 568 come from the 13 December frontend run. The 100 requests in the release performance test all had anchored receipts. The 95th percentile was **429.6 ms** against a 3,000 ms target.

### Earlier measurements

| Scope | Result | Evidence |
|---|---|---|
| Tagged `v1.0.0` consolidated suite | **1,305 / 1,305** checks across 4 components (470 backend + 76 contracts + 69 semantic + 690 frontend) | [`docs/test-reports/README.md`](docs/test-reports/README.md) |
| 18 Dec 2026 pre-commit backend & regression run | **475 / 475** backend (`452` default + `18` live `ipfs,chain` + `5` live `acceptance`), **76 / 76** Foundry, **69 / 69** semantic, **122 / 122** frontend unit + `typecheck` | [`docs/test-reports/s12-gateway-evidence.md`](docs/test-reports/s12-gateway-evidence.md) · [`runs/2026-12-18-final/`](docs/test-reports/runs/2026-12-18-final/) |
| Live storage, privacy & latency acceptance (18 Dec, pre-commit) | `TC-STO-001` **1,000 / 1,000** round trips; `TC-STO-002` **20 / 20** ST-X + **3 / 3** registry faults; `TC-SEC-001` **0 / 78** forbidden leaks; `TC-PERF-001` **100 / 100** anchored, **p95 = 409.3 ms** (target ≤ 3,000 ms) | [`storage-acceptance.md`](docs/test-reports/storage-acceptance.md) · [`privacy-audit.md`](docs/test-reports/privacy-audit.md) · [`performance.md`](docs/test-reports/performance.md) |
| Smart contracts & frontend evidence | `76 / 76` Foundry tests (`RecordRegistry`, `ConsentManager`, `ResearchSettlement`, `CareConsentE2E`); `690 / 690` frontend checks (13 Dec, `8a724b8`) | [`docs/contracts-test-report.md`](docs/contracts-test-report.md) · [`frontend/docs/story-evidence-s8-s12.md`](frontend/docs/story-evidence-s8-s12.md) |
| Proposal vs. Final reconciliation | All 7 deliverables, 6 objectives (O1–O6), and 12 stories (10 `Delivered`, 2 `Partly delivered` — S7 & S12) | [`docs/final/proposal-vs-final.md`](docs/final/proposal-vs-final.md) |

> **Historical vs. current documents:** Files in [`proposal/`](proposal/) preserve the 17 October 2026 proposal baseline; earlier dated drafts in [`docs/final/`](docs/final/) (e.g., 7 Dec / 12 Dec assessments) are retained for audit provenance alongside the [latest submission on main](https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/main/submission/submission.md) and 18 December evidence reports.

---

## Implemented Architecture & Stack

| Component | Directory | Technologies & Role |
|---|---|---|
| Frontend | [`frontend/`](frontend/README.md) | React, TypeScript, Vite, ethers.js, MetaMask — Patient, Clinician, and Researcher workspaces, wallet signing, client-side SHA-256 encrypted receipt verification |
| Backend Gateway | [`backend/`](backend/README.md) | Java 21, Spring Boot 4.1.2, web3j 6.1, Apache Jena, H2 — EIP-4361 wallet sign-in, FHIR R4/SHACL import (with IR-04 resumable batching), AES-256-GCM storage pipeline, dual-Kubo adapter, consent guard, scoped queries, research exports, receipt anchoring, OpenAPI 3 ([`docs/backend-api.md`](docs/backend-api.md), [`docs/backend-architecture.md`](docs/backend-architecture.md)) |
| Smart Contracts | [`contracts/`](contracts/README.md) | Solidity 0.8.24, Foundry 1.9.0, Anvil (`chainId 31337`) — `RecordRegistry`, `ConsentManager`, `ResearchSettlement` ([`docs/contract-interface.md`](docs/contract-interface.md)) |
| Semantic Model | [`semantic/`](semantic/README.md) | FHIR R4 → RDF/OWL (`careconsent-fhir-rdf:0.2`), PROV-O, SHACL shapes, local terminology catalogue, 5 parameter-bound SPARQL templates (`T1`–`T5`), synthetic fixtures & Python reference oracle |
| Acceptance & Ops | [`acceptance/`](acceptance/) · [`scripts/`](scripts/) · [`docs/`](docs/) | 50-patient / 1,000-resource acceptance corpus, 20 storage-negative specs, private Kubo / deploy / one-command demo scripts, RTM, test cases, and evidence reports |

---

## Known Limitations & Scope Boundaries

- **Prototype scope:** Synthetic FHIR records only, private two-node Kubo network, local Anvil chain (`31337`), and valueless test credits. No real PHI, hospital/e-Nabız integration, clinical decision support, public chain, or real-money payments.
- **Trust boundaries:** The Spring Boot gateway and its KEK/key service are an explicit trusted plaintext boundary; revoking a grant stops future gateway releases but cannot recall copies already downloaded; an anchored receipt proves an authorised gateway release attempt, not later human viewing or onward sharing.
- **Open verification & cross-module items** (tracked in [`docs/final/proposal-vs-final.md`](docs/final/proposal-vs-final.md#4-open-items-and-pending-team-actions)):
  - **S7 & S12 remain `Partly delivered`:** Gateway-side S12 tests (F03, cleanup, real-Anvil RPC outage & recovery, same-`releaseId` settlement idempotency, post-anchor interruption) and S7 concurrent `TC-QRY-003` isolation were added on 18 Dec 2026, pending independent second-member replay, joint IR-01 closure documentation with Enes, and team sign-off.
  - **S9 research approval.** The gateway rejects sequential reuse of a grant for a different request. If two requests share the patient, researcher and version set, the signature cannot identify the intended study before first use. Concurrent first use has no atomic reservation.
  - **S6 evidence.** See the [T1 browser and gateway comparison](frontend/docs/test-evidence/2026-12-13-8a724b8/07-flows.log#L20-L25) and the [fixed-window demo](docs/test-reports/s12-gateway-evidence.md#5-clean-windows-demo-validation).
  - **HTTP query window:** The HTTP query API uses 1-year intervals ending at `windowEnd`; shorter fixture windows (`QF04`, `QF09`, `QF10`) are verified at the Apache Jena `QueryServiceTest` boundary.

---

## Team and Responsibilities

The distribution below follows the submitted proposal ([`proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.json`](proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.json)).

| Member | Student no. | Development roles | Planned share |
|---|---|---|---|
| Bahattin Baran Serin | 2300006459 | Back-end developer, Data engineer, Architect, Release and operations | 20% |
| Elif Naz Akdora | 2300003761 | Front-end developer, Interaction designer | 20% |
| Ayset Mammadova | 2300003102 | Knowledge engineer, Data engineer, Back-end developer | 20% |
| Enes Malik Çolak | 2200005577 | Requirements analyst, Technical writer, Test engineer | 20% |
| Hasan Samet Yurtbilir | 2100004509 | Smart-contract developer, Test engineer | 20% |

### Modules and features

| Module / feature | Responsible | Second member | Epic |
|---|---|---|---|
| Health record import and semantic model (FHIR → RDF/OWL, SHACL, synthetic fixtures) | Ayset Mammadova | Bahattin Baran Serin | Import and model chronic-care records |
| Encrypted storage and record verification (AES-256-GCM, private IPFS, backend API, gateway checks) | Bahattin Baran Serin | Hasan Samet Yurtbilir | Protect and verify stored record versions |
| Consent contracts and access gateway interface (Solidity registry and consent contracts, contract tests, Anvil deployment) | Hasan Samet Yurtbilir | Bahattin Baran Serin | Enforce patient-controlled sharing permissions |
| Clinical query workspace (five SPARQL templates, scoped temporary datasets) | Ayset Mammadova | Bahattin Baran Serin | Answer bounded clinical-history questions |
| Patient dashboard and access history (React screens, MetaMask signing, receipts) | Elif Naz Akdora | Enes Malik Çolak | Explain and verify the patient's sharing history |
| Research sharing and test-credit settlement (settlement contract logic) | Hasan Samet Yurtbilir | Enes Malik Çolak | Demonstrate compensated research sharing |
| Project coordination, acceptance tests and demo package | Enes Malik Çolak | Elif Naz Akdora | Demonstrate compensated research sharing |

### Team Workflow & Work Log Rules

1. **Code and documentation go through a branch and a PR** into `main` using **"Create a merge commit"** (no squash/rebase/force-push, so work-log commit links remain intact).
2. **Exception: `proposal/` and `submission/` exports** are generated only through the **Proposal Workbench** and committed directly to `main`. Never hand-edit the SHA-256 hash-chained work log inside `proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.json` or `submission/submission.json`.
3. **Respect module ownership:** coordinate with the responsible owner before changing another member's module.
