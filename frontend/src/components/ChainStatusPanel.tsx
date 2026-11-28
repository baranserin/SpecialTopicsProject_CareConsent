import { useCallback, useEffect, useRef, useState } from "react";
import { formatEther } from "ethers";
import { readChainStatus, type ChainStatus } from "../chain/chainStatus";
import { CONTRACT_ADDRESSES, CONTRACT_NAMES } from "../chain/contracts";
import { TX_CONFIRMED_EVENT } from "../chain/transactions";
import { getBrowserProvider, NETWORK_NAME } from "../wallet/wallet";
import type { UseWallet } from "../wallet/useWallet";
import { formatEpoch, shortHex } from "./format";

type Check =
  | { kind: "idle" }
  | { kind: "checking" }
  | { kind: "ok"; status: ChainStatus }
  | { kind: "unreachable" };

/**
 * One-line chain status. Details (chain time, balance, contract addresses) are expandable.
 * It refreshes when the wallet changes, after every confirmed transaction and when the tab regains
 * focus, so the block number never goes stale. Problems open the details automatically.
 */
export function ChainStatusPanel({ wallet }: { wallet: UseWallet }) {
  const { address, chainId, onExpectedChain } = wallet;
  const [check, setCheck] = useState<Check>({ kind: "idle" });
  const seq = useRef(0);

  /** `quiet` keeps the previous values on screen while re-reading (no flicker after a transaction). */
  const refresh = useCallback(
    async (quiet = false) => {
      if (!address || !onExpectedChain) return;
      const mine = ++seq.current;
      if (!quiet) setCheck({ kind: "checking" });
      try {
        const status = await readChainStatus(getBrowserProvider(), address);
        if (mine === seq.current) setCheck({ kind: "ok", status });
      } catch {
        if (mine === seq.current) setCheck({ kind: "unreachable" });
      }
    },
    [address, onExpectedChain],
  );

  useEffect(() => {
    setCheck({ kind: "idle" });
    void refresh();
  }, [refresh, chainId]);

  useEffect(() => {
    const onConfirmed = () => void refresh(true);
    const onFocus = () => void refresh(true);
    window.addEventListener(TX_CONFIRMED_EVENT, onConfirmed);
    window.addEventListener("focus", onFocus);
    return () => {
      window.removeEventListener(TX_CONFIRMED_EVENT, onConfirmed);
      window.removeEventListener("focus", onFocus);
    };
  }, [refresh]);

  if (!address || !onExpectedChain) return null;

  const problem = check.kind === "unreachable" || (check.kind === "ok" && !check.status.allDeployed);

  return (
    <details className="chainbar" open={problem}>
      <summary>
        <span className="chainbar-title">Network</span>
        {check.kind === "checking" && <span className="muted small">checking…</span>}
        {check.kind === "ok" && check.status.allDeployed && (
          <span className="chainbar-status" role="status">
            <span className="dot dot-ok" aria-hidden="true" /> {NETWORK_NAME} · block {check.status.blockNumber} · contracts deployed
          </span>
        )}
        {check.kind === "ok" && !check.status.allDeployed && (
          <span className="badge badge-bad" role="status">Contracts missing</span>
        )}
        {check.kind === "unreachable" && <span className="badge badge-bad" role="status">Chain not reachable</span>}
      </summary>

      <div className="chainbar-body">
        {check.kind === "unreachable" && (
          <p className="small error-text" role="alert">
            MetaMask could not reach the local chain. Start it with <code>anvil</code> and click Refresh.
          </p>
        )}

        {check.kind === "ok" && (
          <>
            {!check.status.allDeployed && (
              <p className="small error-text" role="alert">
                Some contracts are not deployed at the configured addresses. Run{" "}
                <code>contracts/script/DeployCareConsent.s.sol</code> on a fresh Anvil, or set the addresses it prints
                in <code>frontend/.env.local</code>.
              </p>
            )}
            <dl className="kv small">
              <dt>Chain time</dt>
              <dd>
                {formatEpoch(check.status.chainTime)} <span className="muted">(used for expiry, not the browser clock)</span>
              </dd>
              <dt>Your balance</dt>
              <dd>
                {Number(formatEther(check.status.ethBalanceWei)).toFixed(4)} ETH
                {check.status.testCredits !== null && <> · {check.status.testCredits.toString()} test credits</>}
              </dd>
              {CONTRACT_NAMES.map((n) => (
                <FragmentRow key={n} name={n} deployed={check.status.deployed[n]} />
              ))}
            </dl>
          </>
        )}

        <div>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => void refresh()} disabled={check.kind === "checking"}>
            Refresh
          </button>
        </div>
      </div>
    </details>
  );
}

function FragmentRow({ name, deployed }: { name: (typeof CONTRACT_NAMES)[number]; deployed: boolean }) {
  return (
    <>
      <dt>{name}</dt>
      <dd>
        <span className="mono" title={CONTRACT_ADDRESSES[name]}>{shortHex(CONTRACT_ADDRESSES[name], 8, 6)}</span>{" "}
        {deployed ? <span className="badge badge-ok">deployed</span> : <span className="badge badge-bad">no code</span>}
      </dd>
    </>
  );
}
