"use client";

import { Award, CheckCircle2 } from "lucide-react";
import type { MissionMilestone } from "@/domain/types";
import type { Dictionary } from "@/i18n/get-dictionary";
import { TelemetryBadge } from "../ui/TelemetryBadge";

interface MissionMilestonesStripProps {
  milestones: readonly MissionMilestone[];
  dict: Dictionary;
}

export function MissionMilestonesStrip({
  milestones,
  dict,
}: MissionMilestonesStripProps) {
  const mp = dict.missionControl.milestonesPanel;

  return (
    <section
      aria-labelledby="milestones-heading"
      className="flex flex-col gap-4 rounded-2xl border border-border-subtle bg-surface-panel p-6"
    >
      <div>
        <h2
          id="milestones-heading"
          className="inline-flex items-center gap-2 text-lg font-semibold text-text-primary"
        >
          <Award className="h-5 w-5 text-accent-orbital" aria-hidden="true" />
          <span>{mp.heading}</span>
        </h2>
        <p className="mt-1 text-sm text-text-secondary">{mp.subheading}</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {milestones.map((milestone) => {
          const copy = mp.codes[milestone.code];
          return (
            <article
              key={milestone.id}
              className={`flex flex-col justify-between gap-3 rounded-xl border p-4 ${
                milestone.achieved
                  ? "border-telemetry-go/50 bg-telemetry-go/5"
                  : "border-border-subtle bg-surface-canvas"
              }`}
            >
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <TelemetryBadge
                    status={milestone.achieved ? "go" : "hold"}
                    label={milestone.achieved ? mp.achieved : mp.pending}
                  />
                  <span className="tabular-telemetry font-mono text-xs font-semibold text-text-primary">
                    {milestone.metricText}
                  </span>
                </div>
                <h3 className="inline-flex items-center gap-1.5 text-sm font-semibold text-text-primary">
                  {milestone.achieved && (
                    <CheckCircle2
                      className="h-4 w-4 shrink-0 text-telemetry-go"
                      aria-hidden="true"
                    />
                  )}
                  <span>{copy.title}</span>
                </h3>
                <p className="text-xs leading-relaxed text-text-secondary">
                  {copy.description}
                </p>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
