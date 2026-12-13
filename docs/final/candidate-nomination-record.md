# CareConsent candidate nomination and scope inventory

**CC-01 · 13 December 2026 · Europe/Istanbul · Responsible analyst Enes Malik Çolak**

**Recommendation.** Nominate `be1d0389e9c68643072ed7f0c23369ad5304e01b` for team review as the application candidate. It matches GitHub `main` and has the same tracked application, test, configuration and fixture content as the Phase 5 execution revision. Use `5a8eda975de5d61b208f6630b508de4ccb957b98` to locate the reviewed documentation. **Candidate nomination, environment admission, evidence admission and TC-REP-001 acceptance are pending.** [CC-01 closure plan][closure] · [Phase 5 provenance][runtime] · [GitHub main comparison][remote-main]

## 1. Revision provenance

| Role | Exact observation |
| --- | --- |
| Proposed application SHA | `be1d0389e9c68643072ed7f0c23369ad5304e01b` |
| Phase 5 execution SHA | `fc930c58fb96025db3e3bab7cf445e0034b2c21d`, recorded in all four retained environment-bearing Phase 5 JSON artifacts |
| Documentation HEAD | `5a8eda975de5d61b208f6630b508de4ccb957b98`, branch `docs/final-acceptance-validation` |
| Remote refs | Local `origin/main` and `origin/docs/final-acceptance-validation` resolve to the application SHA and documentation SHA, respectively. Read-only GitHub comparisons returned `identical`, 0 ahead and 0 behind, for each branch against its full SHA. |
| Worktree | `git status --short --branch` showed only the branch/tracking line before the packet was created. This is the 13 December checkout observation. The Phase 5 clean-worktree record is separately attributed to the runtime report. |
| Application content | Tree comparisons found only documentation paths between all three revisions. The inspected tracked pins below have identical Git blob bytes at all three revisions. Git equivalence establishes source equivalence. Build and deployed-runtime attribution require the CC-02 records. |

[GitHub main comparison][remote-main] · [GitHub documentation comparison][remote-docs] · [Runtime revision record][runtime]

| Compared revisions | Exact tracked changes |
| --- | --- |
| Application `be1d038` → execution `fc930c5` | Modified `docs/demo-script.md`, `docs/final/acceptance-execution-plan.md`, `docs/final/integration-readiness-assessment.md` and `docs/requirements-traceability-matrix.md`. Added `docs/final/environment-setup-and-smoke-test-report.md`. |
| Execution `fc930c5` → Phase 5 documentation `4ee8c03` | Added `docs/final/runtime-validation-report.md`. |
| Phase 5 documentation `4ee8c03` → current `5a8eda9` | Added `docs/final/acceptance-closure-plan.md`. Modified `docs/final/objective-evaluation-record.md` and `docs/final/story-delivery-assessment.md`. |

## 2. Source, dependency and fixture pins

| Surface | Declared or locked | Locally inspectable build and Phase 5 evidence | CC-02 capture still due |
| --- | --- | --- | --- |
| Backend | Gateway `0.0.1-SNAPSHOT`, Java **21**, Spring Boot parent **4.1.2**, Jena ARQ/SHACL **6.3.0**, web3j **6.1.0**, springdoc **3.2.0**. H2 runtime version is parent-managed. Script-only Maven Wrapper **3.3.4** targets Maven **3.10.0**. | Existing local `gateway-0.0.1-SNAPSHOT.jar` has SHA-256 `8972d47a32faa15e202101c1f77fa3d8052c19b821cf4447becf9d35440b6a9d`. Archive inspection found **158** bundled libraries, including H2 **2.4.240**, Spring Boot **4.1.2**, web3j **6.1.0**, both Jena modules **6.3.0** and springdoc **3.2.0**. Manifest JDK spec is **21**. Phase 5 automated environment records Eclipse Adoptium **21.0.13.1**, Windows 10 amd64, four logical processors and **2,036 MiB** maximum JVM heap. | Attest effective dependency resolution, Maven/tool versions and exact package hash to the clean candidate build and running process. The local archive is a build observation without a retained link to the process that executed Phase 5. [Backend POM][pom] · [Wrapper][wrapper] · [Phase 5 environment][environment] |
| Frontend | Private package `0.1.0`, npm lockfile format **3** with **131** package entries. Declared ranges and exact lock selections are below. Setup specifies Node **22+**. | Phase 4 operator reported Node **24.22.0**, npm **11.19.1**, clean install and Vite **5.4.21** build. Phase 5 manual uses Chrome/MetaMask and the automated lane uses browser/wallet shims as documented. | Actual candidate Node/npm and resolved install, build identity, Chrome/MetaMask and automated browser versions and effective `VITE_USE_MOCK=false` live mode. [Package][frontend-package] · [Lockfile][frontend-lock] · [Phase 4 build][smoke] |
| Contracts | Solidity **0.8.24**, optimizer enabled with **200** runs and EVM target **Paris**. `forge-std` lock tag **v1.17.0** and gitlink `f3dae6e6ee381f25eb6a246f7da9b85c91a68219` match the local checkout. | Local Foundry outputs for RecordRegistry, ConsentManager and ResearchSettlement report **0.8.24+commit.e11b9ed9**, Paris and **200** runs. Parsed local ABI arrays equal all three tracked exports. Phase 4 records Foundry **1.10.0** and local startup ABI checks. Phase 5 automated backend metadata records Anvil **1.10.0**, chain **31337**, starting block **4**. | Record build output, actual deployed runtime bytecode against build and three contract addresses, ABI provenance, signer allowlist, roles, initial chain state and tool versions. ABI equality is a local artifact comparison. [Foundry config][foundry] · [Foundry lock][foundry-lock] · [Contract interface][contract-interface] · [Deployment source][deploy] |
| Local configuration | Tracked dev profile and example environments, loopback RPC/IPFS defaults, local development chain **31337**, paired private Kubo scripts and documented frontend/gateway setup. | Phase 4 operator observed local private mutual peering and empty public bootstrap. Phase 5 structured automated artifacts record Kubo **0.43.1**. Manual and automated lanes have separate ports, signers, H2 and KEK settings. Phase 5 restart/readback is reported without proof of override absence. | Attest actual bind/ports, isolated environments, private peering/bootstrap, persisted H2/KEK without process override and authenticated readback. Confirm the local/test lanes independently. [Private IPFS setup][ipfs] · [Live-mode runbook][live-setup] · [CC-02][preflight] |
| Fixture inputs | `careconsent-acc-1`, schema **1.0**, Design **1.1**, source revision `d0dc690de38b7445f4922d64e9ab730006052e66`, validation date **1 December 2026**, query clock **2026-12-01T00:00:00Z**. | Parsed and verified exact Git byte lengths and SHA-256 for **50/50** bulk bundles against the manifest, with **50** Patient entries and **1,000** clinical entries (250 of each approved type). The tracked invalid and query manifests contain **20** negatives and **10** labelled fixtures, and the workload contains **100** request entries. | Tie the admitted candidate's imported bytes, RDF/version and ownership join, runtime fixture clock and exact test input/profile to the run. Keep QF04/QF09/QF10 controlled windows and actual HTTP intervals separate. [Fixture specification][fixtures] · [Corpus manifest][dataset] · [Jena cases][query-cases] |

