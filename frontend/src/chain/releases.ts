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

/** Every release the gateway recorded to `grantee` (what a clinician has been sent); `at`: up to that block. */
export async function listReleasesTo(grantee: Address, at?: number): Promise<OnChainRelease[]> {
  const consent = getContract("ConsentManager", getBrowserProvider());
  return toReleases(await consent.queryFilter(consent.filters.ReleaseRecorded(null, null, grantee), 0, at ?? "latest"));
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
/**
 * The block to read a page's chain data at, given the newest block the gateway has named to this page
 * (an anchor or a settlement). MetaMask answers "latest" from the block its tracker last polled and caches
 * eth_call and eth_getLogs per block, so right after the gateway wrote a block the wallet can still show the
 * state before it. Reading at an explicit block number is answered by the node as is. Returns undefined
 * (read "latest") when no block was named or the chain does not hold it (for example a restarted chain).
 */
export async function readHeadAtLeast(floor: number): Promise<number | undefined> {
  if (floor <= 0) return undefined;
  const provider = getBrowserProvider();
  const head = await provider.getBlockNumber();
  if (head >= floor) return head;
  return (await provider.getBlock(floor)) ? floor : undefined;
}

/** The anchor of one release as stored on chain (ConsentManager.getRelease), or null when none exists. */
export async function readRelease(
  releaseId: Bytes32,
  blockTag: number | "latest" = "latest",
): Promise<{ grantId: Bytes32; grantee: Address; receiptCommitment: Bytes32; recordedAt: UnixSeconds } | null> {
  const consent = getContract("ConsentManager", getBrowserProvider());
  let r;
  try {
    r = await consent.getRelease(releaseId, { blockTag });
  } catch (e) {
    // ReleaseNotFound is a revert: no anchor. Anything else (chain unreachable) stays an error.
    if ((e as { code?: string }).code === "CALL_EXCEPTION") return null;
    throw e;
  }
  return { grantId: r.grantId as Bytes32, grantee: r.grantee as Address, receiptCommitment: r.receiptCommitment as Bytes32, recordedAt: Number(r.recordedAt) };
}

/**
 * Whether the receipt the gateway returned is the one anchored on chain. `behind`: the chain (as the
 * wallet sees it) has not reached the block the gateway names, so nothing can be said yet.
 */
export type AnchorOutcome = "match" | "mismatch" | "missing" | "behind" | "unreadable";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Checks a fresh gateway answer against the chain. The wallet's "latest" block can lag behind the node
 * (MetaMask's block tracker polls), so a release the gateway has just anchored in block N may not be
 * visible at the wallet's "latest" yet. The release is therefore read AT the block the gateway names;
 * if that block is not available yet the check waits for the chain to reach it (up to `waitMs`) and only
 * then decides. "missing" is said only once the chain has reached that block and holds no such release.
 * Nothing here sends a query or a transaction: repeating the check only reads the chain.
 */
export async function checkAnchor(
  expected: { releaseId: Bytes32; receiptCommitment: Bytes32; grantId?: Bytes32; anchorBlock: number },
  { waitMs = 20_000, stepMs = 1_000 }: { waitMs?: number; stepMs?: number } = {},
): Promise<AnchorOutcome> {
  const compare = (r: { grantId: Bytes32; receiptCommitment: Bytes32 }): AnchorOutcome =>
    r.receiptCommitment.toLowerCase() === expected.receiptCommitment.toLowerCase() &&
    (!expected.grantId || r.grantId.toLowerCase() === expected.grantId.toLowerCase())
      ? "match"
      : "mismatch";
  const provider = getBrowserProvider();
  const deadline = Date.now() + waitMs;
  for (;;) {
    let unreadable = false;
    try {
      // Asked by number, so the node answers even when the wallet's own "latest" is still behind. A block
      // that does not exist yet comes back as null (a call "at" it would silently use the latest state).
      const block = await provider.getBlock(expected.anchorBlock);
      if (block) {
        const atBlock = await readRelease(expected.releaseId, expected.anchorBlock);
        if (atBlock) return compare(atBlock);
        // The block exists and holds no such release: the gateway's claim is false. The head is read too,
        // so a release anchored later than claimed is still compared, never assumed.
        const atHead = await readRelease(expected.releaseId, "latest");
        return atHead ? compare(atHead) : "missing";
      }
    } catch {
      unreadable = true;
    }
    if (Date.now() >= deadline) return unreadable ? "unreadable" : "behind";
    await sleep(stepMs);
  }
}
