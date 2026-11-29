/**
 * One icon set for the whole app (Lucide). Icons are decorative: visible text or an aria-label
 * always carries the meaning, so every icon is hidden from assistive technology.
 */
import {
  Activity,
  ArrowRight,
  Building2,
  CalendarClock,
  Check,
  ChevronDown,
  CircleAlert,
  CircleHelp,
  ClipboardList,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  FlaskConical,
  Fingerprint,
  HeartPulse,
  History,
  Inbox,
  KeyRound,
  LayoutDashboard,
  Link2,
  Lock,
  LogOut,
  Menu,
  Pill,
  Search,
  ShieldCheck,
  Stethoscope,
  TriangleAlert,
  UserRound,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";

const ICONS = {
  overview: LayoutDashboard,
  records: FileText,
  requests: Inbox,
  shared: Users,
  activity: History,
  search: Search,
  close: X,
  menu: Menu,
  chevronDown: ChevronDown,
  arrowRight: ArrowRight,
  check: Check,
  alert: CircleAlert,
  help: CircleHelp,
  external: ExternalLink,
  demo: Eye,
  copy: Copy,
  logout: LogOut,
  shield: ShieldCheck,
  lock: Lock,
  key: KeyRound,
  link: Link2,
  fingerprint: Fingerprint,
  calendar: CalendarClock,
  clipboard: ClipboardList,
  user: UserRound,
  clinician: Stethoscope,
  researcher: FlaskConical,
  building: Building2,
  pulse: Activity,
  condition: HeartPulse,
  medication: Pill,
  allergy: TriangleAlert,
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  const Glyph = ICONS[name];
  return <Glyph className="icon" size={size} strokeWidth={1.75} aria-hidden="true" focusable="false" />;
}