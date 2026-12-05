import { calculateMissionTelemetry } from "./telemetry";
import type {
  AuditAction,
  AuditEvent,
  CreateLaunchGateInput,
  CreateMissionInput,
  CreatePayloadInput,
  LaunchGate,
  MethodologyProfile,
  Mission,
  MissionStatus,
  PayloadFilterCriteria,
  PayloadItem,
  UpdateFlightStageInput,
  UpdateMissionBudgetInput,
  UpdatePayloadInput,
} from "./types";

function generateNextPayloadCode(payloads: readonly PayloadItem[]): string {
  let maxNumber = 100;
  for (const item of payloads) {
    const match = /^PAY-(\d+)$/.exec(item.code);
    if (match) {
      const parsed = Number(match[1]);
      if (parsed > maxNumber) {
        maxNumber = parsed;
      }
    }
  }
  return `PAY-${maxNumber + 1}`;
}

/**
 * Immutably creates and appends a new PayloadItem to the target FlightStage.
 */
export function createPayloadItem(
  mission: Mission,
  input: CreatePayloadInput
): { mission: Mission; created: PayloadItem } {
  const targetStage = mission.stages.find((s) => s.id === input.stageId);
  const resolvedStageId = targetStage ? targetStage.id : mission.stages[0].id;
  const nextCode = generateNextPayloadCode(mission.payloads);

  const created: PayloadItem = {
    id: `pl-${nextCode.toLowerCase()}`,
    code: nextCode,
    stageId: resolvedStageId,
    titleKey: "",
    summaryKey: "",
    customTitle: input.title.trim(),
    customSummary: input.summary.trim(),
    payloadType: input.payloadType,
    priority: input.priority,
    estimatePoints: input.estimatePoints,
    assigneeCallsign: input.assigneeCallsign.trim(),
    traceabilityRefs: input.traceabilityRefs,
    isBlocked: false,
  };

  return {
    mission: {
      ...mission,
      payloads: [...mission.payloads, created],
    },
    created,
  };
}

/**
 * Immutably toggles the blocked flag on a PayloadItem.
 */
export function togglePayloadBlocked(
  mission: Mission,
  payloadId: string
): Mission {
  return {
    ...mission,
    payloads: mission.payloads.map((item) =>
      item.id === payloadId ? { ...item, isBlocked: !item.isBlocked } : item
    ),
  };
}

/**
 * Immutably updates editable fields of an existing PayloadItem.
 */
export function updatePayloadItem(
  mission: Mission,
  payloadId: string,
  input: UpdatePayloadInput
): Mission {
  return {
    ...mission,
    payloads: mission.payloads.map((item) =>
      item.id === payloadId
        ? {
            ...item,
            titleKey: "",
            summaryKey: "",
            customTitle: input.title.trim(),
            customSummary: input.summary.trim(),
            priority: input.priority,
            estimatePoints: input.estimatePoints,
            assigneeCallsign: input.assigneeCallsign.trim(),
          }
        : item
    ),
  };
}

/**
 * Immutably creates and attaches a new LaunchGate to a Mission.
 */
export function createLaunchGate(
  mission: Mission,
  input: CreateLaunchGateInput
): { mission: Mission; created: LaunchGate } {
  const created: LaunchGate = {
    id: `gate-custom-${mission.launchGates.length + 1}`,
    stageId: input.stageId,
    category: input.category,
    titleKey: input.title.trim(),
    isMandatory: input.isMandatory,
    status: "hold",
  };

  return {
    mission: {
      ...mission,
      launchGates: [...mission.launchGates, created],
    },
    created,
  };
}

/**
 * Immutably removes a PayloadItem from the Mission.
 */
export function deletePayloadItem(
  mission: Mission,
  payloadId: string
): Mission {
  return {
    ...mission,
    payloads: mission.payloads.filter((item) => item.id !== payloadId),
  };
}

/**
 * Immutably patches the Mission's MethodologyProfile policies.
 */
