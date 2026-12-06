/**
 * Pending access requests. Requests are gateway data (a request is not a grant); until the
 * gateway defines its endpoint, synthetic requests are shown and labelled as demo data.
 */
import { ANVIL_ACCOUNTS, MOCK_RECORDS } from "../mocks/mockData";
import { Purpose, type Address, type Bytes32, type UnixSeconds } from "../types/models";
import { NotOfferedError } from "./gateway";
import { USE_MOCK } from "./records";

export interface AccessRequestItem {
  requestId: string;
  requester: Address;
  requesterLabel: string;
  purpose: Purpose;
  /** Versions the requester asked for. The patient may remove some, never add. */
  versionIds: Bytes32[];
  requestedAt: UnixSeconds;
  requestedDays: number;
}

const MOCK_LATENCY_MS = 300;

export async function loadAccessRequests(): Promise<AccessRequestItem[]> {
  if (!USE_MOCK) {
    throw new NotOfferedError("The gateway does not offer treatment access requests yet. When it does, requests waiting for you appear here.");
  }
  await new Promise((resolve) => setTimeout(resolve, MOCK_LATENCY_MS));
  const latest = (i: number) => MOCK_RECORDS[i].versions[MOCK_RECORDS[i].versions.length - 1].versionId;
  return [
    {
      requestId: "demo-req-1",
      requester: ANVIL_ACCOUNTS.clinician,
      requesterLabel: "Dr. Clinician",
      purpose: Purpose.Treatment,
      versionIds: [latest(0), latest(1)],
      requestedAt: 1_795_000_000,
      requestedDays: 30,
    },
  ];
}
