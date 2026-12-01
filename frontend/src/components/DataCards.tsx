import { Icon, type IconName } from "./icons";

/** Where a figure comes from. Gateway data is labelled "not connected" until the gateway exists. */
export type Source = "chain" | "gateway" | "demo";

export function SourceChip({ source }: { source: Source }) {
  const text = source === "chain" ? "Chain" : source === "gateway" ? "Gateway · not connected" : "Demo data";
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