### Frontend declared ranges and lock selections

| Direct dependency | Declared → locked | Direct development dependency | Declared → locked |
| --- | --- | --- | --- |
| `@fontsource-variable/inter` | `^5.3.0` → `5.3.0` | `@types/react` | `^18.3.12` → `18.3.32` |
| `ethers` | `^6.13.4` → `6.17.0` | `@types/react-dom` | `^18.3.1` → `18.3.7` |
| `lucide-react` | `^1.83.0` → `1.83.0` | `@vitejs/plugin-react` | `^4.3.4` → `4.7.0` |
| `react` and `react-dom` | both `^18.3.1` → `18.3.1` | `axe-core` | `^4.14.1` → `4.14.1` |
| `react-router-dom` | `^6.28.0` → `6.30.6` | `esbuild` | `^0.21.5` → `0.21.5` |
| | | `typescript` | `^5.6.3` → `5.9.3` |
| | | `vite` | `^5.4.11` → `5.4.21` |

The pre-existing Foundry build files below were hashed as stored in `contracts/out/`. Their compiler metadata and parsed ABI arrays support the source comparison. CC-02 must still link a clean candidate build to deployed runtime bytecode on the admitted chain.

| Local build artifact relative to `contracts/out/` | SHA-256 of local file |
| --- | --- |
| `RecordRegistry.sol/RecordRegistry.json` | `c05802d81fbf13383230425fe0dd2b89eb5421426debff6c9e4afe90be2de08e` |
| `ConsentManager.sol/ConsentManager.json` | `144e877ffd054802cd9e1392467ee334c50ffec9dcdb450e18c6ae31b6948f36` |
| `ResearchSettlement.sol/ResearchSettlement.json` | `924e3be9462aeb79135a52af92fb12d4ed9516a30bf4ff2122e7709afb2a0e98` |

### Verified source SHA-256

Digests are SHA-256 of canonical Git blob bytes obtained at the application pin and checked against the execution and current documentation revisions. Checkout line endings can differ. Values in this table identify source and tracked ABI files.

| Tracked path | SHA-256 |
| --- | --- |
| `backend/pom.xml` | `04ac21a1645cadd676120804167e91fdd5b62baa3a72cf438e460f70bc77867a` |
| `backend/.mvn/wrapper/maven-wrapper.properties` | `e475c49e0cb54793fef372f979672f56bfe7d272b981ad6f5ebd5e50e08ee1dd` |
| `backend/mvnw.cmd` | `4a361e1374a3e5ad6d03e18e9adc0cf181ac5058ac6203b76f0ba3b456b56481` |
| `backend/mvnw` | `cae96cef89ebea3531221f4ae17c23cf8edf67d00eae8306d4186ae1bbed4d02` |
| `backend/src/main/resources/application.yml` | `795f81c6a1a31a57fdb53c840d283d5d9a9f5ea9ecd8e41246f5c60a273a563b` |
| `backend/src/main/resources/application-dev.yml` | `f022b9a5bd0523ab1fb2e44928cd0e8d8a4b3629c1a404eea6cc3f8404e9abb3` |
| `backend/.env.example` | `3274ca0e3a17699f0d711a2dbdc11a03319d4a2a38e4f8ebaea647dbcbe98b11` |
| `frontend/package.json` | `236fa73ed6b0e67987a6357014d8c6bb99c1e121e05f9a393b77941ef84cb7bd` |
| `frontend/package-lock.json` | `5933d843549f50a0adfec28febab869bbb71a9bc74360d6c0145788b5ede8e79` |
| `frontend/.env.example` | `bdd8eaf91f0bc8b00371a30f1a74f5161089d95b0b9f636538b261ca41b29cb9` |
| `contracts/foundry.toml` | `55f55d48e658129ab234ee815d88bba4a73717001829ff9b03b5cd77cd6159d3` |
| `contracts/foundry.lock` | `6c7509558db0c8b313a88d273d66ce58b2065439c4232698c2e6d24370edbcfa` |
| `.gitmodules` | `ad9ce92e2d57331ecdb63d6d1fa69c6f4583bfcbcac76e61f575afc7c6491b17` |
| `contracts/abi/RecordRegistry.json` | `4f8f3b9af2253918ca582b228dc7c2d3c3f79e0c0f65bf8e7c40521d25411f62` |
| `contracts/abi/ConsentManager.json` | `a0cd948cbc0618ad3f343c0b87a4e60b1b3b719a14c64d60060fb2fbb9369b3e` |
| `contracts/abi/ResearchSettlement.json` | `d8b81b6a48c5510bca26fa89180ca6b5f96710f09bff9dfdb4cf31b0363b0553` |
| `contracts/script/DeployCareConsent.s.sol` | `dd3128204f829280b32325bd9434703ccf55c993554048ce0f84502a3228e086` |
| `scripts/chain/deploy-local.ps1` | `da5a5975523499762f07a62cc77059025f12ebc4ae34d0550729d7ab2b6ccad7` |
| `scripts/chain/deploy-local.sh` | `382e8aca4dc0fea565e5b8cc148761e6b8060a9493f9133cdb56356c76ef345e` |
| `scripts/ipfs/private-ipfs.ps1` | `2ec9d5de6b7290ad6eb1157f73b0b4445c090df453dd629d6ff65d2aedd40159` |
| `scripts/ipfs/private-ipfs.sh` | `8a87f43581dc90ec56af17a8b7ecc14251a25bf8c509616a073e0fa54c13da42` |
| `scripts/demo/start-demo.ps1` | `ceeb45cd3f4580fce7fd00f4e969a35b197034ee707760d666a8f6b527b4abb9` |
| `scripts/demo/start-demo.sh` | `eb7e15bcb926bde696c64a43944d8b23f3420ad0488cd478701ff07a0a9ef55a` |
| `acceptance/fixtures/manifest.json` | `d43fbf677d64215fd5f12159ab0a6ba71482c9d90ed72471ac8c0ad9ba6b0e46` |
| `acceptance/fixtures/storage-negative-manifest.json` | `960e3b56ac7bb9ad8b201d091a8e5c16f97e65f0af1746206ef41f53a105f41a` |
| `semantic/fixtures/valid/p01.fhir.json` | `c27c917351763276acd80a8102326d14115b80b1ada89600274017f24bee8f9b` |
| `semantic/fixtures/invalid/manifest.json` | `8392f661cb451c8d8b085e79cab7d138106bda9a5f030c6e4317f3072f54bf87` |
| `semantic/queries/fixtures/query-fixtures.json` | `e6dfc575c197ffbef0d65319a780aae7724eeff2d715106e1972b62cd49de2e4` |
| `semantic/shapes/careconsent-shapes.ttl` | `105d73ba8fb361e41d992cd08d86d067e9ea981d2420d6dc9cc728cadaf0d6c0` |
| `semantic/ontology/terminology-catalogue.ttl` | `fbac70378982a2762c4bde807b61ce588498aa1750329c59b6ce48f794bfa5a3` |

