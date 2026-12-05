import { AlertTriangle, CheckCircle2, OctagonAlert } from "lucide-react";
import type { GateStatus } from "@/domain/types";

interface TelemetryBadgeProps {
  status: GateStatus;
  label: string;
  live?: boolean;
}

const STATUS_STYLES: Record<GateStatus, string> = {
  go: "border-telemetry-go/40 bg-telemetry-go/15 text-telemetry-go",
  hold: "border-telemetry-caution/40 bg-telemetry-caution/15 text-telemetry-caution",
  scrub: "border-telemetry-scrub/40 bg-telemetry-scrub/15 text-telemetry-scrub",
};

export function TelemetryBadge({
  status,
  label,
  live = false,
}: TelemetryBadgeProps) {
  const Icon =
    status === "go"
      ? CheckCircle2
      : status === "hold"
        ? AlertTriangle
        : OctagonAlert;

  return (
    <span
      aria-live={live ? "polite" : undefined}
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1 font-mono text-xs font-medium tracking-wide ${STATUS_STYLES[status]}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
