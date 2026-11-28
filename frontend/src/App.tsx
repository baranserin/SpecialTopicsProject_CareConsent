import { useEffect, useRef, useState } from "react";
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
import { Icon } from "./components/icons";
import { useWallet } from "./wallet/useWallet";
import { NETWORK_NAME, ROLE_LABEL } from "./wallet/wallet";

/**
 * Who may see the patient pages:
 * - "owner": signed in with the wallet that owns the records
 * - "preview": not signed in, synthetic preview explicitly opened (mock mode only)
 * - "other": signed in with another account (clinician, researcher, ...)
 * - "signed-out": not signed in
 */
type Access = "owner" | "preview" | "other" | "signed-out";

type View = "records" | "requests" | "grants" | "history";
const VIEWS: { id: View; label: string; icon: "records" | "requests" | "shared" | "activity" }[] = [
  { id: "records", label: "My records", icon: "records" },
  { id: "requests", label: "Requests", icon: "requests" },
  { id: "grants", label: "Shared with others", icon: "shared" },
  { id: "history", label: "Activity", icon: "activity" },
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
  const patientView = access === "owner" || access === "preview";
  /** Signed in as the patient on the expected chain: reads and transactions go to the real chain. */
  const live = access === "owner" && wallet.onExpectedChain;

  // Why signing is currently impossible; null when it is possible.
  const signBlock: string | null =
    access === "preview"
      ? "This is a preview with synthetic data. Connect MetaMask to Anvil and sign in as the patient (account #2) to share for real."
      : access !== "owner"
        ? "Your wallet is not signed in. Connect it and sign in as the patient to continue."
        : !wallet.onExpectedChain
          ? `MetaMask is on the wrong network. Switch to ${NETWORK_NAME} to continue.`
          : null;

  // Remember that a session existed, so the sign-in card can explain why the page went away.
  const hadSession = useRef(false);
  const [sessionEnded, setSessionEnded] = useState(false);
  useEffect(() => {
    if (session) {
      hadSession.current = true;
      setSessionEnded(false);
    } else if (hadSession.current) {
      hadSession.current = false;
      setSessionEnded(true);
    }
  }, [session]);

  // Counts shown in the page header. Requests and releases exist only as synthetic data today.
  const [requestCount, setRequestCount] = useState<number | null>(null);
  const [releaseCount, setReleaseCount] = useState<number | null>(null);
  useEffect(() => {
    if (access !== "preview") return;
    loadAccessRequests().then((r) => setRequestCount(r.length), () => setRequestCount(null));
    loadReceipts().then((r) => setReleaseCount(r.length), () => setReleaseCount(null));
  }, [access]);

  // Signing in replaces the anonymous preview.
  useEffect(() => {
    if (session) setPreview(false);
  }, [session]);

  const versionTotal = MOCK_RECORDS.reduce((n, r) => n + r.versions.length, 0);

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <img src="/logo.png" alt="CareConsent" width="180" height="37" />
        </div>
        <div className="topbar-right">
          {USE_MOCK && <span className="badge badge-demo">Synthetic demo data</span>}
          <WalletControls wallet={wallet} />
        </div>
      </header>
      <WalletNotices wallet={wallet} />

      <main className="content">
        <section className="pagehead" aria-labelledby="page-title">
          <div>
            <h1 id="page-title">{patientView ? "My health records" : "Welcome to CareConsent"}</h1>
            <p>
              {patientView
                ? `${MOCK_PATIENT.label} · you decide who sees which record versions, and for how long.`
                : "Sign in with your patient wallet to manage who can access your records."}
            </p>
          </div>
          {patientView && (
            <p className="pagehead-meta" aria-label="Summary">
              <span>{MOCK_RECORDS.length} records</span>
              <span>{versionTotal} versions</span>
              {access === "preview" && requestCount !== null && (
                <button type="button" className="link-btn" onClick={() => setView("requests")}>
                  {requestCount} {requestCount === 1 ? "request" : "requests"}
                </button>
              )}
              {access === "preview" && releaseCount !== null && (
                <button type="button" className="link-btn" onClick={() => setView("history")}>
                  {releaseCount} releases
                </button>
              )}
            </p>
          )}
        </section>

        <ChainStatusPanel wallet={wallet} />

        {access === "preview" && (
          <div className="notice notice-info notice-bar" role="status">
            <span>Preview without sign-in: synthetic data only. Nothing here is read from or written to the chain.</span>
            <button type="button" className="link-btn" onClick={() => setPreview(false)}>
              Close preview
            </button>
          </div>
        )}

        {patientView && (
          <nav className="tabs" aria-label="Patient pages">
            {VIEWS.map((v) => (
              <button
                key={v.id}
                type="button"
                aria-current={view === v.id ? "page" : undefined}
                className={view === v.id ? "is-on" : ""}
                onClick={() => setView(v.id)}
              >
                <Icon name={v.icon} />
                {v.label}
                {v.id === "requests" && access === "preview" && requestCount ? (
                  <span className="tab-count" aria-label={`${requestCount} waiting`}>{requestCount}</span>
                ) : null}
              </button>
            ))}
          </nav>
        )}

        {patientView && view === "records" && (
          <PatientRecords
            patientAddress={MOCK_PATIENT.address}
            signBlock={signBlock}
            onGrantCreated={() => setGrantsVersion((v) => v + 1)}
          />
        )}

        {patientView && view === "requests" && (
          <RequestInbox
            patient={MOCK_PATIENT.address}
            live={live}
            signBlock={signBlock}
            onGrantCreated={() => setGrantsVersion((v) => v + 1)}
          />
        )}

        {patientView && view === "grants" &&
          (live ? (
            <GrantList patient={MOCK_PATIENT.address} refreshKey={grantsVersion} />
          ) : (
            <AccessDenied
              title={access === "preview" ? "Sign in to see what you shared" : "Wrong network"}
              detail={
                access === "preview"
                  ? "Permissions are read from the chain. Connect MetaMask to Anvil and sign in as the patient (account #2)."
                  : `Switch MetaMask to ${NETWORK_NAME} to see what you shared.`
              }
            />
          ))}

        {patientView && view === "history" && <AccessHistory patient={MOCK_PATIENT.address} live={live} />}

        {access === "other" && session && (
          <AccessDenied
            detail={`You are signed in as ${ROLE_LABEL[session.role]}. These pages show a patient's own data only. Switch MetaMask to the patient account to continue.`}
          />
        )}

        {access === "signed-out" && (
          <section className="panel signin-card">
            <h2>Sign in to see your records</h2>
            {sessionEnded && (
              <p className="notice notice-warn" role="alert">
                Your session ended because the wallet was disconnected, or the account or network changed. Nothing was
                sent. Sign in again to continue.
              </p>
            )}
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
