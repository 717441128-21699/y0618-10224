import { CheckCircle2, AlertTriangle, XCircle } from "lucide-react";
import { cn } from "../../lib/utils";

export type ConfidenceLevel = "high" | "medium" | "low";

interface ConfidenceBadgeProps {
  level: ConfidenceLevel;
  showIcon?: boolean;
  className?: string;
}

const config = {
  high: {
    label: "高置信度",
    className:
      "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
    icon: <CheckCircle2 size={14} />,
  },
  medium: {
    label: "中置信度",
    className: "bg-amber-500/15 text-amber-400 border-amber-500/30",
    icon: <AlertTriangle size={14} />,
  },
  low: {
    label: "低置信度",
    className: "bg-red-500/15 text-red-400 border-red-500/30",
    icon: <XCircle size={14} />,
  },
};

export function ConfidenceBadge({
  level,
  showIcon = true,
  className,
}: ConfidenceBadgeProps) {
  const { label, className: badgeClassName, icon } = config[level];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium border",
        badgeClassName,
        className
      )}
    >
      {showIcon && icon}
      {label}
    </span>
  );
}
