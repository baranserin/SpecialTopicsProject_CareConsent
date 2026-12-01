import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { USE_MOCK } from "../api/records";
import { landingAfterSignIn } from "../app/guards";
import { useSession } from "../app/session";
import { shortHex } from "../components/format";
import { Icon, type IconName } from "../components/icons";
import { EXPECTED_CHAIN_ID, NETWORK_NAME, ROLE_LABEL, type Role } from "../wallet/wallet";

type WorkspaceRole = "patient" | "clinician" | "researcher";

const ROLES: { role: WorkspaceRole; icon: IconName; text: string }[] = [
  { role: "patient", icon: "user", text: "Share chosen record versions and see who received them." },
  { role: "clinician", icon: "clinician", text: "Review records patients shared with you for treatment." },
  { role: "researcher", icon: "researcher", text: "Request study data and fund it with test credits." },
];

const isWorkspaceRole = (r: Role): r is WorkspaceRole => r === "patient" || r === "clinician" || r === "researcher";

type Tone = "ok" | "warn" | "off";

function StatusItem({ label, value, tone }: { label: string; value: string; tone: Tone }) {
  return (
    <li className={`ls-item ls-${tone}`}>
      <span className="ls-dot" aria-hidden="true" />
      <span className="ls-label">{label}</span>
      <span className="ls-value">{value}</span>
    </li>
  );
}

/**
 * Sign-in with role selection. The selected role states what the person intends to open; it never
 * grants anything. The workspace that opens is always the one mapped from the connected wallet, and
 * only after the signed challenge. When the selected role and the wallet disagree, the page says so
 * and points to the right MetaMask account instead of signing in.
 */
