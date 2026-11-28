import type { UseWallet } from "../wallet/useWallet";
import { EXPECTED_CHAIN_ID, NETWORK_NAME } from "../wallet/wallet";

/** Warning bar when MetaMask is on another chain, plus wallet errors. */
export function WalletNotices({ wallet }: { wallet: UseWallet }) {
  const { address, chainId, onExpectedChain, busy, error } = wallet;
  return (
    <>
      {address && !onExpectedChain && (
        <div className="banner banner-warn" role="alert">
          <span>
            Wrong network: MetaMask is on chain {chainId?.toString() ?? "unknown"}. CareConsent uses{" "}
            {NETWORK_NAME} (chain {EXPECTED_CHAIN_ID.toString()}). Signing in is disabled until you switch.
          </span>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => void wallet.switchNetwork()}
            disabled={busy !== null}
          >
            {busy === "switching" ? "Switching…" : `Switch to ${NETWORK_NAME}`}
          </button>
        </div>
      )}
      {error && (
        <div className="banner banner-error" role="alert">
          <span>{error}</span>
          <button type="button" className="link-btn" onClick={wallet.clearError}>
            Dismiss
          </button>
        </div>
      )}
    </>
  );
}
