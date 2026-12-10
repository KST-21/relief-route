import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  CircleDashed,
  CircleMinus,
  CircleSlash,
  Info,
  ShieldAlert,
  type LucideIcon,
} from "lucide-react";
import type { SatisfactionStatus } from "@/algorithms/allocation";
import { cn } from "@/lib/utils";
import { URGENCY_LABEL, URGENCY_PRIORITY, type UrgencyLevel } from "@/types/domain";

const base =
  "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-xs font-medium whitespace-nowrap [&_svg]:size-3.5";

const URGENCY_STYLE: Record<UrgencyLevel, { className: string; icon: LucideIcon }> = {
  CRITICAL: {
    className: "border-urgency-critical/30 bg-urgency-critical/10 text-urgency-critical",
    icon: AlertOctagon,
  },
  HIGH: { className: "border-urgency-high/30 bg-urgency-high/10 text-urgency-high", icon: AlertTriangle },
  MEDIUM: { className: "border-urgency-medium/40 bg-urgency-medium/15 text-urgency-medium", icon: Info },
  LOW: { className: "border-urgency-low/30 bg-urgency-low/10 text-urgency-low", icon: CircleMinus },
};

/** Urgency badge: colour + icon + text (+ priority value), never colour alone. */
export const UrgencyBadge = ({ urgency, showPriority = false }: { urgency: UrgencyLevel; showPriority?: boolean }) => {
  const style = URGENCY_STYLE[urgency];
  const Icon = style.icon;
  return (
    <span className={cn(base, style.className)}>
      <Icon aria-hidden />
      {URGENCY_LABEL[urgency]}
      {showPriority ? <span className="opacity-70">· P{URGENCY_PRIORITY[urgency]}</span> : null}
    </span>
  );
};

const STATUS_STYLE: Record<SatisfactionStatus, { label: string; className: string; icon: LucideIcon }> = {
  FULL: { label: "Fully satisfied", className: "border-success/30 bg-success/10 text-success", icon: CheckCircle2 },
  PARTIAL: {
    label: "Partially satisfied",
    className: "border-warning/30 bg-warning/10 text-warning",
    icon: CircleDashed,
  },
  UNSERVED: {
    label: "Unserved",
    className: "border-destructive/30 bg-destructive/10 text-destructive",
    icon: CircleSlash,
  },
  NO_REQUEST: { label: "No request", className: "border-border bg-muted text-muted-foreground", icon: CircleMinus },
};

export const StatusBadge = ({ status }: { status: SatisfactionStatus }) => {
  const style = STATUS_STYLE[status];
  const Icon = style.icon;
  return (
    <span className={cn(base, style.className)}>
      <Icon aria-hidden />
      {style.label}
    </span>
  );
};

export const RoadStatusBadge = ({ blocked }: { blocked: boolean }) => {
  return blocked ? (
    <span className={cn(base, "border-destructive/30 bg-destructive/10 text-destructive")}>
      <ShieldAlert aria-hidden /> Blocked
    </span>
  ) : (
    <span className={cn(base, "border-success/30 bg-success/10 text-success")}>
      <CheckCircle2 aria-hidden /> Open
    </span>
  );
};

export const ReachabilityBadge = ({ reachable }: { reachable: boolean }) => {
  return reachable ? (
    <span className={cn(base, "border-success/30 bg-success/10 text-success")}>
      <CheckCircle2 aria-hidden /> Reachable
    </span>
  ) : (
    <span className={cn(base, "border-destructive/30 bg-destructive/10 text-destructive")}>
      <CircleSlash aria-hidden /> Unreachable
    </span>
  );
};

export const StockBadge = ({ insufficient }: { insufficient: boolean }) => {
  return insufficient ? (
    <span className={cn(base, "border-destructive/30 bg-destructive/10 text-destructive")}>
      <AlertTriangle aria-hidden /> Insufficient
    </span>
  ) : (
    <span className={cn(base, "border-success/30 bg-success/10 text-success")}>
      <CheckCircle2 aria-hidden /> Sufficient
    </span>
  );
};

type RegistrationStatus = "PENDING" | "APPROVED" | "REJECTED";

const REGISTRATION_STYLE: Record<RegistrationStatus, { label: string; className: string; icon: LucideIcon }> = {
  PENDING: { label: "Pending review", className: "border-warning/30 bg-warning/10 text-warning", icon: CircleDashed },
  APPROVED: { label: "Verified", className: "border-success/30 bg-success/10 text-success", icon: CheckCircle2 },
  REJECTED: {
    label: "Rejected",
    className: "border-destructive/30 bg-destructive/10 text-destructive",
    icon: CircleSlash,
  },
};

/** Shelter registration status: colour + icon + text. */
export const RegistrationStatusBadge = ({ status }: { status: RegistrationStatus }) => {
  const style = REGISTRATION_STYLE[status];
  const Icon = style.icon;
  return (
    <span className={cn(base, style.className)}>
      <Icon aria-hidden />
      {style.label}
    </span>
  );
};
