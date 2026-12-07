# CareConsent final submission checklist

**Readiness snapshot — 7 December 2026, Europe/Istanbul.** Use this checklist to prepare and sign off the final package. The starting branch is `docs/final-delivery-preparation` at `a9137f424d26a8e1246b0b3513a31272ee167c5e`. The reviewed application baseline and latest committed proposal/work-log snapshot are at `5d81803bc5ccd4290c48c882d51fe1011e0c21f9`. Both GitHub refs matched the local pins at inspection. The saved submission stage is **Proposal**. The final candidate revision and the final-package commit are still to be recorded. [Structured proposal][proposal] · [Integration assessment][readiness]

## 1. Course rubric provenance

The original `proposal_tool_v4_11_0.html` and `homework_brief_SEN0401_proposal_v1_0_0.md` were available locally and inspected. The original Workbench's embedded rubric and taxonomy match those in the repository's v4.11.0 export, and the HTML's embedded proposal matches the JSON. The homework brief documents the proposal-stage assignment, the Workbench ZIP and repository workflow, and what carries forward to Final. The **Final submission** stage in the original Workbench supplies the final parameters. Live LMS instructions, the upload deadline and examiner-specific overrides remain unverified. [Repository Workbench export][workbench] · [Structured proposal][proposal]

### Final-stage grade distribution and component weights

The verified Workbench defaults are **50% project, 20% team, and 30% individual contribution** within the final-stage member grade. **Final submission contributes 80% of the course project grade**. The original Workbench permits examiner overrides to the stage shares, criterion awards and individual scores. Use Review and export → Grades to inspect form checks. Human review must establish that the underlying work and evidence satisfy the criteria.

| Configured final component | Weight | Grading level in the Workbench |
| --- | ---: | --- |
| Setup | 10% | Team |
| Mission | 10% | Project |
| Scope | 10% | Project |
| Goal | 10% | Project |
| Objective | 10% | Project |
| Backlog | 15% | Project |
| Course-specific | 5% | Project |
| Plan and references | 5% | Project |
| Delivery and evidence | 25% | Project |

The configured weights shown total 100. In the Workbench's member-grade calculation, `levelGrade` computes a separate grade per level and normalises within that level. Setup has weight 10 and feeds the team grade. The project-level weights sum to 90 before normalisation. These are rubric parameters, and no project, team or individual grade is assigned in this checklist. [Workbench grading implementation][workbench]

### Final-stage point checks

| Delivery and evidence | Points | What earns the evidence |
| --- | ---: | --- |
| Every story has status and evidence | 3 | Cover S1–S12 with truthful status and attributable evidence or a documented blocker. The automatic check permits `not` with no evidence where the genuine outcome is undelivered. |
| At least 60% of stories delivered | 3 | At least **eight** genuinely delivered stories out of 12. Seven is 58.33% and eight is 66.67%. Only `delivered` enters the numerator. |
| Every objective has achieved value and measurement evidence | 3 | Supply the actual measured result for each O1–O6 using its original method. The form check tests for non-empty values and evidence references. |
| Test results and report link | 2 | The form checks a positive number run, passed between zero and run, and an HTTP(S) report URL. The report must support both counts. |
| Tagged release | 2 | The form recognises GitHub `/releases/tag/…` or `/tree/…` URLs. Verify the link is a real tag and points to the delivered candidate. |
| End-user validation and lessons learned | 2 | The form checks for a selected end-user group and findings of at least five words in a row, plus at least 80 words of lessons. Actual validation requires real participants, dates and observed findings. |
| **Total** | **15** | |

| Individual contribution | Points | Final-stage rule |
| --- | ---: | --- |
| Logged share | 3 | Actual share of logged hours is at least 50% of the member's planned share. |
| Work entries | 2 | At least six countable work entries. |
| Module ownership and development role | 2 | The member owns a module or feature and has a valid development role. |
| Engineering task types | 2 | At least two distinct processes in countable work entries. |
| Evidence links | 2 | At least 50% of the member's countable work entries contain a non-empty evidence reference. |
| Delivered stories in owned modules | 3 | The automatic check looks for at least one `delivered` story in an epic of a module the member owns. Verify actual delivery and attribution during review. |
| **Total** | **14** | |

