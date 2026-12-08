import { useCallback, useEffect, useMemo, useState } from "react";
import { listGrants, revokeGrant, type GrantRow } from "../chain/grants";
import { recallGrant, versionLabels } from "../chain/grantMemory";
import { matchScopeSubset } from "../chain/scopeMatch";
import { USE_MOCK, loadPatientRecords } from "../api/records";
import { loadAccessRequests, type AccessRequestItem } from "../api/requests";
import { Tabs, tabPanelProps } from "./Tabs";
import type { TxState } from "../chain/transactions";
import { GRANT_STATUS_LABEL, GrantStatus, PURPOSE_LABEL, Purpose, computeScopeCommitment, type Address, type Bytes32, type HealthRecord } from "../types/models";
import { formatEpoch, shortHex } from "./format";
import { Modal } from "./Modal";
import { Recipient, recipientName } from "./Recipient";
import { EmptyState, Loading, ServiceUnavailable } from "./StatusMessage";
import { TxProgress } from "./TxProgress";

type LoadState =
  | { kind: "loading" }
  | { kind: "ready"; rows: GrantRow[] }
  | { kind: "unavailable"; detail: string };

type TabId = "active" | "expired" | "revoked";
const SECTIONS: { id: TabId; status: GrantStatus; title: string; hint: string; empty: string }[] = [
  { id: "active", status: GrantStatus.Active, title: "Active", hint: "These people can currently receive the items listed.", empty: "Nobody can receive your records right now." },
  { id: "expired", status: GrantStatus.Expired, title: "Expired", hint: "The end date has passed. No new releases are possible.", empty: "No permission has reached its end date." },
  { id: "revoked", status: GrantStatus.Revoked, title: "Revoked", hint: "You ended these early. No new releases are possible.", empty: "You have not ended any permission early." },
];

/**
 * The version list behind a grant, from public facts only and only if it reproduces the grant's
 * commitment on the chain: the list remembered in this session, the versions of the treatment request
 * the grant was linked to, or a research request's terms. Nothing is written to browser storage.
 */
function itemsFor(grant: GrantRow["grant"], requests: AccessRequestItem[]): Bytes32[] | null {
  const memory = recallGrant(grant.grantId, grant.owner, grant.scopeCommitment);
  if (memory) return memory.versionIds;
  const linked = requests.find((r) => r.kind === "treatment" && r.grantId?.toLowerCase() === grant.grantId.toLowerCase());
  if (linked) {
    const m = matchScopeSubset(grant.owner, linked.versionIds, grant.scopeCommitment);
    if (m) return m;
  }
  for (const r of requests) {
    if (r.kind !== "research" || !r.scopeCommitment || r.scopeCommitment.toLowerCase() !== grant.scopeCommitment.toLowerCase()) continue;
    try {
      if (computeScopeCommitment(grant.owner, r.versionIds).toLowerCase() === grant.scopeCommitment.toLowerCase()) return r.versionIds;
    } catch {
      /* not this one */
    }
  }
  return null;
}

