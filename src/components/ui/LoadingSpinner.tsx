import { cn } from "../../lib/utils";

interface LoadingSpinnerProps {
  size?: "sm" | "md" | "lg";
  label?: string;
  className?: string;
  fullScreen?: boolean;
}

const sizeConfig = {
  sm: {
    container: "w-12 h-8",
    barHeight: "h-4",
    fontSize: "text-xs",
  },
  md: {
    container: "w-24 h-12",
    barHeight: "h-6",
    fontSize: "text-sm",
  },
  lg: {
    container: "w-40 h-20",
    barHeight: "h-10",
    fontSize: "text-base",
  },
};

export function LoadingSpinner({
  size = "md",
  label = "扫描中...",
  className,
  fullScreen = false,
}: LoadingSpinnerProps) {
  const config = sizeConfig[size];

  const content = (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3",
        fullScreen && "min-h-full"
      )}
    >
      <div
        className={cn(
          "relative overflow-hidden rounded-lg bg-slate-800/50 border border-slate-700/50",
          config.container,
          className
        )}
      >
        <svg
          viewBox="0 0 100 50"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full opacity-30"
        >
          <path
            d="M0,40 L10,35 L20,38 L30,20 L35,25 L40,15 L45,30 L50,10 L55,28 L60,18 L65,22 L70,12 L75,25 L80,20 L85,30 L90,22 L95,28 L100,18"
            fill="none"
            stroke="#0EA5E9"
            strokeWidth="1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M0,45 L15,42 L25,35 L35,38 L45,30 L55,35 L65,28 L75,35 L85,32 L95,38 L100,35"
            fill="none"
            stroke="#0EA5E9"
            strokeWidth="0.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.5"
          />
        </svg>

        <div
          className={cn(
            "absolute top-0 bottom-0 w-1/3",
            "bg-gradient-to-r from-transparent via-brand-400/60 to-transparent",
            "animate-scan-line"
          )}
        />

        <div
          className={cn(
            "absolute bottom-0 left-0 right-0",
            config.barHeight,
            "bg-gradient-to-t from-brand-500/30 to-transparent"
          )}
        />

        <svg
          viewBox="0 0 100 50"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full"
        >
          <path
            d="M0,40 L10,35 L20,38 L30,20 L35,25 L40,15 L45,30 L50,10 L55,28 L60,18 L65,22 L70,12 L75,25 L80,20 L85,30 L90,22 L95,28 L100,18"
            fill="none"
            stroke="#0EA5E9"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="animate-pulse-slow"
          />
        </svg>
      </div>

      {label && (
        <span
          className={cn(
            "font-medium text-brand-400",
            config.fontSize
          )}
        >
          {label}
        </span>
      )}
    </div>
  );

  if (fullScreen) {
    return (
      <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-50">
        {content}
      </div>
    );
  }

  return content;
}
