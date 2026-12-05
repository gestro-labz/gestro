"use client";

import {
  ArrowRight,
  Compass,
  Database,
  LogOut,
  PlusCircle,
  RotateCcw,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { signOutAction } from "@/app/[lang]/auth/actions";
import {
  createCrewMemberAction,
  createMissionAction,
  deleteCrewMemberAction,
  updateCrewMemberAction,
} from "@/app/[lang]/mission-control/actions";
import {
  calculateCrewCapacity,
  calculatePortfolioTelemetry,
  DEFAULT_SPACEPORT_CREW,
} from "@/domain/crew";
import { calculateMissionTelemetry } from "@/domain/telemetry";
import type {
  CreateCrewMemberInput,
  CreateMissionInput,
  CrewMember,
  Mission,
  UpdateCrewMemberInput,
} from "@/domain/types";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/get-dictionary";
import { useSpaceportStore } from "@/infrastructure/persistence/spaceport-store";
import { CrewCapacityDeck } from "../mission-control/CrewCapacityDeck";
import { CommandButton } from "../ui/CommandButton";
import { ReadinessGauge } from "../ui/ReadinessGauge";
import { TelemetryBadge } from "../ui/TelemetryBadge";
import { CreateMissionPanel } from "./CreateMissionPanel";

interface PortfolioOverviewProps {
  initialMissions: readonly Mission[];
  dict: Dictionary;
  lang: Locale;
  dataSource?: "supabase" | "local-prototype";
  userEmail?: string | null;
  spaceportId?: string | null;
  initialCrew?: readonly CrewMember[];
}

function resolveMissionText(dict: Dictionary, key: string): string {
  if (!key) return "";
  const parts = key.split(".");
  let current: unknown = dict;
  for (const part of parts) {
    if (current && typeof current === "object" && part in current) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return key;
    }
  }
  return typeof current === "string" ? current : key;
}

