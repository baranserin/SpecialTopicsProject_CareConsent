import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { GatewayAuthError } from "../../api/gateway";
import { loadAccessRequests } from "../../api/requests";
import { USE_MOCK } from "../../api/records";
import { useWorkspace } from "../../app/workspace";
import { listGrantsReceived, type GrantRow } from "../../chain/grants";
import { endingSoon, groupByStatus, timeLeft } from "../../chain/grantView";
import { listReleasesTo } from "../../chain/releases";
import { TX_CONFIRMED_EVENT } from "../../chain/transactions";
import { SentRequests, isWaiting, type SentRequestsState } from "../../components/SentRequests";
import { Tabs, tabPanelProps } from "../../components/Tabs";
import { SourceChip, StatCard } from "../../components/DataCards";
import { formatEpoch, shortHex } from "../../components/format";
import { PageHeader } from "../../components/PageHeader";
import { ExpiryTimeline } from "../../components/Charts";
import { InfoTip } from "../../components/InfoTip";
import { Recipient, recipientName } from "../../components/Recipient";
import { AccessDenied, EmptyState, Loading, ServiceUnavailable } from "../../components/StatusMessage";
import { GRANT_STATUS_LABEL, GrantStatus, PURPOSE_LABEL, type Address, type UnixSeconds } from "../../types/models";
import { NETWORK_NAME } from "../../wallet/wallet";

type Filter = "all" | "active" | "expired" | "revoked";
type Tab = "permissions" | "requests";
/** Rows shown before "Show all", so a long history does not push everything else down. */
const PAGE = 8;

type LoadState =
  | { kind: "loading" }
  | { kind: "ready"; rows: GrantRow[]; chainTime: UnixSeconds; releases: Map<string, number> }
  | { kind: "unavailable" };

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "active", label: "Active" },
  { id: "expired", label: "Expired" },
  { id: "revoked", label: "Revoked" },
];

const EMPTY_FILTER: Record<Exclude<Filter, "all">, string> = {
  active: "No permission is active right now. When a patient shares records with you, it appears here.",
  expired: "No permission has reached its end date.",
  revoked: "No patient has ended a permission early.",
};

