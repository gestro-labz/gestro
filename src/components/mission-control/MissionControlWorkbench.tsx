"use client";

import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Ban,
  Database,
  GitBranch,
  Kanban,
  Layers,
  LogOut,
  Orbit,
  Pencil,
  PlusCircle,
  Radio,
  Rocket,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useMemo,
  useState,
  useTransition,
  type KeyboardEvent,
} from "react";
import { signOutAction } from "@/app/[lang]/auth/actions";
import {
  createCrewMemberAction,
  createGateWebhookAction,
  createLaunchGateAction,
  createMissionArtifactAction,
  createPayloadAction,
  deleteCrewMemberAction,
  deleteGateWebhookAction,
  deleteMissionArtifactAction,
  deletePayloadAction,
  movePayloadAction,
  overrideLaunchGateAction,
  toggleGateWebhookAction,
  toggleLaunchGateAction,
  togglePayloadBlockedAction,
  transitionMissionStatusAction,
  updateCrewMemberAction,
  updateFlightStageAction,
  updateMethodologyProfileAction,
  updateMissionBudgetAction,
  updatePayloadAction,
} from "@/app/[lang]/mission-control/actions";
import {
  OverrideLaunchGateInputSchema,
  UpdateFlightStageInputSchema,
} from "@/application/validation/mission-schemas";
import { calculateCrewCapacity, DEFAULT_SPACEPORT_CREW } from "@/domain/crew";
import { diagnoseMissionRisks } from "@/domain/diagnostics";
import {
  movePayloadToStage,
  overrideLaunchGateStatus,
  projectMissionByLens,
  toggleLaunchGateStatus,
} from "@/domain/methodology";
import {
  DEFAULT_PROTOTYPE_ARTIFACTS,
  evaluateMissionMilestones,
} from "@/domain/milestones";
import {
  createLaunchGate,
  createPayloadItem,
  deletePayloadItem,
  filterPayloads,
  togglePayloadBlocked,
  transitionMissionStatus,
  updateFlightStageConfig,
  updateMethodologyProfile,
  updateMissionBudget,
  updatePayloadItem,
} from "@/domain/operations";
import type {
  AuditEvent,
  CreateCrewMemberInput,
  CreateGateWebhookInput,
  CreateLaunchGateInput,
  CreateMissionArtifactInput,
  CreatePayloadInput,
  CrewMember,
  FlightStage,
  GateCategory,
  GateStatus,
  GateWebhook,
  GateWebhookDelivery,
  MethodologyLens,
  Mission,
  MissionArtifact,
  MissionStatus,
  PayloadFilterCriteria,
  PayloadItem,
  PayloadPriority,
  PayloadType,
  StageMode,
  UpdateCrewMemberInput,
  UpdateMissionBudgetInput,
  UpdatePayloadInput,
} from "@/domain/types";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/get-dictionary";
import { useSpaceportStore } from "@/infrastructure/persistence/spaceport-store";
import { useMissionRealtime } from "@/infrastructure/supabase/use-mission-realtime";
import { CommandButton } from "../ui/CommandButton";
import { ReadinessGauge } from "../ui/ReadinessGauge";
import { TelemetryBadge } from "../ui/TelemetryBadge";
import { CreateLaunchGateForm } from "./CreateLaunchGateForm";
import { CreatePayloadPanel } from "./CreatePayloadPanel";
import { CrewCapacityDeck } from "./CrewCapacityDeck";
import { EditPayloadForm } from "./EditPayloadForm";
import { GateWebhooksPanel } from "./GateWebhooksPanel";
import { MissionArtifactsPanel } from "./MissionArtifactsPanel";
import { MissionBudgetAndLifecyclePanel } from "./MissionBudgetAndLifecyclePanel";
import { MissionDiagnosticsPanel } from "./MissionDiagnosticsPanel";
import { MissionMilestonesStrip } from "./MissionMilestonesStrip";

interface MissionControlWorkbenchProps {
  initialMission?: Mission;
  initialMissions?: readonly Mission[];
  dict: Dictionary;
  lang?: Locale;
  dataSource?: "supabase" | "local-prototype";
  userEmail?: string | null;
  spaceportId?: string | null;
  initialCrew?: readonly CrewMember[];
  initialAuditEvents?: readonly AuditEvent[];
  initialWebhooks?: readonly GateWebhook[];
  initialWebhookDeliveries?: readonly GateWebhookDelivery[];
  initialArtifacts?: readonly MissionArtifact[];
  initialSelectedMissionId?: string;
}

const GATE_CYCLE: Record<GateStatus, GateStatus> = {
  hold: "go",
  go: "scrub",
  scrub: "hold",
};

const LENS_ORDER: readonly MethodologyLens[] = [
  "kanban",
  "scrum",
  "waterfall",
  "hybrid",
];

const LENS_ICONS = {
  kanban: Kanban,
  scrum: Orbit,
  waterfall: GitBranch,
  hybrid: Layers,
} as const;

const PRIORITY_BADGE_CLASSES: Record<PayloadPriority, string> = {
  critical: "border-telemetry-scrub/40 bg-telemetry-scrub/15 text-telemetry-scrub",
  high: "border-telemetry-caution/40 bg-telemetry-caution/15 text-telemetry-caution",
  medium: "border-accent-orbital/40 bg-accent-orbital/15 text-accent-orbital",
  low: "border-border-subtle bg-surface-elevated text-text-secondary",
};

const DEFAULT_FILTERS: PayloadFilterCriteria = {
  query: "",
  payloadType: "all",
  priority: "all",
  onlyBlocked: false,
};

const PAYLOAD_TYPE_OPTIONS: readonly PayloadType[] = [
  "feature",
  "task",
  "defect",
  "doc",
  "gate_evidence",
  "risk",
];

const PRIORITY_OPTIONS: readonly PayloadPriority[] = [
  "critical",
  "high",
  "medium",
  "low",
];

