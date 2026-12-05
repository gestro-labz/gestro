import { Compass, Layers, Rocket, ShieldCheck } from "lucide-react";
import { notFound } from "next/navigation";
import { CommandLink } from "@/components/ui/CommandButton";
import { ReadinessGauge } from "@/components/ui/ReadinessGauge";
import { TelemetryBadge } from "@/components/ui/TelemetryBadge";
import { calculateMissionTelemetry } from "@/domain/telemetry";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { getActiveMission } from "@/infrastructure/dal/mission-dal";

export default async function LaunchpadHomePage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;

  if (!hasLocale(lang)) {
    notFound();
  }

  const [dict, mission] = await Promise.all([
    getDictionary(lang),
    getActiveMission(),
  ]);

  const telemetry = calculateMissionTelemetry(mission);
  const readinessText = dict.missionControl.readinessValueText.replace(
    "{percent}",
    String(telemetry.readinessPercent)
  );

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-12 px-4 py-12 sm:px-6 lg:px-8">
      {/* Hero Section */}
      <section className="grid items-center gap-8 rounded-3xl border border-border-subtle bg-surface-panel p-8 lg:grid-cols-[1.35fr_0.95fr] lg:p-12">
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-2 rounded-full border border-accent-orbital/40 bg-accent-orbital/10 px-3 py-1 font-mono text-xs font-medium text-accent-orbital">
              <Rocket className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{dict.landing.eyebrow}</span>
            </span>
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-text-primary sm:text-5xl">
            {dict.landing.title}
          </h1>

          <p className="text-base font-medium text-accent-orbital">
            {dict.brand.slogan}
          </p>

          <p className="max-w-2xl text-base leading-relaxed text-text-secondary">
            {dict.landing.subtitle}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <CommandLink href={`/${lang}/mission-control`} variant="primary">
              <Rocket className="h-4 w-4" aria-hidden="true" />
              <span>{dict.landing.primaryCta}</span>
            </CommandLink>
            <CommandLink href={`/${lang}/mission-control`} variant="secondary">
              <Compass className="h-4 w-4" aria-hidden="true" />
              <span>{dict.landing.secondaryCta}</span>
            </CommandLink>
          </div>
        </div>

        {/* Live Telemetry Preview Card */}
        <aside className="flex flex-col gap-5 rounded-2xl border border-border-subtle bg-surface-canvas p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-text-primary">
                {dict.landing.telemetryPreviewTitle}
              </h2>
              <p className="mt-0.5 text-xs text-text-secondary">
                {dict.landing.telemetryPreviewSubtitle}
              </p>
            </div>
            <TelemetryBadge
              status={telemetry.gateStatus}
              label={dict.missionControl.statuses[telemetry.gateStatus]}
            />
          </div>

          <ReadinessGauge
            percent={telemetry.readinessPercent}
            status={telemetry.gateStatus}
            label={dict.missionControl.readinessLabel}
            valueText={readinessText}
          />

          <div className="grid grid-cols-2 gap-3 border-t border-border-subtle pt-4 text-xs">
            <div>
              <span className="text-text-secondary">
                {dict.missionControl.kpis.gateStatus}
              </span>
              <p className="tabular-telemetry mt-1 font-mono text-sm font-semibold text-text-primary">
                {telemetry.mandatoryGatesGo}/{telemetry.mandatoryGatesTotal} Go
              </p>
            </div>
            <div>
              <span className="text-text-secondary">
                {dict.missionControl.kpis.payloadOrbit}
              </span>
              <p className="tabular-telemetry mt-1 font-mono text-sm font-semibold text-text-primary">
                {telemetry.completedPayloads}/{telemetry.totalPayloads}
              </p>
            </div>
          </div>
        </aside>
      </section>

      {/* Core Ecosystem Pillars */}
      <section aria-labelledby="pillars-heading" className="flex flex-col gap-6">
        <h2
          id="pillars-heading"
          className="text-xl font-bold tracking-tight text-text-primary sm:text-2xl"
        >
          {dict.landing.pillarsHeading}
        </h2>

        <div className="grid gap-5 md:grid-cols-3">
          <article className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-surface-panel p-6">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-accent-orbital/15 text-accent-orbital">
              <Layers className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="text-base font-semibold text-text-primary">
              {dict.landing.pillars.agnosticTitle}
            </h3>
            <p className="text-sm leading-relaxed text-text-secondary">
              {dict.landing.pillars.agnosticBody}
            </p>
          </article>

          <article className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-surface-panel p-6">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-telemetry-go/15 text-telemetry-go">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="text-base font-semibold text-text-primary">
              {dict.landing.pillars.syncTitle}
            </h3>
            <p className="text-sm leading-relaxed text-text-secondary">
              {dict.landing.pillars.syncBody}
            </p>
          </article>

          <article className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-surface-panel p-6">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-telemetry-caution/15 text-telemetry-caution">
              <Rocket className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="text-base font-semibold text-text-primary">
              {dict.landing.pillars.launchpadTitle}
            </h3>
            <p className="text-sm leading-relaxed text-text-secondary">
              {dict.landing.pillars.launchpadBody}
            </p>
          </article>
        </div>
      </section>
    </div>
  );
}
