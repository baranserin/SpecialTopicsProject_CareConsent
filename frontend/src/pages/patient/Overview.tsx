import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { USE_MOCK, loadPatientRecords } from "../../api/records";
import { loadAccessRequests } from "../../api/requests";
import { demoChainEvidence, loadDemoReceipts, loadReceipts } from "../../api/receipts";
import { recallGrant } from "../../chain/grantMemory";
import { loadOverview, type OverviewData } from "../../chain/overview";
import { verifyRelease, type Verification } from "../../chain/receipts";
import { TX_CONFIRMED_EVENT } from "../../chain/transactions";
import { useSession } from "../../app/session";
import { useWorkspace } from "../../app/workspace";
import { SourceChip, StatCard } from "../../components/DataCards";
import { formatEpoch, shortHex } from "../../components/format";
import { Icon } from "../../components/icons";
import { NoActivityIllustration, NothingSharedIllustration } from "../../components/illustrations";
import { PageHeader } from "../../components/PageHeader";
import { Recipient, recipientName } from "../../components/Recipient";
import { RecordIcon } from "../../components/RecordIcon";
import { AccessDenied, ServiceUnavailable } from "../../components/StatusMessage";
import { MOCK_RECORDS } from "../../mocks/mockData";
import { GrantStatus, PURPOSE_LABEL, type AccessReceipt, type HealthRecord } from "../../types/models";
import { ExpiryTimeline } from "../../components/Charts";
import { NETWORK_NAME } from "../../wallet/wallet";

function Card({ title, action, children, className = "" }: { title: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`ov-card ${className}`}>
      <header className="ov-card-head">
        <h2>{title}</h2>
        {action}
      </header>
      {children}
    </section>
  );
}

function CardEmpty({ illustration, title, text }: { illustration: "shared" | "activity"; title: string; text: string }) {
  return (
    <div className="card-empty">
      {illustration === "shared" ? <NothingSharedIllustration /> : <NoActivityIllustration />}
      <p className="card-empty-title">{title}</p>
      <p className="small muted">{text}</p>
    </div>
  );
}

function Welcome({ lead, who, detail }: { lead: string; who?: string; detail: string }) {
  return (
    <section className="welcome" aria-label="Welcome">
      <span className="welcome-avatar" aria-hidden="true"><Icon name="user" size={18} /></span>
      <p>
        <strong>{lead}</strong>
        {who && <span className="mono small muted welcome-who">{who}</span>}
        <span className="welcome-detail">{detail}</span>
      </p>
    </section>
  );
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}


const CHECK: Record<string, { label: string; className: string }> = {
  verified: { label: "Verified", className: "badge-ok" },
  unverified: { label: "Not verified", className: "badge-neutral" },
  failed: { label: "Check failed", className: "badge-bad" },
};

interface ActivityRow {
  id: string;
  recipient: string;
  purpose: number;
  /** null: the time is not known; shown as "Not available", never as a made-up date. */
  time: number | null;
  check: Verification;
  demo: boolean;
}

