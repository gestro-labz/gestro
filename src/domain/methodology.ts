import { calculateMissionTelemetry, evaluateStageWip } from "./telemetry";
import type {
  GateStatus,
  MethodologyLens,
  MethodologyProjection,
  Mission,
  ProjectedStage,
} from "./types";

const GATE_CYCLE: Record<GateStatus, GateStatus> = {
  hold: "go",
  go: "scrub",
  scrub: "hold",
};

/**
 * Projects a unified Mission aggregate into the requested methodology lens
 * without mutating underlying PayloadItem records.
 */
export function projectMissionByLens(
  mission: Mission,
  lens: MethodologyLens
): MethodologyProjection {
  const orderedStages = [...mission.stages].sort(
    (a, b) => a.position - b.position
  );
  const telemetry = calculateMissionTelemetry(mission);

  const evaluateWip = mission.methodologyProfile.enforceWipLimits;

  const stagePayloadsMap = new Map<string, typeof mission.payloads[number][]>();
  for (const stage of orderedStages) {
    stagePayloadsMap.set(stage.id, []);
  }
  for (const payload of mission.payloads) {
    const bucket = stagePayloadsMap.get(payload.stageId);
    if (bucket) {
      bucket.push(payload);
    }
  }

  let clearedPhases = 0;
  let blockedPhases = 0;

  const projectedStages: ProjectedStage[] = orderedStages.map((stage) => {
    const payloads = stagePayloadsMap.get(stage.id) ?? [];
    const wipStatus = evaluateStageWip(stage, mission.payloads, evaluateWip);
    const totalPoints = payloads.reduce(
      (sum, item) => sum + item.estimatePoints,
      0
    );
    const stageGates = mission.launchGates.filter(
      (gate) => gate.stageId === stage.id
    );

    const predecessorBlocked =
      Boolean(stage.phaseDependencyId) &&
      (stagePayloadsMap.get(stage.phaseDependencyId ?? "")?.length ?? 0) > 0;

    const gateBlocked = stageGates.some(
      (gate) => gate.isMandatory && gate.status !== "go"
    );

    const isDependencyBlocked =
      mission.methodologyProfile.requireSequentialGates &&
      (lens === "waterfall" || lens === "hybrid") &&
      (predecessorBlocked || gateBlocked);

    if (isDependencyBlocked) {
      blockedPhases += 1;
    } else if (stage.stageKind === "orbit" || payloads.length === 0) {
      clearedPhases += 1;
    }

    return {
      stage,
      payloads,
      wipStatus,
      totalPoints,
      stageGates,
      isDependencyBlocked,
    };
  });

  return {
    lens,
    stages: projectedStages,
    telemetry,
    scrumSummary: {
      committedPoints: telemetry.totalPoints,
      completedPoints: telemetry.completedPoints,
      sprintCadenceDays: mission.methodologyProfile.sprintCadenceDays,
    },
    waterfallSummary: {
      totalPhases: orderedStages.length,
      clearedPhases,
      blockedPhases,
    },
  };
}

/**
 * Immutably moves a PayloadItem to another FlightStage.
 */
export function movePayloadToStage(
  mission: Mission,
  payloadId: string,
  targetStageId: string
): Mission {
  const stageExists = mission.stages.some((s) => s.id === targetStageId);
  if (!stageExists) {
    return mission;
  }

  return {
    ...mission,
    payloads: mission.payloads.map((item) =>
      item.id === payloadId ? { ...item, stageId: targetStageId } : item
    ),
  };
}

/**
 * Immutably cycles a LaunchGate status: hold -> go -> scrub -> hold,
 * clearing any prior override metadata on standard cycle.
 */
export function toggleLaunchGateStatus(
  mission: Mission,
  gateId: string
): Mission {
  return {
    ...mission,
    launchGates: mission.launchGates.map((gate) =>
      gate.id === gateId
        ? {
            ...gate,
            status: GATE_CYCLE[gate.status],
            overrideReason: null,
            overriddenAtIso: null,
          }
        : gate
    ),
  };
}

/**
 * Authorizes an emergency or justified override of a LaunchGate to Go when
 * allowGateOverrideWithReason is enabled in the mission's MethodologyProfile (REQ-F-016).
 */
export function overrideLaunchGateStatus(
  mission: Mission,
  gateId: string,
  reason: string,
  occurredAtIso: string
): Mission {
  const trimmed = reason.trim();
  if (!mission.methodologyProfile.allowGateOverrideWithReason || trimmed.length < 10) {
    return mission;
  }

  return {
    ...mission,
    launchGates: mission.launchGates.map((gate) =>
      gate.id === gateId
        ? {
            ...gate,
            status: "go",
            overrideReason: trimmed,
            overriddenAtIso: occurredAtIso,
          }
        : gate
    ),
  };
}
