/**
 * Gateway release events as anchored on chain (ConsentManager.ReleaseRecorded). These are real
 * chain data. The private receipt details (versions, outcome) come from the gateway, not the chain.
 */
import type { EventLog, Log } from "ethers";
import { getContract } from "./contracts";
import { getBrowserProvider } from "../wallet/wallet";
import type { Address, Bytes32, Purpose, UnixSeconds } from "../types/models";

export interface OnChainRelease {
  releaseId: Bytes32;
  grantId: Bytes32;
  grantee: Address;
  purpose: Purpose;
  receiptCommitment: Bytes32;
  gateway: Address;
  recordedAt: UnixSeconds;
  txHash: string;
  blockNumber: number;
}

export async function listReleasesForGrants(grantIds: Bytes32[]): Promise<OnChainRelease[]> {
  if (grantIds.length === 0) return [];
  const consent = getContract("ConsentManager", getBrowserProvider());
  const perGrant = await Promise.all(
    grantIds.map((id) => consent.queryFilter(consent.filters.ReleaseRecorded(null, id))),
  );
  return toReleases(perGrant.flat());
}

/** Every release the gateway recorded to `grantee` (what a clinician has been sent). */
export async function listReleasesTo(grantee: Address): Promise<OnChainRelease[]> {
  const consent = getContract("ConsentManager", getBrowserProvider());
  return toReleases(await consent.queryFilter(consent.filters.ReleaseRecorded(null, null, grantee)));
}

function toReleases(events: (EventLog | Log)[]): OnChainRelease[] {
  return events
    .map((e) => {
      const a = (e as EventLog).args;
      return {
        releaseId: a[0] as Bytes32,
        grantId: a[1] as Bytes32,
        grantee: a[2] as Address,
        purpose: Number(a[3]) as Purpose,
        receiptCommitment: a[4] as Bytes32,
        gateway: a[5] as Address,
        recordedAt: Number(a[6]),
        txHash: e.transactionHash,
        blockNumber: e.blockNumber,
      };
    })
    .sort((x, y) => y.recordedAt - x.recordedAt);
}