function resolveSampleCopy(dict: Dictionary, key: string): string {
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

function resolvePayloadText(dict: Dictionary, item: PayloadItem) {
  return {
    title: item.customTitle ?? resolveSampleCopy(dict, item.titleKey),
    summary: item.customSummary ?? resolveSampleCopy(dict, item.summaryKey),
  };
}

function resolveMissionDisplay(dict: Dictionary, mission: Mission) {
  return {
    title: mission.customTitle ?? resolveSampleCopy(dict, mission.titleKey),
    subtitle:
      mission.customSubtitle ?? resolveSampleCopy(dict, mission.subtitleKey),
  };
}

export function MissionControlWorkbench({
  initialMission,
  initialMissions,
  dict,
  lang = "en-US",
  dataSource = "local-prototype",
  userEmail = null,
  spaceportId = null,
  initialCrew = DEFAULT_SPACEPORT_CREW,
  initialAuditEvents = [],
  initialWebhooks = [],
  initialWebhookDeliveries = [],
  initialArtifacts = DEFAULT_PROTOTYPE_ARTIFACTS,
  initialSelectedMissionId,
}: MissionControlWorkbenchProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const seedMissions = useMemo(
    () => initialMissions ?? (initialMission ? [initialMission] : []),
    [initialMissions, initialMission]
  );

  const store = useSpaceportStore(seedMissions);
  const isLiveSupabase = dataSource === "supabase";

  const [liveMissionId, setLiveMissionId] = useState<string>(
    initialSelectedMissionId ?? seedMissions[0]?.id ?? ""
  );

  const missions = isLiveSupabase ? seedMissions : store.missions;
  const mission = isLiveSupabase
    ? missions.find((m) => m.id === liveMissionId) ?? missions[0]
    : store.activeMission;
  const activeSpaceportId = spaceportId ?? mission.spaceportId;
  const auditEvents = isLiveSupabase ? initialAuditEvents : store.auditEvents;
  const crew = isLiveSupabase ? initialCrew : store.crew;
  const webhooks = isLiveSupabase ? initialWebhooks : store.webhooks;
  const webhookDeliveries = isLiveSupabase
    ? initialWebhookDeliveries
    : store.webhookDeliveries;
  const allArtifacts = isLiveSupabase ? initialArtifacts : store.artifacts;
  const missionArtifacts = useMemo(
    () => allArtifacts.filter((artifact) => artifact.missionId === mission.id),
    [allArtifacts, mission.id]
  );

  const [filters, setFilters] = useState<PayloadFilterCriteria>(DEFAULT_FILTERS);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingPayloadId, setEditingPayloadId] = useState<string | null>(null);
  const [isCreateGateOpen, setIsCreateGateOpen] = useState(false);
  const [overridingGateId, setOverridingGateId] = useState<string | null>(null);
  const [overrideReasonInput, setOverrideReasonInput] = useState("");
  const [overrideError, setOverrideError] = useState<string | null>(null);
  const [configuringStageId, setConfiguringStageId] = useState<string | null>(
    null
  );
  const [stageWipInput, setStageWipInput] = useState<string>("");
  const [stageModeInput, setStageModeInput] = useState<StageMode>("iterative");
  const [stageConfigError, setStageConfigError] = useState<string | null>(null);

  const handleRealtimeSync = useCallback(() => {
    router.refresh();
  }, [router]);

  useMissionRealtime({
    enabled: isLiveSupabase,
    spaceportId: mission.spaceportId,
    onSync: handleRealtimeSync,
  });

  const activeLens = mission.activeLens;

  const projection = useMemo(
    () => projectMissionByLens(mission, activeLens),
    [mission, activeLens]
  );

  const crewUtilization = useMemo(
    () => calculateCrewCapacity([mission], crew),
    [mission, crew]
  );

  const diagnostics = useMemo(
    () => diagnoseMissionRisks(mission, crew),
    [mission, crew]
  );

  const milestones = useMemo(
    () => evaluateMissionMilestones(mission, crew, missionArtifacts),
    [mission, crew, missionArtifacts]
  );

  const mc = dict.missionControl;
  const telemetry = projection.telemetry;
  const statusLabel = mc.statuses[telemetry.gateStatus];
  const readinessText = mc.readinessValueText.replace(
    "{percent}",
    String(telemetry.readinessPercent)
  );
  const missionDisplay = resolveMissionDisplay(dict, mission);

  function resolveStageLabel(stage: FlightStage): string {
    return activeLens === "scrum" && stage.sprintNameKey
      ? resolveSampleCopy(dict, `sampleMission.${stage.sprintNameKey}`)
      : resolveSampleCopy(dict, `sampleMission.${stage.labelKey}`);
  }

  function handleSelectMission(missionId: string) {
    if (isLiveSupabase) {
      setLiveMissionId(missionId);
    } else {
      store.selectMission(missionId);
    }
    setFilters(DEFAULT_FILTERS);
  }

  function handleSelectLens(nextLens: MethodologyLens) {
    if (nextLens === activeLens) return;

    if (isLiveSupabase) {
      startTransition(async () => {
        await updateMethodologyProfileAction({
          lang,
          spaceportId: mission.spaceportId,
          missionId: mission.id,
          missionCode: mission.missionCode,
          activeLens: nextLens,
          methodologyProfile: {
            ...mission.methodologyProfile,
            primaryLens: nextLens,
          },
          action: "lens_switched",
          detail: mc.lenses[nextLens].label,
        });
        router.refresh();
      });
      return;
    }

    store.updateMission(
      mission.id,
      (prev) => ({
        ...prev,
        activeLens: nextLens,
      }),
      {
        action: "lens_switched",
        entityCode: mission.missionCode,
        detail: mc.lenses[nextLens].label,
      }
    );
  }

  function handleLensKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number
  ) {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      handleSelectLens(LENS_ORDER[(index + 1) % LENS_ORDER.length]);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      handleSelectLens(
        LENS_ORDER[(index - 1 + LENS_ORDER.length) % LENS_ORDER.length]
      );
    }
  }

  function handleCreatePayload(input: CreatePayloadInput) {
    if (isLiveSupabase) {
      startTransition(async () => {
        await createPayloadAction({
          lang,
          missionId: mission.id,
          spaceportId: mission.spaceportId,
          missionCode: mission.missionCode,
          input,
        });
        setIsCreateOpen(false);
        router.refresh();
      });
      return;
    }

    const { created } = createPayloadItem(mission, input);
    store.updateMission(
      mission.id,
      (prev) => createPayloadItem(prev, input).mission,
      {
        action: "payload_created",
        entityCode: created.code,
        detail: created.customTitle ?? "",
      }
    );
    setIsCreateOpen(false);
  }

  function handleMovePayload(payload: PayloadItem, targetStageId: string) {
    const targetStage = mission.stages.find((s) => s.id === targetStageId);
    const stageLabel = targetStage ? resolveStageLabel(targetStage) : targetStageId;

    if (isLiveSupabase) {
      startTransition(async () => {
        await movePayloadAction({
          lang,
          spaceportId: mission.spaceportId,
          payloadId: payload.id,
          payloadCode: payload.code,
          targetStageId,
          targetStageLabel: stageLabel,
        });
        router.refresh();
      });
      return;
    }

    store.updateMission(
      mission.id,
      (prev) => movePayloadToStage(prev, payload.id, targetStageId),
      {
        action: "payload_moved",
        entityCode: payload.code,
        detail: stageLabel,
      }
    );
  }

  function handleTogglePayloadBlock(payload: PayloadItem) {
    const nextBlocked = !payload.isBlocked;
    const detail = payload.isBlocked
      ? mc.payloadActions.unblockPayload
      : mc.payloadActions.blockPayload;

    if (isLiveSupabase) {
      startTransition(async () => {
        await togglePayloadBlockedAction({
          lang,
          spaceportId: mission.spaceportId,
          payloadId: payload.id,
          payloadCode: payload.code,
          nextBlocked,
          detail,
        });
        router.refresh();
      });
      return;
    }

    store.updateMission(
      mission.id,
      (prev) => togglePayloadBlocked(prev, payload.id),
      {
        action: "payload_block_toggled",
        entityCode: payload.code,
        detail,
      }
    );
  }

  function handleDeletePayload(payload: PayloadItem) {
    const { title } = resolvePayloadText(dict, payload);

    if (isLiveSupabase) {
      startTransition(async () => {
        await deletePayloadAction({
          lang,
          spaceportId: mission.spaceportId,
          payloadId: payload.id,
          payloadCode: payload.code,
          detail: title,
        });
        router.refresh();
      });
      return;
    }

    store.updateMission(
      mission.id,
      (prev) => deletePayloadItem(prev, payload.id),
      {
        action: "payload_deleted",
        entityCode: payload.code,
        detail: title,
      }
    );
  }

  function handleToggleGate(gateId: string) {
    const targetGate = mission.launchGates.find((g) => g.id === gateId);
    if (!targetGate) return;

    const gateTitle = resolveSampleCopy(dict, targetGate.titleKey);

    if (isLiveSupabase) {
      startTransition(async () => {
        await toggleLaunchGateAction({
          lang,
          spaceportId: activeSpaceportId,
          missionId: mission.id,
          missionCode: mission.missionCode,
          gateId,
          currentStatus: targetGate.status,
          categoryLabel: mc.gatesPanel.categories[targetGate.category],
          detail: gateTitle,
        });
        router.refresh();
      });
      return;
    }

    store.updateMission(
      mission.id,
      (prev) => toggleLaunchGateStatus(prev, gateId),
      {
        action: "gate_toggled",
        entityCode: mc.gatesPanel.categories[targetGate.category],
        detail: gateTitle,
      }
    );

    store.recordGateNotifications({
      missionId: mission.id,
      gateId,
      gateTitle,
      previousStatus: targetGate.status,
      nextStatus: GATE_CYCLE[targetGate.status],
    });
  }

  function handleTogglePolicy(
    key: "enforceWipLimits" | "requireSequentialGates"
  ) {
    const nextValue = !mission.methodologyProfile[key];
    const nextProfile = {
      ...mission.methodologyProfile,
      [key]: nextValue,
    };

    if (isLiveSupabase) {
      startTransition(async () => {
        await updateMethodologyProfileAction({
          lang,
          spaceportId: mission.spaceportId,
          missionId: mission.id,
          missionCode: mission.missionCode,
          activeLens: mission.activeLens,
          methodologyProfile: nextProfile,
          action: "policy_updated",
          detail: `${mc.policies[key]}: ${String(nextValue)}`,
        });
        router.refresh();
      });
      return;
    }

    store.updateMission(
      mission.id,
      (prev) => updateMethodologyProfile(prev, { [key]: nextValue }),
      {
        action: "policy_updated",
        entityCode: mission.missionCode,
        detail: `${mc.policies[key]}: ${String(nextValue)}`,
      }
    );
  }

  function handleResetBaseline() {
    store.resetSpaceport();
    setFilters(DEFAULT_FILTERS);
    setIsCreateOpen(false);
  }

  function handleSignOut() {
    startTransition(async () => {
      await signOutAction(lang);
    });
  }

  function handleUpdatePayload(payload: PayloadItem, input: UpdatePayloadInput) {
    if (isLiveSupabase) {
      startTransition(async () => {
        await updatePayloadAction({
          lang,
          spaceportId: mission.spaceportId,
          payloadId: payload.id,
          payloadCode: payload.code,
          input,
        });
        setEditingPayloadId(null);
        router.refresh();
      });
      return;
    }

    store.updateMission(
      mission.id,
      (prev) => updatePayloadItem(prev, payload.id, input),
      {
        action: "payload_updated",
        entityCode: payload.code,
        detail: input.title,
      }
    );
    setEditingPayloadId(null);
  }

  function handleCreateGate(input: CreateLaunchGateInput) {
    if (isLiveSupabase) {
      startTransition(async () => {
        await createLaunchGateAction({
          lang,
          spaceportId: mission.spaceportId,
          missionId: mission.id,
          input,
        });
        setIsCreateGateOpen(false);
        router.refresh();
      });
      return;
    }

    store.updateMission(
      mission.id,
      (prev) => createLaunchGate(prev, input).mission,
      {
        action: "gate_created",
        entityCode: input.category.toUpperCase(),
        detail: input.title,
      }
    );
    setIsCreateGateOpen(false);
  }

  async function handleAddCrew(input: CreateCrewMemberInput) {
    if (isLiveSupabase) {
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
    if (isLiveSupabase) {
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
    if (isLiveSupabase) {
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

  async function handleCreateWebhook(input: CreateGateWebhookInput) {
    if (isLiveSupabase) {
      const res = await createGateWebhookAction({
        lang,
        spaceportId: activeSpaceportId,
        input,
      });
      if (res.ok) router.refresh();
      return res;
    }
    store.addWebhook(input);
    return { ok: true };
  }

  function handleToggleWebhook(webhook: GateWebhook) {
    if (isLiveSupabase) {
      startTransition(async () => {
        await toggleGateWebhookAction({
          lang,
          spaceportId: activeSpaceportId,
          webhookId: webhook.id,
          label: webhook.label,
          nextActive: !webhook.isActive,
        });
        router.refresh();
      });
      return;
    }
    store.toggleWebhook(webhook.id);
  }

  function handleDeleteWebhook(webhook: GateWebhook) {
    if (isLiveSupabase) {
      startTransition(async () => {
        await deleteGateWebhookAction({
          lang,
          spaceportId: activeSpaceportId,
          webhookId: webhook.id,
          label: webhook.label,
          targetUrl: webhook.targetUrl,
        });
        router.refresh();
      });
      return;
    }
    store.removeWebhook(webhook.id);
  }

  async function handleOverrideGateSubmit(
    event: React.FormEvent,
    gateId: string
  ) {
    event.preventDefault();
    const targetGate = mission.launchGates.find((g) => g.id === gateId);
    if (!targetGate) return;

    const parsed = OverrideLaunchGateInputSchema.safeParse({
      reason: overrideReasonInput,
    });
    if (!parsed.success) {
      setOverrideError(mc.gateOverride.errors.overrideReasonLength);
      return;
    }

    const gateTitle = resolveSampleCopy(dict, targetGate.titleKey);
    const categoryLabel = mc.gatesPanel.categories[targetGate.category];

    if (isLiveSupabase) {
      const res = await overrideLaunchGateAction({
        lang,
        spaceportId: activeSpaceportId,
        missionId: mission.id,
        missionCode: mission.missionCode,
        gateId,
        previousStatus: targetGate.status,
        categoryLabel,
        detail: gateTitle,
        input: parsed.data,
      });
      if (!res.ok) {
        setOverrideError(mc.gateOverride.errors.overrideReasonLength);
        return;
      }
      setOverrideError(null);
      setOverrideReasonInput("");
      setOverridingGateId(null);
      router.refresh();
      return;
    }

    const nowIso = new Date().toISOString();
    store.updateMission(
      mission.id,
      (prev) => overrideLaunchGateStatus(prev, gateId, parsed.data.reason, nowIso),
      {
        action: "gate_overridden",
        entityCode: categoryLabel,
        detail: `${gateTitle} — ${parsed.data.reason}`,
      }
    );
    store.recordGateNotifications({
      missionId: mission.id,
      gateId,
      gateTitle,
      previousStatus: targetGate.status,
      nextStatus: "go",
    });
    setOverrideError(null);
    setOverrideReasonInput("");
    setOverridingGateId(null);
  }

  async function handleCreateArtifact(input: CreateMissionArtifactInput) {
    if (isLiveSupabase) {
      const res = await createMissionArtifactAction({
        lang,
        spaceportId: activeSpaceportId,
        missionId: mission.id,
        missionCode: mission.missionCode,
        input,
      });
      if (res.ok) router.refresh();
      return res;
    }
    store.addArtifact(mission.id, mission.missionCode, input);
    return { ok: true };
  }

  function handleDeleteArtifact(artifact: MissionArtifact) {
    if (isLiveSupabase) {
      startTransition(async () => {
        await deleteMissionArtifactAction({
          lang,
          spaceportId: activeSpaceportId,
          missionCode: mission.missionCode,
          artifactId: artifact.id,
          title: artifact.title,
        });
        router.refresh();
      });
      return;
    }
    store.removeArtifact(artifact.id, mission.missionCode, artifact.title);
  }

  async function handleTransitionStatus(nextStatus: MissionStatus) {
    if (isLiveSupabase) {
      const res = await transitionMissionStatusAction({
        lang,
        spaceportId: activeSpaceportId,
        missionId: mission.id,
        missionCode: mission.missionCode,
        nextStatus,
      });
      if (!res.ok) return res;
      startTransition(() => router.refresh());
      return { ok: true };
    }

    const res = transitionMissionStatus(mission, nextStatus);
    if (!res.ok) return { ok: false, error: res.error };

    store.updateMission(mission.id, () => res.mission, {
      action: "mission_status_changed",
      entityCode: mission.missionCode,
      detail: nextStatus.toUpperCase(),
    });
    return { ok: true };
  }

  async function handleUpdateBudget(input: UpdateMissionBudgetInput) {
    if (isLiveSupabase) {
      const res = await updateMissionBudgetAction({
        lang,
        spaceportId: activeSpaceportId,
        missionId: mission.id,
        missionCode: mission.missionCode,
        input,
      });
      if (!res.ok) return res;
      startTransition(() => router.refresh());
      return { ok: true };
    }

    store.updateMission(
      mission.id,
      (prev) => updateMissionBudget(prev, input),
      {
        action: "mission_budget_updated",
        entityCode: mission.missionCode,
        detail: `${input.currency} ${(input.spentCents / 100).toFixed(0)}/${(input.plannedCents / 100).toFixed(0)} · ${input.plannedEffortPoints} pts`,
      }
    );
    return { ok: true };
  }

  function handleOpenStageConfig(stage: FlightStage) {
    if (configuringStageId === stage.id) {
      setConfiguringStageId(null);
      setStageConfigError(null);
      return;
    }
    setConfiguringStageId(stage.id);
    setStageWipInput(stage.wipLimit === null ? "" : String(stage.wipLimit));
    setStageModeInput(stage.stageMode);
    setStageConfigError(null);
  }

  async function handleSaveStageConfig(
    event: React.FormEvent,
    stage: FlightStage
  ) {
    event.preventDefault();
    const trimmed = stageWipInput.trim();
    const candidateWip =
      trimmed.length === 0
        ? null
        : Number.isFinite(Number(trimmed))
          ? Number(trimmed)
          : -1;

    const parsed = UpdateFlightStageInputSchema.safeParse({
      wipLimit: candidateWip,
      stageMode: stageModeInput,
    });
    if (!parsed.success) {
      setStageConfigError(mc.stageConfig.errors.wipLimitRange);
      return;
    }

    if (isLiveSupabase) {
      const res = await updateFlightStageAction({
        lang,
        spaceportId: activeSpaceportId,
        stageId: stage.id,
        stageKey: stage.stageKey,
        input: parsed.data,
      });
      if (!res.ok) {
        setStageConfigError(mc.stageConfig.errors.wipLimitRange);
        return;
      }
      setStageConfigError(null);
      setConfiguringStageId(null);
      startTransition(() => router.refresh());
      return;
    }

    store.updateMission(
      mission.id,
      (prev) => updateFlightStageConfig(prev, stage.id, parsed.data),
      {
        action: "stage_updated",
        entityCode: stage.stageKey.toUpperCase(),
        detail: `WIP=${parsed.data.wipLimit ?? "unlimited"} · ${parsed.data.stageMode}`,
      }
    );
    setStageConfigError(null);
    setConfiguringStageId(null);
  }

  const orderedStageIds = projection.stages.map((entry) => entry.stage.id);

  const visibleCount = useMemo(
    () =>
      filterPayloads(mission.payloads, filters, (item) =>
        resolvePayloadText(dict, item)
      ).length,
    [mission.payloads, filters, dict]
  );

  const hasActiveFilters =
    filters.query.trim().length > 0 ||
    filters.payloadType !== "all" ||
    filters.priority !== "all" ||
    filters.onlyBlocked;

  const showingCountText = mc.toolbar.showingCount
    .replace("{visible}", String(visibleCount))
    .replace("{total}", String(mission.payloads.length));

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
      {/* Mode Banner & Mission Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent-orbital/30 bg-surface-panel px-4 py-3 text-xs text-text-secondary">
        <span className="inline-flex flex-wrap items-center gap-2">
          {isLiveSupabase ? (
            <Database
              className="h-4 w-4 shrink-0 text-telemetry-go"
              aria-hidden="true"
            />
          ) : (
            <Rocket
              className="h-4 w-4 shrink-0 text-accent-orbital"
              aria-hidden="true"
            />
          )}
          <span className="font-mono font-medium text-text-primary">
            {isLiveSupabase ? dict.nav.liveDbBadge : dict.nav.prototypeBadge}
          </span>
          {isLiveSupabase && (
            <span className="inline-flex items-center gap-1 rounded-full border border-telemetry-go/40 bg-telemetry-go/15 px-2 py-0.5 font-mono text-[11px] text-telemetry-go">
              <Radio className="h-3 w-3" aria-hidden="true" />
              <span>{mc.realtimeBadge}</span>
            </span>
          )}
          <span>·</span>
          <span>{isLiveSupabase ? mc.liveBanner : mc.modeBanner}</span>
          {userEmail && (
            <span className="font-mono text-text-primary">({userEmail})</span>
          )}
        </span>

        <div className="flex flex-wrap items-center gap-3">
          {missions.length > 1 ? (
            <div className="flex items-center gap-2">
              <label
                htmlFor="mission-selector"
                className="font-mono text-xs text-text-secondary"
              >
                {mc.missionSelectorLabel}:
              </label>
              <select
                id="mission-selector"
                value={mission.id}
                onChange={(e) => handleSelectMission(e.target.value)}
                className="min-h-8 rounded-lg border border-border-subtle bg-surface-canvas px-2.5 py-1 font-mono text-xs text-text-primary"
              >
                {missions.map((entry) => {
                  const entryDisplay = resolveMissionDisplay(dict, entry);
                  return (
                    <option key={entry.id} value={entry.id}>
                      {entry.missionCode} — {entryDisplay.title}
                    </option>
                  );
                })}
              </select>
            </div>
          ) : (
            <span className="font-mono text-text-primary">
              {mission.missionCode}
            </span>
          )}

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
      </div>

      {/* Mission Header & Telemetry Strip */}
      <section
        aria-labelledby="mission-heading"
        className="grid gap-6 rounded-2xl border border-border-subtle bg-surface-panel p-6 lg:grid-cols-[1.5fr_auto]"
      >
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-md border border-border-subtle bg-surface-elevated px-2.5 py-0.5 font-mono text-xs font-medium text-accent-orbital">
              {mc.missionLabel} · {mission.missionCode}
            </span>
            <TelemetryBadge
              status={telemetry.gateStatus}
              label={statusLabel}
              live
            />
          </div>
          <h1
            id="mission-heading"
            className="text-2xl font-bold tracking-tight text-text-primary sm:text-3xl"
          >
            {missionDisplay.title}
          </h1>
          <p className="max-w-3xl text-sm leading-relaxed text-text-secondary">
            {missionDisplay.subtitle}
          </p>
        </div>

        <div className="flex items-center justify-start lg:justify-end">
          <ReadinessGauge
            percent={telemetry.readinessPercent}
            status={telemetry.gateStatus}
            label={mc.readinessLabel}
            valueText={readinessText}
          />
        </div>
      </section>

      {/* Telemetry KPI Grid */}
      <section
        aria-label={mc.readinessLabel}
        className="grid grid-cols-2 gap-4 lg:grid-cols-4"
      >
        <div className="rounded-xl border border-border-subtle bg-surface-panel p-4">
          <p className="text-xs font-medium text-text-secondary">
            {mc.kpis.gateStatus}
          </p>
          <p className="tabular-telemetry mt-2 font-mono text-xl font-semibold text-text-primary">
            {telemetry.mandatoryGatesGo}/{telemetry.mandatoryGatesTotal} Go
          </p>
        </div>
        <div className="rounded-xl border border-border-subtle bg-surface-panel p-4">
          <p className="text-xs font-medium text-text-secondary">
            {mc.kpis.payloadOrbit}
          </p>
          <p className="tabular-telemetry mt-2 font-mono text-xl font-semibold text-text-primary">
            {telemetry.completedPayloads}/{telemetry.totalPayloads}
          </p>
        </div>
        <div className="rounded-xl border border-border-subtle bg-surface-panel p-4">
          <p className="text-xs font-medium text-text-secondary">
            {mc.kpis.storyPoints}
          </p>
          <p className="tabular-telemetry mt-2 font-mono text-xl font-semibold text-text-primary">
            {telemetry.completedPoints}/{telemetry.totalPoints}{" "}
            <span className="text-xs font-normal text-text-secondary">
              {mc.payloadActions.pointsShort}
            </span>
          </p>
        </div>
        <div className="rounded-xl border border-border-subtle bg-surface-panel p-4">
          <p className="text-xs font-medium text-text-secondary">
            {mc.kpis.wipHealth}
          </p>
          <p className="tabular-telemetry mt-2 font-mono text-xl font-semibold text-text-primary">
            {telemetry.wipWarnings} / {telemetry.blockerCount}
          </p>
        </div>
      </section>

      {/* Mission Lifecycle State Machine & Financial Envelope */}
      <MissionBudgetAndLifecyclePanel
        key={`${mission.id}-${mission.budgetEnvelope?.plannedCents ?? 0}-${mission.budgetEnvelope?.spentCents ?? 0}-${mission.budgetEnvelope?.currency ?? "USD"}-${mission.budgetEnvelope?.plannedEffortPoints ?? 0}`}
        mission={mission}
        lang={lang}
        dict={dict}
        isPending={isPending}
        onTransitionStatus={handleTransitionStatus}
        onUpdateBudget={handleUpdateBudget}
      />

      {/* Methodology Lens & Live Governance Policies */}
      <section
        aria-labelledby="lens-heading"
        className="flex flex-col gap-4 rounded-2xl border border-border-subtle bg-surface-panel p-5"
      >
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <h2
              id="lens-heading"
              className="text-base font-semibold text-text-primary"
            >
              {mc.lensHeading}
            </h2>
            <p className="mt-1 text-sm text-text-secondary">
              {mc.lenses[activeLens].description}
            </p>
          </div>

          <div
            role="tablist"
            aria-label={mc.lensAriaLabel}
            className="inline-flex flex-wrap gap-1.5 rounded-xl border border-border-subtle bg-surface-canvas p-1.5"
          >
            {LENS_ORDER.map((lens, idx) => {
              const Icon = LENS_ICONS[lens];
              const isSelected = activeLens === lens;
              return (
                <button
                  key={lens}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  id={`lens-tab-${lens}`}
                  aria-controls="methodology-projection-panel"
                  onClick={() => handleSelectLens(lens)}
                  onKeyDown={(event) => handleLensKeyDown(event, idx)}
                  className={`inline-flex min-h-9 items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors duration-150 ${
                    isSelected
                      ? "bg-accent-orbital text-accent-orbital-fg shadow-sm"
                      : "text-text-secondary hover:bg-surface-elevated hover:text-text-primary"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{mc.lenses[lens].label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Live Governance Policy Switches */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle/80 pt-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono text-xs uppercase tracking-wider text-text-secondary">
              {mc.policies.heading}:
            </span>
            <button
              type="button"
              disabled={isPending}
              aria-pressed={mission.methodologyProfile.enforceWipLimits}
              onClick={() => handleTogglePolicy("enforceWipLimits")}
              className={`inline-flex min-h-8 items-center gap-2 rounded-lg border px-3 py-1 font-mono text-xs font-medium transition-colors ${
                mission.methodologyProfile.enforceWipLimits
                  ? "border-accent-orbital/50 bg-accent-orbital/15 text-accent-orbital"
                  : "border-border-subtle bg-surface-canvas text-text-secondary"
              }`}
            >
              <span>{mc.policies.enforceWipLimits}</span>
              <span>
                {mission.methodologyProfile.enforceWipLimits ? "ON" : "OFF"}
              </span>
            </button>
            <button
              type="button"
              disabled={isPending}
              aria-pressed={mission.methodologyProfile.requireSequentialGates}
              onClick={() => handleTogglePolicy("requireSequentialGates")}
              className={`inline-flex min-h-8 items-center gap-2 rounded-lg border px-3 py-1 font-mono text-xs font-medium transition-colors ${
                mission.methodologyProfile.requireSequentialGates
                  ? "border-accent-orbital/50 bg-accent-orbital/15 text-accent-orbital"
                  : "border-border-subtle bg-surface-canvas text-text-secondary"
              }`}
            >
              <span>{mc.policies.requireSequentialGates}</span>
              <span>
                {mission.methodologyProfile.requireSequentialGates
                  ? "ON"
                  : "OFF"}
              </span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <CommandButton
              variant="primary"
              disabled={isPending}
              onClick={() => setIsCreateOpen((prev) => !prev)}
            >
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              <span>{mc.toolbar.newPayloadButton}</span>
            </CommandButton>
            {!isLiveSupabase && (
              <CommandButton variant="secondary" onClick={handleResetBaseline}>
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>{mc.toolbar.resetBaseline}</span>
              </CommandButton>
            )}
          </div>
        </div>

        {/* Lens-Specific Context Strip */}
        {(activeLens === "scrum" || activeLens === "hybrid") && (
          <div className="flex flex-wrap gap-6 rounded-xl border border-border-subtle bg-surface-elevated/60 px-4 py-2.5 text-xs">
            <span className="text-text-secondary">
              {mc.scrumStrip.cadence}:{" "}
              <strong className="tabular-telemetry font-mono text-text-primary">
                {projection.scrumSummary.sprintCadenceDays ?? 14}{" "}
                {mc.scrumStrip.daysUnit}
              </strong>
            </span>
            <span className="text-text-secondary">
              {mc.scrumStrip.committed}:{" "}
              <strong className="tabular-telemetry font-mono text-text-primary">
                {projection.scrumSummary.committedPoints}{" "}
                {mc.scrumStrip.pointsUnit}
              </strong>
            </span>
            <span className="text-text-secondary">
              {mc.scrumStrip.completed}:{" "}
              <strong className="tabular-telemetry font-mono text-telemetry-go">
                {projection.scrumSummary.completedPoints}{" "}
                {mc.scrumStrip.pointsUnit}
              </strong>
            </span>
          </div>
        )}

        {(activeLens === "waterfall" || activeLens === "hybrid") && (
          <div className="flex flex-wrap gap-6 rounded-xl border border-border-subtle bg-surface-elevated/60 px-4 py-2.5 text-xs">
            <span className="text-text-secondary">
              {mc.waterfallStrip.phasesTotal}:{" "}
              <strong className="tabular-telemetry font-mono text-text-primary">
                {projection.waterfallSummary.totalPhases}
              </strong>
            </span>
            <span className="text-text-secondary">
              {mc.waterfallStrip.phasesCleared}:{" "}
              <strong className="tabular-telemetry font-mono text-telemetry-go">
                {projection.waterfallSummary.clearedPhases}
              </strong>
            </span>
            <span className="text-text-secondary">
              {mc.waterfallStrip.phasesBlocked}:{" "}
              <strong className="tabular-telemetry font-mono text-telemetry-caution">
                {projection.waterfallSummary.blockedPhases}
              </strong>
            </span>
          </div>
        )}
      </section>

      {/* Collapsible New Payload Panel */}
      {isCreateOpen && (
        <CreatePayloadPanel
          stages={mission.stages}
          dict={dict}
          resolveStageLabel={resolveStageLabel}
          onCreate={handleCreatePayload}
          onCancel={() => setIsCreateOpen(false)}
        />
      )}

      {/* Multi-Facet Filter Bar */}
      <section
        aria-label={mc.toolbar.searchLabel}
        className="flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-border-subtle bg-surface-panel p-4"
      >
        <div className="grid flex-1 gap-3 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_auto]">
          <div className="flex flex-col gap-1">
            <label
              htmlFor="filter-search"
              className="text-xs font-medium text-text-secondary"
            >
              {mc.toolbar.searchLabel}
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-text-secondary"
                aria-hidden="true"
              />
              <input
                id="filter-search"
                type="search"
                value={filters.query}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, query: e.target.value }))
                }
                placeholder={mc.toolbar.searchPlaceholder}
                className="min-h-9 w-full rounded-lg border border-border-subtle bg-surface-canvas pl-9 pr-3 text-sm text-text-primary placeholder:text-text-secondary/60"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label
              htmlFor="filter-type"
              className="text-xs font-medium text-text-secondary"
            >
              {mc.toolbar.typeLabel}
            </label>
            <select
              id="filter-type"
              value={filters.payloadType}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  payloadType: e.target.value as PayloadType | "all",
                }))
              }
              className="min-h-9 rounded-lg border border-border-subtle bg-surface-canvas px-3 text-sm text-text-primary"
            >
              <option value="all">{mc.toolbar.allTypes}</option>
              {PAYLOAD_TYPE_OPTIONS.map((t) => (
                <option key={t} value={t}>
                  {mc.payloadTypes[t]}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label
              htmlFor="filter-priority"
              className="text-xs font-medium text-text-secondary"
            >
              {mc.toolbar.priorityLabel}
            </label>
            <select
              id="filter-priority"
              value={filters.priority}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  priority: e.target.value as PayloadPriority | "all",
                }))
              }
              className="min-h-9 rounded-lg border border-border-subtle bg-surface-canvas px-3 text-sm text-text-primary"
            >
              <option value="all">{mc.toolbar.allPriorities}</option>
              {PRIORITY_OPTIONS.map((p) => (
                <option key={p} value={p}>
                  {mc.priorities[p]}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end gap-2">
            <button
              type="button"
              aria-pressed={filters.onlyBlocked}
              onClick={() =>
                setFilters((prev) => ({
                  ...prev,
                  onlyBlocked: !prev.onlyBlocked,
                }))
              }
              className={`min-h-9 rounded-lg border px-3 text-xs font-medium transition-colors ${
                filters.onlyBlocked
                  ? "border-telemetry-scrub/50 bg-telemetry-scrub/15 text-telemetry-scrub"
                  : "border-border-subtle bg-surface-canvas text-text-secondary hover:text-text-primary"
              }`}
            >
              {mc.toolbar.onlyBlocked}
            </button>

            {hasActiveFilters && (
              <CommandButton
                variant="ghost"
                onClick={() => setFilters(DEFAULT_FILTERS)}
              >
                {mc.toolbar.clearFilters}
              </CommandButton>
            )}
          </div>
        </div>

        <span className="tabular-telemetry font-mono text-xs text-text-secondary">
          {showingCountText}
        </span>
      </section>

      {/* Main Projection Panel: Stages + Payloads */}
      <div
        id="methodology-projection-panel"
        role="tabpanel"
        aria-labelledby={`lens-tab-${activeLens}`}
        className={
          activeLens === "waterfall"
            ? "flex flex-col gap-4"
            : "grid gap-4 md:grid-cols-2 xl:grid-cols-4"
        }
      >
        {projection.stages.map((entry) => {
          const stageIndex = orderedStageIds.indexOf(entry.stage.id);
          const prevStageId =
            stageIndex > 0 ? orderedStageIds[stageIndex - 1] : null;
          const nextStageId =
            stageIndex < orderedStageIds.length - 1
              ? orderedStageIds[stageIndex + 1]
              : null;

          const stageTitle = resolveStageLabel(entry.stage);
          const displayedPayloads = filterPayloads(
            entry.payloads,
            filters,
            (item) => resolvePayloadText(dict, item)
          );

          return (
            <section
              key={entry.stage.id}
              aria-label={stageTitle}
              className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-surface-panel p-4"
            >
              <div className="flex items-start justify-between gap-2 border-b border-border-subtle pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="tabular-telemetry font-mono text-xs text-text-secondary">
                      0{entry.stage.position}
                    </span>
                    <h3
                      id={`stage-heading-${entry.stage.id}`}
                      className="text-sm font-semibold text-text-primary"
                    >
                      {stageTitle}
                    </h3>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-text-secondary">
                    <span className="rounded bg-surface-elevated px-2 py-0.5 font-mono">
                      {entry.stage.stageMode === "iterative"
                        ? mc.stageMeta.modeIterative
                        : mc.stageMeta.modePhaseGate}
                    </span>
                    <span className="tabular-telemetry font-mono">
                      {mc.stageMeta.wipLabel}: {entry.wipStatus.activeCount}/
                      {entry.wipStatus.wipLimit ?? mc.stageMeta.unlimited}
                    </span>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  <TelemetryBadge
                    status={entry.wipStatus.telemetryState}
                    label={`${entry.totalPoints} ${mc.payloadActions.pointsShort}`}
                  />
                  <button
                    type="button"
                    disabled={isPending}
                    aria-describedby={`stage-heading-${entry.stage.id}`}
                    aria-expanded={configuringStageId === entry.stage.id}
                    onClick={() => handleOpenStageConfig(entry.stage)}
                    className="inline-flex min-h-7 items-center gap-1 rounded-md border border-border-subtle bg-surface-canvas px-2 py-0.5 font-mono text-[11px] text-text-secondary transition-colors hover:border-accent-orbital hover:text-text-primary"
                  >
                    <SlidersHorizontal
                      className="h-3 w-3"
                      aria-hidden="true"
                    />
                    <span>{mc.stageConfig.button}</span>
                  </button>
                </div>
              </div>

              {configuringStageId === entry.stage.id && (
                <form
                  onSubmit={(e) => void handleSaveStageConfig(e, entry.stage)}
                  noValidate
                  className="flex flex-col gap-2.5 rounded-xl border border-accent-orbital/40 bg-surface-canvas p-3"
                >
                  <p className="text-xs font-semibold text-text-primary">
                    {mc.stageConfig.heading}
                  </p>
                  {stageConfigError && (
                    <p
                      role="alert"
                      className="rounded border border-telemetry-scrub/50 bg-telemetry-scrub/10 px-2.5 py-1.5 text-[11px] text-telemetry-scrub"
                    >
                      {stageConfigError}
                    </p>
                  )}
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor={`stage-wip-${entry.stage.id}`}
                        className="text-[11px] font-medium text-text-secondary"
                      >
                        {mc.stageConfig.wipLabel}
                      </label>
                      <input
                        id={`stage-wip-${entry.stage.id}`}
                        type="number"
                        min={1}
                        max={20}
                        value={stageWipInput}
                        placeholder={mc.stageMeta.unlimited}
                        onChange={(e) => setStageWipInput(e.target.value)}
                        className="min-h-8 rounded border border-border-subtle bg-surface-panel px-2 font-mono text-xs text-text-primary"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor={`stage-mode-${entry.stage.id}`}
                        className="text-[11px] font-medium text-text-secondary"
                      >
                        {mc.stageConfig.modeLabel}
                      </label>
                      <select
                        id={`stage-mode-${entry.stage.id}`}
                        value={stageModeInput}
                        onChange={(e) =>
                          setStageModeInput(e.target.value as StageMode)
                        }
                        className="min-h-8 rounded border border-border-subtle bg-surface-panel px-2 font-mono text-xs text-text-primary"
                      >
                        <option value="iterative">
                          {mc.stageMeta.modeIterative}
                        </option>
                        <option value="phase_gate">
                          {mc.stageMeta.modePhaseGate}
                        </option>
                      </select>
                    </div>
                  </div>
                  <p className="text-[11px] text-text-secondary">
                    {mc.stageConfig.wipHint}
                  </p>
                  <div className="flex items-center gap-2">
                    <CommandButton
                      type="submit"
                      variant="primary"
                      disabled={isPending}
                      className="min-h-7 px-2.5 text-xs"
                    >
                      {mc.stageConfig.save}
                    </CommandButton>
                    <CommandButton
                      type="button"
                      variant="ghost"
                      disabled={isPending}
                      onClick={() => {
                        setConfiguringStageId(null);
                        setStageConfigError(null);
                      }}
                      className="min-h-7 px-2.5 text-xs"
                    >
                      {mc.stageConfig.cancel}
                    </CommandButton>
                  </div>
                </form>
              )}

              {entry.isDependencyBlocked && (
                <div className="rounded-lg border border-telemetry-caution/40 bg-telemetry-caution/10 px-3 py-1.5 font-mono text-xs text-telemetry-caution">
                  {mc.stageMeta.dependencyHold}
                </div>
              )}

              <div className="flex flex-col gap-3">
                {displayedPayloads.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-border-subtle p-4 text-center text-xs text-text-secondary">
                    {mc.stageMeta.emptyStage}
                  </p>
                ) : (
                  displayedPayloads.map((payload) => {
                    const { title, summary } = resolvePayloadText(dict, payload);
                    const isEditing = editingPayloadId === payload.id;

                    if (isEditing) {
                      return (
                        <EditPayloadForm
                          key={payload.id}
                          initialTitle={title}
                          initialSummary={summary}
                          initialPriority={payload.priority}
                          initialPoints={payload.estimatePoints}
                          initialAssignee={payload.assigneeCallsign}
                          dict={dict}
                          isPending={isPending}
                          onSave={(input) => handleUpdatePayload(payload, input)}
                          onCancel={() => setEditingPayloadId(null)}
                        />
                      );
                    }

                    return (
                      <article
                        key={payload.id}
                        className="flex flex-col gap-2.5 rounded-xl border border-border-subtle bg-surface-canvas p-3.5 transition-colors duration-150 hover:border-accent-orbital/50"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-semibold text-accent-orbital">
                            {payload.code}
                          </span>
                          <span
                            className={`rounded-full border px-2 py-0.5 font-mono text-[11px] font-medium ${PRIORITY_BADGE_CLASSES[payload.priority]}`}
                          >
                            {mc.priorities[payload.priority]}
                          </span>
                        </div>

                        <h4 className="text-sm font-medium leading-snug text-text-primary">
                          {title}
                        </h4>

                        {summary.length > 0 && (
                          <p className="text-xs leading-relaxed text-text-secondary">
                            {summary}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded bg-surface-elevated px-2 py-0.5 text-[11px] text-text-secondary">
                            {mc.payloadTypes[payload.payloadType]}
                          </span>
                          {payload.isBlocked && (
                            <span className="rounded bg-telemetry-scrub/15 px-2 py-0.5 font-mono text-[11px] text-telemetry-scrub">
                              {mc.payloadActions.blockedBadge}
                            </span>
                          )}
                          {payload.traceabilityRefs.map((refId) => (
                            <span
                              key={refId}
                              className="rounded border border-border-subtle px-1.5 py-0.5 font-mono text-[10px] text-text-secondary"
                            >
                              {refId}
                            </span>
                          ))}
                        </div>

                        <div className="mt-1 flex items-center justify-between gap-2 border-t border-border-subtle/70 pt-2.5 text-xs">
                          <span className="tabular-telemetry font-mono text-text-secondary">
                            {payload.assigneeCallsign} · {payload.estimatePoints}{" "}
                            {mc.payloadActions.pointsShort}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => setEditingPayloadId(payload.id)}
                              aria-label={`${mc.editPayload.editButton}: ${payload.code}`}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border-subtle bg-surface-elevated text-text-secondary transition-colors hover:border-accent-orbital hover:text-text-primary"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => handleTogglePayloadBlock(payload)}
                              aria-label={`${
                                payload.isBlocked
                                  ? mc.payloadActions.unblockPayload
                                  : mc.payloadActions.blockPayload
                              }: ${payload.code}`}
                              aria-pressed={Boolean(payload.isBlocked)}
                              className={`inline-flex h-7 w-7 items-center justify-center rounded-md border transition-colors ${
                                payload.isBlocked
                                  ? "border-telemetry-scrub/50 bg-telemetry-scrub/15 text-telemetry-scrub"
                                  : "border-border-subtle bg-surface-elevated text-text-secondary hover:text-text-primary"
                              }`}
                            >
                              <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => handleDeletePayload(payload)}
                              aria-label={`${mc.payloadActions.deletePayload}: ${payload.code}`}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border-subtle bg-surface-elevated text-text-secondary transition-colors hover:border-telemetry-scrub/50 hover:text-telemetry-scrub"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              disabled={!prevStageId || isPending}
                              onClick={() =>
                                prevStageId &&
                                handleMovePayload(payload, prevStageId)
                              }
                              aria-label={`${mc.payloadActions.moveBack}: ${payload.code}`}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border-subtle bg-surface-elevated text-text-primary transition-colors hover:border-accent-orbital disabled:cursor-not-allowed disabled:opacity-35"
                            >
                              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              disabled={!nextStageId || isPending}
                              onClick={() =>
                                nextStageId &&
                                handleMovePayload(payload, nextStageId)
                              }
                              aria-label={`${mc.payloadActions.moveForward}: ${payload.code}`}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border-subtle bg-surface-elevated text-text-primary transition-colors hover:border-accent-orbital disabled:cursor-not-allowed disabled:opacity-35"
                            >
                              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            </section>
          );
        })}
      </div>

      {/* Intelligent Risk & Bottleneck Diagnostics */}
      <MissionDiagnosticsPanel diagnostics={diagnostics} dict={dict} />

      {/* Pre-Flight Launch Gates Panel */}
      <section
        aria-labelledby="launch-gates-heading"
        className="flex flex-col gap-4 rounded-2xl border border-border-subtle bg-surface-panel p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2
              id="launch-gates-heading"
              className="inline-flex items-center gap-2 text-lg font-semibold text-text-primary"
            >
              <ShieldCheck
                className="h-5 w-5 text-accent-orbital"
                aria-hidden="true"
              />
              <span>{mc.gatesPanel.heading}</span>
            </h2>
            <p className="mt-1 text-sm text-text-secondary">
              {mc.gatesPanel.subheading}
            </p>
          </div>

          <CommandButton
            variant="secondary"
            disabled={isPending}
            onClick={() => setIsCreateGateOpen((prev) => !prev)}
          >
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            <span>{mc.createGate.newGateButton}</span>
          </CommandButton>
        </div>

        {isCreateGateOpen && (
          <CreateLaunchGateForm
            defaultStageId={
              mission.stages.find((s) => s.stageKind === "verification")?.id ??
              mission.stages[0]?.id ??
              null
            }
            dict={dict}
            isPending={isPending}
            onCreate={handleCreateGate}
            onCancel={() => setIsCreateGateOpen(false)}
          />
        )}

        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {mission.launchGates.map((gate) => {
            const gateTitle = resolveSampleCopy(dict, gate.titleKey);
            const categoryLabel =
              mc.gatesPanel.categories[gate.category as GateCategory];
            const canOverride =
              gate.status !== "go" &&
              mission.methodologyProfile.allowGateOverrideWithReason;
            const isOverriding = overridingGateId === gate.id;

            return (
              <div
                key={gate.id}
                className="flex flex-col justify-between gap-2.5 rounded-xl border border-border-subtle bg-surface-canvas p-4"
              >
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleToggleGate(gate.id)}
                  className="flex w-full flex-col items-start justify-between gap-3 text-left transition-colors duration-150 hover:text-accent-orbital"
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="rounded bg-surface-elevated px-2 py-0.5 font-mono text-[11px] font-semibold text-text-secondary">
                      {categoryLabel} ·{" "}
                      {gate.isMandatory
                        ? mc.gatesPanel.mandatory
                        : mc.gatesPanel.advisory}
                    </span>
                    <TelemetryBadge
                      status={gate.status}
                      label={mc.statuses[gate.status]}
                    />
                  </div>
                  <span
                    id={`gate-title-${gate.id}`}
                    className="text-sm font-medium text-text-primary"
                  >
                    {gateTitle}
                  </span>
                </button>

                {gate.overrideReason && (
                  <p className="rounded-lg border border-telemetry-caution/40 bg-telemetry-caution/10 px-2.5 py-1.5 text-[11px] text-text-primary">
                    <strong className="font-mono text-telemetry-caution">
                      {mc.gateOverride.badge}:
                    </strong>{" "}
                    {gate.overrideReason}
                  </p>
                )}

                {canOverride && !isOverriding && (
                  <div className="flex justify-end border-t border-border-subtle/70 pt-2">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => {
                        setOverridingGateId(gate.id);
                        setOverrideReasonInput("");
                        setOverrideError(null);
                      }}
                      aria-describedby={`gate-title-${gate.id}`}
                      className="font-mono text-[11px] font-medium text-accent-orbital hover:underline disabled:opacity-50"
                    >
                      {mc.gateOverride.button}
                    </button>
                  </div>
                )}

                {isOverriding && (
                  <form
                    onSubmit={(e) => void handleOverrideGateSubmit(e, gate.id)}
                    className="flex flex-col gap-2 border-t border-border-subtle pt-2"
                  >
                    <p className="text-xs font-semibold text-text-primary">
                      {mc.gateOverride.heading}
                    </p>
                    {overrideError && (
                      <p
                        role="alert"
                        className="rounded border border-telemetry-scrub/50 bg-telemetry-scrub/10 px-2 py-1 text-[11px] text-telemetry-scrub"
                      >
                        {overrideError}
                      </p>
                    )}
                    <label
                      htmlFor={`override-reason-${gate.id}`}
                      className="text-[11px] font-medium text-text-secondary"
                    >
                      {mc.gateOverride.reasonLabel}
                    </label>
                    <input
                      id={`override-reason-${gate.id}`}
                      type="text"
                      value={overrideReasonInput}
                      onChange={(e) => setOverrideReasonInput(e.target.value)}
                      placeholder={mc.gateOverride.reasonPlaceholder}
                      className="min-h-8 rounded border border-border-subtle bg-surface-panel px-2 text-xs text-text-primary placeholder:text-text-secondary/60"
                    />
                    <div className="flex items-center gap-2">
                      <CommandButton
                        type="submit"
                        variant="primary"
                        disabled={isPending}
                        className="min-h-7 px-2.5 text-xs"
                      >
                        {mc.gateOverride.submit}
                      </CommandButton>
                      <CommandButton
                        type="button"
                        variant="ghost"
                        disabled={isPending}
                        onClick={() => {
                          setOverridingGateId(null);
                          setOverrideError(null);
                        }}
                        className="min-h-7 px-2.5 text-xs"
                      >
                        {mc.gateOverride.cancel}
                      </CommandButton>
                    </div>
                  </form>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Verified Engineering Milestones */}
      <MissionMilestonesStrip milestones={milestones} dict={dict} />

      {/* Mission Artifacts & Evidence Vault */}
      <MissionArtifactsPanel
        artifacts={missionArtifacts}
        gates={mission.launchGates}
        resolveGateTitle={(gate) => resolveSampleCopy(dict, gate.titleKey)}
        dict={dict}
        isPending={isPending}
        onCreateArtifact={handleCreateArtifact}
        onDeleteArtifact={handleDeleteArtifact}
      />

      {/* Mission-Scoped Crew Capacity Deck */}
      <CrewCapacityDeck
        utilization={crewUtilization}
        dict={dict}
        isPending={isPending}
        onAddCrew={handleAddCrew}
        onUpdateCrew={handleUpdateCrew}
        onDeleteCrew={handleDeleteCrew}
      />

      {/* Launch Gate Webhooks & Notifications */}
      <GateWebhooksPanel
        webhooks={webhooks}
        deliveries={webhookDeliveries}
        dict={dict}
        isPending={isPending}
        onCreateWebhook={handleCreateWebhook}
        onToggleWebhook={handleToggleWebhook}
        onDeleteWebhook={handleDeleteWebhook}
      />

      {/* Append-Only Audit Telemetry Feed */}
      <section
        aria-labelledby="audit-log-heading"
        className="flex flex-col gap-4 rounded-2xl border border-border-subtle bg-surface-panel p-6"
      >
        <div>
          <h2
            id="audit-log-heading"
            className="inline-flex items-center gap-2 text-lg font-semibold text-text-primary"
          >
            <Activity
              className="h-5 w-5 text-accent-orbital"
              aria-hidden="true"
            />
            <span>{mc.auditPanel.heading}</span>
          </h2>
          <p className="mt-1 text-sm text-text-secondary">
            {mc.auditPanel.subheading}
          </p>
        </div>

        {auditEvents.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border-subtle p-4 text-xs text-text-secondary">
            {mc.auditPanel.empty}
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {auditEvents.map((evt) => (
              <li
                key={evt.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface-canvas px-4 py-2.5 text-xs"
              >
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="rounded bg-surface-elevated px-2 py-0.5 font-mono font-semibold text-accent-orbital">
                    {evt.entityCode}
                  </span>
                  <span className="font-medium text-text-primary">
                    {mc.auditPanel.actions[evt.action]}
                  </span>
                  <span className="text-text-secondary">{evt.detail}</span>
                </div>
                <span className="tabular-telemetry font-mono text-[11px] text-text-secondary">
                  {evt.actorCallsign} · {evt.timestampIso.slice(11, 19)} UTC
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
