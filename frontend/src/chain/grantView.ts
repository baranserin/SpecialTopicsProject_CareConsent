/**
 * Pure helpers for showing grants. No chain access here, so they are unit tested directly.
 * Every time comparison takes the chain time (latest block timestamp), never the browser clock.
 */
import { GrantStatus, type AccessGrant, type UnixSeconds } from "../types/models";

export const ENDING_SOON_SECONDS = 7 * 24 * 3600;

export interface StatusRow {
  grant: AccessGrant;
  status: GrantStatus;
}

export interface GrantGroups<T extends StatusRow> {
  active: T[];
  expired: T[];
  revoked: T[];
}

/** Splits rows by on-chain status. NotFound rows are dropped: they are not a permission. */
export function groupByStatus<T extends StatusRow>(rows: T[]): GrantGroups<T> {
  return {
    active: rows.filter((r) => r.status === GrantStatus.Active),
    expired: rows.filter((r) => r.status === GrantStatus.Expired),
    revoked: rows.filter((r) => r.status === GrantStatus.Revoked),
  };
}

/** Active rows whose expiry is within `window` seconds of chain time, soonest first. */
export function endingSoon<T extends StatusRow>(rows: T[], chainTime: UnixSeconds, window = ENDING_SOON_SECONDS): T[] {
  return rows
    .filter((r) => r.status === GrantStatus.Active && r.grant.expiresAt - chainTime <= window)
    .sort((a, b) => a.grant.expiresAt - b.grant.expiresAt);
}

/** "Ends in 3 days", "Ends in 5 hours", "Ends in under a minute", or "Ended" at or after expiry. */
export function timeLeft(expiresAt: UnixSeconds, chainTime: UnixSeconds): string {
  const s = expiresAt - chainTime;
  if (s <= 0) return "Ended";
  const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"}`;
  if (s >= 2 * 86400) return `Ends in ${plural(Math.floor(s / 86400), "day")}`;
  if (s >= 3600) return `Ends in ${plural(Math.floor(s / 3600), "hour")}`;
  if (s >= 60) return `Ends in ${plural(Math.floor(s / 60), "minute")}`;
  return "Ends in under a minute";
}
