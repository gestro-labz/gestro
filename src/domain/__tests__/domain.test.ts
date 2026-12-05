import { describe, expect, it } from "vitest";
import { createSampleMission } from "../fixtures";
import {
  movePayloadToStage,
  projectMissionByLens,
  toggleLaunchGateStatus,
} from "../methodology";
import {
  createAuditEvent,
  createPayloadItem,
  deletePayloadItem,
  filterPayloads,
  togglePayloadBlocked,
  updateMethodologyProfile,
} from "../operations";
import {
  calculateMissionTelemetry,
  evaluateLaunchGates,
  evaluateStageWip,
} from "../telemetry";
import type { MethodologyLens } from "../types";

describe("Gestrô Domain Engine (TST-DOM-001..003)", () => {
  it("TST-DOM-001: evaluates WIP limits deterministically across stages", () => {
    const mission = createSampleMission();
    const ignitionStage = mission.stages.find(
      (s) => s.stageKey === "ignition"
    )!;
    const ascentStage = mission.stages.find((s) => s.stageKey === "ascent")!;

    const ignitionWip = evaluateStageWip(ignitionStage, mission.payloads, true);
    expect(ignitionWip.activeCount).toBe(3);
    expect(ignitionWip.isAtOrOverLimit).toBe(true);
    expect(ignitionWip.telemetryState).toBe("hold");

    const ascentWip = evaluateStageWip(ascentStage, mission.payloads, true);
    expect(ascentWip.activeCount).toBe(2);
    expect(ascentWip.telemetryState).toBe("hold");

    const overloaded = movePayloadToStage(mission, "pl-08", "stage-ignition");
    const overloadedWip = evaluateStageWip(
      ignitionStage,
      overloaded.payloads,
      true
    );
    expect(overloadedWip.activeCount).toBe(4);
    expect(overloadedWip.telemetryState).toBe("scrub");
  });

  it("TST-DOM-002: projects identical mission payloads across all 4 methodology lenses", () => {
    const mission = createSampleMission();
    const lenses: MethodologyLens[] = [
      "kanban",
      "scrum",
      "waterfall",
      "hybrid",
    ];

    for (const lens of lenses) {
      const projection = projectMissionByLens(mission, lens);
      expect(projection.lens).toBe(lens);
      expect(projection.stages).toHaveLength(4);

      const projectedPayloadCount = projection.stages.reduce(
        (sum, entry) => sum + entry.payloads.length,
        0
      );
      expect(projectedPayloadCount).toBe(mission.payloads.length);
      expect(projection.scrumSummary.committedPoints).toBe(39);
      expect(projection.scrumSummary.completedPoints).toBe(13);
    }

    const waterfall = projectMissionByLens(mission, "waterfall");
    expect(waterfall.waterfallSummary.totalPhases).toBe(4);
    expect(waterfall.waterfallSummary.blockedPhases).toBeGreaterThan(0);
  });

  it("TST-DOM-003: evaluates LaunchGates and computes deterministic readiness telemetry", () => {
    const mission = createSampleMission();
    const initial = calculateMissionTelemetry(mission);

    expect(initial.gateStatus).toBe("hold");
    expect(initial.mandatoryGatesGo).toBe(3);
    expect(initial.mandatoryGatesTotal).toBe(5);
    expect(initial.readinessPercent).toBeGreaterThan(0);
    expect(initial.readinessPercent).toBeLessThan(100);

    let updated = toggleLaunchGateStatus(mission, "gate-qa-02");
    updated = toggleLaunchGateStatus(updated, "gate-sec-01");
    expect(evaluateLaunchGates(updated.launchGates)).toBe("go");

    const afterGo = calculateMissionTelemetry(updated);
    expect(afterGo.gateStatus).toBe("go");
    expect(afterGo.readinessPercent).toBeGreaterThan(initial.readinessPercent);

    const scrubbed = toggleLaunchGateStatus(updated, "gate-dev-01");
    expect(evaluateLaunchGates(scrubbed.launchGates)).toBe("scrub");
  });

  it("TST-DOM-001: handles payload transitions immutably without mutating original mission", () => {
    const original = createSampleMission();
    const moved = movePayloadToStage(original, "pl-05", "stage-orbit");

    expect(
      original.payloads.find((p) => p.id === "pl-05")?.stageId
    ).toBe("stage-ignition");
    expect(
      moved.payloads.find((p) => p.id === "pl-05")?.stageId
    ).toBe("stage-orbit");

    const beforeScore = calculateMissionTelemetry(original).readinessPercent;
    const afterScore = calculateMissionTelemetry(moved).readinessPercent;
    expect(afterScore).toBeGreaterThan(beforeScore);
  });

  it("TST-DOM-001: creates, blocks, deletes payloads, updates policy, filters, and builds audit events", () => {
    const mission = createSampleMission();
    const { mission: withNew, created } = createPayloadItem(mission, {
      title: "Configure Realtime Telemetry Channel",
      summary: "Stream live mission updates over Supabase Realtime.",
      payloadType: "feature",
      priority: "high",
      estimatePoints: 5,
      stageId: "stage-preflight",
      assigneeCallsign: "Platform-01",
      traceabilityRefs: ["REQ-F-023", "ADR-0004"],
    });

    expect(created.code).toBe("PAY-109");
    expect(withNew.payloads).toHaveLength(9);

    const blocked = togglePayloadBlocked(withNew, created.id);
    expect(blocked.payloads.find((p) => p.id === created.id)?.isBlocked).toBe(
      true
    );

    const filteredBlocked = filterPayloads(
      blocked.payloads,
      {
        query: "PAY-109",
        payloadType: "feature",
        priority: "high",
        onlyBlocked: true,
      },
      (item) => ({
        title: item.customTitle ?? item.titleKey,
        summary: item.customSummary ?? item.summaryKey,
      })
    );
    expect(filteredBlocked).toHaveLength(1);
    expect(filteredBlocked[0].id).toBe(created.id);

    const noWipPolicy = updateMethodologyProfile(blocked, {
      enforceWipLimits: false,
      requireSequentialGates: false,
    });
    const noWipProjection = projectMissionByLens(noWipPolicy, "hybrid");
    expect(noWipProjection.telemetry.wipWarnings).toBe(0);
    expect(noWipProjection.waterfallSummary.blockedPhases).toBe(0);

    const afterDelete = deletePayloadItem(noWipPolicy, created.id);
    expect(afterDelete.payloads).toHaveLength(8);

    const event = createAuditEvent({
      id: "evt-1",
      timestampIso: "2026-12-04T12:00:00Z",
      actorCallsign: "FlightDir-01",
      action: "payload_created",
      entityCode: created.code,
      detail: created.customTitle ?? "",
    });
    expect(event.entityCode).toBe("PAY-109");
  });
});
