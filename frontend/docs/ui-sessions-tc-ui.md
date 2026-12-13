# TC-UI-001 and TC-UI-002: session pack for real participants (CC-14)

**Status: NOT RUN.** No participant session has taken place. TC-UI-001 and TC-UI-002 stay **not executed**
until a real person has done the tasks below and the result rows are filled in from that session.
Automated checks (axe, layout at 390–1440 px, keyboard, the CC-12 screenshots) prepare the sessions; they
are not participant results and must not be recorded as such.

This pack is the frontend part of CC-14. It follows Enes's
[stakeholder session kit](../../docs/final/stakeholder-session-kit.md) (task prompts P1–P8, C1–C5, R1–R5
and the moderator observations come from there and are not repeated). It adds a short run sheet, the
participant information and consent text, and a result template with the fields the kit asks for.

## 1. Short run sheet (about 30 minutes per participant)

| Step | Patient · TC-UI-001 (smartphone, then laptop) | Clinician / Researcher · TC-UI-002 (desktop) |
|---|---|---|
| Before | Isolated stack started; synthetic scenario prepared: one pending Treatment request, one to refuse, one active grant to revoke, one Research request with terms. Phone: real device on the same network, or record "emulated" if not. | Isolated stack; the Clinician has an active grant for T1 (antibiotic history); the Researcher has one funded request with terms and approval, one refused, one expired. |
| 0 (3 min) | Read the information text (section 2), collect consent. Say the data is synthetic and the credits have no value. | Same. |
| 1 (15 min) | Tasks P1–P8 on the phone, in the participant's own order. Note first interpretation before any help. | Clinician C1–C5, or Researcher R1–R5. Include the direct visit to another role's page (U-variant). |
| 2 (7 min) | Repeat P3, P5 and P6 on the laptop. | Researcher: export one approved request and watch the payment appear (CC-13 retest in front of a person). |
| 3 (5 min) | Debrief: what was unclear, what did "receipt", "revoked" and "paid" mean to you? | Debrief: same, for "refused", "expired", "settled". |

The moderator does not explain the screen during a task. Help given is written down as it was given.

## 2. Participant information and consent (read aloud, then sign or say "yes" on the record)

> **CareConsent usability session**
>
> We are students of SEN0401 testing a prototype for patient-controlled sharing of health records. We are
> testing the software, not you. There are no wrong answers.
>
> - Everything you see is **synthetic**: no real patient, no real health data. The "test credits" have
>   no monetary value.
> - Please do **not** enter any real personal or health information, and do not use your own wallet or
>   any real account. We give you a prepared test device or browser profile.
> - We will write down what you do and say. We will **not** record your face or voice. Screenshots, if any,
>   show only the prototype screen.
> - Your notes are kept under a participant code (for example "P-01"), not your name. They are used only
>   for the course report and are deleted after grading.
> - You can stop at any time, skip any task, or ask us to delete your notes, without giving a reason.
> - The session takes about 30 minutes.
>
> Do you agree to take part under these conditions?  Yes / No
>
> Participant code: ______  Date: ______  Moderator: ______  Signature or recorded "yes": ______

Keep the signed sheets (or the recorded "yes") outside the repository; only the participant code goes
into the result rows.

## 3. Result template

One row per task and device, and a separate row for each variant or retest. Outcome is one of
**Completed independently**, **Completed with assistance**, **Unsuccessful**, **Blocked**,
**Not attempted**. A row is filled in only from an observed session.

| Case | Task / variant | Participant code | Role | Device (real / emulated, browser, width) | Candidate commit | Date | Outcome | Help given | What the participant said it means | Usability issue | Evidence (sanitised) | Owner | Reviewer and disposition |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TC-UI-001 | P1 | | Patient | | | | Not attempted | | | | | Elif | |
| TC-UI-001 | P2 | | Patient | | | | Not attempted | | | | | Elif | |
| TC-UI-001 | P3 | | Patient | | | | Not attempted | | | | | Elif | |
| TC-UI-001 | P4 | | Patient | | | | Not attempted | | | | | Elif | |
| TC-UI-001 | P5 | | Patient | | | | Not attempted | | | | | Elif | |
| TC-UI-001 | P6 | | Patient | | | | Not attempted | | | | | Elif | |
| TC-UI-001 | P7 | | Patient | | | | Not attempted | | | | | Elif | |
| TC-UI-001 | P8 | | Patient | | | | Not attempted | | | | | Elif | |
| TC-UI-002 | C1–C5 | | Clinician | | | | Not attempted | | | | | Elif | |
| TC-UI-002 | R1–R5 | | Researcher | | | | Not attempted | | | | | Elif | |
| TC-UI-002 | U01–U07 variants | | Clinician / Researcher | | | | Not attempted | | | | | Elif / Baran | |

**Verdict rule.** TC-UI-001 or TC-UI-002 may be reported as passed only when every required row comes
from a real session, each task outcome is recorded, and the reviewer has signed the disposition. If no
participant can be recruited before submission, both cases are reported as **not executed (blocked:
no participant)**, with the automated checks listed as preparation only.