### Retained evidence and protected records

All six files matched the Phase 5 inventory by exact byte length and SHA-256. Their preserved bytes also matched the generated copies in `backend/target/acceptance/`. The four environment-bearing JSONs record the execution SHA and both tracked acceptance-manifest digests above. Only file names, lengths and digests are carried into this packet. [Phase 5 evidence inventory][inventory]

| Retained filename | Bytes | Verified SHA-256 |
| --- | ---: | --- |
| `tc-perf-001.csv` | 19,490 | `b67ee295eda89442d784a81ca18321f345e7c206a986acd08a4116a22a753485` |
| `tc-perf-001.json` | 1,848 | `242b5b1c377e42370094ae78c223da05b490cd295cd3b9d5ea828835f09b73c0` |
| `tc-sec-001.json` | 5,037 | `c703adbf88877465e18f037f1eac02586f0c90d13960cc7ed248cff20dfe5050` |
| `tc-sto-001-repeat-pair.json` | 232 | `006cfdaf9d8616b33e2100cde841670d04965ad5474747aa21b6bb40761d2101` |
| `tc-sto-001.json` | 1,574 | `ed7e4cf6989fc81271d9db10c0ddd6cca29a308b6c9151987c3d0973cada6baf` |
| `tc-sto-002.json` | 17,698 | `157a859d6a9cc40370e99112b7f8655c8128abe3187f262b8354f5dfe27cde9a` |

The closure plan, Phase 6.1 record, Phase 6.2/6.3 record, formal acceptance execution plan, runtime validation report, smoke report, integration readiness, release/submission checklists, RTM and structured proposal each match their current committed Git content. The comparison uses the path's Git clean conversion via `git hash-object --path=<path> <path>` against `HEAD:<path>`. [Objective record][objectives] · [Story and DoD record][stories] · [Acceptance roster][roster] · [Traceability matrix][rtm] · [Submission checklist][submission]

## 3. TC-REP-001 feature and scope inventory

The inventory covers tracked release surfaces under `backend/`, `frontend/`, `contracts/`, `semantic/`, `acceptance/` and `scripts/`, including the pinned contract gitlink. It also checks the relevant versioned documentation, proposal and demonstration materials. The identifiers below group features by approval scope, with the RTM providing the original requirement, case and use-case mappings. Every row has **human reviewer and disposition pending**. Execution evidence retains its stated level. The two E6 assignments are distinct modules. [Structured proposal][structured-proposal] · [Proposal areas][areas] · [Approved ownership][ownership] · [RTM scope/epics][scope] · [RTM story and case mapping][rtm-stories] · [TC-REP-001][rep-001]

| Module and approved trace | Primary / deputy |
| --- | --- |
| **M1** Health record import and semantic model · **A1** Health data and semantic model · **E1** Import and model chronic-care records · S1 | Ayset Mammadova / Bahattin Baran Serin |
| **M2** Encrypted storage and record verification · **A2** Encrypted storage and integrity · **E2** Protect and verify stored record versions · S2/S11 | Bahattin Baran Serin / Hasan Samet Yurtbilir |
| **M3** Consent contracts and access gateway interface · **A3** Consent and access enforcement · **E3** Enforce patient-controlled sharing permissions · S3–S5 | Hasan Samet Yurtbilir / Bahattin Baran Serin |
| **M4** Clinical query workspace · **A4** Clinical queries and patient audit · **E4** Answer bounded clinical-history questions · S6/S7 | Ayset Mammadova / Bahattin Baran Serin |
| **M5** Patient dashboard and access history · **A4** Clinical queries and patient audit · **E5** Explain and verify the patient's sharing history · S8/S12 | Elif Naz Akdora / Enes Malik Çolak |
| **M6** Research sharing and test-credit settlement · **A5** Research sharing and evaluation · **E6** Demonstrate compensated research sharing within the agreed scope · S9/S10 | Hasan Samet Yurtbilir / Enes Malik Çolak |
| **M7** Project coordination, acceptance tests and demo package · **A5/E6** and release-wide evidence · S1–S12 via TC-REP-001/002 | Enes Malik Çolak / Elif Naz Akdora |

