import { useEffect, useState } from "react";
import { USE_MOCK } from "./api/records";
import { MOCK_PATIENT, MOCK_RECORDS } from "./mocks/mockData";
import { loadAccessRequests } from "./api/requests";
import { loadReceipts } from "./api/receipts";
import { AccessDenied } from "./components/StatusMessage";
import { ChainStatusPanel } from "./components/ChainStatusPanel";
import { WalletControls, WalletNotices } from "./components/WalletControls";
import { PatientRecords } from "./pages/PatientRecords";
import { GrantList } from "./components/GrantList";
import { AccessHistory } from "./components/AccessHistory";
import { RequestInbox } from "./components/RequestInbox";
import { useWallet } from "./wallet/useWallet";
import { ROLE_LABEL } from "./wallet/wallet";

/**
 * Who may see the patient records page:
 * - "owner": signed in with the wallet that owns the records
 * - "preview": not signed in, synthetic preview explicitly opened (mock mode only)
 * - "other": signed in with another account (clinician, researcher, ...)
 * - "signed-out": not signed in
 */
type Access = "owner" | "preview" | "other" | "signed-out";

type View = "records" | "requests" | "grants" | "history";
const VIEWS: { id: View; label: string }[] = [
  { id: "records", label: "My records" },
  { id: "requests", label: "Requests" },
  { id: "grants", label: "Shared with others" },
  { id: "history", label: "Activity" },
];

export default function App() {
  const wallet = useWallet();
  // ?preview=1 opens the synthetic preview directly; ?view=requests|grants|history picks a tab.
  const [preview, setPreview] = useState(() => USE_MOCK && new URLSearchParams(window.location.search).get("preview") === "1");
  const [view, setView] = useState<View>(() => {
    const v = new URLSearchParams(window.location.search).get("view");
    return VIEWS.some((x) => x.id === v) ? (v as View) : "records";
  });
  // Bumped when a grant is created, so the grants tab reloads.
  const [grantsVersion, setGrantsVersion] = useState(0);

  const session = wallet.session;
  const access: Access = session
    ? session.address.toLowerCase() === MOCK_PATIENT.address.toLowerCase()
      ? "owner"
      : "other"
    : preview && USE_MOCK
      ? "preview"
      : "signed-out";

  // Counts for the summary tiles (synthetic data only; "–" when a source is unavailable).
  const [requestCount, setRequestCount] = useState<number | null>(null);
  const [releaseCount, setReleaseCount] = useState<number | null>(null);
  const showStats = USE_MOCK && (access === "owner" || access === "preview");
  useEffect(() => {
    if (!showStats) return;
    loadAccessRequests().then((r) => setRequestCount(r.length), () => setRequestCount(null));
    loadReceipts().then((r) => setReleaseCount(r.length), () => setReleaseCount(null));
  }, [showStats]);

  // Signing in replaces the anonymous preview.
  useEffect(() => {
    if (session) setPreview(false);
  }, [session]);

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <img src="/logo.png" alt="CareConsent" width="180" height="37" />
        </div>
        <div className="topbar-right">
          {USE_MOCK && <span className="badge badge-warn">Synthetic demo data</span>}
          <WalletControls wallet={wallet} />
        </div>
      </header>
      <WalletNotices wallet={wallet} />

      <main className="content">
        <section className="hero" aria-labelledby="page-title">
          <div className="hero-text">
            <p className="eyebrow">
              {access === "owner" || access === "preview" ? `Hello, ${MOCK_PATIENT.label}` : "Welcome to CareConsent"}
            </p>
            <h1 id="page-title">Your health data, your rules</h1>
            <p>
              {access === "owner" || access === "preview"
                ? "Share only what you choose, with the person you choose, for as long as you choose. You can stop at any time."
                : "Sign in with your patient wallet to see your records and decide who can access them."}
            </p>
          </div>
          {showStats && (
            <ul className="stats" aria-label="Summary">
              <li className="stat">
                <span className="stat-num">{MOCK_RECORDS.length}</span>
                <span className="stat-label">Records</span>
              </li>
              <li className="stat">
                <span className="stat-num">{MOCK_RECORDS.reduce((n, r) => n + r.versions.length, 0)}</span>
                <span className="stat-label">Versions</span>
              </li>
              <li>
                <button type="button" className="stat stat-link" onClick={() => setView("requests")}>
                  <span className="stat-num">{requestCount ?? "–"}</span>
                  <span className="stat-label">Waiting for you →</span>
                </button>
              </li>
              <li>
                <button type="button" className="stat stat-link" onClick={() => setView("history")}>
                  <span className="stat-num">{releaseCount ?? "–"}</span>
                  <span className="stat-label">Times accessed →</span>
                </button>
              </li>
            </ul>
          )}
        </section>

        <ChainStatusPanel wallet={wallet} />

        {access === "preview" && (
          <div className="banner banner-warn inline-banner" role="status">
            <span>Preview without sign-in: synthetic data only. Sign in as the patient (Anvil account #2) for the real flow.</span>
            <button type="button" className="link-btn" onClick={() => setPreview(false)}>
              Close preview
            </button>
          </div>
        )}

        {(access === "owner" || access === "preview") && (
          <nav className="tabs" aria-label="Patient pages">
            {VIEWS.map((v) => (
              <button
                key={v.id}
                type="button"
                aria-pressed={view === v.id}
                className={view === v.id ? "is-on" : ""}
                onClick={() => setView(v.id)}
              >
                {v.label}
                {v.id === "requests" && requestCount ? <span className="tab-count">{requestCount}</span> : null}
              </button>
            ))}
          </nav>
        )}

        {access === "preview" && view === "grants" && (
          <AccessDenied
            title="Sign in to see grants"
            detail="Grants are read from the chain. Connect MetaMask to Anvil and sign in as the patient (account #2)."
          />
        )}
        {access === "owner" && view === "grants" && wallet.onExpectedChain && (
          <GrantList patient={MOCK_PATIENT.address} refreshKey={grantsVersion} />
        )}
        {(access === "owner" || access === "preview") && view === "requests" && (
          <RequestInbox
            patient={MOCK_PATIENT.address}
            canSign={access === "owner" && wallet.onExpectedChain}
            onGrantCreated={() => setGrantsVersion((v) => v + 1)}
          />
        )}
        {(access === "owner" || access === "preview") && view === "history" && (
          <AccessHistory canVerify={access === "owner" && wallet.onExpectedChain} />
        )}
        {access === "owner" && view === "grants" && !wallet.onExpectedChain && (
          <AccessDenied title="Wrong network" detail="Switch MetaMask to the local Anvil network to see your grants." />
        )}

        {(access === "owner" || access === "preview") && view === "records" && <PatientRecords
            patientAddress={MOCK_PATIENT.address}
            canSign={access === "owner" && wallet.onExpectedChain}
            onGrantCreated={() => setGrantsVersion((v) => v + 1)}
          />}

        {access === "other" && session && (
          <AccessDenied
            detail={`You are signed in as ${ROLE_LABEL[session.role]}. This page shows a patient's own records only. Switch MetaMask to the patient account to continue.`}
          />
        )}

        {access === "signed-out" && (
          <section className="panel signin-card">
            <h2>Sign in to see your records</h2>
            <ol className="small">
              <li>Connect MetaMask (top right).</li>
              <li>Switch to the local Anvil network if asked.</li>
              <li>Click <strong>Sign in</strong> and sign the one-time message. It sends no transaction.</li>
            </ol>
            {USE_MOCK && (
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setPreview(true)}>
                Preview with synthetic data (no wallet)
              </button>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
