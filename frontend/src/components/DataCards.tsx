import { USE_MOCK } from "../api/records";
import { Icon, type IconName } from "./icons";

/**
 * Where a figure comes from. `gateway` = a gateway feature that is not available (labelled "not
 * connected" in the synthetic setup, "not available yet" when the gateway is connected);
 * `gateway-live` = read from the connected gateway.
 */
export type Source = "chain" | "gateway" | "gateway-live" | "demo";

export function SourceChip({ source }: { source: Source }) {
  const text =
    source === "chain" ? "Chain" : source === "gateway" ? (USE_MOCK ? "Gateway · not connected" : "Gateway · not available yet") : source === "gateway-live" ? "Gateway" : "Demo data";
  return <span className={`source source-${source}`}>{text}</span>;
}

interface StatCardProps {
  icon: IconName;
  label: string;
  value: number | string;
  hint: string;
  source: Source;
  loading?: boolean;
}

/** One summary figure with its label, a hint and its data source. Shared by every workspace. */
export function StatCard({ icon, label, value, hint, source, loading }: StatCardProps) {
  return (
    <section className="stat-card" aria-label={label}>
      <div className="stat-card-top">
        <span className="stat-icon"><Icon name={icon} size={18} /></span>
        <SourceChip source={source} />
      </div>
      <p className="stat-value num">{loading ? <span className="skeleton skeleton-num" /> : value}</p>
      <p className="stat-label">{label}</p>
      <p className="stat-hint small muted">{hint}</p>
    </section>
  );
}
