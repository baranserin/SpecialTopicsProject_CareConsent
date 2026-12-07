# CareConsent release readiness checklist

## 1. Scope and current status

**Readiness snapshot — 7 December 2026.** The approved deliverable is a reproducible local prototype with synthetic records, private storage, a development chain and valueless test credits. The technical decision is **No-go for a complete integrated release**. Candidate nomination, integrated acceptance and release approval are pending. [Structured proposal](../../proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.json) · [Repository overview](../../README.md) · [Integration assessment](integration-readiness-assessment.md)

| Reference | Revision and evidence boundary |
| --- | --- |
| Documentation preparation | `docs/final-delivery-preparation` at `c84823ddf22cc9bf7df72c80edecf6d2fbf999ff`. Documentation baseline only. |
| Merged application main | `5d81803bc5ccd4290c48c882d51fe1011e0c21f9`. Reviewed frontend, storage and contract components. |
| Frontend PR #16 | `aadb6d2a32310b17680b4eab77fafe0952dabf57`. Component results stay tied to their test setups. |
| Unmerged gateway | `6a729498b3a2cc2a892d5f342f31c0c62278941c`. Reviewed guard, scope, request and Research terms source. |
| Earlier tested gateway | `c9938a0780d728f0fec3919d9a22884103c09456`. The reported 62/62 PR #16 gateway checks used this revision. |
| Integrated release candidate | Pending nomination and freeze after implementation review. |
| Tested and approved final release | Pending verified candidate, human approval and authorised publication. |