export function updateMethodologyProfile(
  mission: Mission,
  patch: Partial<
    Pick<
      MethodologyProfile,
      "enforceWipLimits" | "requireSequentialGates" | "primaryLens"
    >
  >
): Mission {
  return {
    ...mission,
    activeLens: patch.primaryLens ?? mission.activeLens,
    methodologyProfile: {
      ...mission.methodologyProfile,
      ...patch,
    },
  };
}

/**
 * Filters PayloadItems deterministically using multi-facet criteria.
 */
export function filterPayloads(
  payloads: readonly PayloadItem[],
  criteria: PayloadFilterCriteria,
  resolveText: (item: PayloadItem) => { title: string; summary: string }
): readonly PayloadItem[] {
  const normalizedQuery = criteria.query.trim().toLowerCase();

  return payloads.filter((item) => {
    if (
      criteria.payloadType !== "all" &&
      item.payloadType !== criteria.payloadType
    ) {
      return false;
    }

    if (criteria.priority !== "all" && item.priority !== criteria.priority) {
      return false;
    }

    if (criteria.onlyBlocked && !item.isBlocked) {
      return false;
    }

    if (normalizedQuery.length > 0) {
      const { title, summary } = resolveText(item);
      const haystack = [
        item.code,
        title,
        summary,
        item.assigneeCallsign,
        ...item.traceabilityRefs,
      ]
        .join(" ")
        .toLowerCase();

      if (!haystack.includes(normalizedQuery)) {
        return false;
      }
    }

    return true;
  });
}

/**
 * Creates an append-only AuditEvent record.
 */
export function createAuditEvent(params: {
  id: string;
  timestampIso: string;
  actorCallsign: string;
  action: AuditAction;
  entityCode: string;
  detail: string;
}): AuditEvent {
  return {
    id: params.id,
    timestampIso: params.timestampIso,
    actorCallsign: params.actorCallsign,
    action: params.action,
    entityCode: params.entityCode,
    detail: params.detail,
  };
}

function generateNextMissionCode(missions: readonly Mission[]): string {
  let maxNumber = 0;
  for (const m of missions) {
    const match = /^GSL-(\d+)$/.exec(m.missionCode);
    if (match) {
      const parsed = Number(match[1]);
      if (parsed > maxNumber) {
        maxNumber = parsed;
      }
    }
  }
  const next = maxNumber + 1;
  return `GSL-${String(next).padStart(2, "0")}`;
}

/**
 * Immutably creates a new Mission with standard 4 FlightStages and 4 baseline LaunchGates.
 */
