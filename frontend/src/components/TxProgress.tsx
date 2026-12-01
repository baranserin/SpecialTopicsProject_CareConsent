import type { TxState } from "../chain/transactions";
import { shortHex } from "./format";

/**
 * Shows the phase of a MetaMask transaction (design doc §3.3). Renders nothing while idle.
 * Every non-success message says whether anything changed, so the patient never has to guess.
 */
export function TxProgress({ state }: { state: TxState }) {
  switch (state.phase) {
    case "idle":
      return null;
    case "awaiting-signature":
      return (
        <p className="notice notice-info" role="status">
          Waiting for your approval in MetaMask. Nothing happens until you confirm there.
        </p>
      );
    case "pending":
      return (
        <div className={`notice ${state.notice ? "notice-warn" : "notice-info"}`} role="status">
          <p>
            Sent. Waiting for the chain to confirm. Keep this window open.{" "}
            <span className="mono" title={state.hash}>{shortHex(state.hash, 10, 8)}</span>
          </p>
          {state.notice === "slow" && (
            <p className="tx-hint">
              This is taking longer than usual; the local chain normally confirms at once. Nothing is shown as changed
              until it is confirmed. CareConsent keeps checking and will tell you if it cannot be confirmed.
            </p>
          )}
          {state.notice === "unreachable" && (
            <p className="tx-hint">
              The local chain is not answering. Check that Anvil is running. CareConsent keeps checking.
            </p>
          )}
        </div>
      );
    case "confirmed":
      return (
        <p className="notice notice-ok" role="status">
          Confirmed in block {state.blockNumber}.
        </p>
      );
    case "rejected":
      return (
        <p className="notice notice-warn" role="alert">
          You declined the request in MetaMask. Nothing was changed. You can try again.
        </p>
      );
    case "reverted":
      return (
        <p className="notice notice-error" role="alert">
          {state.message} Nothing was changed.
        </p>
      );
    case "failed":
      return (
        <p className="notice notice-error" role="alert">
          {state.message}
          {state.hash && (
            <>
              {" "}
              <span className="mono" title={state.hash}>{shortHex(state.hash, 10, 8)}</span>
            </>
          )}
        </p>
      );
  }
}
