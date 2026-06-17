import { useEffect, useState } from "react";
import { cn } from "../../lib/utils";

interface SimilarityBarProps {
  value: number;
  showLabel?: boolean;
  animated?: boolean;
  className?: string;
  height?: "sm" | "md" | "lg";
}

const heightClasses = {
  sm: "h-1.5",
  md: "h-2.5",
  lg: "h-4",
};

export function SimilarityBar({
  value,
  showLabel = true,
  animated = true,
  className,
  height = "md",
}: SimilarityBarProps) {
  const [displayValue, setDisplayValue] = useState(animated ? 0 : value);
  const clampedValue = Math.max(0, Math.min(100, value));

  useEffect(() => {
    if (!animated) {
      setDisplayValue(clampedValue);
      return;
    }

    let rafId: number;
    const duration = 800;
    const startTime = performance.now();
    const startValue = 0;

    const animate = (currentTime: number) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const easeOut = 1 - Math.pow(1 - progress, 3);
      const currentValue = startValue + (clampedValue - startValue) * easeOut;

      setDisplayValue(currentValue);

      if (progress < 1) {
        rafId = requestAnimationFrame(animate);
      }
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [clampedValue, animated]);

  const getColorClass = (val: number) => {
    if (val >= 80) return "from-emerald-500 to-emerald-400";
    if (val >= 60) return "from-amber-500 to-amber-400";
    return "from-red-500 to-red-400";
  };

  const getTextColorClass = (val: number) => {
    if (val >= 80) return "text-emerald-400";
    if (val >= 60) return "text-amber-400";
    return "text-red-400";
  };

  return (
    <div className={cn("w-full", className)}>
      <div className="flex items-center justify-between mb-1.5">
        {showLabel && (
          <span className="text-xs font-medium text-slate-400">相似度</span>
        )}
        <span
          className={cn(
            "text-sm font-bold tabular-nums",
            getTextColorClass(displayValue)
          )}
        >
          {displayValue.toFixed(1)}%
        </span>
      </div>
      <div
        className={cn(
          "w-full rounded-full bg-slate-800 overflow-hidden relative",
          heightClasses[height]
        )}
      >
        <div
          className={cn(
            "h-full rounded-full bg-gradient-to-r transition-all duration-300 relative",
            getColorClass(displayValue)
          )}
          style={{ width: `${displayValue}%` }}
        >
          <div
            className="absolute inset-0 bg-white/20 animate-scan-line"
            style={{
              background:
                "linear-gradient(90deg, transparent, rgba(255,255,255,0.3), transparent)",
              width: "30%",
            }}
          />
        </div>
      </div>
    </div>
  );
}
