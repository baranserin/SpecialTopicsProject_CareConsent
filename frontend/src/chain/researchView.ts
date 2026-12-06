/**
 * Pure rules for the researcher workspace: the test-credit ledger, form validation and which actions
 * a request allows. No chain access here, so they are unit tested directly. Amounts are bigint test
 * credits (valueless, local only).
 */
import { getAddress, isAddress } from "ethers";
import { RequestStatus, type Address } from "../types/models";

export interface LedgerRow {
  status: RequestStatus;
  fee: bigint;
}

export interface Ledger {
  /** Funded and still open: waiting for the patient, the gateway release, or expiry. */
  waiting: { count: number; credits: bigint };
  /** Expired without an answer: the fee is still in escrow until someone sends the refund. */
  refundable: { count: number; credits: bigint };
  /** Paid to patients through a settled, gateway-attested release. */
  settled: { count: number; credits: bigint };
  /** Returned to the researcher (refused by the patient or refunded after expiry). */
  returned: { count: number; credits: bigint };
}

export function summarizeLedger(rows: LedgerRow[]): Ledger {
  const sum = (statuses: RequestStatus[]) => {
    const r = rows.filter((x) => statuses.includes(x.status));
    return { count: r.length, credits: r.reduce((a, x) => a + x.fee, 0n) };
  };
  return {
    waiting: sum([RequestStatus.Funded]),
    refundable: sum([RequestStatus.Expired]),
    settled: sum([RequestStatus.Settled]),
    returned: sum([RequestStatus.Refused, RequestStatus.Refunded]),
  };
}

/** Only an expired request that is still funded can be refunded (refundExpiredRequest). */
export function canRefund(status: RequestStatus): boolean {
  return status === RequestStatus.Expired;
}

export const RESEARCH_DURATIONS = [
  { id: "7d", label: "7 days", seconds: 7 * 86400 },
  { id: "14d", label: "14 days", seconds: 14 * 86400 },
  { id: "30d", label: "30 days", seconds: 30 * 86400 },
];

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

/** A whole number of test credits, at least 1 and not more than the balance. */
export function parseFee(text: string, balance: bigint): Parsed<bigint> {
  const t = text.trim();
  if (t === "") return { ok: false, error: "Enter a fee in test credits." };
  if (!/^\d+$/.test(t)) return { ok: false, error: "Use a whole number of test credits, without decimals or signs." };
  const value = BigInt(t);
  if (value <= 0n) return { ok: false, error: "The fee must be at least 1 test credit." };
  if (value > balance) return { ok: false, error: `The fee is higher than your balance of ${balance} test credits.` };
  return { ok: true, value };
}

/** A checksummed wallet address that is not the researcher's own. */
export function parsePatient(text: string, self: Address | null): Parsed<Address> {
  const t = text.trim();
  if (t === "") return { ok: false, error: "Enter the patient's wallet address." };
  if (!isAddress(t)) return { ok: false, error: "This is not a valid wallet address (0x followed by 40 hexadecimal characters)." };
  const value = getAddress(t) as Address;
  if (self && value.toLowerCase() === self.toLowerCase()) return { ok: false, error: "You cannot request your own data as the patient." };
  return { ok: true, value };
}

/** One `ResearchSettled` event naming the patient: test credits paid for an attested research release. */
export interface PatientPayment {
  requestId: string;
  releaseId: string;
  grantId: string;
  researcher: Address;
  fee: bigint;
  settledAt: number;
  txHash: string;
}

export interface PaymentSummary {
  /** Newest first. */
  payments: PatientPayment[];
  total: bigint;
  /** Requests with more than one settlement event. The contract forbids this; shown if it ever appears. */
  paidMoreThanOnce: string[];
}

export function summarizePayments(payments: PatientPayment[]): PaymentSummary {
  const seen = new Map<string, number>();
  for (const p of payments) seen.set(p.requestId.toLowerCase(), (seen.get(p.requestId.toLowerCase()) ?? 0) + 1);
  return {
    payments: [...payments].sort((a, b) => b.settledAt - a.settledAt),
    total: payments.reduce((a, p) => a + p.fee, 0n),
    paidMoreThanOnce: [...seen].filter(([, n]) => n > 1).map(([id]) => id),
  };
}
