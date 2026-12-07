/**
 * The chain stores only a commitment to a grant's version list, never the list itself. This keeps
 * the opaque version ids the patient shared during the current session, so "Shared with others" can
 * show them. It is a convenience, not a source of truth: it is shown only when its commitment
 * matches the chain.
 *
 * Privacy: nothing is written to browser storage. Record titles are never kept here; the page labels
 * the ids from the records it loaded in the same session (gateway or synthetic). The memory is
 * cleared when the session ends (sign-out, account or network change, expiry, reload).
 */
import { shortHex } from "../components/format";
import { computeScopeCommitment, type Address, type Bytes32, type HealthRecord } from "../types/models";

/** Earlier versions kept record titles in localStorage under this key; it is removed on start. */
export const LEGACY_STORAGE_KEY = "careconsent-grant-memory-v1";

export interface GrantMemory {
  grantId: Bytes32;
  versionIds: Bytes32[];
  savedAt: number;
}

const memory = new Map<string, GrantMemory>();

export function rememberGrant(m: GrantMemory): void {
  memory.set(m.grantId.toLowerCase(), { grantId: m.grantId, versionIds: [...m.versionIds], savedAt: m.savedAt });
}

/** Returns the remembered version list only if it reproduces the grant's on-chain scope commitment. */
export function recallGrant(grantId: Bytes32, owner: Address, scopeCommitment: Bytes32): GrantMemory | null {
  const m = memory.get(grantId.toLowerCase());
  if (!m) return null;
  try {
    return computeScopeCommitment(owner, m.versionIds).toLowerCase() === scopeCommitment.toLowerCase() ? m : null;
  } catch {
    return null;
  }
}

/** Removes the record titles an earlier version stored persistently. Safe to call at any time. */
export function purgeLegacyGrantMemory(): void {
  try {
    globalThis.localStorage?.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    // storage unavailable: nothing was stored either
  }
}

/** Ends the session's memory: called whenever the session ends. */
export function clearGrantMemory(): void {
  memory.clear();
  purgeLegacyGrantMemory();
}

/** "Title · version n" for ids found in `records`; the short opaque id otherwise. */
export function versionLabels(versionIds: readonly string[], records: readonly HealthRecord[]): string[] {
  const byId = new Map<string, string>();
  for (const r of records) r.versions.forEach((v, i) => byId.set(v.versionId.toLowerCase(), `${r.title} · version ${i + 1}`));
  return versionIds.map((id) => byId.get(id.toLowerCase()) ?? `Version ${shortHex(id, 8, 6)}`);
}
