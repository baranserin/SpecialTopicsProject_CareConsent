# CareConsent User Guide

CareConsent is a course prototype for patient-controlled sharing of health records. It uses **synthetic data only**, a local blockchain and valueless test credits. It is not for real patient data.

## Why it is useful

| Who | Problem | What CareConsent offers |
|---|---|---|
| Patient | Little control over who sees which record | Share selected record versions for a stated purpose and time, and revoke later |
| Clinician | Needs specific history without browsing everything | Five fixed questions answered from the permitted records |
| Researcher | Needs data with clear permission | A separate approval, only the approved fields, test-credit settlement |

Records are encrypted and stored off-chain on private IPFS nodes. The blockchain holds identifiers, digests and permissions, not clinical text.

## Requirements

JDK 21, Kubo 0.43.1 (IPFS), Foundry 1.9.0, Node.js 22 or later, and the MetaMask browser extension.

## First-time setup (Windows PowerShell, from the repository root)

```powershell
.\scripts\ipfs\private-ipfs.ps1 init
cd frontend; npm install; cd ..
cd backend; copy .env.example .env; cd ..
```

## Start the demo

```powershell
.\scripts\demo\start-demo.ps1
```

Open http://localhost:5173. In MetaMask, add the network `http://127.0.0.1:8545` (chain id 31337) and import these public Anvil development accounts. Never use them with real funds.

| Anvil account | Role |
|---|---|
| #2 | Patient (P01) |
| #3 | Clinician |
| #4 | Researcher |

## Try it

1. **Patient:** sign in, import `semantic/fixtures/valid/p01.fhir.json` and register the records in MetaMask.
2. **Patient:** in *My records*, select records and share them with the clinician.
3. **Clinician:** open *Clinical queries*, choose the permission and run a question.
4. **Patient:** check *Activity* to see the release and whether its receipt is verified.
5. **Patient:** revoke the permission in *Shared with others*.
6. **Clinician:** try the query again. It should be refused.

## The five clinical questions

| Id | Question |
|---|---|
| T1 | Antibiotic use in the previous 12 months |
| T2 | Active conditions |
| T3 | Active allergies |
| T4 | Symptom observations in a period |
| T5 | Exercise observations in a period |

## Limits

- Revoking stops future releases through the app. It cannot recall copies already downloaded.
- A verified receipt does not prove that a record is medically correct or that anyone read it.
- An empty answer means no matching record was found in the shared data, not that the patient has no such history.

## More detail

- [Backend setup and troubleshooting](../backend/README.md)
- [Frontend guide](../frontend/README.md)
- [Query templates](../semantic/queries/README.md)
