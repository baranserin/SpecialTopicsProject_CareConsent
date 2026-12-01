/**
 * Small charts drawn from chain data only. Each one states what it measures in text as well, so the
 * picture is never the only carrier of the number.
 */
import type { ReactNode } from "react";
import { ENDING_SOON_SECONDS, timeLeft } from "../chain/grantView";
import type { UnixSeconds } from "../types/models";

export interface TimelineRow {
  key: string;
  who: ReactNode;
  /** Plain-text name for the accessible description. */
  whoText: string;
  grantedAt: UnixSeconds;
  expiresAt: UnixSeconds;
}

/**
 * Time left of each active permission, as a share of that permission's own period
 * (granted → expiry), measured at chain time. Soonest first.
 */
export function ExpiryTimeline({ rows, chainTime, max = 6 }: { rows: TimelineRow[]; chainTime: UnixSeconds; max?: number }) {
  const sorted = [...rows].sort((a, b) => a.expiresAt - b.expiresAt);
  const shown = sorted.slice(0, max);
  return (
    <div className="viz">
      <ul className="timeline">
        {shown.map((r) => {
          const total = Math.max(1, r.expiresAt - r.grantedAt);
          const left = Math.max(0, r.expiresAt - chainTime);
          const pct = Math.min(100, Math.max(2, Math.round((left / total) * 100)));
          const soon = left <= ENDING_SOON_SECONDS;
          const when = timeLeft(r.expiresAt, chainTime);
          return (
            <li key={r.key}>
              <span className="timeline-who">{r.who}</span>
              <span
                className="timeline-track"
                role="img"
                aria-label={`${r.whoText}: ${pct}% of the permission period left, ${when.toLowerCase()}`}
              >
                <span className={`timeline-fill${soon ? " is-soon" : ""}`} style={{ width: `${pct}%` }} />
              </span>
              <span className={`timeline-when num${soon ? " is-soon" : ""}`}>{when}</span>
            </li>
          );
        })}
      </ul>
      <p className="viz-more">
        Bars show how much of each permission's own period is left, by chain time.
        {sorted.length > shown.length ? ` ${sorted.length - shown.length} more not shown.` : ""}
      </p>
    </div>
  );
}

/** A researcher's test credits: what can still be used, what is held for open requests, what was paid. */
export function CreditBar({ available, escrow, paid }: { available: bigint; escrow: bigint; paid: bigint }) {
  const total = available + escrow + paid;
  const pct = (n: bigint) => (total === 0n ? 0 : Number((n * 1000n) / total) / 10);
  const parts = [
    { key: "available", label: "Available", value: available, swatch: "var(--role)" },
    { key: "escrow", label: "Held in escrow", value: escrow, swatch: "#d58a13" },
    { key: "paid", label: "Paid to patients", value: paid, swatch: "var(--ok)" },
  ];
  return (
    <div className="viz">
      <div
        className="credit-bar"
        role="img"
        aria-label={`Test credits: ${available} available, ${escrow} held in escrow, ${paid} paid to patients, of ${total}`}
      >
        {parts.map((p) => (p.value > 0n ? <span key={p.key} className={`credit-seg seg-${p.key}`} style={{ width: `${pct(p.value)}%` }} /> : null))}
      </div>
      <ul className="credit-legend">
        {parts.map((p) => (
          <li key={p.key} style={{ ["--swatch" as string]: p.swatch }}>
            <strong className="num">{p.value.toString()}</strong>
            {p.label}
          </li>
        ))}
        <li style={{ ["--swatch" as string]: "#c9d6dc" }}>
          <strong className="num">{total.toString()}</strong>
          Total in this account
        </li>
      </ul>
    </div>
  );
}