**Current submission gaps.** The customer table and Team Lead designation are empty. Delivery and evidence fields are unset. Integrated acceptance, qualifying story delivery, end-user validation, human review, second-member reproduction, the final test report, tagged candidate and submission package remain pending. The Workbench's form checks cannot establish any of these outcomes on their own. [Final report delivery assessment](final-project-report-draft.md#19-story-delivery-assessment) · [Integration assessment][readiness]

## 2. Mandatory final submission package

### Workbench package and upload

- [ ] **PKG-01 · Enes. Confirm the course and term.** The Workbench and exports show **SEN0401 Special Topics: Blockchain**, **2026–2027 Fall**. Confirm the current assignment instructions in the course channel before submitting.
- [ ] **PKG-02 · Enes and work-log steward. Continue the existing proposal.** Open the current structured export in Workbench v4.11.0. Confirm the team, modules and chained entries match the latest authorised snapshot. Update the existing document with actual delivery and evidence. Preserve the original objective baselines, measurement methods and targets.
- [ ] **PKG-03 · Designated submitter. Set the stage for the final export.** Use Course and team → Course → **Final submission** after preparing the final evidence. Check the recorded `stage` is `final` in the actual submission export. The grader uses the stage saved in the file.
- [ ] **PKG-04 · Enes and module owners. Complete Delivery and evidence.** Review all eight fields in Section 4 against actual results and the final candidate before exporting.
- [ ] **PKG-05 · Baran and designated submitter. Recheck the repository from the Workbench.** Use the GitHub repository check and confirm it reports the correct owner/name. The current export holds a successful check dated 17 October 2026. A separate Git ref read on 7 December matched the reviewed main and checklist branch, and the final Workbench check should accompany the final export. [Repository][repo] · [Saved check][proposal]
- [ ] **PKG-06 · Designated submitter and reviewing teammate. Inspect Review and export → Grades.** Check the Final stage and rubric criteria, then inspect each evidence link and rule meaning. Resolve form gaps where actual evidence exists, and record genuinely unmet criteria for the team and examiner.
- [ ] **PKG-07 · Designated submitter. Export File → Save → ZIP of every format.** Preserve the Workbench-generated filename and ZIP intact. With the current title, the stem is `CareConsent_Patient-Controlled_Health_Data_and_Aud` and the archive is `CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.zip`. If the approved title changes, use the filename generated at final export.
- [ ] **PKG-08 · Enes and designated submitter. Check all four archive members.** Confirm the same export contains `<stem>_proposal.json`, `<stem>_proposal.html`, `<stem>_proposal.md` and `<stem>_lineage_draft.ttl`. Open the JSON and HTML to check stage, title and work-log head. Inspect Markdown and lineage for the expected candidate and evidence.
- [ ] **PKG-09 · Baran and work-log steward. Publish matching files under `proposal/`.** Compare the four repository files to the corresponding archive members from the same export. The Workbench Post to GitHub helper writes JSON, Markdown and lineage using generic names and omits HTML. Use the team's authorised publication workflow to include the matching HTML and keep the agreed filenames. Record the public commit that carries the final export. [Team workflow](../../README.md#team-workflow)
- [ ] **PKG-10 · Work-log steward and Baran. Pin the final work-log head.** Re-run Workbench integrity, compare the exported JSON head with the relevant GitHub commit message and confirm that commit contains the matching log. Record the full head and commit SHA. Use the actual final head if further legitimate entries are added.
- [ ] **PKG-11 · Team. Designate one submitter.** Record the member authorised to hand in the one ZIP for the team. Enes coordinates the review. The appointment remains pending.
- [ ] **PKG-12 · Designated submitter. Upload the unchanged ZIP and verify submission.** Use the actual course assignment destination. Confirm the uploaded filename and acceptance/receipt in the submission interface. Retain the timestamp and confirmation or submission reference for the team.

### Supporting materials

The final project report, presentation, and demo package support review and demonstration. The verified course files establish the Workbench package. A separate Word or PowerPoint upload requirement has not been verified. Supporting deliverables are tracked in Section 6.

## 3. Existing proposal quality checks

The saved proposal contains five members, seven modules/features with owners and deputies, 14 named process leads, five scope areas, seven deliverables, six goals and objectives, six epics, 12 stories and 12 linked proposal test rows. The detailed acceptance catalogue has 29 cases. The Workbench check of the current data under the final rubric found **customer identity/contact, Team Lead and Delivery and evidence** form gaps. The remaining fields still need a substantive update against the final candidate. [Proposal Markdown][proposal-md] · [Requirements][requirements] · [Acceptance cases][cases]

