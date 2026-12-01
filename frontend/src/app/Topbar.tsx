import { useLocation } from "react-router-dom";
import { Icon } from "../components/icons";
import { AccountMenu } from "./AccountMenu";
import { NetworkStatus } from "./NetworkStatus";
import { WORKSPACE, pageLabel } from "./nav";
import { useWorkspace } from "./workspace";

/** Page context on the left (breadcrumb), network status and account on the right. */
export function Topbar({ onMenu, menuRef }: { onMenu: () => void; menuRef: React.RefObject<HTMLButtonElement> }) {
  const { mode, role } = useWorkspace();
  const { pathname } = useLocation();
  return (
    <header className="topbar">
      <button
        type="button"
        ref={menuRef}
        className="icon-btn menu-btn"
        aria-label="Open navigation"
        aria-controls="app-sidebar"
        onClick={onMenu}
      >
        <Icon name="menu" />
      </button>
      <nav className="crumbs" aria-label="Breadcrumb">
        <span>{WORKSPACE[role].label}</span>
        <Icon name="arrowRight" size={13} />
        <strong>{pageLabel(pathname, role)}</strong>
      </nav>
      <div className="topbar-right">
        {mode === "demo" ? <span className="badge badge-demo">Demo</span> : <NetworkStatus />}
        <AccountMenu />
      </div>
    </header>
  );
}