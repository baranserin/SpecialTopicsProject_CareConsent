# CareConsent stakeholder session kit

**CC-14 · Coordinator Enes Malik Çolak · UI lead Elif Naz Akdora · Candidate nomination, evidence admission and actual sessions Pending**

The 7 December readiness snapshot is historical. Phase 5 at `fc930c5` adds internal Chrome/MetaMask workflows, browser-shim checks and a reported Research dashboard discrepancy. Use these to prepare tasks. Candidate attribution and observations from representative participants still have to be recorded. `be1d038` is the proposed application baseline. [Original task plan][tasks] · [Nomination gates][gates] · [CC-14][cc14] · [Consolidated report][report]

## Customer contact record

Use a separate row for each prospective customer contact. Keep identifying correspondence in restricted storage. If someone also participates in a session, create a separate anonymised participant record. [Customer protocol][customer]

| Prospective customer role or organisation | Relevant workflow and actual need | Invitation/contact status | Contact method and actual date/time zone | Observations and agreed follow-up | Restricted evidence reference |
| --- | --- | --- | --- | --- | --- |
| Pending | Pending | Pending · lead / invited / reply / contact held | Pending | Pending | Pending |

## Participant briefing and session header

> We are evaluating a student prototype. Taking part is voluntary. You can skip any task or stop at any time. We will use synthetic records and valueless local test credits. Please keep personal health information and credentials out of the session. The session provides no medical advice. May we take notes? Separately, may we take screenshots? You can decline either.

Ask before capturing or quoting feedback. Omit any capture method for which permission is absent. Use an anonymous code and store permissions and raw notes separately from shared evidence. Copy the header when a participant changes device or session mode. [Ethics and privacy][ethics] · [Participant procedure][procedure]

| Session field | Actual entry |
| --- | --- |
| Anonymous participant ID, role and classification (representative / proxy / internal) | Pending |
| Actual date/time zone and moderator | Pending |
| Nominated candidate SHA, frontend/gateway build, contract and isolated environment reference | Pending |
| Device and form factor, OS, browser/version, viewport and zoom | Pending |
| Mode (integrated live / component / preview), admitted tasks and blocked tasks with reasons | Pending |
| Notes permission, screenshot permission, quotation permission and restricted record reference | Pending |

### Moderator setup

- Confirm the nominated build, admitted environment and the affected CC-05–13 workflow and oracle prerequisites. Prepare independent synthetic requests for approval, refusal and revocation. On a delay or missing dependency, record the affected task as blocked and label any discussion or preview separately. [Candidate gates][gates] · [Closure plan][cc14]
- For **TC-UI-001**, run Patient consent and history on a supported smartphone first and then a laptop. Record both devices and distinguish emulation if used in preparation. For **TC-UI-002**, use the Clinician and Researcher workspaces on desktop, with real gateway outcomes and a direct visit to the wrong-role workspace. Record readability, zoom, keyboard operation, focus and recovery guidance at the applicable devices. [Patient case][ui1] · [Desktop case][ui2]
- Before the affected Research task, review CC-13's candidate retest of the settled request, ledger, history and export action. Phase 5 reported Paid on the export panel while the request and history were stale. Capture the state before and after refresh where prescribed, and keep a chain settlement observation separate from a usable screen outcome. For delivery uncertainty, require the admitted real post-start observation before crediting a live result. [Dashboard finding][dashboard] · [Dashboard retest][cc13]

## Participant task sheets

Read only the prompts below. Present synthetic scenario cards and let participants choose their path. Capture their initial interpretation before giving help. Task IDs follow the stakeholder plan. [Role tasks][tasks] · [Personas][personas]

### Patient · smartphone and laptop · TC-UI-001

| Task | Participant prompt |
| --- | --- |
| P1 | Import the supplied synthetic record and find the resulting version. |
| P2 | Find the incoming Treatment request and tell us what its status means to you. |
| P3 | Review the request and explain who would get access, why, which versions and until when. |
| P4 | Approve only the versions needed in the first scenario, then refuse the separate request. Check what happened in each. |
| P5 | Revoke the supplied active grant. Tell us what you see once the action is confirmed. |
| P6 | Find the supplied entry in your history and explain its details and verification state. |
| P7 | What changes for future access and earlier copies after revocation? What does the receipt tell you about this release and who viewed it? |
| P8 | Review the separate Research request. Explain the purpose, versions, fields, fee and expiry as you see them, and what the displayed payment means. |

### Clinician · desktop · TC-UI-002

| Task | Participant prompt |
| --- | --- |
| C1 | Find your request and describe its current state. |
| C2 | Request only the access needed for the supplied synthetic consultation. Explain your selection. |
| C3 | Use the antibiotic-history question for the supplied synthetic patient and interval. Explain what you see. |
| C4 | Open the source details for a returned row. Identify its version and the dates shown. |
| C5 | Try the supplied query scenarios. What happened in each, and what would you do next? |

