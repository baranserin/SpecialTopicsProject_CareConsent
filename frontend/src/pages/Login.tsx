import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { USE_MOCK } from "../api/records";
import { landingAfterSignIn } from "../app/guards";
import { useSession } from "../app/session";
import { shortHex } from "../components/format";
import { Icon, type IconName } from "../components/icons";
import { EXPECTED_CHAIN_ID, NETWORK_NAME, ROLE_LABEL, type Role } from "../wallet/wallet";

const PRINCIPLES: { icon: IconName; title: string; text: string }[] = [
  { icon: "lock", title: "Encrypted off the chain", text: "Record contents are stored encrypted; the chain holds only commitments." },
  { icon: "shield", title: "Shared by version, for a set time", text: "A named person, one purpose, the versions you pick, until a date you choose." },
  { icon: "activity", title: "Every release is checkable", text: "Each gateway release is anchored on the chain and can be verified." },
];

/** The three workspaces. Which one opens is decided by the connected wallet, never by a click here. */
const WORKSPACES: { role: Role; icon: IconName; text: string }[] = [
  { role: "patient", icon: "user", text: "Share record versions and see who received them." },
  { role: "clinician", icon: "clinician", text: "Use the permissions patients gave you." },
  { role: "researcher", icon: "researcher", text: "Fund research requests with test credits." },
];

type Tone = "ok" | "warn" | "off";

function StatusCell({ label, value, tone }: { label: string; value: string; tone: Tone }) {
  return (
    <li className={`ls-cell ls-${tone}`}>
      <span className="ls-label">{label}</span>
      <span className="ls-value">
        <span className="ls-dot" aria-hidden="true" />
        {value}
      </span>
    </li>
  );
}