| Feature / trace | Actual implementation inspected | Existing evidence / screen boundary | Open scope, technical or review item |
| --- | --- | --- | --- |
| Deterministic synthetic fixture corpus · M1/S1 | [Generator][generator], [dataset][dataset], [local terminology][terminology] and [malformed inputs][negative-manifest] | Portable reference and Git fixture reconciliation. No screen requirement for generator. | Whole release fixture provenance in review and admitted runtime source hashes. |
| Authenticated FHIR import and Java RDF/SHACL mapping · M1/S1 | [Records API][records-api], [importer][importer] and [SHACL shapes][shapes] | Phase 5 real bulk input accepted and stored. Manual P01 import plus controlled Jena test assertions. | Complete per-resource RDF/patient/version correspondence and both controlled SHACL mutations. |
| Field-level rejection and import recovery · M1/S1 | [Importer tests][import-tests] and [Patient records view][patient-records] | Java exact **20/20** and reported live N01 rule/field and unchanged version count. | Live N01–N20 pin/manifest/registry evidence and IR-04 controlled partial import. Patient import/error screen review pending. |
| Per-version encryption and dual private pinning · M2/S2 | [Storage pipeline][storage] and [private node script][private-script] | Verified **1,000/1,000** round trips and two-node pins, with distinct nonce/key comparisons. | Candidate retest, effective topology and KEK restart evidence. |
| Owner registration, pending/resume and verified readback · M2/S2 | [RecordRegistry][registry], [Records service][records-service] and [Patient records][patient-records] | Manual 25-object digest check and reported Gateway resume/UI coverage. | Candidate owner/readback and permitted manifest/unwrap role observations. |
| Corrected version with immutable predecessor · M2/S11 | [Correction route][records-api], [pipeline][storage] and [correction component][correction-tests] | Manual blocks 36–40, linked predecessor, distinct digest and V1/V2 outputs. | Same-pair DEK/nonce/reference and explicit old-grant membership denial at the guarded boundary. |
| Wallet verification and role-bound sessions · M3/S3/S5 with S9 support | [Auth API][auth-api], [gateway security][security-source] and [login][login] | Actual wallet and reported shim/HTTP role controls. | IR-05 delayed account/chain verification and stale session invalidation, plus live role pin. |
| Treatment request, sealed scope and confirmed linking · M3/S3/S5 | [Request API][request-api], [scope manifest][scope-source] and [Sent requests][sent-requests] | Manual block 29 grant and reported reduced approval, held confirmation and five-state UI. | Exact C01–C05 variant IDs/times and denial without protected output or keys. |
| Grant checks, expiry and revocation · M3/S3/S4 | [ConsentManager][consent-contract], [gateway guard][guard], [Grant list][grant-list] | Foundry/Anvil component or adapter controls, manual block 31 and authenticated 403 with history retained. | Confirmed C15a/C15b/C20, key counters and approved captured revoke explanation. |
| Antibiotic history T1 · M4/S6 | [T1][t1], [Query service][query-service] and [Clinician queries][query-ui] | Manual ordered pair at the runtime interval and exact Java/controlled HTTP results where applicable. | Exact canonical live expressible fixtures, QF04 controlled Jena and version/date provenance. |
| Conditions, allergies, symptoms and exercise T2–T5 · M4/S7 | [Five templates][templates], [window resolver][window] and [query UI][query-ui] | Exact Jena and reported live browser/HTTP exercises at actual window. | QF09/QF10 exact controlled Jena versus one-year API disposition, concurrent per-patient isolation and screen outcome records. |
| Scoped dataset, final check and protected release errors · M5/S12 with E3/E4 gateway support | [Release pipeline][release], [query service][query-service] and [result view][query-view] | Verified storage faults, reported private Kubo outage and retry, controlled final-check failures. | Real first-byte/anchor ordering, actual post-start break, distinct approved error/retry/settlement behavior. |
| Owner-scoped receipts and independent browser digest verification · M5/S8 | [Receipt service][receipt-service] and [Activity][activity] | Manual Verified history and V1/V2 exact-byte observations, reported receipt suite and limited anchor exit capture. | H01–H08 including actual post-first-byte H07, complete exact-byte release reconciliation and receipt explanation in participant tasks. |
| Patient dashboard and labelled synthetic preview · M5/S8/S12 with S1/S2 support | [Overview][overview], [preview route guards][frontend-routes] and [synthetic data][mock-data] | Internal dashboard and browser/screen checks at their own lane. The preview route is gated by mock mode. | Candidate live mode and all prescribed role/device observations remain due. Demo-only badges and sample outputs remain attributable to preview. |
| Fund a narrow Research request with fixed terms · M6/S9 | [New Research request][new-research], [terms API][request-api] and [test-credit contract][settlement] | Manual 10-credit terms and funding at block 32. | Candidate review of fields, scope, fee, expiry and actual funded refusal/refund. |
| Separate Research decision and permitted projection · M6/S9 | [Patient Research screen][research-review], [projection][projection] and [release API][release-api] | Separate Research consent block 33 and one-version displayed export. Controlled planted-marker assertions apply to their separate raw projection. | Raw canonical marker and changed terms/scope control, role-screen review and zero ineligible release/payment. |
| Exactly-once attestation, settlement, retry and payment view · M6/S10 | [Settlement contract][settlement], [release pipeline][release], [Research dashboard][research-dashboard] | Manual anchor 34 and one payment at 35, 403 duplicate export and attributable separate adapter/contract controls. | All canonical variants/transport eligibility and the observed dashboard synchronization defect, with actual paid/denied experience. |
| Reproducible local launcher, development-only diagnostics and role demo · M7/release-wide | [Demo startup][demo-start], [deployment][deploy], [dev storage diagnostic][dev-diagnostic] and [runbook][demo] | Phase 4 setup and Phase 5 local lanes. Dev diagnostic is a supported local setup aid. | Effective loopback/dev routing, committed artifact-to-deployment verification and independent Mode C. Dev unanchored round trip stays outside protected acceptance. |
| Portable verification, formal execution and traceability · M7/release-wide | [Fixture audit][fixture-audit], [RTM validator][rtm-validator], [case catalogue][cases] and [RTM][rtm] | Mode A, corrected A5 and existing verified evidence. Documentation/test entry points rather than end-user screens. | Human scope review and case evidence reconciliation, retaining A4 limitation and A5 history. |
| Delivery and submission preparation · M7/release-wide | [Readiness checklist][release-readiness], [submission checklist][submission] and [rehearsal plan][rehearsal] | Versioned preparatory records. Participant and release decisions remain pending. | Actual reviewed outcomes, representative tasks, named replay and final assembly after approval. |

**Inspection boundary.** These 20 feature and tooling entries trace the implemented gateway route families, frontend workspaces and preview, contracts, semantic assets, fixtures, test/deployment scripts and supporting release materials at the proposed pin. No untraceable or out-of-scope feature was identified within those inspected paths. The tree also contains administrative proposal/submission materials. They remain separate from the running prototype. A nominated configuration, effective network exposure, build identity and human disposition of the inventory remain to be verified. [Release readiness][release-readiness] · [TC-REP-001 conditions][rep-001]

## 4. Approved exclusions review

| Approved exclusion | What the inspected source and evidence show | Pending release verification |
| --- | --- | --- |
| Live hospital, e-Nabız, insurer and wearable integrations | The [record routes][records-api] accept uploaded synthetic FHIR bundles. The shipped [fixture generator][generator] and actual gateway/role routes require no hospital, insurer or wearable connector. | Check effective candidate configuration and demo inputs for unintended external dependencies. |
| Real records, clinical trials and deployment for medical decisions | Fixture manifests and committed byte checks identify the synthetic corpus. [Preview][frontend-routes] is explicitly synthetic. FHIR validation checks supported input and ownership. Synthetic provenance comes from approved fixtures and operator controls. | Verify actual uploaded bundles, operator roles and demonstration inputs in CC-02 and replay. |
| Diagnosis, treatment recommendations and allergy/drug-interaction advice | [Templates][templates] retrieve recorded statuses, periods and observations. The [result view][query-view] renders predefined projected fields. The scoped route provides no decision-support workflow in the inspected surface. | Review candidate user-facing output and tasks as retrieval/provenance. |
| Public-chain production deployment, real-money payments and commercial marketplace | [Local chain script][local-deploy] targets Anvil chain **31337** and default loopback. [Settlement][settlement] keeps a valueless credit ledger, with the [demo script][deploy] default seed of **1,000** test credits. This is separate from Anvil development ETH used by wallets. | Confirm effective RPC, deployed bytecode, actual roles and balances for the admitted run. The tracked configuration allows overrides. |
| Guaranteed deletion of IPFS copies or revocation of previously downloaded data | [Consent contract][consent-contract] and [guard][guard] gate future releases. [Grant UI][grant-list] explains retention of earlier copies. Private setup/reset manages local nodes only. | Verify candidate revocation wording, later denial and retained receipt without making deletion claims. |
| Natural-language answering and unrestricted public SPARQL | [Release API][release-api] accepts one predefined query template ID with a documented request shape. [Query service][query-service] uses a scoped temporary Jena dataset. | Verify candidate allowlist and input-denial tests with actual isolation. |
| Separate athlete application, production wallet recovery, complete SNOMED CT distribution | [Routes][frontend-routes] cover the three approved workspaces and synthetic preview. Login uses configured development-wallet challenges. The [catalogue][terminology] uses local demo concepts and standard ATC examples. | Verify the built role routes and terminology files, with no extra needed product integration. |

The [private Kubo setup][ipfs] configures two loopback peers with a shared private swarm key and removes public bootstrap entries. Static path inspection found only the two tracked example environment files among checked environment/generated-state paths and no tracked node repositories or local runtime stores in those paths. Phase 4 and Phase 5 supply distinct local-infrastructure observations. CC-02 must verify actual peer isolation, effective configuration, protected KEK provenance and synthetic/valueless conditions for the nominated candidate. [Approved exclusions][exclusions] · [Phase 4 observations][smoke] · [Phase 5 environment][environment]

