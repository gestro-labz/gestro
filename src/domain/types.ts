/**
 * Pure domain types for the Gestrô methodology-agnostic Space Launchpad core.
 * Zero framework, database, or UI dependencies.
 */

export type MethodologyLens = "kanban" | "scrum" | "waterfall" | "hybrid";

export type MissionStatus =
  | "pre_launch"
  | "countdown"
  | "in_orbit"
  | "mission_complete"
  | "scrubbed";

export type StageMode = "iterative" | "phase_gate";

export type StageKind = "backlog" | "active" | "verification" | "orbit";

export type PayloadType =
  | "feature"
  | "task"
  | "defect"
  | "doc"
  | "gate_evidence"
  | "risk";

export type PayloadPriority = "critical" | "high" | "medium" | "low";

export type GateCategory = "dev" | "docs" | "qa" | "security";

export type GateStatus = "go" | "hold" | "scrub";

export type AuditAction =
  | "mission_created"
  | "payload_created"
  | "payload_updated"
  | "payload_moved"
  | "payload_block_toggled"
  | "payload_deleted"
  | "gate_created"
  | "gate_toggled"
  | "policy_updated"
  | "lens_switched"
  | "crew_added"
  | "crew_updated"
  | "crew_removed"
  | "webhook_created"
  | "webhook_toggled"
  | "webhook_deleted"
  | "gate_webhook_dispatched"
  | "gate_overridden"
  | "artifact_attached"
  | "artifact_removed"
  | "mission_status_changed"
  | "mission_budget_updated"
  | "stage_updated";

export type DiagnosticSeverity = "critical" | "warning" | "nominal";

export type DiagnosticCode =
  | "wip_exceeded"
  | "blocked_payloads"
  | "crew_overallocated"
  | "mandatory_gates_pending"
  | "budget_overrun"
  | "mission_nominal";

export interface MissionDiagnostic {
  id: string;
  code: DiagnosticCode;
  severity: DiagnosticSeverity;
  count: number;
  subjectCodes: readonly string[];
}

export interface UpdatePayloadInput {
  title: string;
  summary: string;
  priority: PayloadPriority;
  estimatePoints: number;
  assigneeCallsign: string;
}

export interface CreateLaunchGateInput {
  category: GateCategory;
  title: string;
  stageId: string | null;
  isMandatory: boolean;
}

export type SpaceportRole =
  | "commander"
  | "flight_director"
  | "architect"
  | "crew"
  | "qa_officer"
  | "observer";

export interface CrewMember {
  id: string;
  callsign: string;
  role: SpaceportRole;
  maxCapacityPoints: number;
  isLinkedAccount?: boolean;
}

export interface CreateCrewMemberInput {
  callsign: string;
  role: SpaceportRole;
  maxCapacityPoints: number;
}

export interface UpdateCrewMemberInput {
  callsign: string;
  role: SpaceportRole;
  maxCapacityPoints: number;
}

export interface GateWebhook {
  id: string;
  label: string;
  targetUrl: string;
  subscribedStatuses: readonly GateStatus[];
  isActive: boolean;
  hasSigningSecret: boolean;
  secretHint: string;
  createdAtIso: string;
}

export interface CreateGateWebhookInput {
  label: string;
  targetUrl: string;
  subscribedStatuses: readonly GateStatus[];
}

export type GateWebhookDeliveryStatus =
  | "delivered"
  | "failed"
  | "skipped_ssrf"
  | "recorded";

export interface GateWebhookDelivery {
  id: string;
  webhookId: string | null;
  webhookLabel: string;
  missionId: string;
  gateId: string;
  gateTitle: string;
  previousStatus: GateStatus;
  nextStatus: GateStatus;
  deliveryStatus: GateWebhookDeliveryStatus;
  httpStatus: number | null;
  responseSummary: string;
  createdAtIso: string;
}

export interface GateWebhookEventPayload {
  event: "launch_gate.status_changed";
  spaceportId: string;
  missionId: string;
  missionCode: string;
  gateId: string;
  gateCategory: GateCategory;
  gateTitle: string;
  previousStatus: GateStatus;
  nextStatus: GateStatus;
  occurredAtIso: string;
}

export interface CrewUtilization {
  member: CrewMember;
  activePoints: number;
  activePayloadCount: number;
  utilizationPercent: number;
  isOverAllocated: boolean;
  telemetryState: GateStatus;
}

export interface CreateMissionInput {
  title: string;
  subtitle: string;
  primaryLens: MethodologyLens;
  enforceWipLimits: boolean;
  requireSequentialGates: boolean;
  sprintCadenceDays: number;
}

export interface PortfolioTelemetry {
  totalMissions: number;
  averageReadinessPercent: number;
  nominalGoMissions: number;
  overAllocatedCrewCount: number;
  totalPayloads: number;
  orbitPayloads: number;
}

export interface AuditEvent {
  id: string;
  timestampIso: string;
  actorCallsign: string;
  action: AuditAction;
  entityCode: string;
  detail: string;
}

export interface PayloadFilterCriteria {
  query: string;
  payloadType: PayloadType | "all";
  priority: PayloadPriority | "all";
  onlyBlocked: boolean;
}

export interface CreatePayloadInput {
  title: string;
  summary: string;
  payloadType: PayloadType;
  priority: PayloadPriority;
  estimatePoints: number;
  stageId: string;
  assigneeCallsign: string;
  traceabilityRefs: readonly string[];
}