export function LoginPage() {
  const { wallet, sessionEnded } = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  const { hasProvider, address, onExpectedChain, busy, error, role } = wallet;

  useEffect(() => {
    // Back to the page asked for before sign-in, but only inside the person's own workspace.
    const from = (location.state as { from?: unknown } | null)?.from;
    if (wallet.session) navigate(landingAfterSignIn(wallet.session.role, from), { replace: true });
  }, [wallet.session, navigate, location.state]);

  const connected = address !== null;
  const hasWorkspace = role === "patient" || role === "clinician" || role === "researcher";

  // One primary action that always matches the next thing to do. Signing in is only offered when the
  // connected account maps to a workspace; the signature is still checked before any page opens.
  let cta: { label: string; onClick?: () => void; href?: string; disabled?: boolean };
  if (!hasProvider) cta = { label: "Install MetaMask", href: "https://metamask.io/download/" };
  else if (!connected)
    cta = { label: busy === "connecting" ? "Connecting…" : "Connect MetaMask", onClick: () => void wallet.connect(), disabled: busy !== null };
  else if (!onExpectedChain)
    cta = { label: busy === "switching" ? "Switching…" : `Switch to ${NETWORK_NAME}`, onClick: () => void wallet.switchNetwork(), disabled: busy !== null };
  else if (!hasWorkspace) cta = { label: "No workspace for this account", disabled: true };
  else
    cta = {
      label: busy === "signing" ? "Waiting for MetaMask…" : `Sign in as ${ROLE_LABEL[role]}`,
      onClick: () => void wallet.signIn(),
      disabled: busy !== null,
    };

  const hint = !connected
    ? "The workspace that opens is set by the account you connect. It cannot be chosen here."
    : !hasWorkspace
      ? "This account has no CareConsent workspace. Choose a patient, clinician or researcher account in MetaMask."
      : "Detected from your wallet. To use another workspace, switch accounts in MetaMask.";

  return (
    // The detected role only tints the page; it opens nothing. The workspace still needs the signed message.
    <div className="login" data-role={connected && hasWorkspace ? role : undefined}>
      <aside className="login-brand" aria-label="About CareConsent">
        <div className="login-logo-chip">
          <img src="/logo.png" alt="CareConsent" width="168" height="35" />
        </div>
        <div className="login-pitch">
          <h2>Consent you can verify.</h2>
          <p>Patients decide which record versions a clinician or researcher receives, and for how long.</p>
        </div>
        <ul className="login-points">
          {PRINCIPLES.map((p) => (
            <li key={p.title}>
              <span className="login-point-icon"><Icon name={p.icon} size={16} /></span>
              <span>
                <strong>{p.title}</strong>
                <span>{p.text}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="login-brand-foot">Prototype · synthetic records only · local development network</p>
      </aside>

      <main className="login-main" id="main">
        <div className="login-card">
          <img className="login-logo-mobile" src="/logo.png" alt="CareConsent" width="168" height="35" />
          <header>
            <h1>Sign in</h1>
            <p>Your wallet identifies you. There is no password.</p>
          </header>

          {sessionEnded && (
            <p className="login-note login-note-warn" role="alert">
              <Icon name="alert" size={15} />
              <span>Session ended: the wallet, account or network changed. Nothing was sent.</span>
            </p>
          )}
          {error && (
            <p className="login-note login-note-error" role="alert">
              <Icon name="alert" size={15} />
              <span>{error}</span>
              <button type="button" className="link-btn" onClick={wallet.clearError}>Dismiss</button>
            </p>
          )}

          <ul className="login-status" aria-label="Connection status">
            <StatusCell label="Wallet" value={hasProvider ? "MetaMask" : "Not installed"} tone={hasProvider ? "ok" : "warn"} />
            <StatusCell label="Account" value={connected ? shortHex(address ?? "", 6, 4) : "Not connected"} tone={connected ? "ok" : "off"} />
            <StatusCell
              label="Network"
              value={!connected ? `Chain ${EXPECTED_CHAIN_ID.toString()}` : onExpectedChain ? NETWORK_NAME : "Wrong network"}
              tone={!connected ? "off" : onExpectedChain ? "ok" : "warn"}
            />
          </ul>

          <section className="login-roles" aria-labelledby="login-roles-h">
            <h2 id="login-roles-h">Workspace</h2>
            <ul>
              {WORKSPACES.map((w) => {
                const detected = connected && role === w.role;
                return (
                  <li key={w.role} className={`login-role${detected ? " is-detected" : ""}`} data-role={w.role} aria-current={detected ? "true" : undefined}>
                    <span className="login-role-icon" aria-hidden="true"><Icon name={w.icon} size={17} /></span>
                    <span className="login-role-text">
                      <strong>{ROLE_LABEL[w.role]}</strong>
                      <span>{w.text}</span>
                    </span>
                    {detected && <span className="login-role-badge"><Icon name="check" size={13} /> Your account</span>}
                  </li>
                );
              })}
            </ul>
            <p className="login-hint">{hint}</p>
          </section>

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
            <p className="login-account">
              <span>
                Connected as <span className="mono" title={address ?? ""}>{shortHex(address ?? "", 8, 6)}</span>
              </span>
              <button type="button" className="link-btn" onClick={() => void wallet.disconnect()} disabled={busy !== null}>
                Use another account
              </button>
            </p>
          )}
          {connected && onExpectedChain && hasWorkspace && (
            <p className="login-fine">You sign a one-time message. It sends no transaction and shares no data.</p>
          )}

          {USE_MOCK && (
            <div className="login-demo">
              <button type="button" className="btn btn-outline login-demo-btn" onClick={() => navigate("/demo/patient/overview")}>
                <Icon name="demo" size={16} /> Explore the demo
              </button>
              <span>Synthetic data, no wallet. Nothing is signed or saved.</span>
            </div>
          )}

          <details className="login-help">
            <summary>
              <Icon name="help" size={15} /> New to MetaMask?
            </summary>
            <ol>
              <li>Install the MetaMask extension from metamask.io and create a wallet.</li>
              <li>Choose “Connect MetaMask” and allow CareConsent to add the <strong>{NETWORK_NAME}</strong> network (chain {EXPECTED_CHAIN_ID.toString()}).</li>
              <li>Choose “Sign in” and approve the message. Nothing is sent or paid.</li>
            </ol>
          </details>
        </div>
        <p className="login-foot">{NETWORK_NAME} · chain {EXPECTED_CHAIN_ID.toString()} · CareConsent prototype</p>
      </main>
    </div>
  );
}