## 5. Existing evidence admission proposal

The formal roster retains **5 Historical evidence verified**, **19 Partially verified**, **2 Additional execution required** and **3 Blocked**. In the table, **H**, **P**, **A** and **B** refer to those existing classifications. Every admission is pending. Require candidate/source and fixture attribution, effective dependencies and environment, observed outcome at the prescribed level, and named human review. Phase 5 is `fc930c5` throughout. Controlled Maven harnesses, real-stack artifacts, internal manual sessions, and reported browser/Foundry assertions retain their respective execution boundaries. The historical contract/backend pins are carried separately where applicable. [Original 29-case roster][roster] · [Execution and counting rules][counting] · [Phase 5 suites][runtime] · [Historical contracts][contract-report] · [Historical backend][historical-backend]

| Case and roster | Existing evidence and revision | Actual execution level | Reusable evidence | Missing observation or mandatory retest | Admission condition for existing evidence | Owner / support |
| --- | --- | --- | --- | --- | --- | --- |
| TC-AUTH-001 · P | `fc930c5` Gateway, Maven and internal wallets | Live shim/manual roles and controlled HTTP | Ordinary supported roles, incompatible roles and single account change/session observations within the tested path | Delayed response for separate account and chain changes, stale session denial and healthy recovery | Attribute browser/session assertions and role bindings, then retain proper IR-05 observations separately | Baran / Elif |
| TC-AUTH-002 · H | Earlier `d29d2c7` HTTP and `6fd03a0` source, `fc930c5` Maven and reported live nonce checks | HTTP component, selected live browser/API | Challenge and expiry harness and recorded denial subcases | **Mandatory** candidate A01–A08 targeted retest | Retain per-variant candidate status, token absence and protected-call control. Preserve earlier results as historical. | Baran / Elif |
| TC-IMP-001 · P | `fc930c5` storage artifact and Java semantic suites, earlier `b24a5a9` and Mode A | Real corpus import, Java component and reference | 50 bundles and 1,000 accepted/stored/registered resources, with 250 per type and FHIR readback | Whole-corpus source/owner/RDF/opaque version and SHACL/decimal ledger | Link bulk import artifact to exact input and examine Java provenance separately from stored counts | Ayset / Baran |
| TC-IMP-002 · P | `fc930c5` Java negatives and Gateway N01, historical Issue #8 | Java component and live graphical/API observer | 20 exact rule/field component matches and N01 live field error with no increase in listed versions | Authenticate all N01–N20 through live HTTP and observe no pins/manifest/registry writes | Require exact fixture rule/field, per-row attributable observer and controlled/literal HTTP distinction | Ayset / Baran |
| TC-IMP-003 · P | `fc930c5` importer/mapper and foreign-owner Gateway control | Jena component and selected live refusal | Missing-subject SHACL rejection, valid decimal projection and selected wrong-owner refusal | Confirm both named RDF mutations, foreign-owner and conforming controls with actual pre-storage observations | Preserve controlled Jena evidence for engine assertions and link actual HTTP owner's no-write result | Ayset / Baran |
| TC-STO-001 · H | `b24a5a9` and `fc930c5` storage/paired artifact | Real private Kubo, Anvil and HTTP harness | 1,000/1,000 exact SHA-256/owner/readbacks with dual pins and distinct keys/nonces, plus the repeat-input pair | **Mandatory** pinned-corpus and repeat-pair candidate retest | Document identical level, exact candidate and before-unwrap checks. Historical and Phase 5 support the method and observed values. | Baran / Hasan |
| TC-STO-002 · H | `b24a5a9` and `fc930c5` live fault artifacts | Integrated HTTP/chain with controlled storage/key/registry faults | 20/20 required faults, three supplemental controls and restored success, zero applicable disclosure or new release effects | **Mandatory** repeat the required 20+3 and healthy controls on candidate | Preserve all fault IDs, stages, required denial outcomes and restore controls at the originally configured seam | Baran / Hasan |
| TC-STO-003 · P | `fc930c5` privacy and key/guard suites | Real scanned API and component | No prohibited key/CID findings on inspected responses and existing guard/unwrap controls | Authorised manifest role, disallowed caller and F03 real service unwrap failure versus valid empty | Trace protected role input, observation of no decryption on denial, zero disclosed material and applicable key call counts | Baran / Hasan |
| TC-CON-001 · P | `fc930c5` manual block 29, flows and request HTTP | Manual, live shim and controlled HTTP | Full manual approval and separate reduced/held/link-retry/status evidence | Per-variant canonical C01–C05 and pending/refused/unconfirmed direct release refusals | Link exact approved scope to confirmed block and request, keeping manual full approval and reduced control separate | Elif / Baran, Hasan |
| TC-CON-002 · P | `fc930c5` guard/HTTP, Foundry/Anvil, live privacy and manual revoke/replay | Controlled guard/HTTP, contract, adapter and real selected denials | Recipient, purpose, scope/role rules and authenticated 403 after confirmation | C15a/C15b/C20 actual time/transmission and row-specific keys/side effects. Requested-version checks need a guard/release seam. | Use confirmed timestamps and attributable direct responses at prescribed levels. Keep whole-grant queries separate from explicit membership refusal. | Hasan / Baran |
| TC-CON-003 · H | Earlier `03a7d89`, `d29d2c7` and reported `fc930c5` Foundry | Contract | Owner-only revoke, allowlisted anchoring and C24–C27 caller reverts | **Mandatory** candidate contract retest | Pin caller tuples/ABI and before/after state. Contract-level retest suffices without browser repetition. | Hasan / Baran |
| TC-QRY-001 · P | `fc930c5` Jena/HTTP, manual T1 and performance artifact | Exact Jena, controlled HTTP, scoped manual and live API benchmark | 10 exact Jena label/order comparisons and 7 expressible controlled HTTP fixtures. The manual ordered pair has a different interval. | Seven live canonical requests with full projections and protected receipt joins, with exact QF04/QF09/QF10 on the existing Jena boundary | Bind the exact approved window and source/field oracle per row. Record runtime windows separately and obtain shorter-window disposition. | Ayset / Baran |
| TC-QRY-002 · P | `fc930c5` HTTP, flows and outage | Controlled HTTP/Jena, live shim and isolated real outage | Unsupported input controls, 403 denial, 503 outage and distinct authorised empty | Missing Q01–Q08 candidate observations, including no partial data and agreed zero-row anchor policy | Pin exact API variant, authorised state and no execution on invalid input. Keep controlled HTTP at its level. | Ayset / Baran, Elif |
| TC-QRY-003 · P | `fc930c5` Jena/HTTP/guard tests | Component dataset and controlled HTTP | Permitted projections/versions and dataset closure in component success/failure | Real concurrent two-patient dataset lifecycle, failure cleanup and uncontaminated follow-up | Record per-attempt dataset contents, scope markers and closure, coordinated with TC-SEC-002 | Ayset / Baran |
| TC-AUD-001 · P | `fc930c5` HTTP seams, manual block 30, receipts and 100 anchored requests | Controlled transport, internal manual, real chain/browser and integrated benchmark | Selected exact commitments and held/rejected context. Benchmark references show recorded anchors. | Real anchor confirmation before first protected byte, no early output on faults and exact all-success receipt join | Digest exact encrypted bytes and reconcile each attempted/successful release at the actual confirmed event. Keep timing and commitment observations distinct. | Baran / Hasan |
| TC-AUD-002 · P | `fc930c5` receipts 58/58, anchor 8/8 reported, manual V1/V2 | Live shim/controlled variants and internal manual | Verified private history, exact-byte pairs, role/receipt integrity controls and delivery uncertainty context | Complete H01–H08 including actual H07 post-start interruption. Anchor suite exit remains uncaptured. | Preserve exact run/variant metadata, owner-only display and prior reset-before-write evidence boundary. | Elif / Baran, Enes |
| TC-RES-001 · P | `fc930c5` blocks 32–35, live/browser/component/Anvil and historical `03a7d89`/`d29d2c7` contracts | Manual canonical fee, controlled contract/HTTP and distinct 50/150-credit runs | One 10-credit payment, duplicate export 403 and separate settlement-guard results | Execute missing canonical R01–R10 variants including R04a/b and R09a/b and eligible/denied, uncertain settlement paths | Keep fee and exact case inputs pinned. Require real gateway for export/attestation branches. Admit isolated contract guards at their prescribed level. | Hasan / Baran, Enes |
| TC-RES-002 · P | `fc930c5` privacy artifact, manual two-field display and field/HTTP tests | Real backend raw scan, manual display, controlled HTTP and live shim | Constrained display, planted-marker component, selected role/field/purpose outcomes | Actual raw canonical projection, changed/unapproved terms, foreign scope and missing approval/refusal with no payment | Join funded terms, grant, approved projection and prohibited marker checks per actual variant. Keep the 10-record scan separate from the one-record manual display. | Hasan / Baran, Elif |
| TC-VER-001 · P | `fc930c5` manual 13/13 and distinct correction/paired import tests | Manual V1/V2, component and live repeat-input artifact | Linked predecessor, original digest, immutable grants and distinct old/new outputs | Same-pair fresh DEK, nonce and object reference plus explicit V2 denial under old grant | Attribute freshness to the corrected pair. Repeat-input and whole-grant results support distinct claims. | Baran / Hasan, Ayset, Elif |
| TC-ERR-001 · P | `fc930c5` storage artifacts, HTTP, reported outage/receipt | Live outage/fault seams, controlled HTTP and selected anchor refusal | Selected pre-send no-content/receipt, digest/key failures and restored output | Live F03 unwrap-service and F08 timeout/held observations plus no first protected byte or ineligible payment | Accept identical F04/F05 fault results at their actual seam and keep real missing/timeout boundaries separate | Baran / Ayset, Hasan, Elif |
| TC-ERR-002 · P | `fc930c5` manual duplicate export, outage/flow and controlled HTTP retry | Live selected retry and controlled settlement | Clean outage recovery, existing settlement response and no duplicate payment on manual replay | Stable identity and retry after uncertain anchoring with allowed/revoked checks and reconciled effects | Require agreed oracle and linked before/after operation ID, receipt and ledger. | Baran / Hasan |
| TC-ERR-003 · B | `fc930c5` controlled transmitter and reported pending-anchor reset | Controlled HTTP transmitter and live pre-write reset | Actual controlled write-failure boundary and unchanged commitment after reported pending reset | Live pre-send and actual post-first-byte outcomes and agreed Research eligibility/recovery | Admit component and pending reset only as their observed boundaries. Keep case blocked pending timing/eligibility oracle and real observations. | Baran / Hasan, Elif |
| TC-SEC-001 · P | `fc930c5` verified privacy artifact, historical `b24a5a9` scan | Integrated backend marker scan and selected browser controls | 10 classes, 8 surfaces, 78 observed cells and zero forbidden matches, 2 protected manifest exclusions | Candidate browser/network/persistence marker checks and correction/export joins | Document positive controls, inspected surfaces and exclusions explicitly. Admit the existing backend scan only for verified attributable cells. | Baran / Hasan, Ayset, Elif |
| TC-SEC-002 · P | `fc930c5` guard/HTTP concurrency and real denied responses | Controlled concurrent decision and live role/receipt denials | Selected wrong caller/patient denial and guard isolation | Real concurrent dataset and output isolation, cleanup and adjacent success with planted disjoint markers | Trace actor, grant and data scopes through per-request cleanup, with no other patient's result or key | Baran / Ayset, Hasan |
| TC-PERF-001 · H | `b24a5a9` historical and `fc930c5` 100-row timing plus summary | Real integrated API performance | 100/100 anchored and p95 503.4992 ms in Phase 5. The 40 window comparisons limit correctness claims. | **Mandatory** candidate 100-request ordered workload retest | Record pinned machine/config, complete raw sample and warm-up/import exclusions, approved windows/disposition and rank-95 calculation | Ayset / Baran, Enes |
| TC-UI-001 · B | `fc930c5` internal walkthrough and reported browser checks, earlier M1/M9 at their pins | Team manual and automated responsive/axe | Consent, revoke explanation and receipt display observations for preparation | Actual representative Patient on smartphone and laptop, including comprehension | Keep operator and automated evidence labelled. Admit participant results only with candidate, role, device and actual feedback. | Elif / Enes, Baran |
| TC-UI-002 · B | `fc930c5` flows/outage/receipts/fields and manual Research screen | Browser-shim and team manual | Technical success, empty, denied, unavailable states and observed dashboard inconsistency | Real Clinician and Researcher desktop tasks, Research dashboard retest and applicable post-start uncertainty | Record actual participant observation at the approved behavior after prerequisites. Retain the observed mismatch and retest separately. | Elif / Enes, Baran |
| TC-REP-001 · A | This static inventory at `5a8eda9` for `be1d038`, earlier Mode A, `fc930c5` Phase 5 | Git/source inspection, portable and retained runtime evidence | Pin and ownership trace, feature/exclusion inventory, hashed inputs and evidence, source-to-execution equivalence | Team nomination, approved module coverage, effective environment/artefacts, human peer and usable-screen review and actual candidate evidence | Review every feature/disposition against the approved scope at the nominated pin. This proposal is preparation for formal review. | Enes / Elif, module leads |
| TC-REP-002 · A | Earlier Mode A and `fc930c5` internal run, with pinned runbook | Portable/technical and primary operator integrated | Setup references, valid fixture digests, observed role-workflow steps and deviations | Clean integrated Mode C replay by a named second executor | Retain distinct executor's environment, versions, cases, real outputs/faults and scope trace. Portable replay does not supply the integrated observations. | Named second member pending / Enes, Elif |

