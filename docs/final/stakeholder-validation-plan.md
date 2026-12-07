# CareConsent stakeholder validation plan

## 1. Purpose and current status

**Planning snapshot — 7 December 2026.** Documentation base `665bc798666139ea30ad47eecf1229ed0f7b7f9f`, reviewed application main `5d81803bc5ccd4290c48c882d51fe1011e0c21f9`, and separately reviewed, unmerged gateway `6a729498b3a2cc2a892d5f342f31c0c62278941c`. The saved proposal contains no customer or contact record, and its end-user validation and lessons fields are unset. Recruitment and sessions remain **Pending**. [Structured proposal][proposal] · [Implementation readiness][readiness]

| Activity | Evidence it can provide |
| --- | --- |
| Real customer identification and contact | Actual contact with an individual or organisation that would use, commission or own the system. Records the need, expected benefit and follow-up. |
| End-user validation | Observations of representative users attempting actual tasks on an identified candidate. Captures comprehension, task friction and improvement opportunities. |
| Persona-based design review | Inspection against the hypothetical UP-01, UP-02 and UP-03 user needs. Internal and proxy walkthroughs are labelled with their actual participant type. |
| Technical acceptance testing | Observed application, gateway and contract results against prescribed cases, fixtures and targets. O1–O6 remain open. |
| Human peer review | A named reviewer assesses code, documents or case evidence and records a disposition. Stakeholder and peer-review records have distinct purposes. |

