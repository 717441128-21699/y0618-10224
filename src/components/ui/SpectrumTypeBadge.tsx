import { cn } from "../../lib/utils";

export type SpectrumType = "IR" | "RAMAN" | "MS";

interface SpectrumTypeBadgeProps {
  type: SpectrumType;
  showFullName?: boolean;
  className?: string;
}

const typeConfig: Record<
  SpectrumType,
  { label: string; fullName: string; className: string }
> = {
  IR: {
    label: "IR",
    fullName: "红外光谱",
    className:
      "bg-brand-500/15 text-brand-400 border-brand-500/30",
  },
  RAMAN: {
    label: "RAMAN",
    fullName: "拉曼光谱",
    className:
      "bg-purple-500/15 text-purple-400 border-purple-500/30",
  },
  MS: {
    label: "MS",
    fullName: "质谱",
    className:
      "bg-cyan-500/15 text-cyan-400 border-cyan-500/30",
  },
};

export function SpectrumTypeBadge({
  type,
  showFullName = false,
  className,
}: SpectrumTypeBadgeProps) {
  const config = typeConfig[type];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold border tracking-wider",
        config.className,
        className
      )}
    >
      {config.label}
      {showFullName && (
        <span className="text-[10px] opacity-75 ml-0.5">
          ({config.fullName})
        </span>
      )}
    </span>
  );
}