### Required candidate retests

The execution plan requires the five case-specific retests below. Each uses the original case level. For other observations, reuse qualifying evidence where the reviewer can link it to the nominated candidate and prescribed level, then run only missing or affected variants. Keep source-inspected risks, historical results, Phase 5 run boundaries and missing observations visible. [Formal retest requirements][roster] · [Deduplicated package plan][closure] · [Case catalogue][cases]

| Case | Planned candidate check |
| --- | --- |
| TC-AUTH-002 | HTTP/component A01–A08 with actual token presence/absence and a protected-operation control. Use the [challenge HTTP tests][auth-tests]. |
| TC-STO-001 | 1,000 private-Kubo/registry round trips plus the repeat pair. Reuse the corpus setup with CC-05/06 and retain digest/owner-before-unwrap observations. [Storage acceptance suite][storage-acceptance] |
| TC-STO-002 | Same integrated lane for the 20 specified faults, three registry subcases and healthy restoration. [Storage acceptance suite][storage-acceptance] |
| TC-CON-003 | Contract C24–C27 on the pinned ABI, with exact caller/revert and state before/after. [Consent contract tests][consent-tests] |
| TC-PERF-001 | One candidate ordered real-API workload with all 100 complete requests, documented window disposition and rank-95 sample, threshold ≤3,000 ms. [Performance acceptance test][performance-test] |

