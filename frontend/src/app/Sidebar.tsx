import { Link, NavLink } from "react-router-dom";
import { Icon } from "../components/icons";
import { PATIENT_NAV } from "./nav";
import { useWorkspace } from "./workspace";

interface SidebarProps {
  /** Mobile drawer state. Above the mobile breakpoint the sidebar is always visible. */
  open: boolean;
  onClose: () => void;
}

/** Left navigation: full width on desktop, icon rail on tablet, drawer on mobile. */
export function Sidebar({ open, onClose }: SidebarProps) {
  const { base, mode } = useWorkspace();
  return (
    <>
      <div className={`scrim${open ? " is-open" : ""}`} onClick={onClose} aria-hidden="true" />
      <aside id="app-sidebar" className={`sidebar${open ? " is-open" : ""}`} aria-label="Main navigation">
        <div className="sidebar-brand">
          <Link to={`${base}/overview`} aria-label="CareConsent home">
            <img className="logo-full" src="/logo.png" alt="CareConsent" width="168" height="35" />
            <img className="logo-mark" src="/favicon.png" alt="" width="34" height="34" />
          </Link>
          <button type="button" className="icon-btn sidebar-close" aria-label="Close navigation" onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>

        <p className="workspace-label">
          <Icon name="user" size={15} />
          <span>Patient workspace</span>
        </p>

        <nav aria-label="Patient workspace">
          {PATIENT_NAV.map((group) => (
            <div key={group.label} className="nav-group">
              <p className="nav-group-label">{group.label}</p>
              <ul>
                {group.items.map((item) => (
                  <li key={item.to}>
                    <NavLink to={`${base}/${item.to}`} end className="nav-link" title={item.label} onClick={onClose}>
                      <Icon name={item.icon} />
                      <span className="nav-text">{item.label}</span>
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <div className="sidebar-foot">
          <span className={`env-chip${mode === "demo" ? " env-demo" : ""}`}>
            {mode === "demo" ? "Demo · synthetic data" : "Development network"}
          </span>
          <span className="small muted nav-text">Prototype · synthetic records</span>
        </div>
      </aside>
    </>
  );
}