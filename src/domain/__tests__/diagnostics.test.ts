import { describe, expect, it } from "vitest";
import { DEFAULT_SPACEPORT_CREW } from "../crew";
import { diagnoseMissionRisks } from "../diagnostics";
import { createSampleMission } from "../fixtures";
import { movePayloadToStage, toggleLaunchGateStatus } from "../methodology";
import {
  createLaunchGate,
  createPayloadItem,
  togglePayloadBlocked,
  updatePayloadItem,
} from "../operations";

describe("Intelligent Diagnostics, Payload Edit & LaunchGate Creation (TST-DOM-005)", () => {
  it("detects wip_exceeded, blocked_payloads, and mandatory_gates_pending on baseline GSL-01", () => {
    const mission = createSampleMission();
    const diagnostics = diagnoseMissionRisks(mission, DEFAULT_SPACEPORT_CREW);

    const codes = diagnostics.map((d) => d.code);
    expect(codes).toContain("wip_exceeded");
    expect(codes).toContain("blocked_payloads");
    expect(codes).toContain("mandatory_gates_pending");
    expect(codes).not.toContain("mission_nominal");
  });

  it("detects crew_overallocated when a single member exceeds 100% active load", () => {
    const base = createSampleMission();
    const { mission } = createPayloadItem(base, {
      title: "Heavy Platform Migration",
      summary: "Exceed UI-Eng-03 capacity limit.",
      payloadType: "feature",
      priority: "critical",
      estimatePoints: 8,
      stageId: "stage-preflight",
      assigneeCallsign: "UI-Eng-03",
      traceabilityRefs: ["REQ-F-020"],
    });

    const diagnostics = diagnoseMissionRisks(mission, DEFAULT_SPACEPORT_CREW);
    const crewDiag = diagnostics.find((d) => d.code === "crew_overallocated");
    expect(crewDiag).toBeDefined();
    expect(crewDiag?.severity).toBe("critical");
    expect(crewDiag?.subjectCodes).toContain("UI-Eng-03");
  });

  it("emits mission_nominal when all risks, blockers, and mandatory gates are cleared", () => {
    let mission = createSampleMission();

    // Unblock PAY-108 and move active payloads into orbit
    mission = togglePayloadBlocked(mission, "pl-08");
    for (const payload of mission.payloads) {
      mission = movePayloadToStage(mission, payload.id, "stage-orbit");
    }

    // Clear the two hold mandatory gates
    mission = toggleLaunchGateStatus(mission, "gate-qa-02");
    mission = toggleLaunchGateStatus(mission, "gate-sec-01");

    const diagnostics = diagnoseMissionRisks(mission, DEFAULT_SPACEPORT_CREW);
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0].code).toBe("mission_nominal");
    expect(diagnostics[0].severity).toBe("nominal");
  });

  it("updates PayloadItem fields and creates custom LaunchGates immutably", () => {
    const mission = createSampleMission();
    const updated = updatePayloadItem(mission, "pl-05", {
      title: "Refined Projection Engine",
      summary: "Updated acceptance scope",
      priority: "high",
      estimatePoints: 5,
      assigneeCallsign: "Architect-01",
    });

    const edited = updated.payloads.find((p) => p.id === "pl-05")!;
    expect(edited.customTitle).toBe("Refined Projection Engine");
    expect(edited.estimatePoints).toBe(5);
    expect(edited.assigneeCallsign).toBe("Architect-01");

    const { mission: withGate, created } = createLaunchGate(updated, {
      category: "security",
      title: "Verify CSP Nonce Policy",
      stageId: "stage-ascent",
      isMandatory: true,
    });

    expect(created.status).toBe("hold");
    expect(withGate.launchGates).toHaveLength(7);
  });
});