export function PortfolioOverview({
  initialMissions,
  dict,
  lang,
  dataSource = "local-prototype",
  userEmail = null,
  spaceportId = null,
  initialCrew = DEFAULT_SPACEPORT_CREW,
}: PortfolioOverviewProps) {
  const router = useRouter();
  const store = useSpaceportStore(initialMissions);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const isLiveSupabase = dataSource === "supabase";
  const missions = isLiveSupabase ? initialMissions : store.missions;
  const activeSpaceportId = spaceportId ?? missions[0]?.spaceportId ?? "";
  const crew = isLiveSupabase ? initialCrew : store.crew;

  const portfolioTelemetry = useMemo(
    () => calculatePortfolioTelemetry(missions, crew),
    [missions, crew]
  );

  const crewUtilization = useMemo(
    () => calculateCrewCapacity(missions, crew),
    [missions, crew]
  );

  const pf = dict.portfolio;
  const mc = dict.missionControl;

  function handleOpenMission(missionId: string) {
    if (isLiveSupabase) {
      router.push(`/${lang}/mission-control?mission=${missionId}`);
      return;
    }
    store.selectMission(missionId);
    router.push(`/${lang}/mission-control`);
  }

  function handleCreateMission(input: CreateMissionInput) {
    if (isLiveSupabase) {
      startTransition(async () => {
        await createMissionAction({ lang, input });
        setIsCreateOpen(false);
        router.refresh();
      });
      return;
    }
    store.addMission(input);
    setIsCreateOpen(false);
  }

  function handleSignOut() {
    startTransition(async () => {
      await signOutAction(lang);
    });
  }

  async function handleAddCrew(input: CreateCrewMemberInput) {
    if (isLiveSupabase && activeSpaceportId) {
      const res = await createCrewMemberAction({
        lang,
        spaceportId: activeSpaceportId,
        input,
      });
      if (res.ok) router.refresh();
      return res;
    }
    return store.addCrew(input);
  }

  async function handleUpdateCrew(
    memberId: string,
    input: UpdateCrewMemberInput
  ) {
    if (isLiveSupabase && activeSpaceportId) {
      const res = await updateCrewMemberAction({
        lang,
        spaceportId: activeSpaceportId,
        memberId,
        input,
      });
      if (res.ok) router.refresh();
      return res;
    }
    return store.updateCrew(memberId, input);
  }

  async function handleDeleteCrew(memberId: string, callsign: string) {
    if (isLiveSupabase && activeSpaceportId) {
      const res = await deleteCrewMemberAction({
        lang,
        spaceportId: activeSpaceportId,
        memberId,
        callsign,
      });
      if (res.ok) router.refresh();
      return res;
    }
    return store.removeCrew(memberId);
  }

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
      {/* Live Data Source Status Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface-panel px-4 py-2.5 text-xs">
        <span className="inline-flex items-center gap-2">
          <Database
            className={`h-4 w-4 ${
              isLiveSupabase ? "text-telemetry-go" : "text-accent-orbital"
            }`}
            aria-hidden="true"
          />
          <span className="font-mono font-medium text-text-primary">
            {isLiveSupabase ? dict.nav.liveDbBadge : dict.nav.prototypeBadge}
          </span>
          {userEmail && (
            <span className="text-text-secondary">· {userEmail}</span>
          )}
        </span>
        {isLiveSupabase && (
          <CommandButton
            variant="ghost"
            disabled={isPending}
            onClick={handleSignOut}
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{dict.nav.signOut}</span>
          </CommandButton>
        )}
      </div>

      {/* Portfolio Header */}
      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-border-subtle bg-surface-panel p-6 lg:flex-row lg:items-center">
        <div className="flex flex-col gap-2">
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-accent-orbital/40 bg-accent-orbital/10 px-3 py-1 font-mono text-xs font-medium text-accent-orbital">
            <Compass className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{pf.eyebrow}</span>
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-text-primary sm:text-3xl">
            {pf.title}
          </h1>
          <p className="max-w-3xl text-sm leading-relaxed text-text-secondary">
            {pf.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <CommandButton
            variant="primary"
            disabled={isPending}
            onClick={() => setIsCreateOpen((prev) => !prev)}
          >
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            <span>{pf.newMissionButton}</span>
          </CommandButton>
          {!isLiveSupabase && (
            <CommandButton
              variant="secondary"
              onClick={store.resetSpaceport}
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>{pf.resetSpaceport}</span>
            </CommandButton>
          )}
        </div>
      </section>

      {/* Aggregate Portfolio Telemetry KPIs */}
      <section
        aria-label={pf.title}
        className="grid grid-cols-2 gap-4 lg:grid-cols-4"
      >
        <div className="rounded-xl border border-border-subtle bg-surface-panel p-4">
          <p className="text-xs font-medium text-text-secondary">
            {pf.kpis.totalMissions}
          </p>
          <p className="tabular-telemetry mt-2 font-mono text-xl font-semibold text-text-primary">
            {portfolioTelemetry.totalMissions}
          </p>
        </div>
        <div className="rounded-xl border border-border-subtle bg-surface-panel p-4">
          <p className="text-xs font-medium text-text-secondary">
            {pf.kpis.avgReadiness}
          </p>
          <p className="tabular-telemetry mt-2 font-mono text-xl font-semibold text-text-primary">
            {portfolioTelemetry.averageReadinessPercent}%
          </p>
        </div>
        <div className="rounded-xl border border-border-subtle bg-surface-panel p-4">
          <p className="text-xs font-medium text-text-secondary">
            {pf.kpis.nominalMissions}
          </p>
          <p className="tabular-telemetry mt-2 font-mono text-xl font-semibold text-telemetry-go">
            {portfolioTelemetry.nominalGoMissions}/
            {portfolioTelemetry.totalMissions}
          </p>
        </div>
        <div className="rounded-xl border border-border-subtle bg-surface-panel p-4">
          <p className="text-xs font-medium text-text-secondary">
            {pf.kpis.overAllocatedCrew}
          </p>
          <p
            className={`tabular-telemetry mt-2 font-mono text-xl font-semibold ${
              portfolioTelemetry.overAllocatedCrewCount > 0
                ? "text-telemetry-scrub"
                : "text-telemetry-go"
            }`}
          >
            {portfolioTelemetry.overAllocatedCrewCount}
          </p>
        </div>
      </section>

      {/* Collapsible New Mission Form */}
      {isCreateOpen && (
        <CreateMissionPanel
          dict={dict}
          onCreate={handleCreateMission}
          onCancel={() => setIsCreateOpen(false)}
        />
      )}

      {/* Spaceport Mission Cards */}
      <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {missions.map((mission) => {
          const score = calculateMissionTelemetry(mission);
          const title =
            mission.customTitle ?? resolveMissionText(dict, mission.titleKey);
          const subtitle =
            mission.customSubtitle ??
            resolveMissionText(dict, mission.subtitleKey);
          const readinessText = mc.readinessValueText.replace(
            "{percent}",
            String(score.readinessPercent)
          );

          return (
            <article
              key={mission.id}
              className="flex flex-col justify-between gap-5 rounded-2xl border border-border-subtle bg-surface-panel p-5 transition-colors hover:border-accent-orbital/60"
            >
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md border border-border-subtle bg-surface-elevated px-2.5 py-0.5 font-mono text-xs font-semibold text-accent-orbital">
                      {mission.missionCode}
                    </span>
                    <span className="rounded bg-surface-canvas px-2 py-0.5 font-mono text-[11px] text-text-secondary">
                      {mc.lenses[mission.activeLens].label}
                    </span>
                  </div>
                  <TelemetryBadge
                    status={score.gateStatus}
                    label={mc.statuses[score.gateStatus]}
                  />
                </div>

                <h2 className="text-lg font-semibold text-text-primary">
                  {title}
                </h2>
                {subtitle && (
                  <p className="text-xs leading-relaxed text-text-secondary">
                    {subtitle}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-4 border-t border-border-subtle pt-4">
                <ReadinessGauge
                  size="sm"
                  percent={score.readinessPercent}
                  status={score.gateStatus}
                  label={mc.readinessLabel}
                  valueText={readinessText}
                />

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-text-secondary">
                      {pf.payloadsLabel}
                    </span>
                    <p className="tabular-telemetry mt-0.5 font-mono font-semibold text-text-primary">
                      {score.completedPayloads}/{score.totalPayloads}
                    </p>
                  </div>
                  <div>
                    <span className="text-text-secondary">{pf.gatesLabel}</span>
                    <p className="tabular-telemetry mt-0.5 font-mono font-semibold text-text-primary">
                      {score.mandatoryGatesGo}/{score.mandatoryGatesTotal} Go
                    </p>
                  </div>
                </div>

                <CommandButton
                  variant="secondary"
                  className="w-full"
                  onClick={() => handleOpenMission(mission.id)}
                >
                  <span>{pf.openMissionControl}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </CommandButton>
              </div>
            </article>
          );
        })}
      </section>

      {/* Spaceport-Wide Crew Capacity Deck */}
      <CrewCapacityDeck
        utilization={crewUtilization}
        dict={dict}
        isPending={isPending}
        onAddCrew={handleAddCrew}
        onUpdateCrew={handleUpdateCrew}
        onDeleteCrew={handleDeleteCrew}
      />
    </div>
  );
}
