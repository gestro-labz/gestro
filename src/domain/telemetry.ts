import type {
  FlightStage,
  GateStatus,
  LaunchGate,
  Mission,
  MissionBudgetTelemetry,
  PayloadItem,
  StageWipStatus,
  TelemetryScore,
} from "./types";

/**
 * Evaluates Kanban/Hybrid WIP health for a single FlightStage.
 */
export function evaluateStageWip(
  stage: FlightStage,
  payloads: readonly PayloadItem[],
  enforceWipLimits: boolean
): StageWipStatus {
  const stagePayloads = payloads.filter((item) => item.stageId === stage.id);
  const activeCount = stagePayloads.length;

  if (!enforceWipLimits || stage.wipLimit === null) {
    return {
      stageId: stage.id,
      stageKey: stage.stageKey,
      activeCount,
      wipLimit: stage.wipLimit,
      isAtOrOverLimit: false,
      telemetryState: "go",
    };
  }

  const isOverLimit = activeCount > stage.wipLimit;
  const isAtOrOverLimit = activeCount >= stage.wipLimit;

  let telemetryState: GateStatus = "go";
  if (isOverLimit) {
    telemetryState = "scrub";
  } else if (isAtOrOverLimit) {
    telemetryState = "hold";
  }

  return {
    stageId: stage.id,
    stageKey: stage.stageKey,
    activeCount,
    wipLimit: stage.wipLimit,
    isAtOrOverLimit,
    telemetryState,
  };
}

/**
 * Aggregates mandatory LaunchGate items into an overall Go / Hold / Scrub status.
 */
export function evaluateLaunchGates(gates: readonly LaunchGate[]): GateStatus {
  const mandatoryGates = gates.filter((gate) => gate.isMandatory);

  if (mandatoryGates.some((gate) => gate.status === "scrub")) {
    return "scrub";
  }

  if (mandatoryGates.some((gate) => gate.status !== "go")) {
    return "hold";
  }

  return "go";
}

/**
 * Calculates deterministic Launch Readiness telemetry (0-100%) from
 * payload completion, mandatory LaunchGate checks, WIP health, and blockers.
 */
export function calculateMissionTelemetry(mission: Mission): TelemetryScore {
  const orbitStageIds = new Set(
    mission.stages
      .filter((stage) => stage.stageKind === "orbit")
      .map((stage) => stage.id)
  );

  const totalPayloads = mission.payloads.length;
  const completedPayloads = mission.payloads.filter((item) =>
    orbitStageIds.has(item.stageId)
  ).length;

  const totalPoints = mission.payloads.reduce(
    (sum, item) => sum + item.estimatePoints,
    0
  );
  const completedPoints = mission.payloads
    .filter((item) => orbitStageIds.has(item.stageId))
    .reduce((sum, item) => sum + item.estimatePoints, 0);

  const mandatoryGates = mission.launchGates.filter((gate) => gate.isMandatory);
  const mandatoryGatesTotal = mandatoryGates.length;
  const mandatoryGatesGo = mandatoryGates.filter(
    (gate) => gate.status === "go"
  ).length;

  const wipStatuses = mission.stages.map((stage) =>
    evaluateStageWip(
      stage,
      mission.payloads,
      mission.methodologyProfile.enforceWipLimits
    )
  );
  const wipWarnings = wipStatuses.filter(
    (status) => status.isAtOrOverLimit
  ).length;

  const blockerCount =
    mission.payloads.filter((item) => item.isBlocked).length +
    mandatoryGates.filter((gate) => gate.status === "scrub").length;

  const gateStatus = evaluateLaunchGates(mission.launchGates);

  // Weighted readiness model:
  // 50% story/work-package points in orbit + 40% mandatory LaunchGates at Go + 10% flow/blocker health
  const pointsRatio = totalPoints > 0 ? completedPoints / totalPoints : 1;
  const gateRatio =
    mandatoryGatesTotal > 0 ? mandatoryGatesGo / mandatoryGatesTotal : 1;

  const rawPenalty = wipWarnings * 0.03 + blockerCount * 0.05;
  const healthRatio = Math.max(0, 1 - rawPenalty);

  const readinessPercent = Math.round(
    Math.min(
      100,
      Math.max(0, (pointsRatio * 0.5 + gateRatio * 0.4 + healthRatio * 0.1) * 100)
    )
  );

  return {
    readinessPercent,
    gateStatus,
    wipWarnings,
    blockerCount,
    completedPayloads,
    totalPayloads,
    completedPoints,
    totalPoints,
    mandatoryGatesGo,
    mandatoryGatesTotal,
  };
}

/**
 * Computes financial burn rate and planned-vs-allocated effort telemetry for a Mission (REQ-F-020).
 */
export function calculateMissionBudgetTelemetry(
  mission: Mission
): MissionBudgetTelemetry {
  const envelope = mission.budgetEnvelope ?? {
    plannedCents: 0,
    spentCents: 0,
    currency: "USD",
    plannedEffortPoints: 40,
  };

  const allocatedEffortPoints = mission.payloads.reduce(
    (sum, item) => sum + item.estimatePoints,
    0
  );

  const budgetUtilizationPercent =
    envelope.plannedCents > 0
      ? Math.round((envelope.spentCents / envelope.plannedCents) * 100)
      : envelope.spentCents > 0
        ? 101
        : 0;

  const isOverBudget = budgetUtilizationPercent > 100;

  let telemetryState: GateStatus = "go";
  if (isOverBudget) {
    telemetryState = "scrub";
  } else if (budgetUtilizationPercent > 85) {
    telemetryState = "hold";
  }

  return {
    plannedCents: envelope.plannedCents,
    spentCents: envelope.spentCents,
    currency: envelope.currency,
    budgetUtilizationPercent,
    isOverBudget,
    plannedEffortPoints: envelope.plannedEffortPoints,
    allocatedEffortPoints,
    effortVariancePoints: allocatedEffortPoints - envelope.plannedEffortPoints,
    telemetryState,
  };
}
