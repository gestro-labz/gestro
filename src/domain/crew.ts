import { calculateMissionTelemetry } from "./telemetry";
import type {
  CreateCrewMemberInput,
  CrewMember,
  CrewUtilization,
  GateStatus,
  Mission,
  PortfolioTelemetry,
  UpdateCrewMemberInput,
} from "./types";

export const DEFAULT_SPACEPORT_CREW: readonly CrewMember[] = [
  {
    id: "crew-architect-01",
    callsign: "Architect-01",
    role: "architect",
    maxCapacityPoints: 13,
  },
  {
    id: "crew-platform-02",
    callsign: "Platform-02",
    role: "crew",
    maxCapacityPoints: 13,
  },
  {
    id: "crew-secops-01",
    callsign: "SecOps-01",
    role: "qa_officer",
    maxCapacityPoints: 10,
  },
  {
    id: "crew-qa-01",
    callsign: "QA-Lead-01",
    role: "qa_officer",
    maxCapacityPoints: 10,
  },
  {
    id: "crew-ui-03",
    callsign: "UI-Eng-03",
    role: "crew",
    maxCapacityPoints: 13,
  },
  {
    id: "crew-tw-01",
    callsign: "TechWriter-01",
    role: "crew",
    maxCapacityPoints: 8,
  },
  {
    id: "crew-fd-01",
    callsign: "FlightDir-01",
    role: "flight_director",
    maxCapacityPoints: 10,
  },
];

/**
 * Calculates active workload utilization per CrewMember across one or more Missions.
 * Payloads in "orbit" stages are considered completed and do not consume active capacity.
 */
export function calculateCrewCapacity(
  missions: readonly Mission[],
  crew: readonly CrewMember[] = DEFAULT_SPACEPORT_CREW
): readonly CrewUtilization[] {
  const activeLoadByCallsign = new Map<
    string,
    { points: number; count: number }
  >();

  for (const mission of missions) {
    const orbitStageIds = new Set(
      mission.stages
        .filter((stage) => stage.stageKind === "orbit")
        .map((stage) => stage.id)
    );

    for (const payload of mission.payloads) {
      if (orbitStageIds.has(payload.stageId)) continue;
      const current = activeLoadByCallsign.get(payload.assigneeCallsign) ?? {
        points: 0,
        count: 0,
      };
      activeLoadByCallsign.set(payload.assigneeCallsign, {
        points: current.points + payload.estimatePoints,
        count: current.count + 1,
      });
    }
  }

  return crew.map((member) => {
    const load = activeLoadByCallsign.get(member.callsign) ?? {
      points: 0,
      count: 0,
    };
    const utilizationPercent =
      member.maxCapacityPoints > 0
        ? Math.round((load.points / member.maxCapacityPoints) * 100)
        : 0;
    const isOverAllocated = utilizationPercent > 100;

    let telemetryState: GateStatus = "go";
    if (isOverAllocated) {
      telemetryState = "scrub";
    } else if (utilizationPercent > 85) {
      telemetryState = "hold";
    }

    return {
      member,
      activePoints: load.points,
      activePayloadCount: load.count,
      utilizationPercent,
      isOverAllocated,
      telemetryState,
    };
  });
}

/**
 * Aggregates portfolio-level health telemetry across all Spaceport missions.
 */
export function calculatePortfolioTelemetry(
  missions: readonly Mission[],
  crew: readonly CrewMember[] = DEFAULT_SPACEPORT_CREW
): PortfolioTelemetry {
  if (missions.length === 0) {
    return {
      totalMissions: 0,
      averageReadinessPercent: 0,
      nominalGoMissions: 0,
      overAllocatedCrewCount: 0,
      totalPayloads: 0,
      orbitPayloads: 0,
    };
  }

  let readinessSum = 0;
  let nominalGoMissions = 0;
  let totalPayloads = 0;
  let orbitPayloads = 0;

  for (const mission of missions) {
    const score = calculateMissionTelemetry(mission);
    readinessSum += score.readinessPercent;
    if (score.gateStatus === "go") {
      nominalGoMissions += 1;
    }
    totalPayloads += score.totalPayloads;
    orbitPayloads += score.completedPayloads;
  }

  const crewUtilization = calculateCrewCapacity(missions, crew);
  const overAllocatedCrewCount = crewUtilization.filter(
    (entry) => entry.isOverAllocated
  ).length;

  return {
    totalMissions: missions.length,
    averageReadinessPercent: Math.round(readinessSum / missions.length),
    nominalGoMissions,
    overAllocatedCrewCount,
    totalPayloads,
    orbitPayloads,
  };
}

export type CrewMutationError =
  | "duplicate_callsign"
  | "member_not_found"
  | "cannot_remove_linked"
  | "cannot_remove_last";

export type CrewMutationResult =
  | { ok: true; crew: readonly CrewMember[]; member?: CrewMember }
  | { ok: false; error: CrewMutationError };

/**
 * Adds a crew member to the Spaceport roster while enforcing case-insensitive callsign uniqueness.
 */
export function addCrewMember(
  crew: readonly CrewMember[],
  input: CreateCrewMemberInput,
  idOverride?: string
): CrewMutationResult {
  const normalizedCallsign = input.callsign.trim();
  const hasDuplicate = crew.some(
    (member) => member.callsign.toLowerCase() === normalizedCallsign.toLowerCase()
  );
  if (hasDuplicate) {
    return { ok: false, error: "duplicate_callsign" };
  }

  const created: CrewMember = {
    id: idOverride ?? `crew-${normalizedCallsign.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${crew.length + 1}`,
    callsign: normalizedCallsign,
    role: input.role,
    maxCapacityPoints: input.maxCapacityPoints,
    isLinkedAccount: false,
  };

  return {
    ok: true,
    crew: [...crew, created],
    member: created,
  };
}

/**
 * Updates an existing crew member's callsign, role, and max capacity points.
 */
export function updateCrewMember(
  crew: readonly CrewMember[],
  memberId: string,
  input: UpdateCrewMemberInput
): CrewMutationResult {
  const existing = crew.find((member) => member.id === memberId);
  if (!existing) {
    return { ok: false, error: "member_not_found" };
  }

  const normalizedCallsign = input.callsign.trim();
  const hasDuplicate = crew.some(
    (member) =>
      member.id !== memberId &&
      member.callsign.toLowerCase() === normalizedCallsign.toLowerCase()
  );
  if (hasDuplicate) {
    return { ok: false, error: "duplicate_callsign" };
  }

  const updatedMember: CrewMember = {
    ...existing,
    callsign: normalizedCallsign,
    role: input.role,
    maxCapacityPoints: input.maxCapacityPoints,
  };

  return {
    ok: true,
    crew: crew.map((member) => (member.id === memberId ? updatedMember : member)),
    member: updatedMember,
  };
}

/**
 * Removes an unbound crew member while protecting linked authenticated accounts and the last crew entry.
 */
export function removeCrewMember(
  crew: readonly CrewMember[],
  memberId: string
): CrewMutationResult {
  const existing = crew.find((member) => member.id === memberId);
  if (!existing) {
    return { ok: false, error: "member_not_found" };
  }
  if (existing.isLinkedAccount) {
    return { ok: false, error: "cannot_remove_linked" };
  }
  if (crew.length <= 1) {
    return { ok: false, error: "cannot_remove_last" };
  }

  return {
    ok: true,
    crew: crew.filter((member) => member.id !== memberId),
    member: existing,
  };
}
