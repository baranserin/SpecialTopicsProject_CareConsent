/**
 * Research requests as funded on chain (ResearchSettlement). Fees are valueless local test credits.
 * The requested versions and fields live with the gateway, so only the commitment is available here.
 */
import { hexlify, randomBytes, type EventLog } from "ethers";
import { getContract } from "./contracts";
import { readChainTime, readNextBlockTime } from "./grants";
import { chainNonce, runTransaction, type TxState } from "./transactions";
import { EXPECTED_CHAIN_ID, getBrowserProvider } from "../wallet/wallet";
import { USE_MOCK } from "../api/records";
import { MOCK_PATIENT, MOCK_RECORDS } from "../mocks/mockData";
import type { Address, Bytes32, RequestStatus, UnixSeconds } from "../types/models";
import { summarizePayments, type PaymentSummary } from "./researchView";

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
  /** Set once the gateway's attested release was settled; zero otherwise. */
  settledReleaseId: Bytes32;
  settledAt: UnixSeconds;
}

async function readRequests(filter: "patient" | "researcher", who: Address, at?: number): Promise<ResearchRequestRow[]> {
  const settlement = getContract("ResearchSettlement", getBrowserProvider());
  const f = filter === "patient"
    ? settlement.filters.ResearchRequestFunded(null, null, who)
    : settlement.filters.ResearchRequestFunded(null, who, null);
  const events = await settlement.queryFilter(f, 0, at ?? "latest");
  const ids = events.map((e) => (e as EventLog).args[0] as Bytes32);
  const tag = { blockTag: at ?? "latest" };
  const rows = await Promise.all(
    ids.map(async (requestId) => {
      const [r, status] = await Promise.all([settlement.getRequest(requestId, tag), settlement.getRequestStatus(requestId, tag)]);
      return {
        requestId,
        researcher: r.researcher as Address,
        patient: r.patient as Address,
        scopeCommitment: r.scopeCommitment as Bytes32,
        fee: BigInt(r.fee),
        fundedAt: Number(r.fundedAt),
        expiresAt: Number(r.expiresAt),
        status: Number(status) as RequestStatus,
        settledReleaseId: r.settledReleaseId as Bytes32,
        settledAt: Number(r.settledAt),
      };
    }),
  );
  return rows.sort((a, b) => b.fundedAt - a.fundedAt);
}

/**
 * The block holding the ResearchSettled event of `releaseId`, or null when the chain holds none yet. Searched
 * from `fromBlock` up to the node's newest block, found by asking for blocks by number, so a wallet whose
 * "latest" lags behind does not hide it. Read-only: nothing is sent and nothing can be paid by calling it.
 */
export async function findSettlementBlock(releaseId: Bytes32, fromBlock: number): Promise<number | null> {
  const provider = getBrowserProvider();
  let top = Math.max(fromBlock, await provider.getBlockNumber());
  while (await provider.getBlock(top + 1)) top += 1;
  const settlement = getContract("ResearchSettlement", provider);
  const logs = await settlement.queryFilter(settlement.filters.ResearchSettled(releaseId), fromBlock, top);
  return logs.length > 0 ? logs[0].blockNumber : null;
}

/** Funded requests naming `patient` (the patient's inbox). */
export function listResearchRequests(patient: Address): Promise<ResearchRequestRow[]> {
  return readRequests("patient", patient);
}

/** Requests `researcher` funded, with the chain time and the researcher's test-credit balance. */
export async function loadResearcherLedger(
  researcher: Address,
  at?: number,
): Promise<{ rows: ResearchRequestRow[]; balance: bigint; chainTime: UnixSeconds }> {
  const settlement = getContract("ResearchSettlement", getBrowserProvider());
  const [rows, balance, chainTime] = await Promise.all([
    readRequests("researcher", researcher, at),
    settlement.creditBalances(researcher, { blockTag: at ?? "latest" }) as Promise<bigint>,
    readChainTime(at),
  ]);
  return { rows, balance: BigInt(balance), chainTime };
}

/**
 * The patient's test-credit balance and the research fees paid to them: every `ResearchSettled`
 * event that names the patient (the patient is not an indexed field, so events are filtered here).
 */
export async function loadPatientPayments(patient: Address): Promise<PaymentSummary & { balance: bigint }> {
  const settlement = getContract("ResearchSettlement", getBrowserProvider());
  const [events, balance] = await Promise.all([
    settlement.queryFilter(settlement.filters.ResearchSettled()),
    settlement.creditBalances(patient) as Promise<bigint>,
  ]);
  const mine = (events as EventLog[])
    .filter((e) => String(e.args.patient).toLowerCase() === patient.toLowerCase())
    .map((e) => ({
      requestId: e.args.requestId as string,
      releaseId: e.args.releaseId as string,
      grantId: e.args.grantId as string,
      researcher: e.args.researcher as Address,
      fee: BigInt(e.args.fee),
      settledAt: Number(e.args.settledAt),
      txHash: e.transactionHash,
    }));
  return { ...summarizePayments(mine), balance: BigInt(balance) };
}

