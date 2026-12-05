import { Sparkles } from "lucide-react";
import type { GateStatus, MissionDiagnostic } from "@/domain/types";
import type { Dictionary } from "@/i18n/get-dictionary";
import { TelemetryBadge } from "../ui/TelemetryBadge";

interface MissionDiagnosticsPanelProps {
  diagnostics: readonly MissionDiagnostic[];
  dict: Dictionary;
}

const SEVERITY_TO_GATE: Record<MissionDiagnostic["severity"], GateStatus> = {
  nominal: "go",
  warning: "hold",
  critical: "scrub",
};

export function MissionDiagnosticsPanel({
  diagnostics,
  dict,
}: MissionDiagnosticsPanelProps) {
  const dp = dict.missionControl.diagnostics;

  return (
    <section
      aria-labelledby="diagnostics-heading"
      className="flex flex-col gap-4 rounded-2xl border border-border-subtle bg-surface-panel p-6"
    >
      <div>
        <h2
          id="diagnostics-heading"
          className="inline-flex items-center gap-2 text-lg font-semibold text-text-primary"
        >
          <Sparkles
            className="h-5 w-5 text-accent-orbital"
            aria-hidden="true"
          />
          <span>{dp.heading}</span>
        </h2>
        <p className="mt-1 text-sm text-text-secondary">{dp.subheading}</p>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {diagnostics.map((diag) => {
          const copy = dp.codes[diag.code];
          const severityLabel = dp.severities[diag.severity];
          const badgeLabel =
            diag.count > 0 ? `${severityLabel} (${diag.count})` : severityLabel;

          return (
            <article
              key={diag.id}
              className="flex flex-col justify-between gap-3 rounded-xl border border-border-subtle bg-surface-canvas p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-semibold text-text-primary">
                  {copy.title}
                </h3>
                <TelemetryBadge
                  status={SEVERITY_TO_GATE[diag.severity]}
                  label={badgeLabel}
                />
              </div>
              <p className="text-xs leading-relaxed text-text-secondary">
                {copy.recommendation}
              </p>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-[11px] text-text-secondary">
                  {dp.affectedLabel}:
                </span>
                {diag.subjectCodes.map((code, idx) => (
                  <span
                    key={`${diag.id}-${code}-${idx}`}
                    className="rounded border border-border-subtle bg-surface-elevated px-2 py-0.5 font-mono text-[11px] text-accent-orbital"
                  >
                    {code}
                  </span>
                ))}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
