# CareConsent acceptance closure plan

**Phase 6.4 · 12 December 2026 · Responsible analyst Enes Malik Çolak**

## Start here

**Open CC-01 now.** From the repository root, capture the output of the following read-only checks in the candidate nomination record. Use `be1d0389e9c68643072ed7f0c23369ad5304e01b` as the proposed application pin for team review and attach the `fc930c5` run references. Keep the candidate field pending until the team nominates it. The repository comparison should show the five documentation changes between the baseline and the execution revision. A reviewer still needs the actual build, dependencies, fixture and deployment pins. [Candidate strategy][plan] · [Execution provenance][runtime]

```powershell
git rev-parse HEAD
git status --short --branch
git diff --name-status be1d0389e9c68643072ed7f0c23369ad5304e01b fc930c58fb96025db3e3bab7cf445e0034b2c21d
Get-FileHash -Algorithm SHA256 -LiteralPath 'docs/final/objective-evaluation-record.md','docs/final/story-delivery-assessment.md','docs/final/acceptance-execution-plan.md'
```

The planning baseline is committed documentation `4ee8c034b8190e445a33e60f7702baef8fd3946b`, Phase 5 execution `fc930c58fb96025db3e3bab7cf445e0034b2c21d` and the application pin above. Carry forward **1,267 successful selected checks**, **29 cases** with **5 historical evidence verified, 19 partially verified, 2 additional execution required and 3 blocked**, **6 Open objectives**, **12 provisionally partial stories**, and **formal story delivery pending**. The **72** DoD entries remain **3 supported, 66 partial, 1 not measured, 1 observed failure and 1 applicability review**. These are source records for candidate review. [Runtime counts][runtime] · [Formal roster][roster] · [Phase 6.1][objectives] · [Phase 6.2][stories] · [Phase 6.3][dod]

## Gap summary and reuse rules

| Immediate concern | Disposition |
| --- | --- |
| Candidate attribution and setup | Nominate one pin and admit one isolated environment at a time. Resolve persisted-KEK provenance and audit the exact lockfile before relying on setup reproducibility. |
| Protected release, evidence capture and technical decisions | Instrument the gateway/chain/transport once. Reuse those observations for consent, exact receipt checks, recovery and Research. Set the missing test oracles before affected rows run. |
| Remaining technical executions | Target missing variants, fields and boundary conditions. Share one corpus import, one V1/V2 specimen, one consent/request run and one privacy/isolation run across their mapped cases where inputs match. |
| Observed UI defect and source-inspected risks | Research settlement succeeded on chain while the dashboard showed inconsistent state at block 35. Treat that as the reproduced UI discrepancy recorded by the operator, with cause unverified. IR-04 partial import and IR-05 delayed wallet verification remain source-inspected risks until controlled execution. |
| Final delivery | Collect actual role/device feedback, a named second member's clean Mode C replay and human peer dispositions. Apply the eight-story threshold alongside all original objective and acceptance requirements. |

[Phase 5 findings][findings] · [IR-01 through IR-05][integration] · [Submission verification][submission-signoff]

**Admission rule.** Keep every earlier result at its original pin and level. Admit a Phase 5 observation after CC-01/CC-16 establish the actual candidate, matching relevant code, fixtures, dependencies, environment and oracle, attributable case-level evidence and human review. Exact-byte artifacts can support their measured outcomes. A suite subtotal can corroborate its documented scope. Capture only the missing observation or execute the required variant if attribution or scope falls short. Current plan retests remain due for **TC-AUTH-002, TC-STO-001, TC-STO-002, TC-CON-003 and TC-PERF-001**. Use the specified component, contract or integrated lane for each. [Roster and case retests][roster] · [Existing suite commands][suite-commands] · [Evidence and counting rules][counting]

**One observation, multiple links.** Every case belongs to one primary package below. A shared run gets one run ID, and each observation keeps its case/variant, exact pins, execution level and artefact reference. Other packages link to that observation. Use separate snapshots when a scenario requires a clean state. Preserve original failures, candidate failures, partial observations and linked retests. Keep payloads, tokens, raw private references and cryptographic material in restricted evidence. Publish only safe outcome fields. Workbench counts use distinct reviewed case IDs at the prescribed level. [Case catalogue][cases] · [Traceability matrix][rtm] · [Evidence conventions][counting]

## Prioritised work packages

There are **18 packages**, with **17 mandatory** and **1 optional**. **P0** blocks dependent execution or acceptance decisions, **P1** closes technical evidence, **P2** closes human and submission gates, and **P3** is optional. Complexity is relative to setup, coordination and observability. Gap types are **A** observed defect, **B** missing execution, **C** missing capture, **D** unresolved decision, **E** attribution/review, **F** stakeholder/independent reproduction and **G** optional. Names used in package assignments are the members listed in the owner handoff.

### CC-01 · Candidate nomination and scope inventory

**P0 · Medium · E/C · Blocks candidate admission.** Enes coordinates, with Baran, Hasan, Ayset and Elif supplying pins and the team nominating the candidate. **Primary case** TC-REP-001. **Trace** O6, S1–S12, DoD5/6. **Dependencies** none for read-only preparation.

- **Run.** Use Git and the retained SHA-256 inventory to bind exact revision, clean executable tree, resolved dependencies, fixtures, ABI/deployed bytecode and documented environment. Enumerate merged features against A1–A5/E1–E6, named ownership and original exclusions, including synthetic-only inputs, private local infrastructure and valueless credits. Begin TC-REP-001 here and attach named peer disposition in CC-16. Review the existing Mode A A1–A6 records at their own pins. Carry the A4 Windows symlink limitation and both A5 outcomes, exit 1 at `8434468` and corrected exit 0, into candidate evidence. **Instrumentation** none. [Mode A][mode-a] · [Scope and exclusions][proposal] · [Runtime inventory][inventory]
- **Reuse and pass.** Reuse the six verified Phase 5 digests and seven Issue #8 comparisons for their exact artefacts. Repeat only a missing or changed portable check where required by the reviewed candidate record. Return a nomination record and a feature/fixture-to-epic inventory with an admission rationale per reused run and the team decision.

### CC-02 · Isolated preflight, persisted KEK and dependency disposition

