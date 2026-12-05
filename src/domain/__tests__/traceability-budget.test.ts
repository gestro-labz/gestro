import { describe, expect, it } from "vitest";
import { DEFAULT_SPACEPORT_CREW } from "../crew";
import { diagnoseMissionRisks } from "../diagnostics";
import { createSampleMission, createSpaceportMissions } from "../fixtures";
import { DEFAULT_PROTOTYPE_ARTIFACTS } from "../milestones";
import {
  transitionMissionStatus,
  updateFlightStageConfig,
  updateMissionBudget,
} from "../operations";
import { calculateMissionBudgetTelemetry } from "../telemetry";
import {
  buildSpaceportTraceabilityMatrix,
  serializeTraceabilityCsv,
  serializeTraceabilityJson,
} from "../traceability";

describe("Lifecycle, Budget Envelope, Stage Config & Traceability Matrix (TST-DOM-008)", () => {
  it("blocks in_orbit and mission_complete transitions while mandatory gates are not Go, then allows after Go", () => {
    const initialMission = createSampleMission();

    const blockedOrbit = transitionMissionStatus(initialMission, "in_orbit");
    expect(blockedOrbit.ok).toBe(false);
    if (!blockedOrbit.ok) {
      expect(blockedOrbit.error).toBe("gates_not_nominal");
    }

    const blockedComplete = transitionMissionStatus(
      initialMission,
      "mission_complete"
    );
    expect(blockedComplete.ok).toBe(false);

    const toPreLaunch = transitionMissionStatus(initialMission, "pre_launch");
    expect(toPreLaunch.ok).toBe(true);
    if (toPreLaunch.ok) {
      expect(toPreLaunch.mission.status).toBe("pre_launch");
    }

    const nominalMission = {
      ...initialMission,
      launchGates: initialMission.launchGates.map((g) => ({
        ...g,
        status: "go" as const,
      })),
    };
    const orbitOk = transitionMissionStatus(nominalMission, "in_orbit");
    expect(orbitOk.ok).toBe(true);
    if (orbitOk.ok) {
      expect(orbitOk.mission.status).toBe("in_orbit");
    }
  });

  it("updates budget envelope, computes financial/effort telemetry, and triggers budget_overrun diagnostic", () => {
    const initialMission = createSampleMission();
    const baseTelemetry = calculateMissionBudgetTelemetry(initialMission);
    expect(baseTelemetry.currency).toBe("USD");
    expect(baseTelemetry.budgetUtilizationPercent).toBe(65);
    expect(baseTelemetry.telemetryState).toBe("go");
    expect(baseTelemetry.isOverBudget).toBe(false);

    const warningMission = updateMissionBudget(initialMission, {
      plannedCents: 10_000_000,
      spentCents: 9_000_000,
      currency: "BRL",
      plannedEffortPoints: 30,
    });
    const warnTelemetry = calculateMissionBudgetTelemetry(warningMission);
    expect(warnTelemetry.currency).toBe("BRL");
    expect(warnTelemetry.budgetUtilizationPercent).toBe(90);
    expect(warnTelemetry.telemetryState).toBe("hold");

    const warnDiags = diagnoseMissionRisks(
      warningMission,
      DEFAULT_SPACEPORT_CREW
    );
    expect(
      warnDiags.some(
        (d) => d.code === "budget_overrun" && d.severity === "warning"
      )
    ).toBe(true);

    const overrunMission = updateMissionBudget(initialMission, {
      plannedCents: 5_000_000,
      spentCents: 6_250_000,
      currency: "EUR",
      plannedEffortPoints: 25,
    });
    const overrunTelemetry = calculateMissionBudgetTelemetry(overrunMission);
    expect(overrunTelemetry.isOverBudget).toBe(true);
    expect(overrunTelemetry.telemetryState).toBe("scrub");

    const critDiags = diagnoseMissionRisks(
      overrunMission,
      DEFAULT_SPACEPORT_CREW
    );
    expect(
      critDiags.some(
        (d) => d.code === "budget_overrun" && d.severity === "critical"
      )
    ).toBe(true);
  });

  it("updates individual flight stage WIP limit and stage mode immutably", () => {
    const initialMission = createSampleMission();
    const updated = updateFlightStageConfig(initialMission, "stage-ignition", {
      wipLimit: 5,
      stageMode: "phase_gate",
    });

    const stage = updated.stages.find((s) => s.id === "stage-ignition");
    expect(stage?.wipLimit).toBe(5);
    expect(stage?.stageMode).toBe("phase_gate");
    expect(
      initialMission.stages.find((s) => s.id === "stage-ignition")?.wipLimit
    ).toBe(3);
  });

  it("builds Spaceport Traceability Matrix with orphan detection and CSV formula neutralization", () => {
    const allMissions = createSpaceportMissions();
    const initialMission = allMissions[0]!;
    const missionWithOrphan = {
      ...initialMission,
      payloads: [
        ...initialMission.payloads,
        {
          id: "pay-orphan",
          code: "PAY-999",
          stageId: "stage-preflight",
          titleKey: "orphan",
          summaryKey: "orphan",
          customTitle: "=SUM(A1:A2) Untraced Task",
          payloadType: "task" as const,
          priority: "low" as const,
          estimatePoints: 2,
          assigneeCallsign: "Crew-01",
          isBlocked: false,
          traceabilityRefs: [],
        },
      ],
    };

    const matrix = buildSpaceportTraceabilityMatrix(
      [missionWithOrphan, ...allMissions.slice(1)],
      [
        ...DEFAULT_PROTOTYPE_ARTIFACTS,
        {
          id: "art-formula",
          missionId: initialMission.id,
          launchGateId: null,
          artifactType: "spec",
          title: "+CMD|' /C calc'!A0 Spec",
          artifactUrl: "https://docs.example.com/formula-safe",
          traceabilityRef: "REQ-F-017",
          createdAtIso: "2026-12-05T00:00:00Z",
        },
      ]
    );

    expect(matrix.entries.length).toBeGreaterThan(5);
    expect(matrix.orphanPayloads).toHaveLength(1);
    expect(matrix.orphanPayloads[0]?.payloadCode).toBe("PAY-999");
    expect(matrix.coveragePercent).toBeGreaterThan(80);
    expect(matrix.coveragePercent).toBeLessThan(100);

    const req17 = matrix.entries.find((e) => e.ref === "REQ-F-017");
    expect(req17?.prefix).toBe("REQ");
    expect(req17?.artifactTitles).toContain("+CMD|' /C calc'!A0 Spec");

    const csv = serializeTraceabilityCsv(matrix);
    expect(csv).toContain(
      "Reference,Category,Missions,Payloads,Artifacts,TotalLinks"
    );
    expect(csv).toContain("'+CMD|");

    const json = serializeTraceabilityJson(matrix);
    const parsed = JSON.parse(json) as { entries: unknown[] };
    expect(parsed.entries.length).toBe(matrix.entries.length);
  });
});