**Limits to carry forward.** Retain the Phase 5 A4 symlink probe blocked by Windows WinError 1314, A5 initial exit **1** at `8434468` on the stale evidence heading and separate corrected exit **0** associated with `fc930c5`, plus the A6 published-file verification. Preserve the Phase 4 blank-KEK failure and retest, first IPFS diagnostic failure and 25 registered ciphertext observations, the directory DAG pin of unconfirmed origin and Phase 5 restart provenance gap. Keep the Research block-35 dashboard inconsistency and its partial refresh recovery, full versus production-only audit scopes, operator-reported browser/Foundry outcomes with incomplete transcripts, missing anchor suite exit and historical conflicting frontend totals. A4/A5 history, suite counts and the **1,267** selected successes do not change candidate case verdicts or the **29** formal classifications. All objectives remain **Open**. All 12 stories remain provisionally `partial` with formal delivery pending. [Phase 5 portability][portable] · [Runtime limitations][findings] · [Phase 4 smoke][smoke] · [Evidence boundaries][counting] · [Objective results][objectives] · [Story results][stories]

## 6. Environment and review gates

| Required gate | Record to obtain | Responsible handoff |
| --- | --- | --- |
| Effective candidate package/deploy | Rebuild or otherwise attest the packaged artifacts to the nominated SHA and resolved dependencies, compiler/build commands and effective profiles. Verify actual live gateway/Anvil/Kubo ports and isolation, three contract addresses and deployed runtime bytecode linkage, signer allowlist, browser/tool versions and safe synthetic fixture paths. | Baran with Hasan for chain/ABI, Elif for frontend and Ayset for fixtures |
| Persisted storage and authentication | On the admitted disposable setup prove restart with the same H2, IPFS and persisted KEK and explicit absence of process override, then record authenticated successful old-version readback and a denied control. Preserve initial failure and directory pin finding. | Baran with Hasan and Enes |
| Pending source and runtime findings | Review IR-01–05 at their recorded evidence levels, exact window/first-byte/no-match/anchor/retry/Research decisions and the Research UI discrepancy. Confirm lockfile-scoped audit and any material dependency disposition. | Module leads using CC-02–13 |
| TC-REP-001 | Confirm the nominated release, complete scope/exclusion and synthetic input inventory, versioned source/build evidence, named human peer reviewer, reviewed dispositions, usable-screen evidence and accepted case records. Use actual participant results where the acceptance plan requires them. | Enes coordinates with Elif and the module owners. TC-REP-001 remains pending. |
| TC-REP-002 and formal delivery | Name a second member distinct from the primary operator and preserve their separate clean integrated Mode C replay. Obtain candidate-specific human approval of the applicable acceptance and DoD evidence. | Enes and Elif coordinate. Reviewer and independent executor are pending. |

[CC-02 admission][preflight] · [Technical gates][integration-gates] · [Participant plan][stakeholders] · [Replay procedure][replay] · [Final verification and sign-off][submission-signoff]

## 7. Team nomination and decision record

| Decision field | Record |
| --- | --- |
| Proposed application revision | `be1d0389e9c68643072ed7f0c23369ad5304e01b` |
| Candidate decision | **Pending** |
| Module-owner confirmation | **Pending** |
| Environment admission | **Pending** |
| Evidence admission | **Pending** |
| Named human reviewer | **Pending** |
| Independent second executor | **Pending** |
| Decision date | **Pending** |

**English nomination summary for the team**

> I propose `be1d0389e9c68643072ed7f0c23369ad5304e01b` for candidate review. GitHub `main` matches it and the Phase 5 run at `fc930c5` carries the same tracked application and test payload. All six retained artifact hashes match the runtime inventory. Please confirm the scope, inputs and remaining checks for your module. The proposed pin can proceed to CC-02 preflight after the team's decision. Evidence admission and final acceptance require the applicable case, environment and human review records.

| Member | Confirmation needed |
| --- | --- |
| **Enes Malik Çolak** | Confirm the nomination packet's revision split, mappings and evidence disposition proposals. Record the team's decision, date, named reviewer and separate executor. Coordinate participant/usable-screen and formal evidence review. |
| **Elif Naz Akdora** | Confirm locked frontend build and live/synthetic mode boundaries, actual browser/MetaMask and role setup, usable screens and Research dashboard follow-up. Identify which browser results carry over at their stated scope and which participant runs remain due. |
| **Bahattin Baran Serin** | Confirm gateway source, wrapper, effective dependencies and build hash. Own CC-02 runtime setup, verified paired Kubo, persisted KEK provenance and gateway/key/receipt instrumentation. Check affected reuse claims and preflight deviations. |
| **Hasan Samet Yurtbilir** | Confirm the compiler and `forge-std` pin, the source/build ABI relationship and evidence still needed for actual deployed bytecode, chain roles and exact consent/settlement timing. Confirm targeted caller retest and treatment of Research variants. |
| **Ayset Mammadova** | Confirm the pinned synthetic corpus, Java/Jena mapping and SHACL observation plan, allowed projection, exact Jena oracles and HTTP-window limits, and source/clock evidence required for live attribution. |

## 8. Immediate next actions

1. Enes circulates the nomination summary and the pending decision table for team confirmation. Ask each member to supply the pin and outcome evidence listed above. Record changes and their effect on evidence reuse if the team selects another SHA.
2. After the team nominates the pin, Baran and the module owners open CC-02 using the environment table and the prior deviations in this packet. Capture the actual build/bytecode/settings and the persisted-KEK readback and denied control on the admitted stack.
3. Use the admission table to review existing case-level observations, retain the five mandatory retests and schedule the missing variants in the closure plan. Request named module/peer dispositions for TC-REP-001, actual participant records and the independent replay separately.

