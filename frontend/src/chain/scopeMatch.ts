/**
 * Which of a request's versions a grant covers, worked out from public facts only.
 *
 * The chain stores a grant's scope as `keccak256(abi.encode(patient, sortedVersionIds))`. A treatment
 * grant linked to a request may cover only versions the request named (the gateway refuses any other
 * link), so the covered list is one subset of the requested ids. Trying the subsets and keeping the
 * one that reproduces the on-chain commitment gives the exact list, without asking anyone and without
 * storing anything. It is exact or nothing: when no subset matches (or there are too many to try), the
 * result is null and the caller says the list is not known.
 */
import { computeScopeCommitment, type Bytes32 } from "../types/models";

/** 2^12 − 1 = 4095 commitments at most; a request rarely names more than a few versions. */
export const MAX_SUBSET_CANDIDATES = 12;

export function matchScopeSubset(patient: string, candidates: readonly string[], commitment: string, max = MAX_SUBSET_CANDIDATES): Bytes32[] | null {
  const ids = [...new Set(candidates.map((c) => c.toLowerCase()))];
  if (ids.length === 0 || ids.length > max) return null;
  const want = commitment.toLowerCase();
  // Largest subsets first: an approval usually keeps most of what was asked.
  const masks = Array.from({ length: (1 << ids.length) - 1 }, (_, i) => i + 1).sort((a, b) => popcount(b) - popcount(a));
  for (const mask of masks) {
    const subset = ids.filter((_, i) => mask & (1 << i));
    try {
      if (computeScopeCommitment(patient, subset).toLowerCase() === want) return subset as Bytes32[];
    } catch {
      return null;
    }
  }
  return null;
}

function popcount(n: number): number {
  let c = 0;
  for (let x = n; x; x &= x - 1) c++;
  return c;
}
