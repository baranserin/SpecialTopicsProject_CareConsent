import { useCallback, useEffect, useMemo, useState } from "react";
import { listGrants, revokeGrant, type GrantRow } from "../chain/grants";
import { recallGrant, versionLabels } from "../chain/grantMemory";
import { loadPatientRecords } from "../api/records";
import type { TxState } from "../chain/transactions";
import { GRANT_STATUS_LABEL, GrantStatus, PURPOSE_LABEL, type Address, type HealthRecord } from "../types/models";
import { formatEpoch, shortHex } from "./format";
import { Modal } from "./Modal";
import { Recipient, recipientName } from "./Recipient";
import { EmptyState, Loading, ServiceUnavailable } from "./StatusMessage";
import { TxProgress } from "./TxProgress";

type LoadState =
  | { kind: "loading" }
  | { kind: "ready"; rows: GrantRow[] }
  | { kind: "unavailable"; detail: string };

const SECTIONS: { status: GrantStatus; title: string; hint: string }[] = [
  { status: GrantStatus.Active, title: "Active", hint: "These people can currently receive the items listed." },
  { status: GrantStatus.Expired, title: "Expired", hint: "The end date has passed. No new releases are possible." },
  { status: GrantStatus.Revoked, title: "Revoked", hint: "You ended these early. No new releases are possible." },
];

