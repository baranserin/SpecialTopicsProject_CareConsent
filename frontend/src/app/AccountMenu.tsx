import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Icon } from "../components/icons";
import { shortHex } from "../components/format";
import { ROLE_LABEL } from "../wallet/wallet";
import { useSession } from "./session";
import { useWorkspace } from "./workspace";

/** Account button and menu: who is signed in, session facts, sign out and disconnect. */
export function AccountMenu() {
  const { wallet } = useSession();
  const { mode } = useWorkspace();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const demo = mode === "demo";
  const session = wallet.session;
  const roleLabel = demo ? "Demo viewer" : session ? ROLE_LABEL[session.role] : "Not signed in";
  const initials = demo ? "D" : session ? ROLE_LABEL[session.role].slice(0, 1) : "?";
  const addrText = demo ? "synthetic data" : shortHex(wallet.address ?? "", 6, 4);

  return (
    <div className="account" ref={root}>
      <button
        type="button"
        className="account-btn"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((v) => !v)}
      >
        <span className="avatar-sm" aria-hidden="true">{initials}</span>
        <span className="account-text">
          <span className="account-role">{roleLabel}</span>{" "}
          <span className="account-addr mono">{addrText}</span>
        </span>
        {/* The visible text is the button's name (WCAG 2.5.3); this only adds what the button does. */}
        <span className="sr-only">, account menu</span>
        <Icon name="chevronDown" size={14} />
      </button>

      {open && (
        <div className="popover account-pop" role="menu" aria-label="Account">
          {demo ? (
            <p className="small muted account-note">
              You are viewing the demo. It uses synthetic data and cannot sign, send or save anything.
            </p>
          ) : (
            session && (
              <div className="account-note">
                <p className="small muted">Signed in as</p>
                <p className="mono small" title={session.address}>{shortHex(session.address, 10, 8)}</p>
                <p className="small muted">
                  Session ends {session.expiresAt.toLocaleTimeString()}
                  {session.verifiedBy === "mock" ? " · checked in this browser only (synthetic setup)" : " · verified by the gateway"}
                </p>
              </div>
            )
          )}
          <button
            type="button"
            role="menuitem"
            className="menu-item"
            onClick={() => {
              setOpen(false);
              if (demo) navigate("/login");
              else {
                wallet.signOut();
                navigate("/login");
              }
            }}
          >
            <Icon name="logout" size={16} /> {demo ? "Exit demo" : "Sign out"}
          </button>
          {!demo && (
            <button
              type="button"
              role="menuitem"
              className="menu-item"
              onClick={() => {
                setOpen(false);
                void wallet.disconnect();
                navigate("/login");
              }}
            >
              <Icon name="key" size={16} /> Disconnect wallet
            </button>
          )}
        </div>
      )}
    </div>
  );
}