/** The named patient refuses a funded request; the fee returns to the researcher on chain. */
export function refuseResearch(requestId: Bytes32, patient: Address, onState: (s: TxState) => void): Promise<TxState> {
  return runTransaction(
    "Refuse research request",
    async () => {
      const signer = await getBrowserProvider().getSigner(patient);
      return getContract("ResearchSettlement", signer).refuseResearchRequest(requestId, await chainNonce(signer));
    },
    onState,
  );
}

export interface FundResearchInput {
  researcher: Address;
  patient: Address;
  scopeCommitment: Bytes32;
  fee: bigint;
  /** Seconds from the chain time of the next block until the request expires. */
  durationSeconds: number;
}

/** Moves `fee` test credits into escrow for a new request (ResearchSettlement.fundResearchRequest). */
export async function fundResearch(
  input: FundResearchInput,
  onState: (s: TxState) => void,
): Promise<{ requestId: Bytes32; expiresAt: UnixSeconds; tx: TxState }> {
  const requestId = hexlify(randomBytes(32)) as Bytes32;
  let expiresAt: UnixSeconds = 0;
  const tx = await runTransaction(
    "Fund research request",
    async () => {
      const signer = await getBrowserProvider().getSigner(input.researcher);
      expiresAt = (await readNextBlockTime()) + input.durationSeconds;
      return getContract("ResearchSettlement", signer).fundResearchRequest(
        requestId,
        input.patient,
        input.scopeCommitment,
        input.fee,
        expiresAt,
        await chainNonce(signer),
      );
    },
    onState,
  );
  return { requestId, expiresAt, tx };
}

/** Returns the fee of an expired, unanswered request to the researcher (refundExpiredRequest). */
export function refundExpired(requestId: Bytes32, from: Address, onState: (s: TxState) => void): Promise<TxState> {
  return runTransaction(
    "Refund expired request",
    async () => {
      const signer = await getBrowserProvider().getSigner(from);
      return getContract("ResearchSettlement", signer).refundExpiredRequest(requestId, await chainNonce(signer));
    },
    onState,
  );
}

export interface RegisteredVersion {
  versionId: Bytes32;
  registeredAt: UnixSeconds;
  retired: boolean;
  /** True when a later version replaces it (it was corrected). */
  superseded: boolean;
}

/**
 * Record versions `owner` registered on chain (RecordRegistry.VersionRegistered). Only opaque
 * identifiers and dates: the chain holds no record content, title or type.
 */
export async function listRegisteredVersions(owner: Address): Promise<RegisteredVersion[]> {
  const registry = getContract("RecordRegistry", getBrowserProvider());
  const events = (await registry.queryFilter(registry.filters.VersionRegistered(null, owner))) as EventLog[];
  const ids = events.map((e) => e.args[0] as Bytes32);
  const details = await Promise.all(ids.map((id) => registry.getVersion(id)));
  const replaced = new Set(details.map((d) => String(d.replacesVersionId).toLowerCase()));
  return ids
    .map((versionId, i) => ({
      versionId,
      registeredAt: Number(details[i].registeredAt),
      retired: Boolean(details[i].retired),
      superseded: replaced.has(versionId.toLowerCase()),
    }))
    .sort((a, b) => b.registeredAt - a.registeredAt);
}

/**
 * The synthetic record versions of patient P01 that the patient workspace shares (src/mocks), as opaque
 * identifiers only. Offered to a researcher when the patient has no version registered on the chain yet:
 * registration needs the gateway's import, but funding a request only needs a version list to commit to.
 * Only in the synthetic setup (VITE_USE_MOCK) on the local Anvil chain, and only for P01; never mixed with
 * registered versions. Such a request can be refunded but never settled: settlement needs a gateway release,
 * and the gateway checks the requested versions against registered ones.
 */
export function syntheticVersionsFor(owner: Address): RegisteredVersion[] {
  // Development only: the synthetic setup (VITE_USE_MOCK), the local Anvil chain (31337) and P01, an Anvil dev account.
  if (!USE_MOCK || EXPECTED_CHAIN_ID !== 31337n || owner.toLowerCase() !== MOCK_PATIENT.address.toLowerCase()) return [];
  const all = MOCK_RECORDS.flatMap((r) => r.versions);
  const replaced = new Set(all.map((v) => v.replacesVersionId.toLowerCase()));
  return all
    .map((v) => ({ versionId: v.versionId, registeredAt: v.registeredAt, retired: v.retired, superseded: replaced.has(v.versionId.toLowerCase()) }))
    .sort((a, b) => b.registeredAt - a.registeredAt);
}