**P0 · Medium · B/C/E · Blocks protected Mode C until preflight qualifies.** Baran leads setup, Hasan owns chain/deployment and Elif browser and dependency audit, with Enes recording. **Supporting cases** TC-REP-001, TC-REP-002, TC-STO-001. **Trace** O2/O6, S1/S2/S11, DoD2/5. **Dependencies** CC-01 nomination for candidate execution.

- **Run.** Follow the Phase 4 setup and current admission plan on a disposable local stack. Record actual Windows/tool versions, loopback listeners, pinned private Kubo peers and empty public bootstrap, disposable Anvil roles/ABI, build and test wallet settings. On that stack use the same H2, private IPFS and persisted KEK across an isolated gateway restart. Record that the process had no KEK override and verify authenticated readback of one already registered control against its expected source and chain digest. Correlate the extra directory DAG pin with a clean pre-import inventory where possible, retaining the reported unexplained origin if unresolved. Record the blank-KEK first failure, diagnostic HTTP 500, tool/version deviations and documented startup workarounds. **Instrumentation** configuration-origin check and protected readback comparison. [Phase 4 setup and deviations][smoke] · [Mode C preflight][preflight] · [Private Kubo setup][ipfs]
- **Reuse and pass.** Phase 5 restart supplies successful readback but lacks evidence of override absence. Record one qualifying restart and an allowed/denied protected baseline for downstream use. Elif produces a sanitised candidate-lockfile audit with full and production package paths, severity and reachability/disposition. The earlier full audit reported **6** findings (2 moderate, 4 high). The production-only audit reported **4** (1 moderate, 3 high). Keep actual audit, bundle-size and fixed/unresolved issues visible. Candidate admission needs working setup and a reviewed disposition of material issues. Return the preflight and dependency decision records. [Runtime restart and audit][findings] · [Candidate gate][gates]

### CC-03 · Resolve open technical decisions

**P0 · High · D · Blocks only the affected variants.** Baran and Hasan own gateway/chain decisions, Ayset owns fixture semantics and Elif owns affected browser behavior. Enes records the agreed oracle. **Supporting cases** TC-IMP-001, TC-AUTH-001, TC-CON-002, TC-QRY-001, TC-QRY-002, TC-AUD-001, TC-AUD-002, TC-VER-001, TC-RES-001, TC-ERR-001, TC-ERR-002, TC-ERR-003, TC-PERF-001. **Trace** O1/O3–O5, S1/S3–S12, DoD1–4. **Dependencies** discussion can start before CC-01 completes.