[remote-main]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/compare/be1d0389e9c68643072ed7f0c23369ad5304e01b...main
[remote-docs]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/compare/5a8eda975de5d61b208f6630b508de4ccb957b98...docs/final-acceptance-validation
[closure]: acceptance-closure-plan.md
[preflight]: acceptance-closure-plan.md#cc-02--isolated-preflight-persisted-kek-and-dependency-disposition
[runtime]: runtime-validation-report.md
[environment]: runtime-validation-report.md#3-environment-and-isolation
[inventory]: runtime-validation-report.md#14-evidence-inventory-and-reproduction-references
[portable]: runtime-validation-report.md#4-portable-verification
[findings]: runtime-validation-report.md#12-defects-limitations-and-open-risks
[objectives]: objective-evaluation-record.md#8-phase-61-evidence-assessment--12-december-2026
[stories]: story-delivery-assessment.md#9-phase-62-story-delivery-assessment--12-december-2026
[roster]: acceptance-execution-plan.md#4-primary-acceptance-execution-roster
[counting]: acceptance-execution-plan.md#7-evidence-collection-and-reporting
[integration-gates]: integration-readiness-assessment.md#7-integration-entry-and-exit-gates
[smoke]: environment-setup-and-smoke-test-report.md
[release-readiness]: release-readiness-checklist.md
[submission]: final-submission-checklist.md
[submission-signoff]: final-submission-checklist.md#6-final-verification-and-sign-off
[rehearsal]: demo-rehearsal-plan.md
[stakeholders]: stakeholder-validation-plan.md
[rtm]: ../requirements-traceability-matrix.md
[rtm-stories]: ../requirements-traceability-matrix.md#user-stories
[scope]: ../requirements-traceability-matrix.md#proposal-scope-areas
[structured-proposal]: ../../proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.json
[areas]: ../../proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.md#areas
[exclusions]: ../../proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.md#exclusions
[ownership]: ../../README.md#modules-and-features
[demo]: ../demo-script.md
[replay]: ../demo-script.md#second-member-reproduction
[live-setup]: ../../frontend/docs/live-mode-setup.md
[ipfs]: ../backend-ipfs-setup.md
[contract-interface]: ../contract-interface.md#6-local-anvil-convention-and-artifacts
[fixtures]: ../acceptance-test-fixtures.md
[cases]: ../test-cases.md
[query-cases]: ../test-cases.md#clinical-queries
[rep-001]: ../test-cases.md#tc-rep-001--review-the-release-scope-named-ownership-and-acceptance-records
[contract-report]: ../contracts-test-report.md
[historical-backend]: ../test-reports/README.md
[pom]: ../../backend/pom.xml
[wrapper]: ../../backend/.mvn/wrapper/maven-wrapper.properties
[frontend-package]: ../../frontend/package.json
[frontend-lock]: ../../frontend/package-lock.json
[foundry]: ../../contracts/foundry.toml
[foundry-lock]: ../../contracts/foundry.lock
[deploy]: ../../contracts/script/DeployCareConsent.s.sol
[local-deploy]: ../../scripts/chain/deploy-local.ps1
[private-script]: ../../scripts/ipfs/private-ipfs.ps1
[demo-start]: ../../scripts/demo/start-demo.ps1
[dataset]: ../../acceptance/fixtures/manifest.json
[generator]: ../../acceptance/tools/generate_fixtures.py
[fixture-audit]: ../../acceptance/tools/audit_fixtures.py
[rtm-validator]: ../../acceptance/tools/validate_rtm.py
[negative-manifest]: ../../semantic/fixtures/invalid/manifest.json
[terminology]: ../../semantic/ontology/terminology-catalogue.ttl
[shapes]: ../../semantic/shapes/careconsent-shapes.ttl
[t1]: ../../semantic/queries/t1-antibiotic-use.rq
[templates]: ../../semantic/queries/README.md
[registry]: ../../contracts/src/RecordRegistry.sol
[consent-contract]: ../../contracts/src/ConsentManager.sol
[settlement]: ../../contracts/src/ResearchSettlement.sol
[records-api]: ../../backend/src/main/java/com/careconsent/gateway/records/RecordsController.java
[records-service]: ../../backend/src/main/java/com/careconsent/gateway/records/RecordsService.java
[importer]: ../../backend/src/main/java/com/careconsent/gateway/semantic/HealthRecordImporter.java
[storage]: ../../backend/src/main/java/com/careconsent/gateway/storage/StoragePipeline.java
[auth-api]: ../../backend/src/main/java/com/careconsent/gateway/auth/AuthController.java
[security-source]: ../../backend/src/main/java/com/careconsent/gateway/config/SecurityConfig.java
[request-api]: ../../backend/src/main/java/com/careconsent/gateway/access/AccessRequestController.java
[scope-source]: ../../backend/src/main/java/com/careconsent/gateway/access/ScopeManifest.java
[guard]: ../../backend/src/main/java/com/careconsent/gateway/access/ConsentGuard.java
[query-service]: ../../backend/src/main/java/com/careconsent/gateway/semantic/QueryService.java
[window]: ../../backend/src/main/java/com/careconsent/gateway/semantic/QueryWindow.java
[release]: ../../backend/src/main/java/com/careconsent/gateway/release/ReleasePipeline.java
[release-api]: ../../backend/src/main/java/com/careconsent/gateway/release/ReleaseController.java
[receipt-service]: ../../backend/src/main/java/com/careconsent/gateway/release/ReceiptService.java
[projection]: ../../backend/src/main/java/com/careconsent/gateway/release/ResearchProjection.java
[dev-diagnostic]: ../../backend/src/main/java/com/careconsent/gateway/api/DevStorageController.java
[patient-records]: ../../frontend/src/pages/PatientRecords.tsx
[login]: ../../frontend/src/pages/Login.tsx
[sent-requests]: ../../frontend/src/components/SentRequests.tsx
[grant-list]: ../../frontend/src/components/GrantList.tsx
[query-ui]: ../../frontend/src/pages/clinician/Queries.tsx
[query-view]: ../../frontend/src/components/QueryResultView.tsx
[activity]: ../../frontend/src/components/AccessHistory.tsx
[overview]: ../../frontend/src/pages/patient/Overview.tsx
[frontend-routes]: ../../frontend/src/app/routes.tsx
[mock-data]: ../../frontend/src/mocks/mockData.ts
[new-research]: ../../frontend/src/pages/researcher/NewRequest.tsx
[research-review]: ../../frontend/src/components/ResearchRequests.tsx
[research-dashboard]: ../../frontend/src/pages/researcher/Requests.tsx
[import-tests]: ../../backend/src/test/java/com/careconsent/gateway/semantic/HealthRecordImporterTest.java
[correction-tests]: ../../backend/src/test/java/com/careconsent/gateway/storage/StoragePipelineCorrectionTest.java
[auth-tests]: ../../backend/src/test/java/com/careconsent/gateway/auth/AuthEndpointsTest.java
[storage-acceptance]: ../../backend/src/test/java/com/careconsent/gateway/acceptance/StorageAcceptanceTest.java
[consent-tests]: ../../contracts/test/ConsentManager.t.sol
[performance-test]: ../../backend/src/test/java/com/careconsent/gateway/acceptance/PerformanceAcceptanceTest.java