Keep customer contact and end-user validation as separate records even if a person contributes to both. A proxy, internal walkthrough, narrated demo or completed form does not establish external validation. [Personas][personas] · [Acceptance and stakeholder validation][validation] · [Objective record][objectives] · [Delivery review][stories] · [Final report validation context](final-project-report-draft.md#23-end-user-validation-plan-and-lessons-learned)

## 2. Real customer contact plan

1. Identify a genuine prospective customer whose work or responsibilities match the scope. Possible categories are an adult patient or patient representative who needs to manage sharing, a care unit or practice contact responsible for record-sharing workflows, or a research group representative responsible for access requests. A representative describing a need on behalf of a unit need not take part in a task session.
2. Use a legitimate team or course contact route and the organisation's appropriate channel where applicable. Ask who would use or own the proposed workflow, what problem they encounter, and which decisions or outcomes matter. Ask for general workflow information and keep medical histories, operational records and credentials out of the discussion.
3. Record actual contact only after it occurs. Distinguish a prospective lead, invitation sent, reply received and contact held. Capture a sanitised observation and any agreed follow-up. If contact cannot be established, retain the limitation and leave the Workbench Customer entry pending. [Customer checklist](final-submission-checklist.md#3-existing-proposal-quality-checks)

**Outreach template — for a future authorised invitation.**

> Subject — Short feedback session on a student health-data sharing prototype
>
> Hello [name or role], I am part of the CareConsent student project for SEN0401. We are exploring how a person could review and control the sharing of synthetic health records. Would you be willing to discuss how this kind of workflow fits your needs, or point us to the appropriate representative? If useful, we can also arrange a short voluntary prototype walkthrough using sample data. We will use synthetic records and local test credits throughout. Please keep personal health information out of your reply. Thank you, [team contact].

| Customer contact field | Fill after actual contact |
| --- | --- |
| Organisation, unit or individual · relevant role | Pending |
| Relationship to CareConsent · actual need or problem · expected project benefit | Pending |
| Contact person or role · method · actual contact date and time zone | Pending |
| Observations · agreed follow-up · sanitised evidence reference | Pending |

Keep identifying contact details and correspondence restricted. Use a role or organisation reference in shared evidence where sufficient for verification.

## 3. Participant recruitment and ethical boundaries

Invite a small, feasible group for formative usability feedback across the approved roles. Aim for role coverage where practical and record any missing group. No minimum sample size is set by this plan. Identify the participant type in every session and keep findings tied to the tasks actually performed. [Approved groups][proposal] · [Personas][personas]

| End-user group | Representative recruitment | Proxy boundary |
| --- | --- | --- |
| Patient · UP-01 | Adult whose experience is relevant to managing or sharing personal records. Keep recruitment questions about workflow and avoid eliciting diagnoses. Plan a smartphone-sized or laptop session. | A person role-playing the synthetic patient can comment on wording and navigation. Label the feedback as proxy evidence. |
| Clinician · UP-02 | Clinician familiar with requesting or reviewing longitudinal records. Use a desktop or laptop. | A colleague or student rehearsing the role can expose usability issues in a labelled proxy session. |
| Researcher · UP-03 | Research staff member with experience requesting or reviewing data for a stated study purpose. Use a desktop or laptop. | A team or student stand-in can rehearse scope and fee wording, with findings kept separate from representative users. |

- Explain voluntary participation, the ability to skip a task or stop at any time, and how observations will be used. Participation or refusal has no effect on care, work or study access. Ask permission before recording notes and separately before taking screenshots or quoting feedback. If permission is absent, omit that capture method or end the session without collecting evidence.
- Use only synthetic records, disposable local wallets and valueless development credits. Provide no medical advice and run no real-money transactions. Ask participants to avoid sharing health records, clinical decisions, private keys or unnecessary personal information. Pause if identifying or health information enters the session and exclude it from shared artifacts.
- Assign a non-identifying participant code and keep optional contact or scheduling details separate and restricted. Share sanitised observations and permitted excerpts only. This activity evaluates prototype usability. Formal ethics approval, legal compliance and clinical validation remain outside the claims of the session. [Ethics and privacy boundaries][ethics]

## 4. Validation session procedure

**Proposed duration — 25–30 minutes per participant**, including briefing and debrief. This is a planning estimate. Run on a pinned candidate after the relevant [execution gates][execution] pass.

| Step | Moderator action |
| --- | --- |
| 1. Brief and obtain permission | Explain the purpose, voluntary participation and allowed notes/capture. Record the anonymous ID, representative/proxy/internal classification and permission outcome. |
| 2. Identify build and device | Record the exact frontend/gateway candidate and relevant contract/environment pin, browser, device and viewport. Reset to the approved synthetic baseline for the task. |
| 3. Explain the prototype boundary | Distinguish integrated live, controlled component and labelled preview. Explain local test credits, synthetic inputs and what the session can establish. Declare unavailable tasks before presenting a design or fixture. |
| 4. Present tasks | Read the task prompt without showing the expected path. Have the participant perform the supported actions. Mark unavailable steps **Blocked**. |
| 5. Observe | Invite them to explain what they see. Record choices, errors, keyboard focus, zoom or readability issues, recovery and any assistance. Give a neutral prompt after a pause, and record direct assistance if needed. |
| 6. Ask follow-ups | Ask questions before correcting misconceptions. Use Section 6 to check comprehension and capture ratings where applicable. |
| 7. Summarise findings and limits | Give the participant a chance to clarify. Separate actual behaviour, participant feedback and facilitator interpretation. Record missing modes, tasks or participant groups. |
| 8. Review and file evidence | Sanitize observations and permitted captures, link issues to stories/requirements, name the module owner, and have a reviewer record disposition and follow-up. |

**Mode labels.** Integrated live uses the admitted Mode C workflow on a nominated candidate. Component covers only an available isolated workflow, such as main plus gateway record import or chain-backed revocation. Preview uses labelled synthetic or static material. When the implementation is blocked, an explanation or concept question can gather design feedback. Record the blocked task as unexecuted and the feedback as design-only. [Demo modes][demo] · [Integration entry gates][gate]

## 5. Role-specific validation tasks

Read the instruction column to the participant. Expected observations guide note-taking and leave the approved acceptance criteria intact. Readiness reflects the 7 December review. The [requirements][requirements], [use cases][use-cases] and [detailed cases][cases] remain the technical authority, including TC-UI-001 and TC-UI-002. For the full technical UI walkthrough keep the documented smartphone-sized and laptop checks for Patient and the desktop checks for Clinician and Researcher.

### Patient · UP-01

| Task and trace | Participant instruction | Expected observation | Evidence to collect | Dependency and current readiness |
| --- | --- | --- | --- | --- |
| P1 · S1/S2, UC-02/UC-03 · import | Import the supplied synthetic record and locate the resulting version. | Locates import and correctly identifies acceptance and registration state. | Task outcome, field/error comprehension and help used. | Authenticated record flow on pinned cross-branch setup. **Component available**, subject to preflight. |
| P2 · S3/S5, UC-04/UC-05/UC-07 · review | Locate an incoming Treatment request and tell us its current state. | Identifies the relevant request and reads the status. | Navigation, status interpretation and visible metadata. | Live request submission/listing and role wiring. **Blocked** for live review. |
| P3 · S3, UC-05 · understand terms | Before you decide, tell us who will get access, why, which versions and until when. | Explains the recipient, purpose, selected versions and expiry in their own words. | Teach-back and any terms missed or confused. | Linked signed review and named request. **Blocked** for live request terms. Preview comprehension can be logged separately. |
| P4 · S3/S5, UC-05/UC-07 · decide | Approve the allowed subset on one test request and refuse a separate request. Check both outcomes. | Distinguishes pending confirmation, approved/active and refused. | Decision, wallet/confirmation state and displayed scope. | Live request, scope registration and grant linking. **Blocked**. |
| P5 · S4, UC-06 · revoke | Revoke the supplied active test grant and check its state after confirmation. | Locates the action and recognises confirmed revocation. | Observed navigation, state and assistance. | Existing chain grant and test wallet. **Component available**. Post-revocation protected release proof is blocked. |
| P6 · S8, UC-10 · inspect history | Find the test entry and explain which release details and verification state are displayed. | Identifies available recipient, purpose, versions and time, and distinguishes verified, unverified and delivery-unconfirmed when present. | Visible details, state and interpretation. | Event-only Activity is **component available**. Owner-scoped verified receipts and delivery state are **blocked**. |
| P7 · S4/S8, UC-06/UC-10 · understand limits | Explain what revocation changes for future access and earlier copies. What does a verified receipt tell you about the release and who viewed it? | Explains future gateway denial and the limits of a receipt or revocation. | Exact or paraphrased teach-back with permission and mode. | **Discussion available** with labelled examples. Live end-to-end proof is **blocked**. |
| P8 · S9/S10, UC-12/UC-13 · Research terms | Review the separate Research request, including approved fields, versions, fee and expiry. Explain the test-credit payment. | Distinguishes Research from Treatment and recognises that the credits have no monetary value. | Terms read-back and approval/refusal comprehension. | Complete patient terms, separate approval and payment workflow. **Blocked**. |

### Clinician · UP-02

| Task and trace | Participant instruction | Expected observation | Evidence to collect | Dependency and current readiness |
| --- | --- | --- | --- | --- |
| C1 · S5, UC-07 · status | Find your request and identify its current request or grant state. | Distinguishes pending, active, refused, expired and revoked as applicable. | State interpretation and role navigation. | **Blocked** for full request status. Available chain-backed states can be shown as components. |
| C2 · S3/S5, UC-04 · limited request | Request access only to the versions needed for the synthetic consultation. | Selects an appropriate subset and identifies the stated purpose and scope. | Selection, rationale and status feedback. | Live clinician request and patient-linked scope. **Blocked**. |
| C3 · S6, UC-08 · antibiotic history | Run the antibiotic-history template for the supplied synthetic patient and interval. | Selects T1 and interprets recorded use within the permitted time range. | Selected template, observed output and interpretation. | Jena, scoped retrieval and protected release. **Blocked**. |
| C4 · S6/S7, UC-08/UC-09 · provenance | Open the source details for a returned row and identify the version and recorded dates. | Can locate source provenance and relate it to the result. | Provenance fields found and questions raised. | Live projected results with source versions. **Blocked**. |
| C5 · S7/S12, UC-09/UC-15 · result states | Compare an authorised empty answer, a denial and an unavailable service. Tell us what you would do next. | Distinguishes zero matches from lack of permission or a service failure. | Outcome label, explanation and recovery choice. | Real query outcomes and controlled dependency failure. **Blocked**. |

### Researcher · UP-03

| Task and trace | Participant instruction | Expected observation | Evidence to collect | Dependency and current readiness |
| --- | --- | --- | --- | --- |
| R1 · S9, UC-11 · specify terms | Prepare the sample request with its study purpose, required versions and fields, expiry and test-credit fee. | Chooses a limited one-patient scope and can read back the proposed terms. | Selections, field rationale and omitted terms. | Browser-to-gateway funded terms workflow. **Blocked**. |
| R2 · S9, UC-12/UC-13 · separate consent | Explain whether the existing Treatment grant lets you obtain this export and whose decision you need. | Identifies separate patient Research approval and the purpose limitation. | Teach-back and incorrect assumptions. | Separate Research grant/export for live demonstration. **Blocked**. Concept discussion can be logged separately. |
| R3 · S9/S10, UC-11/UC-12/UC-13 · states | Review the sample approval, refusal and funding states and explain what each permits. | Distinguishes funded escrow, patient decision and refund. | Status observed and what it means to the participant. | **Blocked** for the full workflow. Funding, refusal and refund are **component available**. |
| R4 · S9/S10, UC-13 · export and settlement | Inspect the approved export and payment record. Explain which fields were released and the resulting balance change. | Identifies the field limit and recognises the one eligible settlement. | Projection comprehension, event/status and balance interpretation. | Actual export, receipt, eligible attestation and settlement. **Blocked**. |
| R5 · S10, UC-13 · credit value | Describe what the displayed development credits represent and whether they have monetary value. | Recognises the credits as valueless demonstration units. | Teach-back and any misleading UI wording. | **Component available** for ledger/escrow explanation. Integrated settlement evidence remains **blocked**. |

## 6. Interview questions and feedback measures

**Common questionnaire, after the task prompts.**

1. Which tasks did you complete? Where did you pause or need help?
2. In your own words, what permission did the screen display, and what information would the recipient receive?
3. How easy was it to understand the outcome? What indicated the status, and how confident were you in your interpretation?
4. Which error or failure message was clear or unclear? What would you do next?
5. What was the biggest usability problem? What one change would help you most?

| Role | Follow-up questions |
| --- | --- |
| Patient | Which versions, recipient, purpose and expiry did you agree to? What can revocation affect? What does the receipt tell you about receipt verification and later viewing? |
| Clinician | Why was that scope sufficient? Where did you find source dates and versions? How do you distinguish empty, denied and unavailable? |
| Researcher | Which fields are necessary and why? What stops a Treatment grant being reused? What changes after funding, refusal or one eligible settlement? Could credits be exchanged for money? |

**Proposed rating anchors** for ease of understanding, confidence in reading the displayed state, and failure-message clarity. **1** very low · **2** low · **3** mixed · **4** high · **5** very high. Mark N/A for unobserved tasks or states. Separately record **Independent**, **Prompted**, **Incomplete** or **Blocked/unattempted** and any assistance given. Ratings inform formative usability review. They establish no acceptance threshold and subjective confidence supplies no cryptographic security or privacy-compliance evidence.

## 7. Fillable validation records

Keep raw notes restricted and share only sanitised records. All actual fields remain pending. Use one session header per participant, task rows for observed work and consolidated rows after review. [Evidence practice](acceptance-execution-plan.md#7-evidence-collection-and-reporting)

| Session header | Fillable value |
| --- | --- |
| Anonymous ID, role, representative/proxy/internal type and permission to record | Pending |
| Actual session date/time zone, facilitator, candidate SHA(s) | Pending |
| Device, viewport, browser, environment and live/component/preview mode | Pending |
| Tasks admitted or blocked, evidence reference and reviewer/date | Pending |

| Task ID / story or requirement | Completion and observed assistance | Participant feedback / rating | Observed usability issue | Proposed improvement / module owner | Sanitised evidence | Reviewer / follow-up status |
| --- | --- | --- | --- | --- | --- | --- |
| Pending | Pending | Pending | Pending | Pending | Pending | Pending |

| Consolidated finding ID | Observed finding, role/type and mode, session/task refs | Scope or limitation | Proposed action, owner and related story/requirement | Evidence / reviewer / follow-up |
| --- | --- | --- | --- | --- |
| Pending | Pending | Pending | Pending | Pending |

## 8. Workbench transfer and lessons learned

| Actual `validations` field | Transfer after a genuine session | Current value |
| --- | --- | --- |
| `group` | Select the matching defined group, Patients, Clinicians or Researchers. Retain participant type in the linked evidence. | Pending |
| `date` | Enter the actual session date. | Pending |
| `findings` | Describe what the participant tried and what was observed, with mode, limitation and a sanitised evidence reference. | Pending |

Workbench v4.11.0 mechanically checks for a defined group and a findings entry of at least **five words**, and requires at least **80 words** in `lessons`. Transfer only reviewed, genuine observations. Keep proxy and internal findings labelled in supporting material. If recruitment fails or the candidate cannot support a task, report the gap and leave the corresponding validation outcome pending. Customer contact is recorded separately in the Customer section. [Workbench][workbench] · [Delivery checklist][transfer]

**Lessons outline — pending actual runs.** Summarise the candidate and tasks covered, what worked with linked technical or usability evidence, what failed or was blocked and why, what changed or should change, who owns the follow-up, and which findings still need representative users or a new candidate. Expand to the required length using actual integration and stakeholder evidence when available.

## 9. Responsibilities and schedule

| Owner | Proposed preparation and session responsibility |
| --- | --- |
| Enes Malik Çolak | Coordinate genuine customer contact, recruitment, session protocol, moderation, anonymised evidence, findings review and authorised Workbench handoff. |
| Elif Naz Akdora | Prepare the interface tasks, smartphone/laptop and desktop checks, accessibility observations, permission language and result-state follow-up. |
| Bahattin Baran Serin | Confirm candidate gateway, storage, authenticated roles, release and receipt boundaries. Identify gated tasks. |
| Ayset Mammadova | Prepare synthetic import and clinical-query fixtures and clarify the expected source provenance. |
| Hasan Samet Yurtbilir | Confirm grant, expiry, revocation, escrow and settlement boundaries on the local chain. |

**Proposed sequence.** Before the milestone, confirm the permitted contact route and participation, rehearse with synthetic data and label available modes. At the proposal's **18 December 2026** stakeholder evaluation milestone, proceed with actual sessions only if participants and an appropriate prepared candidate are available. Afterwards, review findings and link actions to module owners. If either dependency is missing, report the limitation and continue labelled internal design review as appropriate. The milestone is a planning date. Appointments, availability and results are pending. [Proposal milestones][proposal] · [Execution schedule][execution]

[proposal]: ../../proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.json
[workbench]: ../../proposal/CareConsent_Patient-Controlled_Health_Data_and_Aud_proposal.html
[personas]: ../user-personas.md
[requirements]: ../requirements.md
[use-cases]: ../use-cases.md
[cases]: ../test-cases.md
[ethics]: ../ethics-and-privacy.md
[validation]: ../acceptance-test-plan.md#12-usability-and-stakeholder-validation
[demo]: ../demo-script.md
[readiness]: integration-readiness-assessment.md
[gate]: integration-readiness-assessment.md#7-integration-entry-and-exit-gates
[stories]: story-delivery-assessment.md
[objectives]: objective-evaluation-record.md
[execution]: acceptance-execution-plan.md
[transfer]: final-submission-checklist.md#4-delivery-and-evidence-fields