/** "Shared with others": every grant the patient created, by on-chain status, one tab per status. */
export function GrantList({ patient, refreshKey }: { patient: Address; refreshKey: number }) {
  const [load, setLoad] = useState<LoadState>({ kind: "loading" });
  const [target, setTarget] = useState<GrantRow | null>(null);
  const [tx, setTx] = useState<TxState>({ phase: "idle" });
  const [notice, setNotice] = useState<string | null>(null);
  const [tab, setTab] = useState<TabId>("active");
  // Titles for the version ids, from the records this session may read (never stored).
  const [records, setRecords] = useState<HealthRecord[]>([]);
  // The patient's requests (gateway): their version lists name what a linked grant covers.
  const [requests, setRequests] = useState<AccessRequestItem[]>([]);

  const refresh = useCallback(async () => {
    setLoad({ kind: "loading" });
    try {
      // Loaded together so the titles are there when the list appears; without them the ids stay opaque.
      const [{ rows }, recs, reqs] = await Promise.all([
        listGrants(patient),
        loadPatientRecords().catch(() => [] as HealthRecord[]),
        USE_MOCK ? Promise.resolve([] as AccessRequestItem[]) : loadAccessRequests().catch(() => [] as AccessRequestItem[]),
      ]);
      setRecords(recs);
      setRequests(reqs.filter((r) => !r.demo));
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
      setNotice(`Access for ${recipientName(target.grant.grantee) ?? shortHex(target.grant.grantee, 8, 6)} was revoked. Future releases are blocked.`);
      setTarget(null);
      await refresh();
    }
  }

  const grouped = useMemo(() => {
    if (load.kind !== "ready") return null;
    return SECTIONS.map((s) => ({ ...s, rows: load.rows.filter((r) => r.status === s.status).sort((a, b) => b.grant.grantedAt - a.grant.grantedAt) }));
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
  const section = grouped!.find((g) => g.id === tab)!;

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

      <Tabs<TabId>
        label="Permissions by status"
        idBase="shared"
        value={tab}
        onChange={setTab}
        items={grouped!.map((g) => ({ id: g.id, label: g.title, count: g.rows.length }))}
      />

      <section {...tabPanelProps("shared", section.id)} className="group" data-group={section.id}>
        {section.rows.length === 0 ? (
          <p className="small muted">{section.empty}</p>
        ) : (
          <>
            <p className="small muted">{section.hint}</p>
            <ul className="grant-rows">
              {section.rows.map(({ grant, status }) => {
                const ids = itemsFor(grant, requests);
                const statusLabel = GRANT_STATUS_LABEL[status];
                return (
                  <li key={grant.grantId} className={`grant-row item-grant-${statusLabel.toLowerCase()}`} data-grant-id={grant.grantId.toLowerCase()}>
                    <div className="grant-who">
                      <Recipient address={grant.grantee} />
                      <span className="small muted">
                        <span className={`badge badge-${grant.purpose === Purpose.Research ? "research" : "treatment"}`}>{PURPOSE_LABEL[grant.purpose]}</span>{" "}
                        <span className={`badge badge-${statusLabel.toLowerCase()}`}>{statusLabel}</span>
                      </span>
                    </div>
                    <div className="small">
                      <span className="muted">Shared on</span>
                      <br />
                      {formatEpoch(grant.grantedAt)}
                    </div>
                    <div className="small">
                      <span className="muted">{status === GrantStatus.Revoked ? "Revoked on" : status === GrantStatus.Expired ? "Expired on" : "Expires"}</span>
                      <br />
                      <strong>{formatEpoch(status === GrantStatus.Revoked ? grant.revokedAt : grant.expiresAt)}</strong>
                    </div>
                    <div className="grant-actions">
                      {status === GrantStatus.Active && (
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => openRevoke({ grant, status })}>
                          Stop sharing
                        </button>
                      )}
                    </div>
                    <div className="grant-items" data-items={ids ? ids.length : "unknown"}>
                      {ids ? (
                        <ul className="plain-list chip-list" aria-label="Record versions in this permission">
                          {versionLabels(ids, records).map((l, i) => (
                            <li key={ids[i]} className="chip">{l}</li>
                          ))}
                        </ul>
                      ) : (
                        <span className="small muted" title="The chain keeps only a fingerprint of the list. Items are named when you shared them in this session or when the permission answers a request; otherwise only the gateway knows them.">
                          Items not shown: kept only for the session in which you shared.
                        </span>
                      )}
                    </div>
                    <details className="tech">
                      <summary>Technical details</summary>
                      <dl className="kv small">
                        <dt>Grant ID</dt>
                        <dd className="mono" title={grant.grantId}>{shortHex(grant.grantId, 12, 10)}</dd>
                        <dt>Scope commitment</dt>
                        <dd className="mono" title={grant.scopeCommitment}>{shortHex(grant.scopeCommitment, 12, 10)}</dd>
                      </dl>
                    </details>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>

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