/** "Shared with others": every grant the patient created, grouped by its on-chain status. */
export function GrantList({ patient, refreshKey }: { patient: Address; refreshKey: number }) {
  const [load, setLoad] = useState<LoadState>({ kind: "loading" });
  const [target, setTarget] = useState<GrantRow | null>(null);
  const [tx, setTx] = useState<TxState>({ phase: "idle" });
  const [notice, setNotice] = useState<string | null>(null);
  // Titles for the remembered version ids, from the records this session may read (never stored).
  const [records, setRecords] = useState<HealthRecord[]>([]);

  const refresh = useCallback(async () => {
    setLoad({ kind: "loading" });
    try {
      // Loaded together so the titles are there when the list appears; without them the ids stay opaque.
      const [{ rows }, recs] = await Promise.all([listGrants(patient), loadPatientRecords().catch(() => [] as HealthRecord[])]);
      setRecords(recs);
      setLoad({ kind: "ready", rows });
    } catch {
      setLoad({
        kind: "unavailable",
        detail: "Your grants could not be read from the chain. Check that Anvil is running and the contracts are deployed.",
      });
    }
  }, [patient]);

  useEffect(() => {
    void refresh();
  }, [refresh, refreshKey]);

  const busy = tx.phase === "awaiting-signature" || tx.phase === "pending";

  function openRevoke(row: GrantRow) {
    setTx({ phase: "idle" });
    setTarget(row);
  }

  async function confirmRevoke() {
    if (!target) return;
    const result = await revokeGrant(target.grant.grantId, patient, setTx);
    if (result.phase === "confirmed") {
      setNotice(`Access for ${shortHex(target.grant.grantee, 8, 6)} was revoked. Future releases are blocked.`);
      setTarget(null);
      await refresh();
    }
  }

  const grouped = useMemo(() => {
    if (load.kind !== "ready") return null;
    return SECTIONS.map((s) => ({ ...s, rows: load.rows.filter((r) => r.status === s.status) }));
  }, [load]);

  if (load.kind === "loading") return <Loading label="Loading what you shared…" />;
  if (load.kind === "unavailable") return <ServiceUnavailable detail={load.detail} onRetry={() => void refresh()} />;
  if (load.rows.length === 0) {
    return (
      <EmptyState
        title="You have not shared anything yet"
        detail="When you share records with someone, the permission appears here. You can end it at any time."
      />
    );
  }

  return (
    <section className="panel" aria-labelledby="grants-heading">
      <header className="panel-head">
        <div className="row">
          <h2 id="grants-heading">Permissions</h2>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => void refresh()}>
            Refresh
          </button>
        </div>
        <p className="small muted">
          Ending access stops future releases through CareConsent. It cannot recall copies a recipient already received.
        </p>
        {notice && (
          <p className="notice notice-ok" role="status">
            {notice}
          </p>
        )}
      </header>

      {grouped?.map((section) => (
        <section key={section.status} className="group" aria-labelledby={`grp-${section.status}`}>
          <h3 id={`grp-${section.status}`} className="group-title">
            {section.title} <span className="count">{section.rows.length}</span>
          </h3>
          {section.rows.length === 0 ? (
            <p className="small muted">None.</p>
          ) : (
            <>
              <p className="small muted">{section.hint}</p>
              <ul className="item-list">
                {section.rows.map(({ grant, status }) => {
                  const memory = recallGrant(grant.grantId, patient, grant.scopeCommitment);
                  return (
                    <li key={grant.grantId} className={`item item-grant-${GRANT_STATUS_LABEL[status].toLowerCase()}`}>
                      <div className="row item-head">
                        <strong>
                          <Recipient address={grant.grantee} />
                        </strong>
                        <span className={`badge badge-${GRANT_STATUS_LABEL[status].toLowerCase()}`}>
                          {GRANT_STATUS_LABEL[status]}
                        </span>
                      </div>
                      <dl className="kv small">
                        <dt>Purpose</dt>
                        <dd>{PURPOSE_LABEL[grant.purpose]}</dd>
                        <dt>Items</dt>
                        <dd>
                          {memory ? (
                            <ul className="plain-list">
                              {versionLabels(memory.versionIds, records).map((l, i) => (
                                <li key={memory.versionIds[i]}>{l}</li>
                              ))}
                            </ul>
                          ) : (
                            <span className="muted">
                              The list of items is not stored on the chain. This browser keeps it only for the session in which you shared.
                            </span>
                          )}
                        </dd>
                        <dt>Shared on</dt>
                        <dd>{formatEpoch(grant.grantedAt)}</dd>
                        <dt>{status === GrantStatus.Revoked ? "Revoked on" : status === GrantStatus.Expired ? "Expired on" : "Expires"}</dt>
                        <dd>{formatEpoch(status === GrantStatus.Revoked ? grant.revokedAt : grant.expiresAt)}</dd>
                      </dl>
                      <details className="tech">
                        <summary>Technical details</summary>
                        <dl className="kv small">
                          <dt>Grant ID</dt>
                          <dd className="mono" title={grant.grantId}>{shortHex(grant.grantId, 12, 10)}</dd>
                          <dt>Scope commitment</dt>
                          <dd className="mono" title={grant.scopeCommitment}>{shortHex(grant.scopeCommitment, 12, 10)}</dd>
                        </dl>
                      </details>
                      {status === GrantStatus.Active && (
                        <div>
                          <button type="button" className="btn btn-outline btn-sm" onClick={() => openRevoke({ grant, status })}>
                            Stop sharing…
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </section>
      ))}

      {target && (
        <Modal title="Stop sharing" locked={busy} onClose={() => setTarget(null)}>
          <div className="wizard">
            <h3>Stop sharing with {recipientName(target.grant.grantee) ?? shortHex(target.grant.grantee, 8, 6)}?</h3>
            <ul className="fact-list">
              <li>
                <strong>What happens:</strong> once the chain confirms it, the gateway refuses every new request under
                this permission, including a response that is still being prepared.
              </li>
              <li>
                <strong>What does not happen:</strong> copies the recipient already received or downloaded are not
                recalled. CareConsent cannot control them.
              </li>
              <li>
                <strong>Can it be undone?</strong> No. To share again you create a new permission.
              </li>
            </ul>
            <TxProgress state={tx} />
            <div className="wizard-actions">
              <button type="button" className="btn btn-outline" onClick={() => setTarget(null)} disabled={busy}>
                Keep sharing
              </button>
              <button type="button" className="btn btn-danger" onClick={() => void confirmRevoke()} disabled={busy}>
                {busy ? "Waiting…" : tx.phase === "idle" ? "Stop sharing in MetaMask" : "Try again"}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}
