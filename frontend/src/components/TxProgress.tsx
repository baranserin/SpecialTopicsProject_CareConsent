import type { TxState } from "../chain/transactions";
import { shortHex } from "./format";
import { Icon } from "./icons";

type StepState = "todo" | "now" | "done" | "bad";

/** Where each phase sits on the three steps: sign in MetaMask, sent to the chain, confirmed. */
function steps(state: TxState): [StepState, StepState, StepState] {
  switch (state.phase) {
    case "awaiting-signature":
      return ["now", "todo", "todo"];
    case "pending":
      return ["done", "now", "todo"];
    case "confirmed":
      return ["done", "done", "done"];
    case "rejected":
      return ["bad", "todo", "todo"];
    case "reverted":
      return ["done", "done", "bad"];
    case "failed":
      return ["done", "bad", "todo"];
    default:
      return ["todo", "todo", "todo"];
  }
}

const LABELS = ["Sign in MetaMask", "Sent to the chain", "Confirmed"];

function Steps({ state }: { state: TxState }) {
  const s = steps(state);
  return (
    <ol className="txp-steps" aria-hidden="true">
      {LABELS.map((label, i) => (
        <li key={label} className={`txp-step is-${s[i]}`}>
          <span className="txp-dot">
            {s[i] === "done" ? <Icon name="check" size={12} /> : s[i] === "bad" ? <Icon name="close" size={12} /> : s[i] === "now" ? <span className="spinner" /> : i + 1}
          </span>
          {label}
        </li>
      ))}
    </ol>
  );
}

/**
 * Shows the phase of a MetaMask transaction (design doc §3.3). Renders nothing while idle.
 * Every non-success message says whether anything changed, so the patient never has to guess.
 * The step row is visual only; the sentence below it carries the meaning for screen readers.
 */
export function TxProgress({ state }: { state: TxState }) {
  if (state.phase === "idle") return null;
  let body;
  switch (state.phase) {
    case "awaiting-signature":
      body = (
        <p className="notice notice-info" role="status">
          Waiting for your approval in MetaMask. Nothing happens until you confirm there.
        </p>
      );
      break;
    case "pending":
      body = (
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
      break;
    case "confirmed":
      body = (
        <p className="notice notice-ok" role="status">
          Confirmed in block {state.blockNumber}.
        </p>
      );
      break;
    case "rejected":
      body = (
        <p className="notice notice-warn" role="alert">
          You declined the request in MetaMask. Nothing was changed. You can try again.
        </p>
      );
      break;
    case "reverted":
      body = (
        <p className="notice notice-error" role="alert">
          {state.message} Nothing was changed.
        </p>
      );
      break;
    case "failed":
      body = (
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
      break;
  }
  return (
    <div className="txp">
      <Steps state={state} />
      {body}
    </div>
  );
}
