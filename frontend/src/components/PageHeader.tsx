import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { pageIcon } from "../app/nav";
import { useSession } from "../app/session";
import { useWorkspace } from "../app/workspace";
import { gatewayReachable, onGatewayReachability } from "../api/gateway";
import { USE_MOCK } from "../api/records";
import { CHAIN_MOVED_EVENT, TX_CONFIRMED_EVENT } from "../chain/transactions";
import { getBrowserProvider } from "../wallet/wallet";
import { Icon } from "./icons";

/**
 * Where a page's data comes from. Each becomes one status mark in the header.
 * - `gateway-live`: the page reads or writes through a gateway endpoint that exists
 * - `gateway`: the page needs a gateway endpoint that does not exist yet (features disabled)
 */
export type HeaderSource = "chain" | "gateway" | "gateway-live" | "synthetic";

interface PageHeaderProps {
  title: string;
  description?: string;
  actions?: ReactNode;
  /** The data sources the page really uses. In the demo, "chain" is shown as demo data instead. */
  sources?: HeaderSource[];
}

const TIME_FMT = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" });

/** Latest block number and chain time, read through the wallet; refreshed after each confirmed transaction. */
function useChainHead(enabled: boolean) {
  const [head, setHead] = useState<{ block: number; time: number } | "error" | null>(null);
  const read = useCallback(async (atLeast?: number) => {
    try {
      const provider = getBrowserProvider();
      let b = await provider.getBlock("latest");
      // A page that knows of a newer block (the gateway anchored or settled in it) passes its number: the
      // wallet's "latest" can still be an older block, while a block asked for by number comes from the node.
      if (b && atLeast !== undefined && atLeast > b.number) b = (await provider.getBlock(atLeast)) ?? b;
      setHead(b ? { block: b.number, time: b.timestamp } : "error");
    } catch {
      setHead("error");
    }
  }, []);
  useEffect(() => {
    if (!enabled) return;
    void read();
    const onTx = (e: Event) => {
      const n = (e as CustomEvent<{ blockNumber?: number } | undefined>).detail?.blockNumber;
      void read(typeof n === "number" ? n : undefined);
    };
    window.addEventListener(TX_CONFIRMED_EVENT, onTx);
    window.addEventListener(CHAIN_MOVED_EVENT, onTx);
    return () => {
      window.removeEventListener(TX_CONFIRMED_EVENT, onTx);
      window.removeEventListener(CHAIN_MOVED_EVENT, onTx);
    };
  }, [enabled, read]);
  return head;
}

function ChainMark({ live }: { live: boolean }) {
  const head = useChainHead(live);
  if (!live) {
    return (
      <li className="ph-mark ph-mark-off">
        <span className="ph-dot" aria-hidden="true" />
        Chain · not connected
      </li>
    );
  }
  if (head === "error") {
    return (
      <li className="ph-mark ph-mark-bad">
        <span className="ph-dot" aria-hidden="true" />
        Chain · not reachable
      </li>
    );
  }
  return (
    <li className="ph-mark ph-mark-ok" title="The latest block's time on the local chain. Permission end dates and time left use this chain time, not your computer's clock.">
      <span className="ph-dot" aria-hidden="true" />
      <span className="num">{head ? `Chain · block ${head.block} · chain time ${TIME_FMT.format(new Date(head.time * 1000))} UTC` : "Chain · reading…"}</span>
    </li>
  );
}

const CLOCK_FMT = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });

/** Re-renders when the gateway becomes reachable or unreachable, and once a minute for the session end. */
function useGatewayView(): { reachable: boolean | null; now: number } {
  const [, bump] = useState(0);
  useEffect(() => {
    const off = onGatewayReachability(() => bump((n) => n + 1));
    const t = window.setInterval(() => bump((n) => n + 1), 30_000);
    return () => {
      off();
      window.clearInterval(t);
    };
  }, []);
  return { reachable: gatewayReachable(), now: Date.now() };
}

/** Gateway session state for pages that use a real gateway endpoint. */
function GatewayMark() {
  const { wallet } = useSession();
  const s = wallet.session;
  const view = useGatewayView();
  if (USE_MOCK) {
    return (
      <li className="ph-mark ph-mark-warn" title="This setup uses synthetic records (VITE_USE_MOCK). Nothing is sent to a gateway.">
        <span className="ph-dot" aria-hidden="true" />
        Gateway · not connected (synthetic setup)
      </li>
    );
  }
  if (s?.verifiedBy !== "gateway") {
    return (
      <li className="ph-mark ph-mark-bad">
        <span className="ph-dot" aria-hidden="true" />
        Gateway · not signed in
      </li>
    );
  }
  if (view.reachable === false) {
    return (
      <li className="ph-mark ph-mark-bad" title="The last request did not reach the gateway. Your session is kept; pages retry when you try again.">
        <span className="ph-dot" aria-hidden="true" />
        Gateway · not reachable
      </li>
    );
  }
  if (s.expiresAt.getTime() <= view.now) {
    return (
      <li className="ph-mark ph-mark-bad">
        <span className="ph-dot" aria-hidden="true" />
        Gateway · session ended, sign in again
      </li>
    );
  }
  return (
    <li className="ph-mark ph-mark-ok" title="Signed in on the gateway with your wallet signature. This is when your gateway session ends (30 minutes after sign-in), not when a permission ends.">
      <span className="ph-dot" aria-hidden="true" />
      <span className="num">Gateway · signed in · session ends {CLOCK_FMT.format(s.expiresAt)} UTC</span>
    </li>
  );
}

/**
 * The page's title band: the menu icon in the workspace colour, one h1, a one-line description, the
 * page actions, and status marks for the data sources the page really uses (chain head, gateway
 * connection, synthetic records). Every page starts with exactly one.
 */
export function PageHeader({ title, description, actions, sources = [] }: PageHeaderProps) {
  const { role, mode, live } = useWorkspace();
  const { pathname } = useLocation();
  const demo = mode === "demo";
  return (
    <header className="page-head">
      <span className="page-head-icon" aria-hidden="true">
        <Icon name={pageIcon(pathname, role)} size={22} />
      </span>
      <div className="page-head-text">
        <h1>{title}</h1>
        {description && <p>{description}</p>}
        {(sources.length > 0 || demo) && (
          <ul className="ph-marks" aria-label="Data sources">
            {demo ? (
              <li className="ph-mark ph-mark-demo">
                <span className="ph-dot" aria-hidden="true" />
                Demo · synthetic data, no chain or wallet
              </li>
            ) : (
              sources.includes("chain") && <ChainMark live={live} />
            )}
            {!demo && sources.includes("synthetic") && (
              <li className="ph-mark ph-mark-demo">
                <span className="ph-dot" aria-hidden="true" />
                Records · synthetic
              </li>
            )}
            {!demo && sources.includes("gateway-live") && <GatewayMark />}
            {sources.includes("gateway") &&
              (USE_MOCK || demo ? (
                <li className="ph-mark ph-mark-warn" title="The gateway API is not connected in this setup. Features that need it are disabled and labelled.">
                  <span className="ph-dot" aria-hidden="true" />
                  Gateway · not connected
                </li>
              ) : (
                <li className="ph-mark ph-mark-warn" title="The gateway does not offer this feature yet. Actions that need it are disabled and labelled.">
                  <span className="ph-dot" aria-hidden="true" />
                  Gateway · feature not available yet
                </li>
              ))}
          </ul>
        )}
      </div>
      {actions && <div className="page-head-actions">{actions}</div>}
    </header>
  );
}