export function LoginPage() {
  const { wallet, sessionEnded } = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  const { hasProvider, address, onExpectedChain, busy, error, role } = wallet;
  const [selected, setSelected] = useState<WorkspaceRole>("patient");
  const [chosen, setChosen] = useState(false);

  useEffect(() => {
    // Back to the page asked for before sign-in, but only inside the person's own workspace.
    const from = (location.state as { from?: unknown } | null)?.from;
    if (wallet.session) navigate(landingAfterSignIn(wallet.session.role, from), { replace: true });
  }, [wallet.session, navigate, location.state]);

  const connected = address !== null;
  const walletRole: WorkspaceRole | null = connected && isWorkspaceRole(role) ? role : null;

  // Until the person picks a role, follow the wallet: a connected account preselects its own role.
  useEffect(() => {
    if (!chosen && walletRole) setSelected(walletRole);
  }, [walletRole, chosen]);

  const label = ROLE_LABEL[selected];
  const mismatch = connected && onExpectedChain && walletRole !== selected;

  let cta: { label: string; onClick?: () => void; href?: string; disabled?: boolean };
  if (!hasProvider) cta = { label: "Install MetaMask to continue", href: "https://metamask.io/download/" };
  else if (!connected)
    cta = { label: busy === "connecting" ? "Connecting…" : `Continue as ${label}`, onClick: () => void wallet.connect(), disabled: busy !== null };
  else if (!onExpectedChain)
    cta = { label: busy === "switching" ? "Switching…" : `Switch to ${NETWORK_NAME}`, onClick: () => void wallet.switchNetwork(), disabled: busy !== null };
  else if (mismatch) cta = { label: `Continue as ${label}`, disabled: true };
  else cta = { label: busy === "signing" ? "Waiting for MetaMask…" : `Continue as ${label}`, onClick: () => void wallet.signIn(), disabled: busy !== null };

  return (
    <div className="login" data-role={selected}>
      <div className="login-wrap">
        <header className="login-top">
          <span className="login-logo">
            <img src="/logo.png" alt="CareConsent" width="168" height="35" />
          </span>
          <span className="login-env">{NETWORK_NAME} · prototype</span>
        </header>

        <main className="login-main" id="main">
          <div className="login-intro">
            <h1>
              Your health. <span>Your consent.</span>
            </h1>
            <p>Choose how you work with CareConsent. Your wallet confirms who you are; there is no password.</p>
          </div>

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

          <fieldset className="login-roles">
            <legend className="sr-only">Continue as</legend>
            {ROLES.map((r) => {
              const isOn = selected === r.role;
              const isWallet = walletRole === r.role;
              return (
                <label key={r.role} className={`role-card${isOn ? " is-on" : ""}`} data-role={r.role}>
                  <input
                    type="radio"
                    name="login-role"
                    value={r.role}
                    checked={isOn}
                    onChange={() => {
                      setSelected(r.role);
                      setChosen(true);
                    }}
                  />
                  <span className="role-icon" aria-hidden="true"><Icon name={r.icon} size={20} /></span>
                  <span className="role-name">{ROLE_LABEL[r.role]}</span>
                  <span className="role-text">{r.text}</span>
                  {isWallet && <span className="role-wallet"><Icon name="key" size={12} /> Your wallet</span>}
                  <span className="role-check" aria-hidden="true"><Icon name="check" size={13} /></span>
                </label>
              );
            })}
          </fieldset>

          <section className="login-auth" aria-label="Wallet">
            <ul className="login-status" aria-label="Connection status">
              <StatusItem label="Wallet" value={hasProvider ? "MetaMask" : "Not installed"} tone={hasProvider ? "ok" : "warn"} />
              <StatusItem label="Account" value={connected ? shortHex(address ?? "", 6, 4) : "Not connected"} tone={connected ? "ok" : "off"} />
              <StatusItem
                label="Network"
                value={!connected ? `Chain ${EXPECTED_CHAIN_ID.toString()}` : onExpectedChain ? NETWORK_NAME : "Wrong network"}
                tone={!connected ? "off" : onExpectedChain ? "ok" : "warn"}
              />
            </ul>

            {mismatch && (
              <div className="login-mismatch" role="status">
                <Icon name="alert" size={16} />
                <p>
                  {walletRole ? (
                    <>
                      The connected account is a <strong>{ROLE_LABEL[walletRole]}</strong> account. To continue as {label}, switch to
                      your {label.toLowerCase()} account in MetaMask.
                    </>
                  ) : (
                    <>The connected account has no CareConsent workspace. Switch to a patient, clinician or researcher account in MetaMask.</>
                  )}
                </p>
                {walletRole && (
                  <button type="button" className="link-btn" onClick={() => { setSelected(walletRole); setChosen(true); }}>
                    Continue as {ROLE_LABEL[walletRole]} instead
                  </button>
                )}
              </div>
            )}

            {cta.href ? (
              <a className="btn btn-lg login-cta" href={cta.href} target="_blank" rel="noreferrer">
                {cta.label} <Icon name="external" size={16} />
              </a>
            ) : (
              <button type="button" className="btn btn-lg login-cta" onClick={cta.onClick} disabled={cta.disabled}>
                {cta.label}
                {!cta.disabled && <Icon name="arrowRight" size={17} />}
              </button>
            )}

            {connected ? (
              <p className="login-account">
                <span>
                  Connected as <span className="mono" title={address ?? ""}>{shortHex(address ?? "", 8, 6)}</span>
                </span>
                <button type="button" className="link-btn" onClick={() => void wallet.disconnect()} disabled={busy !== null}>
                  Use another account
                </button>
              </p>
            ) : (
              <p className="login-fine">MetaMask asks you to connect, then to sign a one-time message. Nothing is sent or paid.</p>
            )}
          </section>

          <div className="login-extra">
            {USE_MOCK && (
              <button type="button" className="login-demo-btn" onClick={() => navigate("/demo/patient/overview")}>
                <Icon name="demo" size={15} /> Explore the demo <span className="muted">· synthetic data, no wallet</span>
              </button>
            )}
            <details className="login-help">
              <summary>
                <Icon name="help" size={14} /> New to MetaMask?
              </summary>
              <ol>
                <li>Install the MetaMask extension from metamask.io and create a wallet.</li>
                <li>Continue here and allow CareConsent to add <strong>{NETWORK_NAME}</strong> (chain {EXPECTED_CHAIN_ID.toString()}).</li>
                <li>Approve the sign-in message. It sends no transaction.</li>
              </ol>
            </details>
          </div>
        </main>

        <footer className="login-foot">Synthetic records only · {NETWORK_NAME}, chain {EXPECTED_CHAIN_ID.toString()}</footer>
      </div>
    </div>
  );
}
