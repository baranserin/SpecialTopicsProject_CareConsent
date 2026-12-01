import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { USE_MOCK } from "../api/records";
import { landingAfterSignIn } from "../app/guards";
import { useSession } from "../app/session";
import { shortHex } from "../components/format";
import { Icon, type IconName } from "../components/icons";
import { ConsentIllustration } from "../components/illustrations";
import { EXPECTED_CHAIN_ID, NETWORK_NAME } from "../wallet/wallet";

type StepState = "done" | "now" | "todo" | "warn";

const VALUE_POINTS: { icon: IconName; title: string; text: string }[] = [
  { icon: "lock", title: "Encrypted records", text: "Record contents stay off the chain and are stored encrypted." },
  { icon: "shield", title: "You decide who sees what", text: "Share chosen versions with a named person, for a limited time." },
  { icon: "activity", title: "Every release is traceable", text: "Check each access against a commitment on the chain." },
];

export function LoginPage() {
  const { wallet, sessionEnded } = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  const { hasProvider, address, onExpectedChain, busy, error } = wallet;

  useEffect(() => {
    // Back to the page asked for before sign-in, but only inside the person's own workspace.
    const from = (location.state as { from?: unknown } | null)?.from;
    if (wallet.session) navigate(landingAfterSignIn(wallet.session.role, from), { replace: true });
  }, [wallet.session, navigate, location.state]);

  const connected = address !== null;
  const steps: { title: string; text: string; state: StepState }[] = [
    {
      title: "Wallet",
      text: hasProvider ? "MetaMask is installed" : "MetaMask is not installed in this browser",
      state: hasProvider ? "done" : "now",
    },
    {
      title: "Account",
      text: connected ? shortHex(address ?? "", 8, 6) : "Connect the account you use for CareConsent",
      state: connected ? "done" : hasProvider ? "now" : "todo",
    },
    {
      title: "Network",
      text: !connected
        ? `${NETWORK_NAME}, chain ${EXPECTED_CHAIN_ID.toString()}`
        : onExpectedChain
          ? `${NETWORK_NAME} selected`
          : `Switch to ${NETWORK_NAME}, chain ${EXPECTED_CHAIN_ID.toString()}`,
      state: !connected ? "todo" : onExpectedChain ? "done" : "warn",
    },
    {
      title: "Sign in",
      text: "Sign a one-time message. It sends no transaction and shares no data.",
      state: connected && onExpectedChain ? "now" : "todo",
    },
  ];

  // One primary action that always matches the next thing to do.
  let cta: { label: string; onClick?: () => void; href?: string; disabled?: boolean };
  if (!hasProvider) cta = { label: "Install MetaMask", href: "https://metamask.io/download/" };
  else if (!connected)
    cta = { label: busy === "connecting" ? "Connecting…" : "Connect MetaMask", onClick: () => void wallet.connect(), disabled: busy !== null };
  else if (!onExpectedChain)
    cta = { label: busy === "switching" ? "Switching…" : `Switch to ${NETWORK_NAME}`, onClick: () => void wallet.switchNetwork(), disabled: busy !== null };
  else
    cta = { label: busy === "signing" ? "Waiting for MetaMask…" : "Sign in", onClick: () => void wallet.signIn(), disabled: busy !== null };

  return (
    <div className="login">
      <aside className="login-brand" aria-label="About CareConsent">
        <div className="login-logo-chip">
          <img src="/logo.png" alt="CareConsent" width="168" height="35" />
        </div>
        <div className="login-pitch">
          <h2>Your health data. Your decision.</h2>
          <p>
            CareConsent lets patients decide which record versions a clinician or researcher can receive, and for how
            long, with an access history anyone can check.
          </p>
        </div>
        <ConsentIllustration />
        <ul className="login-points">
          {VALUE_POINTS.map((p) => (
            <li key={p.title}>
              <span className="login-point-icon"><Icon name={p.icon} size={18} /></span>
              <span>
                <strong>{p.title}</strong>
                <span>{p.text}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="login-brand-foot">Prototype · synthetic records only · no real patient data</p>
      </aside>

      <main className="login-main" id="main">
        <div className="login-card">
          <img className="login-logo-mobile" src="/logo.png" alt="CareConsent" width="168" height="35" />
          <header>
            <h1>Sign in</h1>
            <p className="muted">Use your wallet to open your workspace. There is no password.</p>
          </header>

          {sessionEnded && (
            <p className="notice notice-warn" role="alert">
              Your session ended because the wallet was disconnected, or the account or network changed. Nothing was
              sent. Sign in again to continue.
            </p>
          )}
          {error && (
            <p className="notice notice-error" role="alert">
              {error}{" "}
              <button type="button" className="link-btn" onClick={wallet.clearError}>Dismiss</button>
            </p>
          )}

          <ol className="login-steps" aria-label="Sign-in progress">
            {steps.map((s, i) => (
              <li key={s.title} className={`login-step is-${s.state}`} aria-current={s.state === "now" ? "step" : undefined}>
                <span className="login-step-mark" aria-hidden="true">
                  {s.state === "done" ? <Icon name="check" size={14} /> : s.state === "warn" ? <Icon name="alert" size={14} /> : i + 1}
                </span>
                <span className="login-step-text">
                  <strong>{s.title}</strong>
                  <span className={s.state === "warn" ? "warn-text" : ""}>{s.text}</span>
                </span>
              </li>
            ))}
          </ol>

          {cta.href ? (
            <a className="btn btn-lg login-cta" href={cta.href} target="_blank" rel="noreferrer">
              {cta.label} <Icon name="external" size={16} />
            </a>
          ) : (
            <button type="button" className="btn btn-lg login-cta" onClick={cta.onClick} disabled={cta.disabled}>
              {cta.label}
            </button>
          )}
          {connected && (
            <p className="login-account small">
              Connected as <span className="mono" title={address ?? ""}>{shortHex(address ?? "", 8, 6)}</span>.{" "}
              <button type="button" className="link-btn" onClick={() => void wallet.disconnect()} disabled={busy !== null}>
                Use another account
              </button>
            </p>
          )}

          {USE_MOCK && (
            <>
              <div className="login-or" role="separator" aria-label="or"><span>or</span></div>
              <button type="button" className="btn btn-outline btn-lg login-demo-btn" onClick={() => navigate("/demo/patient/overview")}>
                <Icon name="demo" size={18} /> Explore the demo <span className="badge badge-demo">Demo</span>
              </button>
              <p className="login-demo-note small muted">
                Synthetic data. No wallet needed. Nothing can be signed, sent or saved, and it gives no access to real records.
              </p>
            </>
          )}

          <details className="login-help">
            <summary>
              <Icon name="help" size={16} /> New to MetaMask?
            </summary>
            <ol className="small">
              <li>Install the MetaMask browser extension from metamask.io and create a wallet.</li>
              <li>Come back here and choose “Connect MetaMask”.</li>
              <li>
                If asked, allow CareConsent to add the <strong>{NETWORK_NAME}</strong> network (chain {EXPECTED_CHAIN_ID.toString()}).
              </li>
              <li>Choose “Sign in” and approve the message. Nothing is sent or paid.</li>
            </ol>
          </details>


        </div>
        <p className="login-foot small muted">
          Development network: {NETWORK_NAME} (chain {EXPECTED_CHAIN_ID.toString()}) · CareConsent prototype
        </p>
      </main>
    </div>
  );
}