**Tag and release inventory.** The local `git tag --list` and tag-ref listing returned no tags. Direct Git and REST requests could not connect from the workspace. The read-only GitHub connector returned empty lists for remote tag refs and releases visible to the connection. [GitHub tag refs](https://api.github.com/repos/baranserin/SpecialTopicsProject_CareConsent/git/matching-refs/tags/) · [GitHub release inventory](https://api.github.com/repos/baranserin/SpecialTopicsProject_CareConsent/releases?per_page=100)

## 2. Source and candidate readiness

- [ ] Record approved implementation branches and PRs, named human reviewers and review dispositions. Resolve conflicts and review the resulting integration diff, including changes to shared interfaces.
- [ ] Nominate one full integrated SHA. Record a clean `git status --short --branch`, the source inputs, and recursive submodule status. Verify required source, scripts, wrappers, manifests, lockfiles, fixtures and exported ABIs are tracked.
- [ ] Check the candidate tree and incoming commits for accidental local or generated files, including filled `.env` or `.env.local` files, IDE settings, Anvil state, H2 files, key material and build output. Retain safe configuration examples.
- [ ] Trace merged features to the approved areas, epics, requirements and cases. Record any scope departure for review. [RTM](../requirements-traceability-matrix.md) · [Scope readiness](objective-evaluation-record.md#o6--scope-compliance-and-reproducibility)
- [ ] If source, ABI, deployment, dependencies or relevant configuration change after verification, record the new SHA or environment pins, review the impact, rerun affected and adjacent controls, and renew approval before publication. [Retest procedure](acceptance-execution-plan.md#6-defect-management-and-retesting)

## 3. Build and dependency verification

These are documented requirements and future checks. Record actual versions, commands, exits and evidence when an authorised candidate run occurs.

- [ ] In `backend/` use JDK **21** and the tracked Maven wrapper (Maven **3.10.0**). Verify packaging with `./mvnw -q -DskipTests package` and run `./mvnw test` separately. On Windows PowerShell use `.\mvnw.cmd`. Keep the opt-in `ipfs` and `chain` suites distinct from the default suite. [Wrapper pin](../../backend/.mvn/wrapper/maven-wrapper.properties) · [Backend build and tests](../../backend/README.md#build-test-run)
- [ ] Check resolved Apache Jena ARQ and SHACL on the integrated candidate. The reviewed gateway POM pins **6.3.0**. Confirm those dependencies and the runtime semantic tests from the candidate, since the reviewed main POM has no Jena dependency. [Reviewed gateway POM](https://github.com/baranserin/SpecialTopicsProject_CareConsent/blob/6a729498b3a2cc2a892d5f342f31c0c62278941c/backend/pom.xml) · [Backend architecture](../backend-architecture.md)
- [ ] In `frontend/` record Node.js **22+** and npm version. Restore dependencies from the tracked `package-lock.json` in a clean environment with `npm ci`. Run `npm run typecheck` and `npm run build`. The build script runs TypeScript with `tsc --noEmit` and then Vite to produce `dist/`. [Package scripts](../../frontend/package.json) · [Frontend setup](../../frontend/README.md#run-locally)
- [ ] In `contracts/` record Foundry tool versions (`forge`, `anvil`, `cast`). Verify Solidity **0.8.24** and the tracked `forge-std` gitlink. Reviewed main pins `f3dae6e6ee381f25eb6a246f7da9b85c91a68219` (v1.17.0 in the Foundry lock). Run `forge fmt --check`, `forge build` and `forge test -vvv`. Compare exported ABI files with the build artifacts. [Foundry config](../../contracts/foundry.toml) · [Dependency lock](../../contracts/foundry.lock) · [Contract checks](../contracts-test-report.md#5-reproduction-commands)
- [ ] Record actual Kubo and Anvil runtime versions. Kubo **0.43.1** is the documented IPFS setup test version. Confirm clean startup prerequisites and non-secret environment variable documentation against both templates. [IPFS setup](../backend-ipfs-setup.md#prerequisite) · [Backend template](../../backend/.env.example) · [Frontend template](../../frontend/.env.example)

## 4. Deployment and configuration

- [ ] Start an isolated loopback Anvil chain with ID **31337**. Separate persistent demo state from disposable time, fault and automated tests. Verify the target before any write. Never reset a shared developer chain. [Live-mode setup](../../frontend/docs/live-mode-setup.md)
- [ ] Use the candidate deployment procedures. Verify deployed runtime bytecode against its artifacts, the three addresses for RecordRegistry, ConsentManager and ResearchSettlement, and the ABIs used by frontend and gateway. Confirm the gateway signer is allowlisted on the intended chain. [Deployment script](../../contracts/script/DeployCareConsent.s.sol) · [Local deployment check](../../scripts/chain/deploy-local.ps1) · [Contract interface](../contract-interface.md#6-local-anvil-convention-and-artifacts)
- [ ] Verify two private Kubo nodes with mutual loopback peering and empty public bootstrap lists. Verify manifest and key service access, both pins, and an encrypted retrieval control. [Private IPFS health](../backend-ipfs-setup.md#checking-that-the-network-is-private-and-healthy)
- [ ] Check gateway process health and then successful real authenticated Patient, Clinician and Researcher sessions plus a denied control. Point the browser at the candidate via `VITE_GATEWAY_URL` with `VITE_USE_MOCK=false` and matching chain and contract settings. Use isolated browser and MetaMask profiles and fresh sessions. [Gateway configuration](../../backend/README.md#configuration) · [Frontend live mode](../../frontend/README.md#live-mode-with-the-gateway)
- [ ] Pin synthetic fixtures and record starting development balances. Use valueless credits only. Rehearse documented startup, shutdown and state recovery, including pending-registration reconciliation and restoration of isolated state. Keep KEK, swarm keys and runtime state outside published materials. [Demo preflight](../demo-script.md#operator-preflight) · [Rehearsal preflight](demo-rehearsal-plan.md#3-preflight-checklist)

## 5. Integration and security

| Finding | Current status | Release evidence required |
| --- | --- | --- |
| IR-01 · Protected release path | **High · Open blocker** | Trace initial consent, verified retrieval before key unwrap, scoped execution, final consent, confirmed anchor and first protected byte. Include authorised, denied and concurrent revocation controls. |
| IR-02 · Frontend scope and confirmed grant/request linking | **High · Open blocker** | Observe exact registered scope and live pending/refused/active transitions with independent roles. Link the confirmed grant to the correct request and test excluded versions. |
| IR-03 · Receipt digest interoperability | **High · Open blocker** | Recompute SHA-256 over the exact encrypted receipt bytes and match the confirmed event and owner-scoped Activity verifier for one release. Retest altered, missing and wrong-owner receipts. |
| IR-04 · Interrupted import and possible duplicate versions | **Medium · Source-inspected risk, runtime reproduction pending** | Interrupt after a partial write in isolation. Reconcile stored and pending versions, then confirm safe recovery with no unexpected duplicates. |
| IR-05 · Delayed wallet authentication response | **Medium · Source-inspected risk, runtime reproduction pending** | Exercise controlled delayed sign-in across account/network changes, confirm stale sessions are rejected and verify normal sign-in recovers. |

- [ ] Verify authenticated FHIR import, patient binding, RDF mapping and Jena SHACL on the approved corpus and malformed controls. Confirm provenance, decimal typing and validation before storage.
- [ ] Verify encrypted storage round trips and wrong-key/tamper controls. Require registry owner and exact envelope digest checks before key unwrap, and retain predecessor and immutable scope evidence on corrections.
- [ ] Verify immutable scope, recipient, purpose and patient binding through initial and final checks. In isolated confirmed chain time, test expiry at the exact boundary and future denial after revocation. Exercise scoped temporary Jena datasets, fixed templates, result provenance and cleanup.
- [ ] Verify confirmed encrypted receipt anchoring before protected transmission and owner-scoped history. Require separate Research consent, exact field projection and eligible attestation. Verify that the agreed fee is credited exactly once for an eligible release. Reconcile duplicate, denied and unfunded controls.
- [ ] Evaluate failure and retry using the documented oracles. Reconcile pending transactions and uncertain delivery before retry. Keep the authorised empty-result receipt rule and interrupted-delivery settlement eligibility open until agreed and verified. [Open test oracles](../test-cases.md#7-known-blockers-and-unresolved-test-oracles)
- [ ] Inspect calldata, events, responses, routine logs, storage and release assets for synthetic privacy markers and accidental secret exposure. Denied cases must disclose no clinical bytes or keys. Keep plaintext clinical fields, direct identifiers, private CIDs, wrapped and unwrapped keys, wallet secrets and bearer tokens out of public evidence. [Integration findings](integration-readiness-assessment.md#3-integration-findings-register) · [Security cases](../test-cases.md#security-and-privacy)

## 6. Acceptance and reproducibility

- [ ] Reconcile **all 29 approved acceptance cases** by status, actual evidence and exact candidate. Keep blocked/unexecuted distinct from completed cases, and retain defect, retest, reviewer and baseline criterion links. [Case catalogue](../test-cases.md#3-test-case-overview-and-category-counts) · [Execution register](acceptance-execution-plan.md)
- [ ] Compare actual O1–O6 measurements with the original targets and apply the original Definition of Done to all 12 stories. All objectives remain **open**. Current story tally is **0 delivered, 10 partial, 2 not delivered**. [Objective record](objective-evaluation-record.md) · [Story register](story-delivery-assessment.md) · [Definition of Done](../requirements-traceability-matrix.md#definition-of-done)
- [ ] Preserve the historical frontend discrepancies **262/262 versus 245/262** and **101/116 versus 116/116**. Match revisions, environment and assertion logs before reconciling. Count historical component reports at their own scope. [Evidence reconciliation](integration-readiness-assessment.md#6-verification-evidence-reconciliation)
- [ ] Obtain human peer review and a named second-member replay from a clean, pinned environment. Distinguish independently reproduced portable **Mode A** checks from pending integrated **Mode C** reproduction. Document actual commands, cases, dependency conditions and reviewed results. [Issue #8 evidence](../evidence/issue-8/README.md) · [Second-member procedure](../demo-script.md#second-member-reproduction)
- [ ] Complete and review the timed final rehearsal with admitted steps, fallback evidence and disclosed limitations. Keep it separate from acceptance and the independent replay. [Rehearsal gate](demo-rehearsal-plan.md#9-final-demonstration-gate) · [Presentation handoff](final-presentation-draft.md#19-live-demonstration)

## 7. Future authorised publication

1. Nominate and freeze the exact integrated candidate and supporting pins.
2. Reconcile actual acceptance and security results, defects, retests and limits with the candidate.
3. Confirm named human review and independent reproduction, and record the release decision.
4. Verify the documented setup from a clean environment. Attach the actual setup record.
5. Agree the release version and tag with the team. Both remain Pending.
6. Prepare release notes from attributable results and approve the sanitised asset list.
7. Have the authorised publisher tag the exact approved, tested commit.
8. Publish the GitHub Release against that tag and verify accessible links, asset contents and checksums as applicable.
9. Resolve the published tag to its commit and compare the full SHA with the approved candidate. For an annotated tag, verify its peeled commit.
10. After authorised review, enter the verified release URL in Workbench. [Submission handoff](final-submission-checklist.md)

## 8. Release notes template

| Field | Actual entry |
| --- | --- |
| Version, tag, candidate SHA and release date | Pending |
| Implemented functionality and delivered scope | Pending |
| Verified results with mode, environment and case evidence | Pending |
| Setup, dependency pins and reproducibility record | Pending |
| Known limitations, unresolved defects and omitted workflows | Pending |
| Scope and privacy boundaries | Pending |
| Evidence, documentation and asset links | Pending |
| Reviewer, release approval and verified release URL | Pending |

## 9. Technical decision and sign-off

**Proposed preparation window — 19–22 December 2026.** Sign-off responsibilities below require team agreement. [Coordination schedule](acceptance-execution-plan.md#5-proposed-722-december-coordination-schedule)

| Proposed responsible owner | Evidence to sign off | Actual approval |
| --- | --- | --- |
| Bahattin Baran Serin | Repository integrity, gateway, storage and deployment | Pending |
| Ayset Mammadova | Semantic processing and clinical query verification | Pending |
| Hasan Samet Yurtbilir | Contracts, consent, expiry and Research settlement | Pending |
| Elif Naz Akdora | Frontend, wallet workflows and usability | Pending |
| Enes Malik Çolak | Acceptance evidence, documentation, independent replay coordination and reconciliation | Pending |

**Decision record** · Candidate SHA, decision date, reviewer, authorised publisher, evidence references and scope limitations — **Pending**.

- [ ] Approve a complete integrated release only with a verified candidate, closed high-severity blockers, reviewed runtime risk dispositions, qualifying acceptance and reproducibility evidence, clean setup and named approvals.
- [ ] If the complete gates remain open near submission, record a no-go for the integrated release. Any separately authorised limited-scope delivery must name verified components, omit blocked protected workflows and preserve all unresolved results and security controls. Disclose those limits in the release notes and [final report](final-project-report-draft.md#20-objective-results-and-evaluation-framework).
