import { useEffect, useRef, useState } from "react";
import { TX_CONFIRMED_EVENT } from "../chain/transactions";
import { Icon } from "./icons";

interface Toast {
  id: number;
  title: string;
  detail: string;
}

const SHOW_MS = 6000;

/** What the person did, in their words (the transaction labels are technical). */
const DONE: Record<string, string> = {
  "Create grant": "Permission created",
  "Revoke grant": "Sharing stopped",
  "Refuse research request": "Research request refused",
  "Fund research request": "Research request funded",
  "Refund expired request": "Credits refunded",
};

/**
 * Confirmation toasts for transactions the chain has confirmed (never before). The region is a polite
 * live region; each toast can be dismissed and leaves by itself after a few seconds. Errors are not
 * toasted: they stay next to the action that failed, where the person can act on them.
 */
export function Toasts() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const next = useRef(1);

  useEffect(() => {
    const onTx = (e: Event) => {
      const d = (e as CustomEvent<{ blockNumber?: number; label?: string }>).detail ?? {};
      const id = next.current++;
      setToasts((t) => [...t.slice(-2), { id, title: (d.label && DONE[d.label]) ?? "Transaction confirmed", detail: d.blockNumber ? `Recorded on the chain in block ${d.blockNumber}.` : "Recorded on the chain." }]);
      window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), SHOW_MS);
    };
    window.addEventListener(TX_CONFIRMED_EVENT, onTx);
    return () => window.removeEventListener(TX_CONFIRMED_EVENT, onTx);
  }, []);

  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="toast">
          <Icon name="done" size={18} />
          <span>
            <strong>{t.title}</strong>
            {t.detail}
          </span>
          <button type="button" className="toast-close" aria-label="Dismiss notification" onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))}>
            <Icon name="close" size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