- **Run.** Resolve the decisions listed [below](#required-decisions) against the approved expected outcomes. Compare pinned source and existing runner assertions in a module-owner review. Preserve the original fixture windows and explain the tested boundaries. **Instrumentation** none for review. CC-04 turns accepted observation points into a shared captured trace. [Integration decisions][decisions] · [Approved requirements and tests][cases]
- **Reuse and pass.** Preserve the observed HTTP 503 rejected-anchor result, documented 403 case, current `NO_MATCH` anchoring, fresh request IDs and reported failed-write settlement behavior as inputs. Return dated owner dispositions, exact observable outcomes and affected variants cleared or still blocked. Review replaces repeated exploratory runs while an oracle remains unresolved.

### CC-04 · Shared gateway, chain and browser observation points

**P0 · High · C · Blocks precise boundary verdicts.** Baran leads, with Hasan for confirmed time/transactions, Elif for transport/browser and Ayset for dataset lifecycle. **Supporting cases** TC-CON-002, TC-QRY-003, TC-AUD-001, TC-AUD-002, TC-ERR-001, TC-ERR-002, TC-ERR-003, TC-SEC-001, TC-SEC-002. **Trace** O2–O5, S2–S12, DoD2–4. **Dependencies** approved affected decisions in CC-03 and pinned environment in CC-02 for live use.

- **Run.** Adopt existing controlled final-check/transport, storage spies, query counters and chain pause controls where they expose the required boundary. Configure a shared correlation across attempt/grant/release IDs, confirmed block/time, guard phases, unwrap/decrypt counts, dataset close, anchor confirmation, first protected body byte, response completion/interruption and settlement reconciliation. Record receiving and duration observations distinctly. **Instrumentation** required at the real first-byte/final-check boundary, including an actual post-start interruption trigger and exact eligible execution timestamp. Use existing seams first and let the module owners supply missing test-only probes. [Release HTTP test harness][query-http] · [Live acceptance harness][live-harness] · [Receipt runner][receipt-runner]
- **Reuse and pass.** Controlled post-first-byte and pending-anchor reset results inform the setup. The live timing proof comes from the consuming CC-08/10/12 runs. Return a common sanitised attempt ledger with a timestamp/sequence definition and positive/negative observation controls. Keep observer overhead out of latency or document its effect. Use one evidence collection scheme for CC-06–13.

### CC-05 · Import provenance, exact negatives and interrupted import

**P1 · High · B/C · Blocks O1, S1 and IR-04 closure.** Ayset leads semantics with Baran for the gateway/storage, Elif for UI and Hasan for registration. **Primary cases** TC-IMP-001, TC-IMP-002, TC-IMP-003. **Trace** O1, S1/S2/S11, DoD1–5. **Dependencies** CC-01/02 and IR-04 recovery decision from CC-03.

- **Run.** Use the pinned 50-profile/1,000-resource corpus for one authenticated bulk import and registration, shared with CC-06. Capture the expected source/owner/subject/Java RDF/version join, shape and datatype results (including populated Observation `xsd:decimal` values). Execute N01–N20 through authenticated HTTP with exact rule and field and per-input before/after pins, manifest and registry. Exercise foreign owner and Jena missing-subject/wrong-datatype mutations at their prescribed boundaries. For IR-04 pause a valid multi-version import after a partial write and observe retry/cleanup separately from interrupted wallet registration and intentional repeat import. **Instrumentation** required for per-version RDF provenance, negative no-write checks and controlled partial progress. [Import cases][import-cases] · [Importer component tests][import-tests] · [Jena mapper tests][mapper-tests]
- **Reuse and pass.** Carry over the 50/1,000 storage totals, 20/20 Java exact negatives and live N01 refusal. Repeat the missing full correspondence and live variants, while retaining component-level SHACL checks at the component boundary. Return a protected **50/1,000** crosswalk and **20/20** exact HTTP negative/no-write ledger, plus the owner/SHACL and IR-04 inventory and retry outcome under the agreed oracle.

### CC-06 · Storage, manifest access, failing unwrap and correction

**P1 · High · B/C/E · Blocks candidate O2/S2 and S11.** Baran leads with Hasan for registry/scope, Ayset for source and Elif for record UI. **Primary cases** TC-STO-001, TC-STO-002, TC-STO-003, TC-VER-001. **Supporting case** TC-ERR-001. **Trace** O2/O3, S2/S11/S12, DoD1–5. **Dependencies** CC-01/02, CC-04 observation points and the registered CC-05 corpus or same pinned fixture setup.

- **Run.** Use the same corpus run for the prescribed candidate **1,000** round trips, repeat pair and **20+3** controlled faults in their original integrated lane. Execute authorised/denied manifest access and key-service unwrap failure (F03), with missing object and unavailable reads and applicable restore controls (F01/F02). Link F04/F05 to matching fault observations where the expected stage and effect are identical. On one dedicated V1/V2 specimen verify freshness of ID, DEK, nonce, object reference and digest, unchanged V1/predecessor and new-grant V2 release. Exercise explicit V2 exclusion under V1 at the controlled guard/release membership boundary and link to CC-08 for matching membership assertions. **Instrumentation** keep existing spies and add protected pair freshness and no-key/no-output counters where missing. [Storage suite][storage-test] · [Key tests][key-test] · [Correction tests][correction-test] · [Versioning case][version-case]
- **Reuse and pass.** Hash-verified 1,000/1,000 and 20+3 fault evidence meets the observed O2 target. Repeat TC-STO-001/002 on the candidate because the execution plan requires the retest. Reuse manual V1/V2 scope, predecessor and digest observations within their lane. Measure same-pair freshness and explicit old-grant refusal, which remain unobserved in the manual whole-grant run. Return candidate storage and fault records, exact manifest/unwrap outcomes and one protected correction/old-versus-new scope ledger. [O2 and historical record][objectives] · [Candidate retest rule][roster]

### CC-07 · Wallet roles and session lifecycle

**P1 · Medium · B/C/E · Blocks role/session qualification for affected case verdicts.** Baran and Elif lead, with Hasan for confirmed chain/device binding and Enes for record reconciliation. **Primary cases** TC-AUTH-001, TC-AUTH-002. **Trace** O3, S3/S5/S9, DoD1/2/4. **Dependencies** CC-01/02 and IR-05 oracle in CC-03.

- **Run.** Repeat A01–A08 at API/component level on the candidate. In isolated live/browser sessions use the supported roles plus unsupported/cross-role controls. Independently delay the verification response during an account change and a chain change, then observe cancellation/stale browser state, rejection of old or abandoned sessions and normal recovery. **Instrumentation** a deterministic verification-response hold with synchronised client/server observations. [Authentication tests][auth-tests] · [Gateway runner][gateway-runner] · [Session finding][ir05]
- **Reuse and pass.** Reuse ordinary role/auth observations and controlled challenge coverage where admissible. The plan requires the targeted TC-AUTH-002 retest at its original level. IR-05 has source evidence and still needs the delayed-transition execution. Return a role/challenge ledger with per-variant status, token absence/invalidity flags and an adjacent successful control.

### CC-08 · Consent matrix, confirmed time and prepared-response denial

**P1 · High · B/C/E · Blocks O3, IR-02 closure and applicable S3/S4/S5 release evidence.** Elif leads TC-CON-001. Hasan leads TC-CON-002/003 with Baran for guard, keys and transport. **Primary cases** TC-CON-001, TC-CON-002, TC-CON-003. **Trace** O3, S3/S4/S5/S11/S12, DoD1–4. **Dependencies** CC-02/04, attributable role setup from CC-07 and applicable CC-03 decisions.

- **Run.** Use one Treatment request/confirmation batch for C01–C05, including pending/refused/unconfirmed direct calls, held signing, reduced canonical subset, link recovery, exact expiry and unrequested-version rejection. Execute C06–C23 with fresh state where required. Observe confirmed T−1/T/T+1, C15a expiry at final check, C15b expiry in the anchor execution block, C20 confirmed revoke after preparation, and C18/C19 distinct new request and replay. Observe no output or key disclosure, with no key/unwrap call for denials before decryption and no protected bytes or commitment for applicable prepared-response failures. Use guard/release inputs for requested-version variants C07/C12/C21 and preserve complete scope commitment recomputation. The HTTP query consumes the whole grant list. Repeat C24–C27 with candidate ABI/caller at contract level. **Instrumentation** CC-04 pause and observer set. [C01–C27 catalogue][consent-cases] · [Guard tests][guard-tests] · [Treatment flow runner][flows] · [Foundry caller suite][consent-contract]
- **Reuse and pass.** Map Phase 5 manual grant/revoke, live flows, guard and adapter outcomes to their actual rows. Target missing exact IDs, times, key counters and final-path events. Keep the historical TC-CON-003 candidate retest at the contract boundary. Return a **27-primary-row** ledger with both C15 subvariants under C15, unchanged side effects on denials and evidence at each prescribed boundary.

### CC-09 · Exact queries, dataset lifecycle and measured workload

**P1 · High · B/C/E · Blocks O4 correctness/performance and S6/S7.** Ayset leads exact Jena and Baran the live API/timing, with Elif for browser and Hasan for receipt/clock. **Primary cases** TC-QRY-001, TC-QRY-002, TC-QRY-003, TC-PERF-001. **Trace** O3/O4, S6/S7/S8/S12, DoD1–5. **Dependencies** CC-02/04, test fixtures from CC-05 or identical admitted query fixtures and applicable CC-03 query decisions. Coordinate the concurrent isolation observations with CC-11.

- **Run.** Compare ordered labels and fields at the exact canonical windows. QF01–QF03 use T1 with `windowEnd` `2026-12-01T00:00:00Z`, with the confirmed UTC chain day at least that date. QF05–QF08 are unwindowed. QF04, QF09 and QF10 use existing controlled Jena with both exact endpoints. The HTTP API derives a one-year window and takes no start. Keep API results at their actual windows and preserve the approved fixture oracles. Link the N07 exclusion from CC-05. Run missing Q01–Q08 at prescribed levels and collect per-request dataset scope/cleanup and an adjacent success for the shared two-patient exercise. After setup, run the prescribed candidate **100** authorised content-bearing requests on the real protected path, recording ordered inputs, environment, complete timings and anchors. Exclude import and warm-up. **Instrumentation** ordered source crosswalk/fields, cleanup counters and candidate receipt correlation. [Query cases][query-cases] · [Jena test][jena-test] · [HTTP window implementation][window] · [Performance test][performance-test]
- **Reuse and pass.** Reuse Phase 5's **10/10** ordered Jena and **7/7** controlled HTTP at those levels if admitted. The live **60** comparable sorted-label comparisons and **40** non-comparable rows supplement the ordered canonical ledger. The prior p95 **503.4992 ms** remains a valid observation of its lane. The prescribed TC-PERF-001 candidate retest must meet nearest-rank p95 **≤3,000 ms**, **100/100** complete, with workload-window disposition and actual results retained. Return per-fixture expected/actual and release joins, cleanup and outcome records, and raw timing CSV plus summary. [O4 measurement][objectives] · [Performance criterion][performance-case] · [Candidate retest rule][roster]

### CC-10 · Receipts, real release faults and recovery

**P1 · High · B/C · Blocks receipt and transport acceptance under IR-01 and IR-03.** Baran leads gateway/audit, Elif leads history/receipt UI, Hasan supplies anchor/execution time and Enes reconciles records. **Primary cases** TC-AUD-001, TC-AUD-002, TC-ERR-001, TC-ERR-002, TC-ERR-003. **Trace** O3–O5, S4/S8–S12, DoD1–4. **Dependencies** CC-02/04, affected CC-03 decisions and shared F01–F05 observations from CC-06. CC-12 owns the Research fault and payment addendum.

- **Run.** On admitted local HTTP/Anvil/private Kubo, execute H01–H08 with exact held/rejected/timeout and missing/mismatched/history/role controls at their prescribed levels. For each successful Clinical/Research attempt in the evaluated population, join the final check, confirmed event and SHA-256 of exact encrypted receipt bytes to the first protected body byte and response outcome. Include live F06–F08, use the one isolated outage/recovery control where required (F01/F02 operation details remain linked to CC-06), and observe actual H07 interruption after protected bytes start. In TC-ERR-002 reconcile pending/unknown or already-confirmed state under the agreed retry identity using allowed and revoked controls. In TC-ERR-003 distinguish pre-send failure and post-start uncertainty, preserve the original anchor/history and attach CC-12's Research balances and eligibility/no-duplicate-payment observation. **Instrumentation** CC-04 required, plus protected exact-byte joins across all participating release runs. [Audit cases][audit-cases] · [Failure and recovery cases][error-cases] · [Receipts][receipt-runner] · [Real outage runner][outage-runner]
- **Reuse and pass.** Preserve Phase 5 Verified history, exact V1/V2 receipt joins, real outage evidence, and reported 58/58 receipt and 8/8 anchor checks with their stated transcript/exit limitations. Use the controlled first-write and pending-anchor reset results at their actual levels. Repeat the missing live first byte/timeout/real post-start and retry controls. Return a **100%** successful-attempt exact receipt/event reconciliation ledger, H01–H08/ERR outcome and retry records with no protected content before an eligible confirmed release. Keep delivery uncertainty distinct from commitment verification.

### CC-11 · Browser markers and concurrent patient isolation

**P1 · High · B/C · Blocks privacy and isolation acceptance.** Baran leads with Ayset for dataset contents, Elif for browser, and Hasan for chain/API side effects. **Primary cases** TC-SEC-001, TC-SEC-002. **Supporting case** TC-QRY-003. **Trace** O1–O5, S1–S12 at applicable surfaces, DoD2–4. **Dependencies** CC-02/04 and shared CC-09 query and CC-12 Research observations. Browser and concurrent controls can run once their specific dependencies are admitted.

- **Run.** Retain the backend marker controls on the admitted candidate and cover missing browser network, rendering and persistence for applicable roles and faults. Run one coordinated P01/P02 concurrent dataset scenario with disjoint planted markers, copied-ID or out-of-scope control, dataset cleanup on success and failure, and an adjacent isolated success. Add version/correction marker observations using the CC-06 pair. Link the CC-12 raw projection/marker variant to the same scan record. **Instrumentation** browser-side capture and per-attempt dataset/marker correlation. [Security cases][security-cases] · [Privacy acceptance test][privacy-test] · [TC-QRY-003][query-isolation]
- **Reuse and pass.** Reuse the verified **10** marker classes, **eight** backend surfaces, **78** inspected cells with zero forbidden matches and **two** protected database exclusions at their pinned scope. Repeat inspected surfaces only if candidate attribution fails or required scope differs. Add the story-specific and concurrent/browser observations absent from that artifact. Return positive controls, denominators/exclusions and measured zeros for inspected forbidden payload/key surfaces, plus exact per-patient versions, projections and dataset closure.

### CC-12 · Canonical Research projection, settlement and interruption

**P1 · High · B/C · Blocks O5 and S9/S10.** Hasan leads settlement and Baran the live gateway and projection, with Elif for the terms/export UI and Enes for reconciliation. **Primary cases** TC-RES-001, TC-RES-002. **Supporting cases** TC-ERR-002, TC-ERR-003. **Trace** O3–O5, S8–S10/S12, DoD1–4. **Dependencies** CC-02/04, applicable CC-03 eligibility/retry oracles and role controls from CC-07. Coordinate with CC-10 for shared receipt and transport evidence.

- **Run.** Use the canonical 10-credit fixture and the Phase 6.1 R01–R10 mapping. In R01 capture Patient review of the original terms, separate Research approval, exact raw projection with planted marker, final verified release and one eligible settlement. Use genuinely funded refusal/refund, distinct R04 expiry transitions and actual wrong-purpose/scope export controls where the catalogue prescribes gateway execution. Use isolated contract input where only a contract guard applies, for example unfunded funding, missing attestation, untrusted caller and the prescribed repeat-settlement attempts. Retain exact R04a/b timestamps and earlier eligible release, independent R09a/b and separate R10. Exercise TC-RES-002 changed terms/foreign version/field/no-decision controls. Observe pre-send, true post-start and uncertain-settlement recovery separately on one admitted Research lane. **Instrumentation** CC-04 and event/balance before/after snapshots at the specified chain time. [Research cases][research-cases] · [Research HTTP suite][research-http] · [Settlement contract tests][research-contract] · [Phase 6.1 ledger][research-assessment]
- **Reuse and pass.** The manual 10-credit nominal workflow paid once. The 403 duplicate export measures a different guard from settling again. Reuse matching contract/adapter/component observations under CC-01/16. The 50-credit and 150-credit runs retain their own fixtures. Execute missing 10-credit and real gateway variants at their prescribed levels. Return **10** parent results with both subvariants of R04 and R09, allowed raw projection, linked request/grant/release/receipt/event, +10 and one eligible payment, and zero incremental payment for denied, unfunded and repeated attempts. Pass recovery according to the agreed oracle with no duplicate payment.

### CC-13 · Research dashboard synchronization

**P1 · Medium · A/C · Blocks affected Research usability and DoD6 disposition.** Elif leads browser/UI with Baran for gateway response timing, Hasan for chain and Enes for defect review. **Supporting cases** TC-RES-001, TC-ERR-002, TC-UI-002. **Trace** O5, S9/S10, DoD1/6. **Dependencies** admitted CC-12 nominal run. Execute the observation in that run wherever possible.

- **Run.** Capture, on the same nominal settlement, payment panel, request row/export action, ledger, history and both block indicators before/after settlement and refresh against RPC and gateway timestamps. Diagnose the cause of the already-paid and still-exportable states before selecting a fix. If a fix is needed, the module owner handles it in separately authorised implementation scope, then retests the same transition and adjacent duplicate-export/retry behavior. **Instrumentation** timestamped UI/RPC/gateway observations with secrets and private IDs excluded. [Observed discrepancy][dashboard] · [Current Research dashboard][dashboard-source]
- **Reuse and pass.** Retain original block-35 mismatch and observed manual refresh outcome. Chain balances and 403 duplicate denial remain evidence for CC-12. Rerun only the affected nominal UI transition and adjacent regressions after diagnosis/fix. Return a defect record with exact observed state, evidence of the agreed refresh behavior and no misleading export/payment status, fix pin if applicable, and reviewer disposition.

### CC-14 · Representative role and device sessions

**P2 · Medium · F · Required for applicable UI and stakeholder gates.** Elif leads UI walkthroughs and Enes coordinates. Baran/Hasan support faults, transport and setup. **Primary cases** TC-UI-001, TC-UI-002. **Trace** O3–O6, S3–S10/S12 as mapped, DoD1/5/6. **Dependencies** admitted candidate and affected workflow/oracle readiness from CC-05–13. Recruitment can start in parallel.

- **Run.** Use genuine representative Patient tasks on smartphone and laptop and Clinician/Researcher tasks on desktop. Use the stakeholder and demo protocols, including actual meaning of consent, revocation, receipts, protected failures/emptiness, delivery uncertainty and payment where prescribed. Observe the participant performing and explaining the task. Obtain appropriate consent and record real feedback and limitations. **Instrumentation** use the existing technical observers only where needed to substantiate the displayed state. [UI cases][ui-cases] · [Stakeholder procedure][stakeholders] · [Demonstration][demo]
- **Reuse and pass.** Internal Chrome/MetaMask, axe and responsive observations inform task setup. They carry their original boundaries. The participant execution is still required. Return attributable role/device/date/candidate outcomes and sanitised feedback, and retain unmet or blocked tasks if recruitment or a precondition is unavailable.

### CC-15 · Independent second-member Mode C replay

**P2 · Medium · F · Blocks O6/DoD5 and the replay gate.** Enes and Elif coordinate. A named member distinct from the primary operator must perform the replay with module owners on call for diagnosis. **Primary case** TC-REP-002. **Trace** O6, S1–S12, DoD5/6. **Dependencies** CC-01/02, setup instructions, and admitted nominal/refusal/failure workflows.

- **Run.** Have the independent executor start from a clean pinned setup, follow the runbook and record their own time, commands, environment, tool, fixture and deploy pins. Replay synthetic import/readback, consent/query/receipt, correction and funded Research with representative refusals/failures and traced module scope. Keep the relevant Mode A/B checks as required by the runbook. **Instrumentation** reuse existing CC-04 evidence points without requiring the second member to repeat every case variant. [Second-member runbook][replay] · [Reproduction cases][rep-cases]
- **Reuse and pass.** Use portable results, Phase 4 and Phase 5 setup handoffs and pinned evidence to prepare instructions. An independent full integrated run is still missing. Return a separate executor-dated clean replay with expected/actual workflows and refusals, preserved setup deviations, and evidence of implemented scope.

### CC-16 · Human review and final candidate verdicts

**P2 · High · E · Blocks formal story delivery and acceptance.** Enes coordinates and module leads submit evidence. The team names the human reviewer. **Supporting cases** all 29, with TC-REP-001 review completion. **Trace** O1–O6, S1–S12, DoD1–6. **Dependencies** CC-01 and the applicable CC-02–15 evidence. Review packets as they complete.

- **Run.** Review each nominated candidate case and outcome, scope and evidence boundary, accepted rerun/admission decision, failed attempts and linked retests, objective numerators and individual DoD rows. Record the reviewed applicability decision for S5-DoD3's status-only interaction while retaining request/grant provenance. Record owner, reviewer, date, candidate, verdict and disposition of every blocker. Prepare actual Workbench DEL-01–08 values for authorised transfer, including role validations and observed lessons. **Instrumentation** none. [Candidate gates][gates] · [Evidence conventions][counting] · [Workbench field rules][submission-fields]
- **Reuse and pass.** Existing objective/story/DoD records and run artefacts form the review packet. Formal peer review, applicable participant evidence and independent replay must be attributable. A story enters the delivered count only after all applicable approved conditions are evidenced and reviewed. Return signed dispositions, distinct-case `testsRun`/`testsPassed`, scoped objective values, story decisions and consolidated test report.

### CC-17 · Release package and authorised submission

**P2 · Medium · E · Blocks submission.** Enes coordinates the Workbench and supporting materials. Baran verifies repository/tag and publication with the designated log steward. The team supplies administrative appointments and an authorised submitter. **Trace** O1–O6, S1–S12, DoD5/6, reviewed acceptance roster. **Dependencies** CC-16 before release and transfer. Preparation can start now.

- **Run.** Reconcile candidate approval and tag/release SHA, accessible evidence and reproducible setup. Keep actual customer contact and Team Lead/designated submitter fields distinct from participant sessions. Check the original Workbench stage, repository verification, work-log chain/head and attribution, supported grades/form checks and actual LMS destination/deadline. Export matching JSON/Markdown/HTML/lineage in the Workbench ZIP, verify package members against the authorised repository publication, then upload once through the authorised submitter. Supply the final report, presentation and demo/rehearsal evidence per the accepted submission checklist. **Instrumentation** none. [Submission packaging][submission-package] · [Team and log review][submission-team] · [Release readiness][release-checklist]
- **Reuse and pass.** Use the current structured proposal and preparatory templates, with actual candidate values from CC-16. Return tested tag/commit, evidence-linked export, matching repository copies and authorised submission confirmation. Retain unresolved checklist fields if the team cannot establish them. Publication and upload require explicit team authorisation.

### CC-18 · Optional additional coverage

**P3 · Low to Medium · G · Non-blocking.** Ayset/Baran can add extra performance samples outside the prescribed workload. Baran/Hasan can cover optional predecessor retirement if the team elects that path. **Trace** optional extensions adjacent to TC-PERF-001/TC-VER-001, O2/O4, S6/S7/S11, DoD3/5. **Dependencies** core observations first and agreed scope.

- **Run and report.** Use the existing timing or correction harness and isolated settings. **Instrumentation** existing. Compare any extra-machine timing independently and, if retirement is exercised, retain V1 commitment and immutable grant behavior. Return a separately labelled exploratory record. The existing mandatory timing and correction checks retain their approved denominators. [Related open decisions][decisions] · [Performance criterion][performance-case] · [Versioning case][version-case]

## Required decisions

| Owner decision | Evidence needed to decide | Packages held on that decision |
| --- | --- | --- |
| First protected byte and timed transitions | Baran/Elif define the production boundary and real record of emit/observe separate from HTTP headers and complete read. Hasan ties the last check and anchor execution/confirmation blocks to exact T and revoke. | CC-04, CC-08, CC-10, CC-12 affected rows |
| Authorised `NO_MATCH` and rejected/held anchor | Baran/Hasan with Ayset/Elif record the zero-row receipt rule, agreed 403/503 classification and real held/timeout outcome. Retain both prior observations. | CC-09, CC-10 and UI outcomes in CC-14 |
| Stable release identity, retry and interrupted Research | Baran/Hasan with Elif define association/reconciliation before retry after uncertain anchoring, separate pre-send and post-start eligibility, recovery and exactly-once ledger expectation. | CC-10, CC-12, CC-13 affected retries and CC-14 interruption |
| Exact Jena windows versus runtime HTTP | Ayset and Baran with Elif document the production interval decision for QF09/QF10 and agreed correlation across Jena and HTTP. Preserve exact canonical QF04/QF09/QF10 and each actual live interval. | CC-09 affected comparisons and workload review |
| Partial import and delayed wallet completion | Baran and Ayset define valid partial-import identity/reconciliation. Elif and Baran with Hasan define acceptable client/server stale-auth behavior and invalidation. | CC-05 IR-04 and CC-07 IR-05 |
| Nomination, scope disposition and human assignments | Enes records the team's candidate decision, applicable test/review exceptions with rationale only where permitted, named reviewer/independent executor and actual role/device recruitment. | CC-01/02 admission and CC-14–17 formal gates |

[Existing technical decisions and owners][decisions]

## Dependency and execution sequence

1. **Open CC-01 and CC-03 in parallel.** The team nominates the candidate and module leads settle the relevant oracles. Then run CC-02 preflight and prepare CC-04 observation points. Record the healthy/denied control once and reference it in related case packets.
2. **Split work by isolated state.** CC-05 and CC-06 share one corpus. CC-07 supplies role evidence to CC-08, and CC-06 supplies the correction specimen's exact membership boundary observation. Run CC-09 and CC-11's concurrent isolation together. Keep destructive faults and the timed sample on their prescribed isolated snapshots.
3. **Collect audit and Research evidence on shared traces.** CC-10 establishes the Clinical audit, then references successful Clinical/Research attempts from CC-06/08/09/12. CC-12 runs Research projection, nominal settlement and eligible transport/settlement fault variants using the same observation points, and CC-13 rides that nominal Research run when feasible. Reuse marker and retry observations across packages when their preconditions and oracles match.
4. **Close the human and submission gates.** Recruit for CC-14 and designate the CC-15 executor during technical work. Run those sessions on admitted workflows, review completed packets through CC-16 and complete the release/export gate through CC-17.

The critical dependencies are candidate nomination, qualifying persisted-key/isolated setup, real checkout-to-observation correlation and exact time/first-byte oracles. Case verdicts also depend on the respective affected decisions above. The audit policy, environment deviations and dashboard defect receive their own review outcomes. [Execution priorities and entry criteria][plan] · [Integration gates][gates]

## Eight-story route and full acceptance

| Delivery batch | Mandatory closure and shared execution | Owners and review |
| --- | --- | --- |
| **Batch 1 · S2 and S11** | CC-06 uses CC-05's bulk corpus for encrypted storage and runs one V1/V2 specimen for freshness and old-grant refusal. Carry forward hash-verified storage and manual version history. Add actual manifest/key denial, applicable browser privacy and reviewed candidate retests. | Baran and Hasan, with Ayset provenance and Elif record views. Requires CC-02/04 setup/instrumentation and CC-16 review. |
| **Parallel · S1** | CC-05 supplies exact Java RDF/SHACL/version provenance, live N01–N20 with no writes and IR-04 partial-import recovery. Reuse stored corpus counts and Java exact negatives as support. | Ayset and Baran with Elif/Hasan. Requires admitted candidate and IR-04 disposition, then peer review. |
| **Batch 2 · S3 and S5** | CC-07/08 share request, pending/held/refused/subset/expiry state, direct denials, recipient/purpose/scope and session verification. Carry forward manual block-29 grant and reported live five-state UI. | Hasan/Baran on authorization and Elif on C01–C05 and status. Requires exact clock and observation points. Review status-only traceability applicability, actual UI and refusal evidence. |
| **Batch 3 · S8** | CC-10 builds the required all-success exact-byte ledger and real H07, reusing existing Verified history and exact-byte V1/V2 evidence at their scope. Include meaningful Patient history tasks in CC-14. | Elif/Enes for Activity and Baran/Hasan for chain, receipt and first-byte trace. Requires CC-03/04. Review actual proof and its delivery limits. |
| **Batch 4 · S9 and S10** | CC-12 uses one governed terms, refusal/refund, raw projection and settlement run with exact 10-credit ledger and isolated rejection variants. Carry forward the manual payment and duplicate export refusal. CC-13 closes the dashboard issue on the affected path. | Hasan/Baran with Elif/Enes. Requires agreed Research retry/eligibility and observable audit boundary. Review actual Researcher and applicable Patient tasks and defect retest. |
| **Alternative or additional · S4** | Capture C20 during CC-08 with actual prepared-response discard and retained previous receipt, plus the copied-data explanation in CC-14. The manual post-revoke 403 and automated wording support this path. | Hasan/Baran and Elif. Requires real confirmed timing and first-byte observers and all applicable story review conditions. |

**Minimum delivery route.** Eight approved stories of twelve is **66.67%**, meeting the Workbench 60% check. This route prioritises the eight above in that order, with S4 an alternative only if its own evidence closes. Every counted story still needs the required candidate, scoped case verdicts, applicable role/device evidence, independent replay and peer review through CC-14–16. [Phase 6.3 route][dod-route] · [Workbench threshold][threshold]

**Full acceptance route.** Run all primary packages for the **29** approved cases and address O1–O6 and S1–S12 under the original plan. CC-09 supplies S6/S7 exact query evidence, CC-08/10 supply S4 and S12 release/failure boundaries, and CC-11/14/15/16 apply where prescribed across stories. Preserve all unresolved statuses when evidence is incomplete. CC-17 follows the authorised final candidate decision. [Approved acceptance entry and exit][acceptance] · [Formal roster][roster] · [Submission sign-off][submission-signoff]

## Owner handoff

Approved epic/module ownership remains in the proposal and responsibility records. Case execution and supporting work below follow the existing case leads. [Approved assignments][ownership] · [Execution handoff][execution-owners]

| Member | Approved responsibility | Deliver next for this plan |
| --- | --- | --- |
| **Enes Malik Çolak** | Project coordination, acceptance tests and demo package. Deputy on E5 and Research settlement. | Own CC-01 and CC-16 evidence reconciliation and CC-17 package preparation. Support candidate setup verification, record CC-03 decisions and coordinate CC-14/15. Prepare review packs and retain actual reviewer, independent executor and participant records. |
| **Elif Naz Akdora** | E5 Patient dashboard and access history. Deputy for coordination/demo. | Lead CC-13 and CC-14 and the TC-CON-001 and TC-AUD-002 UI slices in CC-08/10. Supply CC-02 dependency evidence and CC-04 browser/first-byte correlation, CC-07 wallet transitions, CC-11 browser markers and CC-12 Research terms/refusal screen evidence. Coordinate CC-15 with Enes. |
| **Bahattin Baran Serin** | E2 encrypted storage and record verification. Deputy on E1 import, E3 consent and E4 queries. | Lead CC-02/04/06/10/11 gateway work and co-lead CC-07. Supply authenticated import/retry measurements to CC-05, actual membership/time/release traces to CC-08, live query/workload to CC-09 and Research projection/retry to CC-12/13. Supply tested SHA and authorised tag check in CC-17. |
| **Hasan Samet Yurtbilir** | E3 consent contracts/access interface and E6 Research settlement. E2 deputy. | Lead CC-08 contract/time and CC-12 settlement. Supply CC-02 ABI/roles, CC-03 decisions, CC-04 anchor observations, CC-06 registry behavior, CC-10 receipt/fault state and CC-13 chain timestamps. |
| **Ayset Mammadova** | E1 import and semantic model, E4 clinical queries. | Lead CC-05 and CC-09 expected source/RDF/SHACL/fixture and exact Jena evidence. Supply fixture pins to CC-01 and scope/projection/cleanup checks to CC-03/04/06/10/11/12. Verify the recorded timing workload with Baran and Enes. |

## Enes action checklist

1. **Immediate and independent.** Execute the read-only commands at the top and copy the full baseline and execution revisions into the candidate record with nomination pending. Compare the six retained artefact hashes with the runtime table and prepare a provisional reuse list of cases/variants with their pins, levels and gaps. Pull the mapped cases from the existing RTM and mark each primary package in this plan.
2. **Immediate and independent.** Start the TC-REP-001 feature/epic and exclusion inventory and prepare the CC-04 run header/ledger fields from the existing evidence conventions. Prepare the approved role/device task sheets, separate second-member run form and reviewer disposition fields. This preparation needs only the workspace and retained records.
3. **Requires coordination.** Give the nomination packet to the module owners and team for the actual pin decision. Collect tool/ABI/dependency/fixture pointers, identify the named human reviewer and a different independent executor, and arrange actual participant sessions. Track customer contact separately. Agree execution slots on disposable environments and the owner for each missing observation.
4. **Requires the module owner.** Observe and record CC-02 clean preflight after admission, operate the evidence ledger and recompute storage, privacy and timing denominators from the resulting artefacts. Baran handles KEK, storage and gateway instrumentation, Hasan chain control, Elif browser behavior and Ayset Java/Jena evidence. Enes can reconcile outputs, timings, manifests, credit deltas and cross-references without changing their code.
5. **Blocked by unresolved decisions.** Keep final-check and first-byte variants, affected `NO_MATCH`/anchor cases, uncertain-identity retry, Research interruption/recovery and exact live window dispositions pending until CC-03 returns the specific oracle and CC-04 can observe it. The scope and evidence review and admissible component work can continue.
6. **Requires attributable sign-off.** Assemble technical, participant and independent replay evidence for CC-16. Record actual candidate verdicts and Workbench values only through the authorised review. CC-17 publication/upload belongs to the team-designated roles after approval.

[Case counting and evidence record][counting] · [Participant and independent replay gates][gates] · [Submission field checklist][submission-fields]

[objectives]: objective-evaluation-record.md#8-phase-61-evidence-assessment--12-december-2026
[research-assessment]: objective-evaluation-record.md#o5--settle-approved-research-sharing-once-per-release-identifier
[stories]: story-delivery-assessment.md#9-phase-62-story-delivery-assessment--12-december-2026
[dod]: story-delivery-assessment.md#10-phase-63--definition-of-done-verification--12-december-2026
[dod-route]: story-delivery-assessment.md#prioritised-route-to-eight-reviewed-stories
[runtime]: runtime-validation-report.md
[inventory]: runtime-validation-report.md#14-evidence-inventory-and-reproduction-references
[suite-commands]: runtime-validation-report.md#selected-suite-command-inventory
[findings]: runtime-validation-report.md#12-defects-limitations-and-open-risks
[dashboard]: runtime-validation-report.md#research-dashboard-synchronization
[plan]: acceptance-execution-plan.md
[roster]: acceptance-execution-plan.md#4-primary-acceptance-execution-roster
[counting]: acceptance-execution-plan.md#7-evidence-collection-and-reporting
[execution-owners]: acceptance-execution-plan.md#8-owner-handoff-and-final-execution-gates
[integration]: integration-readiness-assessment.md#3-integration-findings-register
[ir05]: integration-readiness-assessment.md#ir-05--potential-delayed-authentication-response-during-wallet-changes
[decisions]: integration-readiness-assessment.md#11-open-technical-decisions-and-team-dependencies
[gates]: integration-readiness-assessment.md#7-integration-entry-and-exit-gates
[smoke]: environment-setup-and-smoke-test-report.md
[submission-package]: final-submission-checklist.md#2-mandatory-final-submission-package
[submission-fields]: final-submission-checklist.md#4-delivery-and-evidence-fields
[submission-team]: final-submission-checklist.md#5-individual-and-team-readiness
[submission-signoff]: final-submission-checklist.md#6-final-verification-and-sign-off
[threshold]: final-submission-checklist.md#final-stage-point-checks
[release-checklist]: release-readiness-checklist.md
[rtm]: ../requirements-traceability-matrix.md
[acceptance]: ../acceptance-test-plan.md#13-entry-and-exit-criteria
[stakeholders]: stakeholder-validation-plan.md
[ownership]: ../../README.md#modules-and-features
[proposal]: ../../proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.json
[demo]: ../demo-script.md
[preflight]: ../demo-script.md#operator-preflight
[mode-a]: ../demo-script.md#mode-a--reference-and-fixture-verification
[replay]: ../demo-script.md#second-member-reproduction
[ipfs]: ../backend-ipfs-setup.md
[cases]: ../test-cases.md
[import-cases]: ../test-cases.md#fhir-import-validation-and-mapping
[version-case]: ../test-cases.md#tc-ver-001--create-a-correction-with-a-new-commitment-and-unchanged-original-grant-scope
[consent-cases]: ../test-cases.md#consent-and-access-control
[query-cases]: ../test-cases.md#clinical-queries
[query-isolation]: ../test-cases.md#tc-qry-003--enforce-permitted-projection-and-close-temporary-datasets
[performance-case]: ../test-cases.md#tc-perf-001--measure-o4-nearest-rank-p95-on-the-integrated-release-path
[audit-cases]: ../test-cases.md#audit-and-receipt-verification
[error-cases]: ../test-cases.md#failure-handling-and-recovery
[security-cases]: ../test-cases.md#security-and-privacy
[research-cases]: ../test-cases.md#research-and-settlement
[ui-cases]: ../test-cases.md#usability-and-interfaces
[rep-cases]: ../test-cases.md#reproducibility-and-scope
[query-http]: ../../backend/src/test/java/com/careconsent/gateway/release/QueryReleaseEndpointsTest.java
[live-harness]: ../../backend/src/test/java/com/careconsent/gateway/acceptance/LiveStackSupport.java
[import-tests]: ../../backend/src/test/java/com/careconsent/gateway/semantic/HealthRecordImporterTest.java
[mapper-tests]: ../../backend/src/test/java/com/careconsent/gateway/semantic/FhirRdfMapperTest.java
[storage-test]: ../../backend/src/test/java/com/careconsent/gateway/acceptance/StorageAcceptanceTest.java
[key-test]: ../../backend/src/test/java/com/careconsent/gateway/keys/KeyServiceTest.java
[correction-test]: ../../backend/src/test/java/com/careconsent/gateway/storage/StoragePipelineCorrectionTest.java
[auth-tests]: ../../backend/src/test/java/com/careconsent/gateway/auth/AuthEndpointsTest.java
[guard-tests]: ../../backend/src/test/java/com/careconsent/gateway/access/ConsentDecisionMatrixTest.java
[consent-contract]: ../../contracts/test/ConsentManager.t.sol
[jena-test]: ../../backend/src/test/java/com/careconsent/gateway/semantic/QueryServiceTest.java
[window]: ../../backend/src/main/java/com/careconsent/gateway/semantic/QueryWindow.java
[performance-test]: ../../backend/src/test/java/com/careconsent/gateway/acceptance/PerformanceAcceptanceTest.java
[privacy-test]: ../../backend/src/test/java/com/careconsent/gateway/acceptance/PrivacyAcceptanceTest.java
[research-http]: ../../backend/src/test/java/com/careconsent/gateway/release/ResearchExportEndpointsTest.java
[research-contract]: ../../contracts/test/ResearchSettlement.t.sol
[gateway-runner]: ../../frontend/tests/gateway/run.mjs
[flows]: ../../frontend/tests/gateway/flows.mjs
[receipt-runner]: ../../frontend/tests/gateway/receipts.mjs
[outage-runner]: ../../frontend/tests/gateway/outage.mjs
[dashboard-source]: ../../frontend/src/pages/researcher/Requests.tsx
