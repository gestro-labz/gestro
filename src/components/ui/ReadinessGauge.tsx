import type { GateStatus } from "@/domain/types";

interface ReadinessGaugeProps {
  percent: number;
  status: GateStatus;
  label: string;
  valueText: string;
  size?: "sm" | "md";
}

const STROKE_COLORS: Record<GateStatus, string> = {
  go: "var(--telemetry-go)",
  hold: "var(--telemetry-caution)",
  scrub: "var(--telemetry-scrub)",
};

export function ReadinessGauge({
  percent,
  status,
  label,
  valueText,
  size = "md",
}: ReadinessGaugeProps) {
  const clamped = Math.max(0, Math.min(100, percent));
  const radius = size === "sm" ? 38 : 48;
  const strokeWidth = size === "sm" ? 7 : 8;
  const viewBoxSize = (radius + strokeWidth) * 2;
  const center = viewBoxSize / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={clamped}
      aria-valuetext={valueText}
      className="inline-flex items-center gap-4"
    >
      <div className="relative flex items-center justify-center">
        <svg
          width={viewBoxSize}
          height={viewBoxSize}
          viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
          className="-rotate-90"
          aria-hidden="true"
        >
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke="var(--border-subtle)"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={STROKE_COLORS[status]}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="transition-[stroke-dashoffset,stroke] duration-200 ease-out"
          />
        </svg>
        <span className="tabular-telemetry absolute font-mono text-lg font-semibold text-text-primary">
          {clamped}%
        </span>
      </div>
      <div className="flex flex-col">
        <span className="text-xs font-medium uppercase tracking-wider text-text-secondary">
          {label}
        </span>
        <span className="tabular-telemetry font-mono text-sm font-medium text-text-primary">
          {valueText}
        </span>
      </div>
    </div>
  );
}