export interface MethodologyProfile {
  primaryLens: MethodologyLens;
  enforceWipLimits: boolean;
  requireSequentialGates: boolean;
  sprintCadenceDays: number | null;
  allowGateOverrideWithReason: boolean;
}

export interface FlightStage {
  id: string;
  position: number;
  stageKey: string;
  labelKey: string;
  stageKind: StageKind;
  stageMode: StageMode;
  wipLimit: number | null;
  sprintNameKey?: string;
  phaseDependencyId?: string | null;
}

export interface PayloadItem {
  id: string;
  code: string;
  stageId: string;
  titleKey: string;
  summaryKey: string;
  customTitle?: string;
  customSummary?: string;
  payloadType: PayloadType;
  priority: PayloadPriority;
  estimatePoints: number;
  assigneeCallsign: string;
  traceabilityRefs: readonly string[];
  isBlocked?: boolean;
}

export interface LaunchGate {
  id: string;
  stageId: string | null;
  category: GateCategory;
  titleKey: string;
  isMandatory: boolean;
  status: GateStatus;
  overrideReason?: string | null;
  overriddenAtIso?: string | null;
}

export type ArtifactType =
  | "spec"
  | "adr"
  | "diagram"
  | "qa_report"
  | "runbook"
  | "evidence";

export interface MissionArtifact {
  id: string;
  missionId: string;
  launchGateId: string | null;
  artifactType: ArtifactType;
  title: string;
  artifactUrl: string;
  traceabilityRef: string;
  createdAtIso: string;
}

export interface CreateMissionArtifactInput {
  title: string;
  artifactType: ArtifactType;
  artifactUrl: string;
  launchGateId: string | null;
  traceabilityRef: string;
}

export interface OverrideLaunchGateInput {
  reason: string;
}

export type MilestoneCode =
  | "zero_blockers"
  | "gates_certified"
  | "crew_balanced"
  | "evidence_vault"
  | "orbital_liftoff";

export interface MissionMilestone {
  id: string;
  code: MilestoneCode;
  achieved: boolean;
  metricText: string;
}

export type BudgetCurrency = "USD" | "BRL" | "EUR";

export interface MissionBudgetEnvelope {
  plannedCents: number;
  spentCents: number;
  currency: BudgetCurrency;
  plannedEffortPoints: number;
}

export interface MissionBudgetTelemetry {
  plannedCents: number;
  spentCents: number;
  currency: BudgetCurrency;
  budgetUtilizationPercent: number;
  isOverBudget: boolean;
  plannedEffortPoints: number;
  allocatedEffortPoints: number;
  effortVariancePoints: number;
  telemetryState: GateStatus;
}

export interface UpdateMissionBudgetInput {
  plannedCents: number;
  spentCents: number;
  currency: BudgetCurrency;
  plannedEffortPoints: number;
}

export interface UpdateFlightStageInput {
  wipLimit: number | null;
  stageMode: StageMode;
}

export type TraceabilityPrefix = "REQ" | "ADR" | "BC" | "TST";

export interface TraceabilityEntry {
  ref: string;
  prefix: TraceabilityPrefix;
  missionCodes: readonly string[];
  payloadCodes: readonly string[];
  artifactTitles: readonly string[];
  totalLinks: number;
}

export interface OrphanPayloadSummary {
  missionCode: string;
  payloadCode: string;
  title: string;
}

export interface SpaceportTraceabilityMatrix {
  entries: readonly TraceabilityEntry[];
  orphanPayloads: readonly OrphanPayloadSummary[];
  totalPayloads: number;
  tracedPayloads: number;
  coveragePercent: number;
}

export interface Mission {
  id: string;
  spaceportId: string;
  programId: string;
  missionCode: string;
  titleKey: string;
  subtitleKey: string;
  customTitle?: string;
  customSubtitle?: string;
  status: MissionStatus;
  activeLens: MethodologyLens;
  methodologyProfile: MethodologyProfile;
  budgetEnvelope?: MissionBudgetEnvelope;
  stages: readonly FlightStage[];
  payloads: readonly PayloadItem[];
  launchGates: readonly LaunchGate[];
}

export interface StageWipStatus {
  stageId: string;
  stageKey: string;
  activeCount: number;
  wipLimit: number | null;
  isAtOrOverLimit: boolean;
  telemetryState: GateStatus;
}

export interface TelemetryScore {
  readinessPercent: number;
  gateStatus: GateStatus;
  wipWarnings: number;
  blockerCount: number;
  completedPayloads: number;
  totalPayloads: number;
  completedPoints: number;
  totalPoints: number;
  mandatoryGatesGo: number;
  mandatoryGatesTotal: number;
}

export interface ProjectedStage {
  stage: FlightStage;
  payloads: readonly PayloadItem[];
  wipStatus: StageWipStatus;
  totalPoints: number;
  stageGates: readonly LaunchGate[];
  isDependencyBlocked: boolean;
}

export interface MethodologyProjection {
  lens: MethodologyLens;
  stages: readonly ProjectedStage[];
  telemetry: TelemetryScore;
  scrumSummary: {
    committedPoints: number;
    completedPoints: number;
    sprintCadenceDays: number | null;
  };
  waterfallSummary: {
    totalPhases: number;
    clearedPhases: number;
    blockedPhases: number;
  };
}
