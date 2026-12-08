/**
 * Distinct messages for the result states required by S12 and the Definition of Done:
 * an empty answer must never look like a failure, and a failure must never look empty.
 * Each state has its own icon (from the one icon set), colour and wording.
 */
import type { ReactNode } from "react";
import { Icon, type IconName } from "./icons";

interface EmptyStateProps {
  title: string;
  detail?: string;
  /** Defaults to an inbox. */
  icon?: IconName;
  /** Real next steps only (links or buttons that work); never a decorative button. */
  children?: ReactNode;
}

/** A valid answer with nothing to show (e.g. no records imported yet). */
export function EmptyState({ title, detail, icon = "requests", children }: EmptyStateProps) {
  return (
    <div className="state state-empty" role="status">
      <span className="state-icon" aria-hidden="true"><Icon name={icon} size={18} /></span>
      <div>
        <p className="state-title">{title}</p>
        {detail && <p className="state-detail">{detail}</p>}
        {children && <div className="state-actions">{children}</div>}
      </div>
    </div>
  );
}

interface ServiceUnavailableProps {
  detail?: string;
  onRetry?: () => void;
}

/** A dependency failed; nothing was released and the action can be retried safely. */
export function ServiceUnavailable({ detail, onRetry }: ServiceUnavailableProps) {
  return (
    <div className="state state-error" role="alert">
      <span className="state-icon" aria-hidden="true"><Icon name="offline" size={18} /></span>
      <div>
        <p className="state-title">Service unavailable</p>
        <p className="state-detail">
          {detail ?? "The records could not be loaded."} This is a system problem, not an empty
          health history. No clinical content was released.
        </p>
        {onRetry && (
          <div className="state-actions">
            <button type="button" className="btn btn-outline btn-sm" onClick={onRetry}>
              Try again
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

interface AccessDeniedProps {
  title?: string;
  detail: string;
  /** `ended`: the permission was valid and has ended (revoked or expired), told apart from a refusal. */
  tone?: "denied" | "ended";
}

/** The viewer is not permitted to see this content. No health data is loaded. */
export function AccessDenied({ title = "Access not permitted", detail, tone = "denied" }: AccessDeniedProps) {
  return (
    <div className={`state ${tone === "ended" ? "state-ended" : "state-denied"}`} role="alert">
      <span className="state-icon" aria-hidden="true"><Icon name={tone === "ended" ? "calendar" : "denied"} size={18} /></span>
      <div>
        <p className="state-title">{title}</p>
        <p className="state-detail">{detail}</p>
      </div>
    </div>
  );
}

/** Loading: the label is announced; placeholder bars show where content will appear. */
export function Loading({ label, rows = 3 }: { label: string; rows?: number }) {
  return (
    <div className="state state-loading" role="status" aria-live="polite">
      <p className="state-title"><span className="spinner" aria-hidden="true" />{label}</p>
      {Array.from({ length: rows }, (_, i) => (
        <span key={i} className="skeleton-bar" style={{ width: `${92 - i * 14}%` }} aria-hidden="true" />
      ))}
    </div>
  );
}