- [ ] **QUAL-01 · Enes, with the team. Identify and actually reach a real customer.** Capture the organisation, unit or person, its relationship to CareConsent, what it receives, the contact person or role, and how and when contact occurred. Keep attributable, sanitised notes. The current `customers` array is empty. The form asks for at least three words each in contact and reached fields. A project persona or hypothetical partner cannot establish this contact.
- [ ] **QUAL-02 · Team. Name the Team Lead and record actual administrative appointments.** Confirm the agreement with the team, then record the named **Team Lead** in the Workbench administrative roles. All five administrative-role arrays are empty in the saved file. Process leads and a designated uploader are separate responsibilities.
- [ ] **QUAL-03 · Each member and Enes. Verify team details and development roles.** Review the five members' name, student number and email in the Workbench and confirm valid development roles and any actual administrative appointments. The five-member team is within the allowed 1–10 and advised 5–10 ranges. Use the course-facing form for member details.
- [ ] **QUAL-04 · Module leads and Enes. Verify ownership and planned shares.** Match all seven owner/deputy pairs and epics to the proposal, confirm one or more owned modules for each member, and check the five planned shares total 100% at 20% each. [Module roster](../../README.md#modules-and-features)
- [ ] **QUAL-05 · All process leads. Verify process assignments and coverage.** Confirm all planned assignments against delivery. The five core Workbench checks cover stakeholder needs, system requirements, architecture, implementation and verification. The current proposal assigns all five and has 14 named process leads. [Process leads](../../README.md#process-leads)
- [ ] **QUAL-06 · Enes and Elif. Refresh Mission from actual scope and contacts.** Keep concrete Patient, Clinician and Researcher groups with roles, tasks and frequency. Review the title, mission origin, outcome, quantified problem and mission statement. Attribute external estimates and mark unmeasured local claims. [Personas](../user-personas.md)
- [ ] **QUAL-07 · Ayset and Baran. Reconcile Scope with the candidate.** Check A1–A5, typed deliverables and layers, defined entities, exclusions with reasons and project kind. Verify the semantic technology choices and rationale across stack layers, including RDF/OWL, SHACL, SPARQL, Jena and PROV-O where applicable. Keep synthetic data, private/local deployment and valueless credits explicit. [Backend architecture](../backend-architecture.md) · [Requirements][requirements]
- [ ] **QUAL-08 · Enes with module leads. Reconcile Goals and Objectives.** Check mission-, scope- and containment-facing goals, coverage of each area and nominal/rejection scenarios in the specification. Ensure each goal has a measured objective and current activity and sequence models. Preserve all six proposal baselines, measurement methods, directions and targets. [RTM][rtm]
- [ ] **QUAL-09 · Elif and module leads. Reconcile the Backlog and design models.** Review all six epics, 12 story IDs, actor and Given/When/Then criteria, category, design concern and priority, the class and concern models, linked test cases and the six Definition of Done checks. Keep Workbench's 12 story test mappings aligned with the separate 29-case catalogue. [Use cases](../use-cases.md) · [Acceptance cases][cases]
- [ ] **QUAL-10 · Hasan and Baran. Update the course-specific blockchain justification.** Describe the actual local chain, contract mechanisms, consent and receipt evidence, encrypted off-chain data and trust boundaries. Explain the operational trade-off with a signed central audit database. The SEN0401 course profile excludes the advisor criterion. [Blockchain justification](../blockchain-justification.md)
- [ ] **QUAL-11 · Enes and all leads. Review Plan and references.** Keep milestone dates inside the term, record actual status and remaining risks, and verify sources. The course form requires at least four dated milestones, three risks with impact/likelihood/mitigation, and five references. The current export contains seven milestones, nine risks and ten references. [Related work](../related-work.md) · [Proposal Markdown][proposal-md]

## 4. Delivery and evidence fields

Use the actual final-candidate outcomes. **Missing evidence** means a case or measurement remains unverified, even when component evidence exists. **Measured failure** means the candidate ran and missed an expected result. **Partial delivery** means attributable capability exists while the story's acceptance conditions remain incomplete. Keep both the original failure and any attributable retest. The report's provisional assessment is ten partial and two not delivered (S6 and S7). The saved Workbench currently has zero delivery rows. [Story assessment](final-project-report-draft.md#19-story-delivery-assessment) · [Acceptance evidence rules](../acceptance-test-plan.md#14-test-execution-status-and-evidence-management)

- [ ] **DEL-01 · Enes and story owners — `storyDelivery` (`story`, `status`, `evidence`, `note`).** Record S1–S12 using exactly `delivered`, `partial` or `not`. Link a candidate-specific commit, acceptance run or demonstration and use `note` for unmet criteria and blockers. Only mark `delivered` when the story meets its agreed conditions with evidence. Confirm the true delivered count against eight of 12 before submission. Link supporting or blocker evidence for undelivered stories when it exists.
- [ ] **DEL-02 · Enes and objective owners — `objectiveResults` (`objective`, `achieved`, `evidence`).** Enter O1–O6 actual measured values with the attributable evidence link. Retain the approved method, baseline and target. Where qualifying execution is absent, identify the gap instead of entering a fabricated zero, reference count or pass. All six objectives remain open at this snapshot. [Original measurements and current results](final-project-report-draft.md#20-objective-results-and-evaluation-framework)
- [ ] **DEL-03 · Enes — `testsRun`.** Enter the actual number of in-scope cases executed for the documented final candidate. Reconcile case IDs with the consolidated report. Report blocked and unexecuted cases separately and identify how reruns are counted.
- [ ] **DEL-04 · Enes — `testsPassed`.** Count only executed cases that met their expected results with evidence. Confirm an integer between zero and `testsRun` and reconcile with the same roster. Keep independent reference, team-reported component and integrated evidence in their own scopes.
- [ ] **DEL-05 · Enes and reviewing teammate — `testReport`.** Link the accessible consolidated report for the exact candidate. Include per-case status and evidence, objective measurements, revisions and environment, role/device evidence, retests and known limitations.
- [ ] **DEL-06 · Baran and Enes — `release`.** After authorised candidate selection, record the actual GitHub release/tag linking to the tested commit. Confirm downloads, setup and reproduction instructions resolve. The field and tagged candidate remain pending.
- [ ] **DEL-07 · Enes and Elif — `validations` (`group`, `date`, `findings`).** Record real end users in a defined group, the walkthrough date, task, candidate/device context and observed findings. Each substantive row should meet the five-word form check and have a usable evidence trail. If participation cannot be secured, record the limitation in the accompanying evidence and leave that criterion unmet. Customer contact establishes a separate requirement.
- [ ] **DEL-08 · Enes with module owners — `lessons`.** Write at least 80 words grounded in the candidate runs, defects, work that succeeded and what the team would do differently. Use real stakeholder findings when available and identify technical lessons from actual engineering observations.

## 5. Individual and team readiness

### Mechanical work-log snapshot

**7 December 2026.** Recomputed from 45 countable work entries, no correction entries and **56.75 total hours**. The Workbench treats an absent `kind` as `work` and filters to that kind for each member's hours, counts, distinct processes and evidence percentage. Genuine `correction` entries remain in the SHA-256 chain and are excluded from these contribution tallies. Logged share is member hours divided by team work hours. The ratio is logged share divided by planned share. Checks use unrounded values. [Structured work log][proposal] · [Workbench contribution rules][workbench]

**Known limitation.** Work-log entry #25 is encoded as `kind: work` with 0.25 hours. Its description explicitly identifies it as an evidence-reference correction and states that it claims no additional project work hours. The Workbench therefore includes it in Enes's 15.50 hours and 11 entries and in the team's 56.75 hours. Excluding that correction, Enes's substantive working-time total is 15.25 hours. The table and calculations below retain the Workbench figures. Preserve the historical entry and its hash chain. Any future correction must follow the agreed Workbench correction procedure and team review.

| Member | Planned | Logged h | Logged share | Actual/planned | Entries | Process types | Evidence refs | Primary ownership and development role | Delivered-story criterion |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- |
| Bahattin Baran Serin | 20% | 9.25 | 16.30% | 81.50% | 8 | 3 | 8/8 (100%) | E2 encrypted storage and record verification. Back-end developer, data engineer, architect, release and operations. | Pending · E2 S2/S11 |
| Elif Naz Akdora | 20% | 16.25 | 28.63% | 143.17% | 11 | 4 | 11/11 (100%) | E5 patient dashboard and access history. Front-end developer, interaction and game designer (Workbench label). | Pending · E5 S8/S12 |
| Ayset Mammadova | 20% | 6.00 | 10.57% | 52.86% | 8 | 2 | 8/8 (100%) | E1 health record import and semantic model, E4 clinical query workspace. Knowledge engineer, data engineer, back-end developer. | Pending · E1 S1 or E4 S6/S7 |
| Enes Malik Çolak | 20% | 15.50 | 27.31% | 136.56% | 11 | 4 | 11/11 (100%) | E6 project coordination, acceptance tests and demo package. Requirements analyst, technical writer, test engineer. | Pending · E6 S9/S10, with actual coordination contribution evidenced |
| Hasan Samet Yurtbilir | 20% | 9.75 | 17.18% | 85.90% | 7 | 3 | 7/7 (100%) | E3 consent contracts and access gateway, E6 research sharing and test-credit settlement. Smart-contract developer, test engineer. | Pending · E3 S3/S4/S5 or E6 S9/S10 |

All five currently meet the mechanical work/share, entry, process, primary ownership with development role, and evidence-presence thresholds. No member satisfies the recorded delivered-story check in the saved proposal. The tool matches primary-owned epics and `delivered` story rows. A shared epic can match multiple owners mechanically, so retain attribution to actual work. Ayset's logged-share ratio is the closest to the threshold and can change when the denominator changes. Recalculate every share after adding only genuine entries. Commit count is not an independent rubric criterion. Meaningful commits can substantiate work, and the delivery and verification evidence must still meet their own criteria.

### Integrity and team checks

The original Workbench verifier recomputed **45 fingerprints and reported zero anomalies** for the current snapshot. It checks sequence, predecessor and entry hash, chronological order, future timestamps (five-minute tolerance), term boundaries, entry hours greater than zero and at most 12, more than 12 work hours per member on a UTC day, five work entries in under ten minutes, and three or more identical trimmed, case-folded work descriptions. The entry form also asks for a process, a description of at least eight words and a target entry for corrections. Use the documented 0.25–12 hour range. [Team work-log instructions](../../README.md#work-log) · [Workbench verifier][workbench]

All 45 evidence fields are non-empty. The pointer audit resolved 31 commit URLs and four plain commit SHAs in local Git, and four GitHub tree references through local refs. GitHub returned the four distinct PRs cited in five entries and the cited Issue #8 comment. Pointer resolution verifies the reference exists within the checked scope. Attribution, substantive relevance and claimed test outcomes still require human review. Resolve the four plain SHAs to usable commit permalinks in the evidence index while preserving the original log.

- [ ] **LOG-01 · Each member and work-log steward. Review the real work entries.** Confirm the member, engineering process, hours, specific description and accessible evidence. Record new genuine work through the Workbench, as it occurs. Use an actual correction entry referencing the original where needed. Preserve existing entries and review any anomalies by explanation and evidence.
- [ ] **LOG-02 · Steward and Enes. Recheck integrity and per-member totals at export.** Run the Workbench verifier on the final whole-term log and review timestamp, burst, repeated-description, hours and chain outputs. Confirm every member still meets the final six-entry, 50% relative-share, two-process and 50% evidence thresholds. Keep evidence quality and individual delivery review separate from form counts.
- [ ] **LOG-03 · Steward and Baran. Compare the exported head with GitHub.** The current full head is `094ac9d37c971639147536b11cae57ba45ec2f5f1856602d27c27abd47561ce2`. [Commit `5d81803`][log-commit] pins its first 16 characters and contains the identical 45-entry log. The live main ref matched that commit at inspection. Repeat the head-to-commit comparison after final publication.
- [ ] **LOG-04 · Team and reviewing teammate. Sign off team evidence.** Review the Setup criteria for ownership, core process coverage, valid roles, logged members, log integrity, repository link and confirmation, work shares, Team Lead, roster completeness and size. Record actual delivered-story evidence for each owner and bring unsettled attribution to the human review.

## 6. Final verification and sign-off

Use the [integration-readiness assessment][readiness] to decide which run can start. Record the executor, date/time zone, candidate and fixture pins, environment, exact command or procedure, expected and actual result, exit code when applicable and evidence location. Keep sensitive payloads and credentials out of shared artifacts. The acceptance and readiness documents retain their own statuses.

- [ ] **VER-01 · Baran, Hasan and Elif. Pin the candidate and dependency inventory.** Record exact source SHAs, versions and setup for browser, Node/Vite, JDK/Maven, Jena, Kubo, Foundry/Anvil, contracts/ABIs, configuration and synthetic fixtures. Verify isolated setup, deployed bytecode, wallet roles, dependency health and the release trace controls before Mode C. [Preflight and demo][demo]
- [ ] **VER-02 · Baran and Elif. Execute authentication cases.** Retain actual evidence for **TC-AUTH-001, TC-AUTH-002**, including wallet/session changes, role limits, invalid challenges and logout behaviour.
- [ ] **VER-03 · Ayset and Baran. Execute import and record/storage cases.** Record **TC-IMP-001, TC-IMP-002, TC-IMP-003, TC-STO-001, TC-STO-002, TC-STO-003, TC-VER-001**. Cover supported and malformed imports, round trips, registry ownership and digest checks, injected faults, pending registration and correction scope.
- [ ] **VER-04 · Hasan, Baran and Elif. Execute consent and enforcement cases.** Record **TC-CON-001, TC-CON-002, TC-CON-003** with claim-to-result correlations, exact expiry, revocation, replay and post-preparation denial.
- [ ] **VER-05 · Ayset, Baran, Hasan and Elif. Execute query, receipt and timing cases.** Record **TC-QRY-001, TC-QRY-002, TC-QRY-003, TC-AUD-001, TC-AUD-002, TC-PERF-001** with actual Jena rows, field and patient isolation, event matches, transmission controls and the 100-request latency workload.
- [ ] **VER-06 · Hasan, Baran and Enes. Execute Research and recovery cases.** Record **TC-RES-001, TC-RES-002, TC-ERR-001, TC-ERR-002, TC-ERR-003** with projected fields, consent, release and balance evidence. Include denied, expired and unfunded cases, uncertain delivery and replay/settlement recovery under the agreed oracles.
- [ ] **VER-07 · Baran, Ayset, Hasan and Elif. Execute security and interface cases.** Record **TC-SEC-001, TC-SEC-002, TC-UI-001, TC-UI-002**. Inspect marker data at chain, storage, logs, key-service and response boundaries, then record real interface states across applicable roles and device sizes.
- [ ] **VER-08 · Enes, Elif and a named second member. Execute reproducibility cases.** Record **TC-REP-001, TC-REP-002**. Inspect every merged feature against approved scope and conduct a fresh, independent replay of the integrated synthetic demonstration. Retain exact revisions, outcomes and unexecuted steps. Mode A alone does not close the second case. [Second-member procedure](../demo-script.md#second-member-reproduction)
- [ ] **VER-09 · Enes and objective owners. Reconcile all 29 cases and O1–O6.** Use the original targets, actual values and traces. Keep nominal, rejection, fault, failed, blocked and unexecuted case outcomes visible. Do not close an objective until all its qualifying conditions are evidenced. [Acceptance targets][acceptance] · [RTM][rtm]
- [ ] **VER-10 · Baran, Ayset, Hasan and Enes. Verify synthetic-data and privacy boundaries.** Inspect fixtures, environment, transaction evidence, logs and exports for the agreed scope and absence of forbidden disclosures. Record trust assumptions and limitations. [Ethics and privacy](../ethics-and-privacy.md)
- [ ] **VER-11 · Module owners and human reviewers. Apply the Definition of Done and record review.** Capture the named reviewer, candidate, outcome, outstanding defects and retest links. Verify usability and evidence traceability for each story. An automatic form check cannot supply this review. [Acceptance entry and exit](../acceptance-test-plan.md#13-entry-and-exit-criteria)
- [ ] **VER-12 · Enes and Elif. Complete end-user validation where participants can be secured.** Walk through real candidate tasks for the applicable Patient, Clinician and Researcher groups. Retain consented/sanitised roles, dates, observations and limitations. Transfer actual evidence into DEL-07 and DEL-08. [Validation protocol](../acceptance-test-plan.md#12-usability-and-stakeholder-validation)
- [ ] **VER-13 · Enes and module owners. Finish the consolidated test report.** Reconcile all case and reference/component results with candidate scope, retests and unresolved discrepancies, then confirm the published URL and counts used in the Workbench.
- [ ] **VER-14 · Baran and a second operator. Check release and reproduction instructions.** Verify the approved tag points to the tested commit. From a clean environment follow the documentation to the same fixture and dependency configuration, and make sure setup, demo and evidence links open. [Live setup](../../frontend/docs/live-mode-setup.md) · [Demo][demo]
- [ ] **VER-15 · Enes and module leads. Finalise the project report.** Update the draft with attributable candidate outcomes, final limitations and references as part of final preparation. [Report draft][report]
- [ ] **VER-16 · Enes and Elif. Finalise the presentation.** Use the same evidence and state which demo steps were actually reproduced. Verify shared slide and capture formats against actual course instructions if applicable.
- [ ] **VER-17 · Enes, Elif and demo operators. Rehearse the demonstration.** Time the approved sequence, verify component and live labels, and record who presents each role, expected outputs and what to show if a dependency blocks a step. [Demo][demo]

## 7. Owner-specific completion and submission sequence

The dates below are the approved **planned milestones**, independently of any upload deadline. Keep setup, source checks and document preparation moving while integrated execution depends on shared components. [Proposal plan](../../proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.md#plan-and-risks) · [Owner handoff](integration-readiness-assessment.md#8-owner-specific-next-actions)

| Owner | Independent preparation | Team-dependent completion and evidence |
| --- | --- | --- |
| **Bahattin Baran Serin** | Prepare the gateway/storage baseline, repository and log provenance checks, and reproducible setup. | Pin and integrate the real candidate, verify receipt/release and storage faults, support the release tag and repository copy of the matching exports once authorised. |
| **Elif Naz Akdora** | Prepare the role-workflow, register/retry and browser checks, and the patient dashboard demonstration. | Wire live scope, request and receipt flows with Baran. Conduct usability and demo checks with Enes and support the clean replay. |
| **Ayset Mammadova** | Prepare the pinned corpus and mapping/query oracles. | Perform gateway import, Jena query/projection and isolation runs with Baran, then support O4 timing and evidence reconciliation. |
| **Hasan Samet Yurtbilir** | Prepare deployed ABI and caller/expiry/settlement controls and record the contract component results. | Work with Baran on exact release/attestation behaviour and run funded Research and duplicate controls. Own the planned 11 December research/integration milestone. |
| **Enes Malik Çolak** | Coordinate actual customer contact and appointment decisions, maintain acceptance and evidence records, prepare the report, presentation and rehearsal. | Coordinate the 18 December acceptance and stakeholder plan, then review integrated results, second-member reproduction and the 22 December package. Coordinate one designated uploader. |

- [ ] **SEQ-01 · Team, before integrated execution.** Resolve the customer and Team Lead gaps, confirm test, evidence and log owners, and prepare the Workbench field checklist from the existing proposal.
- [ ] **SEQ-02 · Hasan and module leads, planned 11 December.** Check whether the separate Research approval, settlement and integrated demo path meet entry conditions. Run the admitted workflows and record blockers for the remainder.
- [ ] **SEQ-03 · Enes and module leads, planned 18 December.** Review the actual acceptance and isolation/failure/latency evidence, conduct stakeholder walkthroughs if participants are secured, and review traceability, open defects and peer/reproduction results.
- [ ] **SEQ-04 · Enes, Baran and reviewing teammate, for the planned 22 December submission.** Freeze the evidenced release candidate, reconcile final objective/story values and test counts, verify repository/tag, log head, term, Final stage and Review and export → Grades. Reopen the archive to confirm its four matching formats and repository commit. Check the actual assignment destination and deadline.
- [ ] **SEQ-05 · Designated submitter, after team sign-off.** Upload the single unchanged ZIP and communicate actual confirmation to the team. Keep the tag, evidence report, matching repository snapshot and submission receipt together for review.

[proposal]: ../../proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.json
[proposal-md]: ../../proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.md
[workbench]: ../../proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.html
[repo]: https://github.com/baranserin/SpecialTopicsProject_CareConsent
[log-commit]: https://github.com/baranserin/SpecialTopicsProject_CareConsent/commit/5d81803bc5ccd4290c48c882d51fe1011e0c21f9
[readiness]: integration-readiness-assessment.md
[report]: final-project-report-draft.md
[requirements]: ../requirements.md
[rtm]: ../requirements-traceability-matrix.md
[cases]: ../test-cases.md
[demo]: ../demo-script.md
[acceptance]: ../acceptance-test-plan.md#7-acceptance-targets-o1o6