export function createMission(
  existingMissions: readonly Mission[],
  input: CreateMissionInput
): Mission {
  const missionCode = generateNextMissionCode(existingMissions);
  const slug = missionCode.toLowerCase();

  return {
    id: `mission-${slug}`,
    spaceportId: "spaceport-gestro-labz",
    programId: "program-orbital-core",
    missionCode,
    titleKey: "",
    subtitleKey: "",
    customTitle: input.title.trim(),
    customSubtitle: input.subtitle.trim(),
    status: "pre_launch",
    activeLens: input.primaryLens,
    methodologyProfile: {
      primaryLens: input.primaryLens,
      enforceWipLimits: input.enforceWipLimits,
      requireSequentialGates: input.requireSequentialGates,
      sprintCadenceDays: input.sprintCadenceDays,
      allowGateOverrideWithReason: true,
    },
    budgetEnvelope: {
      plannedCents: 10000000,
      spentCents: 0,
      currency: "USD",
      plannedEffortPoints: 40,
    },
    stages: [
      {
        id: `${slug}-stage-preflight`,
        position: 1,
        stageKey: "preflight",
        labelKey: "stages.preflight",
        stageKind: "backlog",
        stageMode: "phase_gate",
        wipLimit: null,
        sprintNameKey: "sprints.backlog",
        phaseDependencyId: null,
      },
      {
        id: `${slug}-stage-ignition`,
        position: 2,
        stageKey: "ignition",
        labelKey: "stages.ignition",
        stageKind: "active",
        stageMode: "iterative",
        wipLimit: 3,
        sprintNameKey: "sprints.orbitOne",
        phaseDependencyId: `${slug}-stage-preflight`,
      },
      {
        id: `${slug}-stage-ascent`,
        position: 3,
        stageKey: "ascent",
        labelKey: "stages.ascent",
        stageKind: "verification",
        stageMode: "phase_gate",
        wipLimit: 2,
        sprintNameKey: "sprints.verification",
        phaseDependencyId: `${slug}-stage-ignition`,
      },
      {
        id: `${slug}-stage-orbit`,
        position: 4,
        stageKey: "orbit",
        labelKey: "stages.orbit",
        stageKind: "orbit",
        stageMode: "iterative",
        wipLimit: null,
        sprintNameKey: "sprints.deployed",
        phaseDependencyId: `${slug}-stage-ascent`,
      },
    ],
    payloads: [],
    launchGates: [
      {
        id: `${slug}-gate-dev`,
        stageId: `${slug}-stage-ignition`,
        category: "dev",
        titleKey: "sampleMission.gates.devTypesLint",
        isMandatory: true,
        status: "hold",
      },
      {
        id: `${slug}-gate-docs`,
        stageId: `${slug}-stage-preflight`,
        category: "docs",
        titleKey: "sampleMission.gates.docsIeeeSync",
        isMandatory: true,
        status: "hold",
      },
      {
        id: `${slug}-gate-qa`,
        stageId: `${slug}-stage-ascent`,
        category: "qa",
        titleKey: "sampleMission.gates.qaDomainCoverage",
        isMandatory: true,
        status: "hold",
      },
      {
        id: `${slug}-gate-sec`,
        stageId: `${slug}-stage-ascent`,
        category: "security",
        titleKey: "sampleMission.gates.secRlsPolicies",
        isMandatory: true,
        status: "hold",
      },
    ],
  };
}

export type MissionTransitionResult =
  | { ok: true; mission: Mission }
  | { ok: false; error: "gates_not_nominal" };

/**
 * Transitions a Mission's lifecycle state while enforcing that orbital liftoff
 * ("in_orbit" or "mission_complete") cannot occur unless mandatory LaunchGates are Go (REQ-F-008, REQ-F-016).
 */
export function transitionMissionStatus(
  mission: Mission,
  nextStatus: MissionStatus
): MissionTransitionResult {
  if (nextStatus === "in_orbit" || nextStatus === "mission_complete") {
    const telemetry = calculateMissionTelemetry(mission);
    if (telemetry.gateStatus !== "go") {
      return { ok: false, error: "gates_not_nominal" };
    }
  }

  return {
    ok: true,
    mission: {
      ...mission,
      status: nextStatus,
    },
  };
}

/**
 * Immutably updates a Mission's financial budget and planned effort envelope (REQ-F-020).
 */
export function updateMissionBudget(
  mission: Mission,
  input: UpdateMissionBudgetInput
): Mission {
  return {
    ...mission,
    budgetEnvelope: {
      plannedCents: Math.max(0, Math.round(input.plannedCents)),
      spentCents: Math.max(0, Math.round(input.spentCents)),
      currency: input.currency,
      plannedEffortPoints: Math.max(0, Math.round(input.plannedEffortPoints)),
    },
  };
}

/**
 * Immutably configures a FlightStage's WIP limit and governance mode (REQ-F-008, REQ-F-009).
 */
export function updateFlightStageConfig(
  mission: Mission,
  stageId: string,
  input: UpdateFlightStageInput
): Mission {
  return {
    ...mission,
    stages: mission.stages.map((stage) =>
      stage.id === stageId
        ? {
            ...stage,
            wipLimit: input.wipLimit,
            stageMode: input.stageMode,
          }
        : stage
    ),
  };
}