function ActivityTable({ rows }: { rows: ActivityRow[] }) {
  return (
    <div className="table-wrap">
      <table className="table table-stack">
        <caption className="sr-only">Most recent releases</caption>
        <thead>
          <tr>
            <th scope="col">Released to</th>
            <th scope="col">Purpose</th>
            <th scope="col">When</th>
            <th scope="col">Receipt check</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const c = CHECK[r.check.kind];
            return (
              <tr key={r.id} data-release-id={r.id.toLowerCase()}>
                <td data-label="Released to"><Recipient address={r.recipient} /></td>
                <td data-label="Purpose">{PURPOSE_LABEL[r.purpose as 1 | 2] ?? "Unknown"}</td>
                <td data-label="When" className="num">{r.time === null ? "Not available" : formatEpoch(r.time)}</td>
                <td data-label="Receipt check">
                  {r.demo && <span className="badge badge-demo">Demo</span>} <span className={`badge ${c.className}`}>{c.label}</span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function SharingStatus({ active, expired, revoked }: { active: number; expired: number; revoked: number }) {
  const total = active + expired + revoked;
  const part = (n: number) => (total === 0 ? 0 : (n / total) * 100);
  return (
    <div className="status-bar-wrap">
      <div className="status-bar" role="img" aria-label={`${active} active, ${expired} expired, ${revoked} revoked`}>
        {total === 0 ? (
          <span className="status-seg seg-none" style={{ width: "100%" }} />
        ) : (
          <>
            <span className="status-seg seg-active" style={{ width: `${part(active)}%` }} />
            <span className="status-seg seg-expired" style={{ width: `${part(expired)}%` }} />
            <span className="status-seg seg-revoked" style={{ width: `${part(revoked)}%` }} />
          </>
        )}
      </div>
      <ul className="status-legend small">
        <li><span className="legend-dot seg-active" />Active <strong className="num">{active}</strong></li>
        <li><span className="legend-dot seg-expired" />Expired <strong className="num">{expired}</strong></li>
        <li><span className="legend-dot seg-revoked" />Revoked <strong className="num">{revoked}</strong></li>
      </ul>
    </div>
  );
}

/**
 * Record counts per category. `gateway`: the patient's records from the gateway (live mode); `null` while
 * loading, "unavailable" when the gateway cannot answer. Without it: the synthetic records, labelled.
 */
function RecordsSnapshot({
  base,
  onChain,
  gateway,
}: {
  base: string;
  onChain?: { count: number | null; loading: boolean };
  gateway?: HealthRecord[] | null | "unavailable";
}) {
  const source = gateway === undefined ? MOCK_RECORDS : Array.isArray(gateway) ? gateway : [];
  const rows = useMemo(() => {
    const map = new Map<string, { type: HealthRecord["resourceType"]; records: number; versions: number }>();
    for (const r of source) {
      const e = map.get(r.resourceType) ?? { type: r.resourceType, records: 0, versions: 0 };
      e.records += 1;
      e.versions += r.versions.length;
      map.set(r.resourceType, e);
    }
    return [...map.values()];
  }, [source]);
  const label = { Condition: "Conditions", MedicationStatement: "Medications", AllergyIntolerance: "Allergies", Observation: "Observations" } as const;
  return (
    <Card
      title="Records"
      action={gateway === undefined ? <span className="source source-demo">Synthetic</span> : <SourceChip source="gateway-live" />}
      className="ov-records"
    >
      <ul className="snapshot">
        {rows.map((r) => (
          <li key={r.type}>
            <span className={`record-icon record-icon-${r.type}`}><RecordIcon type={r.type} /></span>
            <span className="snapshot-name">{label[r.type]}</span>
            <span className="small muted num">{r.records} {r.records === 1 ? "record" : "records"} · {r.versions} versions</span>
          </li>
        ))}
      </ul>
      {gateway === undefined && <p className="small muted">These records are synthetic and are not registered on the chain.</p>}
      {gateway === null && <p className="small muted" role="status">Reading your records from the gateway…</p>}
      {gateway === "unavailable" && (
        <p className="small error-text" role="alert">The gateway could not list your records right now. This is not an empty history.</p>
      )}
      {Array.isArray(gateway) && gateway.length === 0 && (
        <p className="small muted">No records imported yet. Import a synthetic FHIR bundle on My records.</p>
      )}
      {onChain && (
        <p className="onchain-note small">
          <SourceChip source="chain" />
          <span>
            <strong className="num">{onChain.loading ? "…" : onChain.count ?? "–"}</strong> record{" "}
            {onChain.count === 1 ? "version" : "versions"} registered on the chain by your wallet.
          </span>
        </p>
      )}
      <Link to={`${base}/records`} className="card-link">Open My records <Icon name="arrowRight" size={14} /></Link>
    </Card>
  );
}

/** Live overview: every number comes from the real local chain. */
function LiveOverview() {
  const { wallet } = useSession();
  const { patient, base, grantsVersion, live } = useWorkspace();
  const [state, setState] = useState<{ kind: "loading" } | { kind: "ready"; data: OverviewData } | { kind: "error" }>({ kind: "loading" });

  // Live gateway mode: the record counts come from the gateway, not from synthetic data.
  const [gatewayRecords, setGatewayRecords] = useState<HealthRecord[] | null | "unavailable">(null);
  useEffect(() => {
    if (!live || USE_MOCK) return;
    let current = true;
    setGatewayRecords(null);
    loadPatientRecords().then(
      (r) => current && setGatewayRecords(r),
      () => current && setGatewayRecords("unavailable"),
    );
    return () => {
      current = false;
    };
  }, [live, grantsVersion]);

  // Live gateway mode: treatment requests waiting for the patient (GET /api/access-requests).
  const [treatmentWaiting, setTreatmentWaiting] = useState<number | null | "unavailable">(null);
  useEffect(() => {
    if (!live || USE_MOCK) return;
    let current = true;
    setTreatmentWaiting(null);
    loadAccessRequests().then(
      (r) => current && setTreatmentWaiting(r.filter((x) => x.kind === "treatment" && x.status === "pending" && !x.grantId).length),
      () => current && setTreatmentWaiting("unavailable"),
    );
    return () => {
      current = false;
    };
  }, [live, grantsVersion]);

  // Live gateway mode: the patient's receipts (GET /api/receipts), hashed in the browser for the check.
  // Without the gateway they stay empty, so nothing is marked Verified.
  const [gatewayReceipts, setGatewayReceipts] = useState<Map<string, AccessReceipt>>(() => new Map());
  useEffect(() => {
    if (!live || USE_MOCK) return;
    let current = true;
    loadReceipts().then(
      (list) => current && setGatewayReceipts(new Map(list.map((r) => [r.releaseId.toLowerCase(), r]))),
      () => current && setGatewayReceipts(new Map()),
    );
    return () => {
      current = false;
    };
  }, [live, grantsVersion]);

  const refresh = useCallback(
    async (quiet = false) => {
      if (!live) return;
      if (!quiet) setState({ kind: "loading" });
      try {
        setState({ kind: "ready", data: await loadOverview(patient) });
      } catch {
        setState({ kind: "error" });
      }
    },
    [live, patient],
  );

  useEffect(() => {
    void refresh();
  }, [refresh, grantsVersion]);

  useEffect(() => {
    const quiet = () => void refresh(true);
    window.addEventListener(TX_CONFIRMED_EVENT, quiet);
    return () => window.removeEventListener(TX_CONFIRMED_EVENT, quiet);
  }, [refresh]);

  if (!live) {
    return (
      <>
        <PageHeader sources={["chain"]} title="Overview" description="What you share and who received it." />
        <AccessDenied title="Wrong network" detail={`Switch MetaMask to ${NETWORK_NAME}${wallet.onExpectedChain ? "" : "."} to read your summary from the chain.`} />
      </>
    );
  }

  const loading = state.kind === "loading";
  const data = state.kind === "ready" ? state.data : null;

  const activeGrants = (data?.grants ?? []).filter((g) => g.status === GrantStatus.Active);
  const activity: ActivityRow[] = (data?.releases ?? []).slice(0, 5).map((r) => ({
    id: r.releaseId,
    recipient: r.grantee,
    purpose: r.purpose,
    time: r.recordedAt,
    // The encrypted receipt comes from the gateway; without it nothing is "Verified".
    check: verifyRelease(r.receiptCommitment, gatewayReceipts.get(r.releaseId.toLowerCase())),
    demo: false,
  }));

  return (
    <>
      <PageHeader
        sources={["chain", "gateway-live"]}
        title="Overview"
        description="What you share, who can still receive it and what the gateway released, read from the chain."
        actions={
          <>
            <button type="button" className="btn btn-outline" onClick={() => void refresh()} disabled={loading}>Refresh</button>
            <Link to={`${base}/records`} className="btn">Share records</Link>
          </>
        }
      />

      {state.kind !== "error" && (
        <Welcome
          lead="Welcome back"
          who={wallet.session ? shortHex(wallet.session.address, 6, 4) : undefined}
          detail={
            loading
              ? "Reading your summary from the chain…"
              : (data?.active ?? 0) === 0
                ? "You are not sharing anything right now. Choose records on My records when you are ready."
                : `You have ${plural(data!.active, "active permission", "active permissions")} held by ${plural(data!.activeRecipients, "person", "people")}.${
                    data!.expiringSoon.length > 0 ? ` ${plural(data!.expiringSoon.length, "ends", "end")} within 7 days.` : ""
                  }`
          }
        />
      )}

      {state.kind === "error" && (
        <ServiceUnavailable detail="Your summary could not be read from the chain. Check that Anvil is running and the contracts are deployed." onRetry={() => void refresh()} />
      )}

      {state.kind !== "error" && (
        <>
          <div className="stat-grid">
            <StatCard icon="shield" label="Active permissions" value={data?.active ?? 0} loading={loading} source="chain" hint="Each one covers a person, a purpose and a set of record versions." />
            <StatCard icon="shared" label="People with access" value={data?.activeRecipients ?? 0} loading={loading} source="chain" hint="Distinct people holding at least one active permission." />
            <StatCard icon="calendar" label="Permissions ending within 7 days" value={data?.expiringSoon.length ?? 0} loading={loading} source="chain" hint="Active permissions that end soon." />
            <StatCard icon="activity" label="Releases recorded" value={data?.releases.length ?? 0} loading={loading} source="chain" hint="Times the gateway released records and anchored a receipt." />
          </div>

          <div className="ov-grid">
            <Card title="Recent activity" action={<Link to={`${base}/activity`} className="card-link">View all <Icon name="arrowRight" size={14} /></Link>} className="ov-activity">
              {loading ? (
                <div className="skeleton skeleton-block" />
              ) : activity.length === 0 ? (
                <CardEmpty illustration="activity" title="No releases yet" text="When a recipient receives your records, the release and its receipt check appear here." />
              ) : (
                <ActivityTable rows={activity} />
              )}
              {!loading && activity.length > 0 && (
                <p className="small muted">A release is made on a recipient's request. It does not mean the person opened or read the data.</p>
              )}
            </Card>

            <Card title="Sharing status" action={<SourceChip source="chain" />} className="ov-status">
              {loading ? <div className="skeleton skeleton-line" /> : <SharingStatus active={data?.active ?? 0} expired={data?.expired ?? 0} revoked={data?.revoked ?? 0} />}
              <Link to={`${base}/shared`} className="card-link">Manage permissions <Icon name="arrowRight" size={14} /></Link>
            </Card>

            <Card title="Time left on active permissions" action={<SourceChip source="chain" />} className="ov-expiring">
              {loading ? (
                <div className="skeleton skeleton-block" />
              ) : activeGrants.length === 0 ? (
                <CardEmpty illustration="shared" title="Nothing to count down" text="Each active permission appears here with the share of its period that is left." />
              ) : (
                <div>
                  <ExpiryTimeline
                    chainTime={data!.chainTime}
                    max={5}
                    rows={activeGrants.map(({ grant }) => {
                      const memory = recallGrant(grant.grantId, patient, grant.scopeCommitment);
                      return {
                        key: grant.grantId,
                        whoText: recipientName(grant.grantee) ?? "Unknown wallet",
                        who: (
                          <>
                            <Recipient address={grant.grantee} />
                            {memory && <span className="small muted">{memory.versionIds.length} {memory.versionIds.length === 1 ? "record version" : "record versions"}</span>}
                          </>
                        ),
                        grantedAt: grant.grantedAt,
                        expiresAt: grant.expiresAt,
                      };
                    })}
                  />
                </div>
              )}
            </Card>

            <RecordsSnapshot base={base} onChain={{ count: data?.registeredVersions ?? null, loading }} gateway={USE_MOCK ? undefined : gatewayRecords} />

            <Card title="Waiting for your decision" className="ov-requests">
              <ul className="waiting">
                <li>
                  <span>
                    <strong>Treatment requests</strong>
                    <span className="small muted">Clinicians ask through the gateway.</span>
                  </span>
                  {USE_MOCK ? (
                    <SourceChip source="gateway" />
                  ) : (
                    <span className="waiting-count num" data-waiting="treatment" title={treatmentWaiting === "unavailable" ? "The gateway could not be reached" : undefined}>
                      {treatmentWaiting === null ? "…" : treatmentWaiting === "unavailable" ? "–" : treatmentWaiting}
                    </span>
                  )}
                </li>
                <li>
                  <span>
                    <strong>Research requests</strong>
                    <span className="small muted">Funded on the chain, each needs its own approval.</span>
                  </span>
                  <span className="waiting-count num">{loading ? "…" : data?.researchWaiting ?? "–"}</span>
                </li>
              </ul>
              <Link to={`${base}/requests`} className="card-link">Open requests <Icon name="arrowRight" size={14} /></Link>
            </Card>
          </div>
        </>
      )}
    </>
  );
}

/** Demo overview: synthetic data only, labelled as such. It reads no wallet and no chain. */
function DemoOverview() {
  const { base } = useWorkspace();
  const [requests, setRequests] = useState<number | null>(null);
  const [receipts, setReceipts] = useState<AccessReceipt[] | null>(null);

  useEffect(() => {
    loadAccessRequests().then((r) => setRequests(r.length), () => setRequests(null));
    loadDemoReceipts().then(setReceipts, () => setReceipts(null));
  }, []);

  const versions = MOCK_RECORDS.reduce((n, r) => n + r.versions.length, 0);
  // The same synthetic, labelled demo commitments as the demo Activity page, so both agree.
  const evidence = demoChainEvidence();
  const activity: ActivityRow[] = (receipts ?? []).slice(0, 5).map((r) => ({
    id: r.releaseId,
    recipient: r.grantee,
    purpose: r.purpose,
    time: r.recordedAt,
    check: verifyRelease(evidence.get(r.releaseId.toLowerCase()) ?? null, r),
    demo: true,
  }));

  return (
    <>
      <PageHeader title="Overview" description="A tour with synthetic data. Nothing here is read from a chain or a wallet." actions={<Link to={`${base}/records`} className="btn">Open My records</Link>} />
      <Welcome lead="Welcome to the demo" detail="Everything here is synthetic. Nothing is read from a chain or a wallet, and nothing can be signed or sent." />
      <div className="stat-grid">
        <StatCard icon="records" label="Records" value={MOCK_RECORDS.length} source="demo" hint="Synthetic health records." />
        <StatCard icon="clipboard" label="Record versions" value={versions} source="demo" hint="Including corrections." />
        <StatCard icon="requests" label="Requests waiting" value={requests ?? "–"} source="demo" hint="Synthetic requests." />
        <StatCard icon="activity" label="Releases" value={receipts?.length ?? "–"} source="demo" hint="Synthetic receipts." />
      </div>
      <div className="ov-grid ov-grid-demo">
        <Card title="Recent activity" action={<Link to={`${base}/activity`} className="card-link">View all <Icon name="arrowRight" size={14} /></Link>} className="ov-activity">
          {activity.length === 0 ? <CardEmpty illustration="activity" title="No releases" text="Synthetic receipts appear here." /> : <ActivityTable rows={activity} />}
          <p className="small muted">Demo receipts are never shown as verified: there is no chain event to compare them with.</p>
        </Card>
        <Card title="Sharing status" action={<SourceChip source="demo" />} className="ov-status">
          <CardEmpty illustration="shared" title="Permissions are read from the chain" text="Sign in with MetaMask on Anvil to see what you share. The demo has no chain access." />
        </Card>
        <RecordsSnapshot base={base} />
      </div>
    </>
  );
}

export function OverviewPage() {
  const { mode } = useWorkspace();
  return mode === "demo" ? <DemoOverview /> : <LiveOverview />;
}
