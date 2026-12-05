import type {
  ArtifactType,
  AuditAction,
  AuditEvent,
  BudgetCurrency,
  CrewMember,
  FlightStage,
  GateCategory,
  GateStatus,
  GateWebhook,
  GateWebhookDelivery,
  GateWebhookDeliveryStatus,
  LaunchGate,
  MethodologyLens,
  MethodologyProfile,
  Mission,
  MissionArtifact,
  MissionStatus,
  PayloadItem,
  PayloadPriority,
  PayloadType,
  SpaceportRole,
  StageKind,
  StageMode,
} from "@/domain/types";
import type { Database } from "@/infrastructure/supabase/database.types";

type MissionRow = Database["public"]["Tables"]["missions"]["Row"];
type StageRow = Database["public"]["Tables"]["flight_stages"]["Row"];
type PayloadRow = Database["public"]["Tables"]["payload_items"]["Row"];
type GateRow = Database["public"]["Tables"]["launch_gates"]["Row"];
type MemberRow = Database["public"]["Tables"]["spaceport_members"]["Row"];
type AuditRow = Database["public"]["Tables"]["audit_events"]["Row"];
type WebhookRow = Database["public"]["Tables"]["gate_webhooks"]["Row"];
type WebhookDeliveryRow =
  Database["public"]["Tables"]["gate_webhook_deliveries"]["Row"];
type ArtifactRow = Database["public"]["Tables"]["mission_artifacts"]["Row"];

const STAGE_LABEL_KEYS: Record<string, { labelKey: string; sprintNameKey: string }> = {
  preflight: { labelKey: "stages.preflight", sprintNameKey: "sprints.backlog" },
  ignition: { labelKey: "stages.ignition", sprintNameKey: "sprints.orbitOne" },
  ascent: { labelKey: "stages.ascent", sprintNameKey: "sprints.verification" },
  orbit: { labelKey: "stages.orbit", sprintNameKey: "sprints.deployed" },
};

function parseMethodologyProfile(
  raw: MissionRow["methodology_profile"],
  fallbackLens: MethodologyLens
): MethodologyProfile {
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    const obj = raw as Record<string, unknown>;
    return {
      primaryLens:
        typeof obj.primaryLens === "string"
          ? (obj.primaryLens as MethodologyLens)
          : fallbackLens,
      enforceWipLimits:
        typeof obj.enforceWipLimits === "boolean" ? obj.enforceWipLimits : true,
      requireSequentialGates:
        typeof obj.requireSequentialGates === "boolean"
          ? obj.requireSequentialGates
          : true,
      sprintCadenceDays:
        typeof obj.sprintCadenceDays === "number" ? obj.sprintCadenceDays : 14,
      allowGateOverrideWithReason:
        typeof obj.allowGateOverrideWithReason === "boolean"
          ? obj.allowGateOverrideWithReason
          : true,
    };
  }

  return {
    primaryLens: fallbackLens,
    enforceWipLimits: true,
    requireSequentialGates: true,
    sprintCadenceDays: 14,
    allowGateOverrideWithReason: true,
  };
}

export function mapStageRow(row: StageRow): FlightStage {
  const keys = STAGE_LABEL_KEYS[row.stage_key] ?? {
    labelKey: "stages.ignition",
    sprintNameKey: "sprints.orbitOne",
  };
  return {
    id: row.id,
    position: row.position,
    stageKey: row.stage_key,
    labelKey: keys.labelKey,
    stageKind: row.stage_kind as StageKind,
    stageMode: row.stage_mode as StageMode,
    wipLimit: row.wip_limit,
    sprintNameKey: keys.sprintNameKey,
    phaseDependencyId: row.phase_dependency_id,
  };
}

export function mapPayloadRow(row: PayloadRow): PayloadItem {
  const refs = Array.isArray(row.traceability_refs)
    ? row.traceability_refs.filter((v): v is string => typeof v === "string")
    : [];

  return {
    id: row.id,
    code: row.payload_code,
    stageId: row.stage_id,
    titleKey: "",
    summaryKey: "",
    customTitle: row.title,
    customSummary: row.summary,
    payloadType: row.payload_type as PayloadType,
    priority: row.priority as PayloadPriority,
    estimatePoints: row.estimate_points,
    assigneeCallsign: row.assignee_callsign,
    traceabilityRefs: refs,
    isBlocked: row.is_blocked,
  };
}

