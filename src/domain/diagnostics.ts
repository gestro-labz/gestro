import { calculateCrewCapacity, DEFAULT_SPACEPORT_CREW } from "./crew";
import {
  calculateMissionBudgetTelemetry,
  evaluateStageWip,
} from "./telemetry";
import type { CrewMember, Mission, MissionDiagnostic } from "./types";

/**
 * Pure intelligent risk & bottleneck diagnostic engine (REQ-F-025).
 * Analyzes WIP limits, blocked payloads, crew capacity over-allocations,
 * and mandatory LaunchGate states deterministically.
 */
export function diagnoseMissionRisks(
  mission: Mission,
  crew: readonly CrewMember[] = DEFAULT_SPACEPORT_CREW
): readonly MissionDiagnostic[] {
  const diagnostics: MissionDiagnostic[] = [];

  // 1. WIP limit alerts
  if (mission.methodologyProfile.enforceWipLimits) {
    const wipAlerts = mission.stages
      .map((stage) =>
        evaluateStageWip(stage, mission.payloads, true)
      )
      .filter((status) => status.isAtOrOverLimit);

    if (wipAlerts.length > 0) {
      const hasScrub = wipAlerts.some((s) => s.telemetryState === "scrub");
      diagnostics.push({
        id: `diag-wip-${mission.id}`,
        code: "wip_exceeded",
        severity: hasScrub ? "critical" : "warning",
        count: wipAlerts.length,
        subjectCodes: wipAlerts.map((s) => s.stageKey),
      });
    }
  }

  // 2. Blocked payloads
  const blockedPayloads = mission.payloads.filter((item) => item.isBlocked);
  if (blockedPayloads.length > 0) {
    diagnostics.push({
      id: `diag-blocked-${mission.id}`,
      code: "blocked_payloads",
      severity: "critical",
      count: blockedPayloads.length,
      subjectCodes: blockedPayloads.map((p) => p.code),
    });
  }

  // 3. Crew over-allocation (> 100%)
  const overAllocated = calculateCrewCapacity([mission], crew).filter(
    (entry) => entry.isOverAllocated
  );
  if (overAllocated.length > 0) {
    diagnostics.push({
      id: `diag-crew-${mission.id}`,
      code: "crew_overallocated",
      severity: "critical",
      count: overAllocated.length,
      subjectCodes: overAllocated.map((entry) => entry.member.callsign),
    });
  }

  // 4. Mandatory LaunchGate holds or scrubs
  const pendingGates = mission.launchGates.filter(
    (gate) => gate.isMandatory && gate.status !== "go"
  );
  if (pendingGates.length > 0) {
    const hasScrub = pendingGates.some((g) => g.status === "scrub");
    diagnostics.push({
      id: `diag-gates-${mission.id}`,
      code: "mandatory_gates_pending",
      severity: hasScrub ? "critical" : "warning",
      count: pendingGates.length,
      subjectCodes: Array.from(
        new Set(pendingGates.map((g) => g.category.toUpperCase()))
      ),
    });
  }

  // 5. Budget envelope burn alert (> 85%)
  const budgetTelemetry = calculateMissionBudgetTelemetry(mission);
  if (budgetTelemetry.budgetUtilizationPercent > 85) {
    diagnostics.push({
      id: `diag-budget-${mission.id}`,
      code: "budget_overrun",
      severity: budgetTelemetry.isOverBudget ? "critical" : "warning",
      count: budgetTelemetry.budgetUtilizationPercent,
      subjectCodes: [
        mission.missionCode,
        `${budgetTelemetry.budgetUtilizationPercent}%`,
      ],
    });
  }

  // 6. Nominal signal when zero risks detected
  if (diagnostics.length === 0) {
    diagnostics.push({
      id: `diag-nominal-${mission.id}`,
      code: "mission_nominal",
      severity: "nominal",
      count: 0,
      subjectCodes: [mission.missionCode],
    });
  }

  return diagnostics;
}