/** C1: the permissions patients gave this clinician, read from ConsentManager. No health data. */
export function ClinicianAccessPage() {
  const { live, account, base } = useWorkspace();
  const [load, setLoad] = useState<LoadState>({ kind: "loading" });
  const [filter, setFilter] = useState<Filter>("all");
  const [showAll, setShowAll] = useState(false);
  const [sent, setSent] = useState<SentRequestsState>({ kind: "loading" });
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get("tab") === "requests" ? "requests" : "permissions";
  const setTab = (t: Tab) => setParams(t === "requests" ? { tab: "requests" } : {}, { replace: true });

  const loadSent = useCallback(async () => {
    if (USE_MOCK) return;
    setSent({ kind: "loading" });
    try {
      setSent({ kind: "ready", list: (await loadAccessRequests()).filter((r) => r.kind === "treatment" && !r.demo) });
    } catch (e) {
      setSent({ kind: "unavailable", detail: e instanceof GatewayAuthError ? e.message : "Your requests could not be loaded from the gateway." });
    }
  }, []);

  const refresh = useCallback(async (me: Address) => {
    setLoad({ kind: "loading" });
    void loadSent();
    try {
      const [{ rows, chainTime }, releases] = await Promise.all([listGrantsReceived(me), listReleasesTo(me)]);
      const perGrant = new Map<string, number>();
      for (const r of releases) perGrant.set(r.grantId, (perGrant.get(r.grantId) ?? 0) + 1);
      setLoad({ kind: "ready", rows, chainTime, releases: perGrant });
    } catch {
      setLoad({ kind: "unavailable" });
    }
  }, [loadSent]);

  useEffect(() => {
    if (!live || !account) return;
    void refresh(account);
    // Any confirmed transaction (from this tab) can change what is shown; reload then.
    const onTx = () => void refresh(account);
    window.addEventListener(TX_CONFIRMED_EVENT, onTx);
    return () => window.removeEventListener(TX_CONFIRMED_EVENT, onTx);
  }, [live, account, refresh]);

  const view = useMemo(() => {
    if (load.kind !== "ready") return null;
    const groups = groupByStatus(load.rows);
    const shown = filter === "all" ? [...groups.active, ...groups.expired, ...groups.revoked] : groups[filter];
    const byId = new Map(load.rows.map((r) => [r.grant.grantId.toLowerCase(), r]));
    return { groups, shown, byId, soon: endingSoon(load.rows, load.chainTime) };
  }, [load, filter]);
  const waitingCount = sent.kind === "ready" ? sent.list.filter(isWaiting).length : null;

  const header = (
    <PageHeader
      sources={USE_MOCK ? ["chain", "gateway"] : ["chain", "gateway-live"]}
      title="Patient access"
      description="Permissions patients have given you, read from the chain. No health data is shown on this page."
      actions={
        live && account ? (
          <button type="button" className="btn btn-outline btn-sm" onClick={() => void refresh(account)} disabled={load.kind === "loading"}>
            Refresh
          </button>
        ) : undefined
      }
    />
  );

  if (!live || !account) {
    return (
      <>
        {header}
        <AccessDenied title="Wrong network" detail={`Switch MetaMask to ${NETWORK_NAME} to see the permissions you hold.`} />
      </>
    );
  }

  const loading = load.kind === "loading";
  const counts = view?.groups;
  return (
    <>
      {header}

      <div className="stat-grid">
        <StatCard icon="shield" label="Active permissions" value={counts?.active.length ?? 0} hint="You can request these records now." source="chain" loading={loading} />
        <StatCard icon="calendar" label="Ending within 7 days" value={view?.soon.length ?? 0} hint="By chain time, not your computer's clock." source="chain" loading={loading} />
        <StatCard icon="activity" label="Expired" value={counts?.expired.length ?? 0} hint="The end date passed. No new releases." source="chain" loading={loading} />
        <StatCard icon="lock" label="Revoked" value={counts?.revoked.length ?? 0} hint="The patient ended these early." source="chain" loading={loading} />
      </div>

      <Tabs<Tab>
        label="Patient access"
        idBase="access"
        value={tab}
        onChange={setTab}
        items={[
          { id: "permissions", label: "Permissions", count: load.kind === "ready" ? load.rows.length : undefined },
          {
            id: "requests",
            label: "Sent requests",
            count: sent.kind === "ready" ? sent.list.length : undefined,
            alert: waitingCount ?? undefined,
            alertLabel: "waiting for the patient",
          },
        ]}
      />

      {tab === "requests" && (
        <section className="panel" {...tabPanelProps("access", "requests")} aria-describedby="req-help">
          <header className="panel-head">
            <div className="row">
              <h2 id="req-heading">Requests you sent</h2>
              <span className="row-tools">
                {!USE_MOCK && (
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => void loadSent()} disabled={sent.kind === "loading"}>
                    Refresh
                  </button>
                )}
                <SourceChip source={USE_MOCK ? "gateway" : "gateway-live"} />
              </span>
            </div>
            <p id="req-help" className="small muted">
              Newest first. A request gives no access by itself: the patient approves it on the chain, and may approve fewer versions than you asked for.
            </p>
          </header>
          <SentRequests state={sent} grants={view?.byId ?? new Map()} grantsReady={load.kind !== "loading"} onRetry={() => void loadSent()} />
          <p className="small"><Link className="link-btn" to={`${base}/request`}>Send a new request</Link></p>
        </section>
      )}

      {tab === "permissions" && (
      <div {...tabPanelProps("access", "permissions")} className="stack">
      {view && view.groups.active.length > 0 && load.kind === "ready" && (
        <details className="panel panel-details" open={view.groups.active.length <= 3}>
          <summary className="viz-head">
            <h2 id="tl-heading">Time left on active permissions</h2>
            <span className="small muted">{view.soon.length} end{view.soon.length === 1 ? "s" : ""} within 7 days</span>
          </summary>
          <ExpiryTimeline
            chainTime={load.chainTime}
            rows={view.groups.active.map(({ grant }) => ({
              key: grant.grantId,
              whoText: recipientName(grant.owner) ?? "Unknown wallet",
              who: <Recipient address={grant.owner} />,
              grantedAt: grant.grantedAt,
              expiresAt: grant.expiresAt,
            }))}
          />
        </details>
      )}

      <section className="panel" aria-labelledby="perm-heading">
        <header className="panel-head">
          <div className="row">
            <h2 id="perm-heading">Permissions</h2>
            <span className="row-tools">
              <InfoTip align="end">
                <p>The chain stores who may receive what, for which purpose and until when.</p>
                <p>The list of record versions in each permission is kept by the gateway, so it is not shown here.</p>
                <p>Releases counts what the gateway recorded on the chain. It is not a list of what you opened.</p>
              </InfoTip>
              <SourceChip source="chain" />
            </span>
          </div>
          {load.kind === "ready" && (
            <div className="filters" role="group" aria-label="Show permissions">
              {FILTERS.map((f) => {
                const n = f.id === "all" ? load.rows.length : view!.groups[f.id].length;
                return (
                  <button key={f.id} type="button" className={filter === f.id ? "is-on" : ""} aria-pressed={filter === f.id} onClick={() => { setFilter(f.id); setShowAll(false); }}>
                    {f.label} <span className="count num">{n}</span>
                  </button>
                );
              })}
            </div>
          )}
        </header>

        {load.kind === "loading" && <Loading label="Reading your permissions from the chain…" />}
        {load.kind === "unavailable" && (
          <ServiceUnavailable
            detail="Your permissions could not be read from the chain. Check that Anvil is running and the contracts are deployed."
            onRetry={() => void refresh(account)}
          />
        )}
        {load.kind === "ready" && load.rows.length === 0 && (
          <EmptyState
            title="No patient has shared records with you yet"
            detail="This is not an error. A patient shares from their own workspace using your wallet address; the permission then appears here."
          />
        )}
        {load.kind === "ready" && load.rows.length > 0 && view!.shown.length === 0 && filter !== "all" && (
          <EmptyState title={`No ${filter} permissions`} detail={EMPTY_FILTER[filter]} />
        )}
        {load.kind === "ready" && view!.shown.length > 0 && (
          <div className="table-wrap fit-wrap">
            <table className="table table-stack fit-table perm-table">
              <caption className="sr-only">Permissions you hold, {filter === "all" ? "all statuses" : filter}</caption>
              <thead>
                <tr>
                  <th scope="col">Patient</th>
                  <th scope="col">Purpose</th>
                  <th scope="col">Shared on</th>
                  <th scope="col">Ends</th>
                  <th scope="col" className="num">Releases</th>
                  <th scope="col">Status</th>
                  <th scope="col"><span className="sr-only">Action</span></th>
                </tr>
              </thead>
              <tbody>
                {(showAll ? view!.shown : view!.shown.slice(0, PAGE)).map(({ grant, status }) => {
                  const label = GRANT_STATUS_LABEL[status];
                  return (
                    <tr key={grant.grantId} className={`perm-row perm-${label.toLowerCase()}`}>
                      <td data-label="Patient">
                        <span className="cell-stack">
                          <Recipient address={grant.owner} />
                          <span className="mono small muted" title={grant.grantId}>{shortHex(grant.grantId, 8, 6)}</span>
                        </span>
                      </td>
                      <td data-label="Purpose">{PURPOSE_LABEL[grant.purpose]}</td>
                      <td data-label="Shared on">{formatEpoch(grant.grantedAt)}</td>
                      <td data-label="Ends">
                        {status === GrantStatus.Revoked ? (
                          <span>Revoked {formatEpoch(grant.revokedAt)}</span>
                        ) : (
                          <span className="cell-stack">
                            <span>{formatEpoch(grant.expiresAt)}</span>
                            {status === GrantStatus.Active && <span className="small muted">{timeLeft(grant.expiresAt, load.chainTime)}</span>}
                          </span>
                        )}
                      </td>
                      <td data-label="Releases" className="num">{load.releases.get(grant.grantId) ?? 0}</td>
                      <td data-label="Status">
                        <span className={`badge badge-${label.toLowerCase()}`}>{label}</span>
                      </td>
                      <td data-label="Action">
                        {status === GrantStatus.Active ? (
                          <Link className="btn btn-outline btn-sm" to={`${base}/queries?grant=${grant.grantId}`}>
                            Open queries
                          </Link>
                        ) : (
                          <span className="small muted">No new releases</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {view!.shown.length > PAGE && (
              <p className="table-more">
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setShowAll((v) => !v)} aria-expanded={showAll}>
                  {showAll ? "Show fewer" : `Show all ${view!.shown.length}`}
                </button>
              </p>
            )}
          </div>
        )}
      </section>
      </div>
      )}
    </>
  );
}
