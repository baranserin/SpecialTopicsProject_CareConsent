import { useCallback, useEffect, useState } from "react";
import { loadReceipts } from "../api/receipts";
import { ServiceUnavailableError } from "../api/records";
import { receiptDigest, reconcileReceipt, type Reconciliation } from "../chain/receipts";
import { PURPOSE_LABEL, type AccessReceipt } from "../types/models";
import { formatEpoch, shortHex } from "./format";
import { EmptyState, Loading, ServiceUnavailable } from "./StatusMessage";

type LoadState =
  | { kind: "loading" }
  | { kind: "ready"; receipts: AccessReceipt[] }
  | { kind: "unavailable"; detail: string };

const RECON_TEXT: Record<Reconciliation["kind"], { label: string; badge: string; note: string }> = {
  matched: {
    label: "Matches chain",
    badge: "badge-active",
    note: "The receipt matches the commitment confirmed on chain.",
  },
  altered: {
    label: "Receipt altered",
    badge: "badge-revoked",
    note: "The stored receipt no longer matches its own commitment. Treat it as modified.",
  },
  "chain-mismatch": {
    label: "Chain differs",
    badge: "badge-revoked",
    note: "The chain holds a different commitment for this release.",
  },
  "not-on-chain": {
    label: "No chain event",
    badge: "badge-warn",
    note: "No ReleaseRecorded event was found for this release (expected for demo receipts).",
  },
  unavailable: {
    label: "Chain unavailable",
    badge: "badge-warn",
    note: "The chain could not be read, so this receipt was not verified. Try again.",
  },
};

/** P5: who received records through the gateway, with receipt-to-chain reconciliation. */
export function AccessHistory({ canVerify }: { canVerify: boolean }) {
  const [load, setLoad] = useState<LoadState>({ kind: "loading" });
  const [recon, setRecon] = useState<Record<string, Reconciliation>>({});

  const refresh = useCallback(async () => {
    setLoad({ kind: "loading" });
    setRecon({});
    try {
      const receipts = await loadReceipts();
      setLoad({ kind: "ready", receipts });
      if (canVerify) {
        for (const r of receipts) {
          void reconcileReceipt(r).then((res) => setRecon((prev) => ({ ...prev, [r.releaseId]: res })));
        }
      }
    } catch (e) {
      setLoad({
        kind: "unavailable",
        detail: e instanceof ServiceUnavailableError ? e.message : "The access history could not be loaded.",
      });
    }
  }, [canVerify]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  if (load.kind === "loading") return <Loading label="Loading access history…" />;
  if (load.kind === "unavailable") return <ServiceUnavailable detail={load.detail} onRetry={() => void refresh()} />;
  if (load.receipts.length === 0) {
    return (
      <EmptyState
        title="No releases yet"
        detail="No recipient has received your records through the gateway. This is not an error."
      />
    );
  }

  return (
    <section className="panel" aria-labelledby="history-heading">
      <header className="panel-head">
        <h2 id="history-heading">Access history ({load.receipts.length})</h2>
        <p className="small muted">
          Each entry is an authorised release <em>attempt</em> recorded by the gateway. It does not prove that a person
          read the data, and copies already downloaded cannot be recalled. Receipts here are synthetic demo data.
        </p>
      </header>
      <ul className="grant-list">
        {load.receipts.map((r) => {
          // The local integrity check needs no chain, so a modified receipt is flagged even offline.
          const localAltered = r.details !== undefined && receiptDigest(r.details) !== r.receiptCommitment;
          const res: Reconciliation | undefined = recon[r.releaseId] ?? (localAltered ? { kind: "altered" } : undefined);
          const info = res ? RECON_TEXT[res.kind] : null;
          return (
            <li key={r.releaseId} className="grant-item">
              <div className="row">
                <span className="mono" title={r.releaseId}>{shortHex(r.releaseId, 10, 6)}</span>
                <span className={`badge ${r.details?.outcome === "delivery-unconfirmed" ? "badge-warn" : "badge-released"}`}>
                  {r.details?.outcome === "delivery-unconfirmed" ? "Attempted · delivery unconfirmed" : "Released"}
                </span>
              </div>
              <dl className="kv small">
                <dt>Recipient</dt>
                <dd className="mono" title={r.grantee}>{shortHex(r.grantee, 8, 6)}</dd>
                <dt>Purpose</dt>
                <dd>{PURPOSE_LABEL[r.purpose]}</dd>
                <dt>Versions</dt>
                <dd>{r.details ? `${r.details.versionIds.length} version(s)` : "details unavailable"}</dd>
                <dt>Time</dt>
                <dd>{formatEpoch(r.recordedAt)}</dd>
                <dt>Commitment</dt>
                <dd className="mono" title={r.receiptCommitment}>{shortHex(r.receiptCommitment, 10, 8)}</dd>
                <dt>Chain check</dt>
                <dd>
                  {!canVerify && !info ? (
                    <span className="muted">Connect to Anvil to verify</span>
                  ) : info ? (
                    <span title={info.note}>
                      <span className={`badge ${info.badge}`}>{info.label}</span> <span className="muted">{info.note}</span>
                    </span>
                  ) : (
                    <span className="muted">Checking…</span>
                  )}
                </dd>
              </dl>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
