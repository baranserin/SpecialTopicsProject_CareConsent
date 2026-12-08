import { useCallback, useEffect, useRef, useState } from "react";
import { formatEther } from "ethers";
import { readChainStatus, type ChainStatus } from "../chain/chainStatus";
import { CONTRACT_ADDRESSES, CONTRACT_NAMES, type ContractName } from "../chain/contracts";
import { CHAIN_MOVED_EVENT, TX_CONFIRMED_EVENT } from "../chain/transactions";
import { Icon } from "../components/icons";
import { formatEpoch, shortHex } from "../components/format";
import { getBrowserProvider, NETWORK_NAME } from "../wallet/wallet";
import { useSession } from "./session";

type Check =
  | { kind: "idle" }
  | { kind: "checking" }
  | { kind: "ok"; status: ChainStatus }
  | { kind: "unreachable" };

/**
 * Topbar chip with the chain status. The popover holds chain time, balance and contract addresses.
 * It refreshes when the wallet changes, after every confirmed transaction and when the tab regains
 * focus, so the block number never goes stale.
 */
export function NetworkStatus() {
  const { wallet } = useSession();
  const { address, chainId, onExpectedChain } = wallet;
  const [check, setCheck] = useState<Check>({ kind: "idle" });
  const [open, setOpen] = useState(false);
  const seq = useRef(0);
  const root = useRef<HTMLDivElement>(null);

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
    const quiet = () => void refresh(true);
    window.addEventListener(TX_CONFIRMED_EVENT, quiet);
    window.addEventListener(CHAIN_MOVED_EVENT, quiet);
    window.addEventListener("focus", quiet);
    return () => {
      window.removeEventListener(TX_CONFIRMED_EVENT, quiet);
      window.removeEventListener(CHAIN_MOVED_EVENT, quiet);
      window.removeEventListener("focus", quiet);
    };
  }, [refresh]);

  // Close the popover on outside click or Escape.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!address) return null;

  const wrong = !onExpectedChain;
  const problem = check.kind === "unreachable" || (check.kind === "ok" && !check.status.allDeployed);
  const tone = wrong ? "warn" : problem ? "bad" : check.kind === "ok" ? "ok" : "idle";
  const label = wrong
    ? "Wrong network"
    : check.kind === "ok" && !check.status.allDeployed
      ? "Contracts missing"
      : check.kind === "unreachable"
        ? "Chain not reachable"
        : check.kind === "ok"
          ? `${NETWORK_NAME} · block ${check.status.blockNumber}`
          : "Checking network…";

  return (
    <div className="netstatus" ref={root}>
      <button
        type="button"
        className={`netstatus-chip netstatus-${tone}`}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((v) => !v)}
      >
        <span className="dot" aria-hidden="true" />
        <span className="netstatus-label num" role="status">{label}</span>
        <Icon name="chevronDown" size={14} />
      </button>

      {open && (
        <div className="popover netstatus-pop" role="dialog" aria-label="Network and contracts">
          <h2 className="popover-title">Network and contracts</h2>
          {wrong && <p className="small error-text">MetaMask is on another network. Switch to {NETWORK_NAME}.</p>}
          {check.kind === "unreachable" && (
            <p className="small error-text" role="alert">
              MetaMask could not reach the local chain. Start it with <code>anvil</code> and refresh.
            </p>
          )}
          {check.kind === "ok" && !check.status.allDeployed && (
            <p className="small error-text" role="alert">
              Some contracts are not deployed at the configured addresses. Deploy them on a fresh Anvil or set the
              addresses in <code>frontend/.env.local</code>.
            </p>
          )}
          {check.kind === "ok" && (
            <dl className="kv small">
              <dt>Chain time</dt>
              <dd>{formatEpoch(check.status.chainTime)}</dd>
              <dt>Balance</dt>
              <dd className="num">
                {Number(formatEther(check.status.ethBalanceWei)).toFixed(4)} ETH
                {check.status.testCredits !== null && <> · {check.status.testCredits.toString()} test credits</>}
              </dd>
              {CONTRACT_NAMES.map((n) => (
                <ContractRow key={n} name={n} deployed={check.status.deployed[n]} />
              ))}
            </dl>
          )}
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => void refresh()}
            disabled={check.kind === "checking" || wrong}
          >
            Refresh
          </button>
        </div>
      )}
    </div>
  );
}

function ContractRow({ name, deployed }: { name: ContractName; deployed: boolean }) {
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