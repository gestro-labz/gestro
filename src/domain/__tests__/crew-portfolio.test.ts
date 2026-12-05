import { describe, expect, it } from "vitest";
import {
  addCrewMember,
  calculateCrewCapacity,
  calculatePortfolioTelemetry,
  DEFAULT_SPACEPORT_CREW,
  removeCrewMember,
  updateCrewMember,
} from "../crew";
import { createSpaceportMissions } from "../fixtures";
import { createMission, createPayloadItem } from "../operations";

describe("Crew Capacity & Portfolio Domain (TST-DOM-004)", () => {
  it("calculates CrewUtilization accurately and flags over-allocation above 100%", () => {
    const missions = createSpaceportMissions();
    const utilization = calculateCrewCapacity(missions, DEFAULT_SPACEPORT_CREW);

    // UI-Eng-03 has PAY-105 (8) + PAY-106 (3) + PAY-203 (5) = 16 pts vs max 13 -> 123% (scrub)
    const uiEng = utilization.find(
      (entry) => entry.member.callsign === "UI-Eng-03"
    )!;
    expect(uiEng.activePoints).toBe(16);
    expect(uiEng.utilizationPercent).toBe(123);
    expect(uiEng.isOverAllocated).toBe(true);
    expect(uiEng.telemetryState).toBe("scrub");

    // Architect-01 only has Orbit payloads (PAY-101, PAY-202) -> 0 active pts (go)
    const architect = utilization.find(
      (entry) => entry.member.callsign === "Architect-01"
    )!;
    expect(architect.activePoints).toBe(0);
    expect(architect.isOverAllocated).toBe(false);
    expect(architect.telemetryState).toBe("go");
  });

  it("generates sequential mission codes (GSL-04) and computes portfolio telemetry", () => {
    const baseMissions = createSpaceportMissions();
    const created = createMission(baseMissions, {
      title: "Orbital AI Telemetry Co-Pilot",
      subtitle: "Automated risk prediction over flight stages.",
      primaryLens: "hybrid",
      enforceWipLimits: true,
      requireSequentialGates: true,
      sprintCadenceDays: 14,
    });

    expect(created.missionCode).toBe("GSL-04");
    expect(created.stages).toHaveLength(4);
    expect(created.launchGates).toHaveLength(4);

    const { mission: withPayload } = createPayloadItem(created, {
      title: "Model Risk Heuristic",
      summary: "Deterministic bottleneck detector",
      payloadType: "feature",
      priority: "high",
      estimatePoints: 5,
      stageId: created.stages[0].id,
      assigneeCallsign: "Architect-01",
      traceabilityRefs: ["REQ-F-025"],
    });

    const portfolio = calculatePortfolioTelemetry(
      [...baseMissions, withPayload],
      DEFAULT_SPACEPORT_CREW
    );
    expect(portfolio.totalMissions).toBe(4);
    expect(portfolio.nominalGoMissions).toBe(1); // GSL-02 is Go
    expect(portfolio.overAllocatedCrewCount).toBeGreaterThanOrEqual(2);
    expect(portfolio.totalPayloads).toBe(17);
  });

  it("supports pure Crew Roster CRUD while guarding duplicate callsigns, linked accounts, and last member", () => {
    const added = addCrewMember(DEFAULT_SPACEPORT_CREW, {
      callsign: "Telemetry-04",
      role: "crew",
      maxCapacityPoints: 12,
    });
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    expect(added.crew).toHaveLength(DEFAULT_SPACEPORT_CREW.length + 1);

    const duplicate = addCrewMember(added.crew, {
      callsign: "telemetry-04",
      role: "crew",
      maxCapacityPoints: 10,
    });
    expect(duplicate).toEqual({ ok: false, error: "duplicate_callsign" });

    const updated = updateCrewMember(added.crew, added.member!.id, {
      callsign: "Telemetry-04-Lead",
      role: "architect",
      maxCapacityPoints: 15,
    });
    expect(updated.ok).toBe(true);
    if (!updated.ok) return;
    expect(updated.member?.maxCapacityPoints).toBe(15);

    const removed = removeCrewMember(updated.crew, added.member!.id);
    expect(removed.ok).toBe(true);

    const linkedGuard = removeCrewMember(
      [{ ...DEFAULT_SPACEPORT_CREW[0], isLinkedAccount: true }, DEFAULT_SPACEPORT_CREW[1]],
      DEFAULT_SPACEPORT_CREW[0].id
    );
    expect(linkedGuard).toEqual({ ok: false, error: "cannot_remove_linked" });

    const lastGuard = removeCrewMember([DEFAULT_SPACEPORT_CREW[0]], DEFAULT_SPACEPORT_CREW[0].id);
    expect(lastGuard).toEqual({ ok: false, error: "cannot_remove_last" });
  });
});