### Researcher · desktop · TC-UI-002

| Task | Participant prompt |
| --- | --- |
| R1 | Prepare the sample request. Choose the study purpose, versions, fields, expiry and fee needed for the scenario. |
| R2 | Review the existing Treatment grant and this Research request. What can you do now, and whose decision, if any, do you need? |
| R3 | Review the supplied funding, approval and refusal scenarios. What does each state let you do? What happened to the credits? |
| R4 | Inspect the approved export and its payment record. Explain the fields released and any balance change. |
| R5 | What do these credits represent? Could they be exchanged for money? |

## Moderator-only observations

| Task or case slice | Expected observation to check after the participant responds |
| --- | --- |
| P1–P4 | Locates the registered version and reads request status. Identifies recipient, purpose, scoped versions and expiry. Distinguishes pending confirmation, active approval with the final scope, and refusal. |
| P5–P8 | Explains that confirmed revocation blocks future releases and cannot recall earlier downloads. Finds recipient, purpose, versions, time and verification state in history. Distinguishes verified, unverified and delivery unconfirmed as applicable. A verified anchor identifies a release attempt. Viewing and onward sharing remain unknown. Distinguishes an independent Research decision, requested fields, terms and valueless fee. |
| C1–C4 | Distinguishes pending, active, refused, expired and revoked as applicable. Selects a limited Treatment scope and T1, interprets recorded antibiotic use, and locates source version and dates. |
| R1–R5 | Identifies separate Patient Research approval and limited terms. Explains funded escrow, refusal and refund. Reads the approved fields and one eligible settlement with valueless credits. Verify the balance/event separately and check the displayed request and history state. |
| TC-UI-002 · U01–U04 | On desktop, observe success with permitted rows and provenance, authorised empty (QF03), denial with protected fields withheld, and unavailable with recovery guidance as distinct states. Check role-specific fields and the visible boundary for direct wrong-role navigation. |
| TC-UI-002 · U05–U07 | Observe a distinct integrity failure with clinical data withheld, intelligible funded export and single settlement in request history, and delivery unconfirmed after actual post-start interruption. The displayed interruption leaves byte count and successful delivery uncertain. Link each state to the real outcome and retain any discrepancy. |

Copy one row per task and device, and a separate row for each UI variant or retest. Use **Completed independently**, **Completed with assistance**, **Unsuccessful**, **Blocked**, or **Not attempted** once observed. Record the actual help given. Use the documented ownership handoff to route findings. [Task and variant oracles][ui1] · [Desktop variants][ui2] · [Module owners][owners]

| Task / variant and device | Actual observation, completion and help | Participant feedback | Comprehension | Usability issue | Sanitised evidence | Module owner | Reviewer, date and disposition |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Pending | Pending | Pending | Pending | Pending | Pending | Pending | Pending |

## Debrief and DEL-07 transfer

Ask where the participant paused, how they interpreted the outcome, what they would do next, and what one change would help. Record any missing role, device, mode or task. Keep representative findings, proxy feedback and internal technical results separately attributable. [Feedback and transfer guidance][transfer]

| DEL-07 field | Reviewed entry |
| --- | --- |
| `group` (Patients / Clinicians / Researchers) | Pending |
| `date` (actual session date) | Pending |
| `findings` (observed task, finding, candidate, device/mode and limitation) | Pending |
| Anonymised session/evidence reference, authorised transfer and human reviewer | Pending |

Transfer reviewed observations from actual end users using the defined group, actual date and substantive findings of at least five words. Customer contact belongs in its separate Customer record. [Structured proposal][proposal] · [Workbench delivery rules][workbench]

[tasks]: stakeholder-validation-plan.md#5-role-specific-validation-tasks
[customer]: stakeholder-validation-plan.md#2-real-customer-contact-plan
[procedure]: stakeholder-validation-plan.md#4-validation-session-procedure
[transfer]: stakeholder-validation-plan.md#8-workbench-transfer-and-lessons-learned
[personas]: ../user-personas.md
[ethics]: ../ethics-and-privacy.md
[gates]: candidate-nomination-record.md#6-environment-and-review-gates
[cc13]: acceptance-closure-plan.md#cc-13--research-dashboard-synchronization
[cc14]: acceptance-closure-plan.md#cc-14--representative-role-and-device-sessions
[owners]: acceptance-closure-plan.md#owner-handoff
[report]: consolidated-acceptance-report.md
[dashboard]: runtime-validation-report.md#research-dashboard-synchronization
[ui1]: ../test-cases.md#tc-ui-001--walk-through-patient-consent-and-history-on-smartphone-and-laptop
[ui2]: ../test-cases.md#tc-ui-002--distinguish-integrated-clinician-and-researcher-outcomes-on-desktop
[proposal]: ../../proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.json
[workbench]: final-submission-checklist.md#4-delivery-and-evidence-fields
