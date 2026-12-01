import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { USE_MOCK } from "../api/records";
import { landingAfterSignIn } from "../app/guards";
import { useSession } from "../app/session";
import { shortHex } from "../components/format";
import { Icon, type IconName } from "../components/icons";
import { ConsentRibbon, GlassShield } from "../components/LoginArt";
import { devRoleFor, EXPECTED_CHAIN_ID, NETWORK_NAME, ROLE_LABEL, type Role } from "../wallet/wallet";

type WorkspaceRole = "patient" | "clinician" | "researcher";

const ROLES: { role: WorkspaceRole; icon: IconName; text: string }[] = [
  { role: "patient", icon: "user", text: "Share record versions and see who received them." },
  { role: "clinician", icon: "clinician", text: "Review records patients shared for treatment." },
  { role: "researcher", icon: "researcher", text: "Request study data with test credits." },
];

/** What CareConsent does, shown around the shield. Product facts, not figures. */
const FACTS: { icon: IconName; title: string; text: string; place: string }[] = [
  { icon: "key", title: "Patient-signed consent", text: "Every permission is signed in the patient's wallet.", place: "a" },
  { icon: "lock", title: "Encrypted off the chain", text: "Records stay encrypted; the chain keeps commitments.", place: "b" },
  { icon: "activity", title: "Verifiable releases", text: "Each release is anchored and can be checked.", place: "c" },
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
 * only after the signed challenge. When the selected role and the wallet disagree, the primary action
 * opens MetaMask's account picker so the person can pick the matching account; the selection stays.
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

  // Only until the person picks a role does the page follow the wallet. After a choice, the
  // selection never changes on its own, not even when another account is connected.
  useEffect(() => {
    if (!chosen && walletRole) setSelected(walletRole);
  }, [walletRole, chosen]);

  const label = ROLE_LABEL[selected];
  const mismatch = connected && onExpectedChain && walletRole !== selected;
  // An account for the chosen role that MetaMask already lets this site use: switching to it needs no
  // MetaMask prompt. The person still signs the challenge with it, so nothing is bypassed.
  const permittedForRole = mismatch ? wallet.accounts.find((a) => a !== address && devRoleFor(a) === selected) ?? null : null;

  let cta: { label: string; onClick?: () => void; href?: string; disabled?: boolean; tone?: "switch" };
  if (!hasProvider) cta = { label: "Install MetaMask to continue", href: "https://metamask.io/download/" };
  else if (!connected)
    cta = { label: busy === "connecting" ? "Connecting…" : `Continue as ${label}`, onClick: () => void wallet.connect(), disabled: busy !== null };
  else if (!onExpectedChain)
    cta = { label: busy === "switching" ? "Switching…" : `Switch to ${NETWORK_NAME}`, onClick: () => void wallet.switchNetwork(), disabled: busy !== null };
  else if (mismatch && permittedForRole)
    cta = {
      label: busy === "signing" ? "Waiting for MetaMask…" : `Continue as ${label} (${shortHex(permittedForRole)})`,
      onClick: () => void wallet.signIn(permittedForRole),
      disabled: busy !== null,
      tone: "switch",
    };
  else if (mismatch)
    cta = {
      label: busy === "choosing" ? "Choose the account in MetaMask…" : `Switch to a ${label.toLowerCase()} account`,
      onClick: () => void wallet.chooseAccount(selected),
      disabled: busy !== null,
      tone: "switch",
    };
  else cta = { label: busy === "signing" ? "Waiting for MetaMask…" : `Continue as ${label}`, onClick: () => void wallet.signIn(), disabled: busy !== null };

  return (
    <div className="login" data-role={selected}>
      <div className="login-frame">
        {/* left: brand, headline and the decorative scene */}
        <section className="login-hero" aria-labelledby="login-title">
          <span className="login-logo">
            <img src="/logo.png" alt="CareConsent" width="168" height="35" />
          </span>
          <div className="login-intro">
            <h1 id="login-title">Welcome to CareConsent</h1>
            <p>Secure access to your healthcare workspace.</p>
          </div>
          <div className="login-scene" aria-hidden="true">
            <ConsentRibbon />
            <GlassShield />
            {FACTS.map((f) => (
              <span key={f.title} className={`scene-chip scene-chip-${f.place}`}>
                <span className="scene-chip-icon"><Icon name={f.icon} size={15} /></span>
                <span>
                  <strong>{f.title}</strong>
                  <span>{f.text}</span>
                </span>
              </span>
            ))}
          </div>
          {/* the same facts as plain text for assistive technology */}
          <ul className="sr-only">
            {FACTS.map((f) => (
              <li key={f.title}>{f.title}: {f.text}</li>
            ))}
          </ul>
        </section>

        {/* right: role selection and wallet */}
        <main className="login-panel" id="main">
          {sessionEnded && (
            <p className="login-note login-note-warn" role="alert">
              <Icon name="alert" size={15} />
              <span>Your session ended because the wallet, account or network changed.</span>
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
            <legend className="login-roles-title">Choose your role</legend>
            <div className="login-role-grid">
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
                    <span className="role-icon" aria-hidden="true"><Icon name={r.icon} size={19} /></span>
                    <span className="role-name">
                      {ROLE_LABEL[r.role]}
                      {isWallet && <span className="role-wallet">Connected</span>}
                    </span>
                    <span className="role-text">{r.text}</span>
                    <span className="role-check" aria-hidden="true"><Icon name="check" size={12} /></span>
                  </label>
                );
              })}
            </div>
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
                      This account opens the <strong>{ROLE_LABEL[walletRole]}</strong> workspace.{" "}
                      {permittedForRole
                        ? `Your ${label.toLowerCase()} account ${shortHex(permittedForRole)} is already connected to this site; continuing signs in with it.`
                        : `Choose your ${label.toLowerCase()} account in MetaMask to continue as ${label}; keep your other CareConsent accounts ticked to switch back without MetaMask.`}
                    </>
                  ) : (
                    <>This account has no CareConsent role. Choose a {label.toLowerCase()} account in MetaMask.</>
                  )}
                </p>
              </div>
            )}

            {cta.href ? (
              <a className="btn btn-lg login-cta" href={cta.href} target="_blank" rel="noreferrer">
                {cta.label} <Icon name="external" size={16} />
              </a>
            ) : (
              <button type="button" className={`btn btn-lg login-cta${cta.tone === "switch" ? " is-switch" : ""}`} onClick={cta.onClick} disabled={cta.disabled}>
                {cta.tone === "switch" && <Icon name="shared" size={17} />}
                {cta.label}
                {!cta.disabled && cta.tone !== "switch" && <Icon name="arrowRight" size={17} />}
              </button>
            )}

            {connected && (
              <p className="login-account">
                <span>
                  Connected as <span className="mono" title={address ?? ""}>{shortHex(address ?? "", 8, 6)}</span>
                </span>
                <span className="login-account-actions">
                  {!mismatch && (
                    <button type="button" className="link-btn" onClick={() => void wallet.chooseAccount()} disabled={busy !== null}>
                      Switch account
                    </button>
                  )}
                  {mismatch && walletRole && (
                    <button type="button" className="link-btn" onClick={() => { setSelected(walletRole); setChosen(true); }}>
                      Continue as {ROLE_LABEL[walletRole]} instead
                    </button>
                  )}
                  <button type="button" className="link-btn link-quiet" onClick={() => void wallet.disconnect()} disabled={busy !== null}>
                    Disconnect
                  </button>
                </span>
              </p>
            )}
          </section>

          <div className="login-extra">
            {USE_MOCK && (
              <button type="button" className="login-demo-btn" onClick={() => navigate("/demo/patient/overview")}>
                <Icon name="demo" size={15} /> Explore the demo
              </button>
            )}
            <details className="login-help">
              <summary>
                <Icon name="help" size={14} /> New to MetaMask?
              </summary>
              <ol>
                <li>Install the MetaMask extension from metamask.io and create a wallet.</li>
                <li>Continue here and allow CareConsent to add <strong>{NETWORK_NAME}</strong> (chain {EXPECTED_CHAIN_ID.toString()}).</li>
                <li>Approve the sign-in message in MetaMask.</li>
              </ol>
            </details>
          </div>
          <p className="login-foot">{NETWORK_NAME} · synthetic records only</p>
        </main>
      </div>
    </div>
  );
}
