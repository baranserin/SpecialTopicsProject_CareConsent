/**
 * Research requests as funded on chain (ResearchSettlement). Fees are valueless local test credits.
 * The requested versions and fields live with the gateway, so only the commitment is available here.
 */
import type { EventLog } from "ethers";
import { getContract } from "./contracts";
import { runTransaction, type TxState } from "./transactions";
import { getBrowserProvider } from "../wallet/wallet";
import type { Address, Bytes32, RequestStatus, UnixSeconds } from "../types/models";

export interface ResearchRequestRow {
  requestId: Bytes32;
  researcher: Address;
  patient: Address;
  scopeCommitment: Bytes32;
  /** Test credits (no monetary value). */
  fee: bigint;
  fundedAt: UnixSeconds;
  expiresAt: UnixSeconds;
  status: RequestStatus;
}

export async function listResearchRequests(patient: Address): Promise<ResearchRequestRow[]> {
  const settlement = getContract("ResearchSettlement", getBrowserProvider());
  const events = await settlement.queryFilter(settlement.filters.ResearchRequestFunded(null, null, patient));
  const ids = events.map((e) => (e as EventLog).args[0] as Bytes32);
  const rows = await Promise.all(
    ids.map(async (requestId) => {
      const [r, status] = await Promise.all([settlement.getRequest(requestId), settlement.getRequestStatus(requestId)]);
      return {
        requestId,
        researcher: r.researcher as Address,
        patient: r.patient as Address,
        scopeCommitment: r.scopeCommitment as Bytes32,
        fee: BigInt(r.fee),
        fundedAt: Number(r.fundedAt),
        expiresAt: Number(r.expiresAt),
        status: Number(status) as RequestStatus,
      };
    }),
  );
  return rows.sort((a, b) => b.fundedAt - a.fundedAt);
}

/** The named patient refuses a funded request; the fee returns to the researcher on chain. */
export function refuseResearch(requestId: Bytes32, patient: Address, onState: (s: TxState) => void): Promise<TxState> {
  return runTransaction(
    "Refuse research request",
    async () => {
      const signer = await getBrowserProvider().getSigner(patient);
      return getContract("ResearchSettlement", signer).refuseResearchRequest(requestId);
    },
    onState,
  );
}