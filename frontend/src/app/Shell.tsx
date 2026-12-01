import { useEffect, useRef, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { Toasts } from "../components/Toasts";
import { WalletNotices } from "../components/WalletControls";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import { useSession } from "./session";
import type { WorkspaceRole } from "./nav";
import { WorkspaceProvider, useWorkspace, type Mode } from "./workspace";

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';
const isMobile = () => window.matchMedia("(max-width: 759px)").matches;

function Frame() {
  const { wallet } = useSession();
  const { mode, role } = useWorkspace();
  const { pathname } = useLocation();
  const [navOpen, setNavOpen] = useState(false);
  const menuRef = useRef<HTMLButtonElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const firstRender = useRef(true);

  // Moving to another page closes the drawer, scrolls to the top and moves focus to the page.
  useEffect(() => {
    setNavOpen(false);
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    window.scrollTo(0, 0);
    mainRef.current?.focus({ preventScroll: true });
  }, [pathname]);

  // Mobile drawer: focus moves in, Tab stays inside, Escape closes, focus returns to the menu button.
  useEffect(() => {
    if (!navOpen || !isMobile()) return;
    const drawer = document.getElementById("app-sidebar");
    const opener = menuRef.current;
    (drawer?.querySelector<HTMLElement>('.nav-link[aria-current="page"]') ?? drawer?.querySelector<HTMLElement>(FOCUSABLE))?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setNavOpen(false);
        return;
      }
      if (e.key !== "Tab" || !drawer) return;
      const items = [...drawer.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      opener?.focus();
    };
  }, [navOpen]);

  return (
    <div className="shell" data-role={role}>
      <a className="skip-link" href="#main" onClick={() => mainRef.current?.focus()}>
        Skip to content
      </a>
      <Sidebar open={navOpen} onClose={() => setNavOpen(false)} />
      <div className="shell-main">
        <Topbar onMenu={() => setNavOpen(true)} menuRef={menuRef} />
        {mode === "demo" ? (
          <section className="demo-ribbon" aria-label="Demo notice">
            <strong>Demo</strong>
            <span>Synthetic data. Nothing here is saved, signed or sent, and the demo role grants no access.</span>
            <Link to="/login" className="link-btn">Exit demo</Link>
          </section>
        ) : (
          <WalletNotices wallet={wallet} />
        )}
        <main id="main" ref={mainRef} tabIndex={-1} className={`page page-${role}`}>
          {/* Keyed by path: each page enters with one short fade (none under reduced motion). */}
          <div key={pathname} className="page-enter">
            <Outlet />
          </div>
        </main>
        {mode === "live" && <Toasts />}
      </div>
    </div>
  );
}

/** Application frame (sidebar, topbar, page area) for the live workspace or the demo. */
export function Shell({ mode, role = "patient" }: { mode: Mode; role?: WorkspaceRole }) {
  return (
    <WorkspaceProvider mode={mode} role={role}>
      <Frame />
    </WorkspaceProvider>
  );
}