export function mapGateRow(row: GateRow): LaunchGate {
  return {
    id: row.id,
    stageId: row.stage_id,
    category: row.category as GateCategory,
    titleKey: row.title,
    isMandatory: row.is_mandatory,
    status: row.gate_status as GateStatus,
    overrideReason: row.override_reason,
    overriddenAtIso: row.overridden_at,
  };
}

export function mapMissionRows(params: {
  missions: readonly MissionRow[];
  stages: readonly StageRow[];
  payloads: readonly PayloadRow[];
  gates: readonly GateRow[];
}): readonly Mission[] {
  return params.missions.map((row) => {
    const activeLens = row.active_lens as MethodologyLens;
    const missionStages = params.stages
      .filter((s) => s.mission_id === row.id)
      .sort((a, b) => a.position - b.position)
      .map(mapStageRow);

    const missionPayloads = params.payloads
      .filter((p) => p.mission_id === row.id)
      .map(mapPayloadRow);

    const missionGates = params.gates
      .filter((g) => g.mission_id === row.id)
      .map(mapGateRow);

    return {
      id: row.id,
      spaceportId: row.spaceport_id,
      programId: row.program_id,
      missionCode: row.mission_code,
      titleKey: "",
      subtitleKey: "",
      customTitle: row.name,
      customSubtitle: row.description,
      status: row.status as MissionStatus,
      activeLens,
      methodologyProfile: parseMethodologyProfile(
        row.methodology_profile,
        activeLens
      ),
      budgetEnvelope: {
        plannedCents: row.budget_planned_cents,
        spentCents: row.budget_spent_cents,
        currency: (row.budget_currency as BudgetCurrency) || "USD",
        plannedEffortPoints: row.planned_effort_points,
      },
      stages: missionStages,
      payloads: missionPayloads,
      launchGates: missionGates,
    };
  });
}

export function mapCrewRows(rows: readonly MemberRow[]): readonly CrewMember[] {
  return rows.map((row) => ({
    id: row.id,
    callsign: row.callsign,
    role: row.role as SpaceportRole,
    maxCapacityPoints: row.max_capacity_points,
    isLinkedAccount: row.user_id !== null,
  }));
}

export function mapWebhookRows(
  rows: readonly WebhookRow[]
): readonly GateWebhook[] {
  return rows.map((row) => ({
    id: row.id,
    label: row.label,
    targetUrl: row.target_url,
    subscribedStatuses: (row.subscribed_statuses ?? ["go", "hold", "scrub"]) as GateStatus[],
    isActive: row.is_active,
    hasSigningSecret: row.signing_secret.length > 0,
    secretHint: row.signing_secret.slice(-4),
    createdAtIso: row.created_at,
  }));
}

export function mapWebhookDeliveryRows(
  rows: readonly WebhookDeliveryRow[],
  webhooksById: ReadonlyMap<string, string>
): readonly GateWebhookDelivery[] {
  return rows.map((row) => ({
    id: row.id,
    webhookId: row.webhook_id,
    webhookLabel:
      (row.webhook_id ? webhooksById.get(row.webhook_id) : undefined) ??
      row.response_summary.split(":")[0] ??
      "Webhook",
    missionId: row.mission_id,
    gateId: row.gate_id,
    gateTitle: row.gate_title,
    previousStatus: row.previous_status as GateStatus,
    nextStatus: row.next_status as GateStatus,
    deliveryStatus: row.delivery_status as GateWebhookDeliveryStatus,
    httpStatus: row.http_status,
    responseSummary: row.response_summary,
    createdAtIso: row.created_at,
  }));
}

export function mapArtifactRows(
  rows: readonly ArtifactRow[]
): readonly MissionArtifact[] {
  return rows.map((row) => ({
    id: row.id,
    missionId: row.mission_id,
    launchGateId: row.launch_gate_id,
    artifactType: row.artifact_type as ArtifactType,
    title: row.title,
    artifactUrl: row.artifact_url,
    traceabilityRef: row.traceability_ref,
    createdAtIso: row.created_at,
  }));
}

export function mapAuditRows(rows: readonly AuditRow[]): readonly AuditEvent[] {
  return rows.map((row) => {
    const meta =
      row.metadata && typeof row.metadata === "object" && !Array.isArray(row.metadata)
        ? (row.metadata as Record<string, unknown>)
        : {};

    return {
      id: row.id,
      timestampIso: row.created_at,
      actorCallsign:
        typeof meta.actorCallsign === "string" ? meta.actorCallsign : "FlightDir-01",
      action: row.action as AuditAction,
      entityCode:
        typeof meta.entityCode === "string" ? meta.entityCode : row.entity_type,
      detail: typeof meta.detail === "string" ? meta.detail : "",
    };
  });
}
