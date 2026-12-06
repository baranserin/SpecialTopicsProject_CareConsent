/**
 * Why a sent transaction is not confirmed yet. Pure rules, unit tested; `runTransaction` feeds them
 * with what the chain reports while it waits for the receipt.
 *
 * On a local Anvil node a valid transaction is mined at once, so a long wait means something is
 * wrong. The most common cause is a nonce gap: the chain was reset or rolled back while MetaMask kept
 * its own count, so MetaMask numbers the transaction higher than the chain expects and the node
 * queues it forever.
 */

/** Show "still waiting" after this long. */
export const SLOW_AFTER_MS = 15_000;
/** Stop waiting (the transaction may still be confirmed later) after this long. */
export const GIVE_UP_AFTER_MS = 90_000;

export interface PendingCheck {
  /** Nonce MetaMask gave the transaction. */
  txNonce: number;
  /** Transactions of the sender confirmed on chain (the next nonce the chain expects). */
  latestNonce: number | null;
  /** Same, counting transactions the node can execute next; queued ones behind a gap are not counted. */
  pendingNonce: number | null;
  /** A receipt exists for this transaction hash. */
  mined: boolean;
  elapsedMs: number;
}

export type PendingVerdict =
  | { kind: "waiting" }
  | { kind: "slow" }
  | { kind: "unreachable" }
  | { kind: "nonce-gap"; expected: number }
  | { kind: "replaced" }
  | { kind: "timeout" };

export function judgePending(c: PendingCheck): PendingVerdict {
  if (c.mined) return { kind: "waiting" }; // the receipt is there; the normal path finishes
  if (c.latestNonce === null || c.pendingNonce === null) {
    return c.elapsedMs >= GIVE_UP_AFTER_MS ? { kind: "timeout" } : { kind: "unreachable" };
  }
  // Numbered above what the chain expects and not executable next: it waits for a gap that never fills.
  if (c.txNonce > c.latestNonce && c.txNonce >= c.pendingNonce) return { kind: "nonce-gap", expected: c.latestNonce };
  // Its number is already used on chain by another transaction, and this one has no receipt.
  if (c.txNonce < c.latestNonce) return { kind: "replaced" };
  if (c.elapsedMs >= GIVE_UP_AFTER_MS) return { kind: "timeout" };
  if (c.elapsedMs >= SLOW_AFTER_MS) return { kind: "slow" };
  return { kind: "waiting" };
}

/** Final messages. Each says whether anything changed and what to do next. */
export function stuckMessage(v: PendingVerdict, txNonce: number): string {
  switch (v.kind) {
    case "nonce-gap":
      return (
        `MetaMask numbered this transaction ${txNonce}, but the chain expects number ${v.expected}, so it cannot be confirmed. ` +
        "Nothing was changed. MetaMask still counts earlier transactions that this local chain no longer has " +
        "(it was restarted or rolled back, or another local chain with the same chain ID was used). To fix it once: open MetaMask itself, " +
        "select this account and, in MetaMask's own network menu, the local network (chain 31337). The reset applies only to that " +
        "account and to the wallet's selected network, which can differ from the network this site is connected to. " +
        "Then open Settings › Developer tools › Delete activity and nonce data " +
        "(older versions: Settings › Advanced › Clear activity tab data), " +
        "close and reopen the browser, and try again. Retrying before that only queues another transaction. " +
        "The queued transaction stays in the local node until whoever runs Anvil drops it, so it is not confirmed later."
      );
    case "replaced":
      return (
        "Another transaction with the same number was confirmed instead (it may have been sped up or cancelled in MetaMask), " +
        "so this one will not be confirmed. Refresh the page to see the current state before trying again."
      );
    case "timeout":
      return (
        `This transaction was not confirmed within ${Math.round(GIVE_UP_AFTER_MS / 1000)} seconds. It may still be confirmed later. ` +
        "Check that Anvil is running, then refresh the page and look at the current state before trying again, so nothing is done twice."
      );
    default:
      return "";
  }
}
