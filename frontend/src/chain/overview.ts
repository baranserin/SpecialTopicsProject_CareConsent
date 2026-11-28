/**
 * Everything the Overview page shows, read from the real local chain: the patient's grants and their
 * status, gateway release events, registered record versions and research requests. Nothing here is
 * simulated; a part that cannot be read is reported as unavailable instead of being guessed.
 */
import type { EventLog } from "ethers";
import { getContract } from "./contracts";
import { listGrants, type GrantRow } from "./grants";
import { listReleasesForGrants, type OnChainRelease } from "./releases";
import { listResearchRequests } from "./research";
import { getBrowserProvider } from "../wallet/wallet";
import { GrantStatus, RequestStatus, type Address, type UnixSeconds } from "../types/models";

export const EXPIRING_SOON_SECONDS = 7 * 24 * 3600;

export interface OverviewData {
  /** Latest block time. "Expiring soon" and "ends in" use this, never the browser clock. */
  chainTime: UnixSeconds;
  grants: GrantRow[];
  active: number;
  /** Distinct recipients holding at least one active permission (one person can hold several). */
  activeRecipients: number;
  expired: number;
  revoked: number;
  /** Active grants ending within seven days of chain time, soonest first. */
  expiringSoon: GrantRow[];
  releases: OnChainRelease[];
  /** RecordRegistry.VersionRegistered events with this owner. */
  registeredVersions: number;
  /** Funded research requests still waiting for the patient; null when they could not be read. */
  researchWaiting: number | null;
}

export async function countRegisteredVersions(owner: Address): Promise<number> {
  const registry = getContract("RecordRegistry", getBrowserProvider());
  const events = await registry.queryFilter(registry.filters.VersionRegistered(null, owner));
  return (events as EventLog[]).length;
}

export async function loadOverview(owner: Address): Promise<OverviewData> {
  const [{ rows, chainTime }, registeredVersions] = await Promise.all([listGrants(owner), countRegisteredVersions(owner)]);
  const releases = await listReleasesForGrants(rows.map((r) => r.grant.grantId));
  const researchWaiting = await listResearchRequests(owner)
    .then((list) => list.filter((r) => r.status === RequestStatus.Funded).length)
    .catch(() => null);

  const count = (s: GrantStatus) => rows.filter((r) => r.status === s).length;
  const expiringSoon = rows
    .filter((r) => r.status === GrantStatus.Active && r.grant.expiresAt - chainTime <= EXPIRING_SOON_SECONDS)
    .sort((a, b) => a.grant.expiresAt - b.grant.expiresAt);

  return {
    chainTime,
    grants: rows,
    active: count(GrantStatus.Active),
    activeRecipients: new Set(rows.filter((r) => r.status === GrantStatus.Active).map((r) => r.grant.grantee.toLowerCase())).size,
    expired: count(GrantStatus.Expired),
    revoked: count(GrantStatus.Revoked),
    expiringSoon,
    releases,
    registeredVersions,
    researchWaiting,
  };
}