import { describe, expect, it } from "vitest";
import { DEFAULT_SPACEPORT_CREW } from "../crew";
import { createSampleMission } from "../fixtures";
import {
  overrideLaunchGateStatus,
  toggleLaunchGateStatus,
} from "../methodology";
import {
  addMissionArtifact,
  DEFAULT_PROTOTYPE_ARTIFACTS,
  evaluateMissionMilestones,
  removeMissionArtifact,
} from "../milestones";
import { togglePayloadBlocked } from "../operations";

describe("Verified Milestones, Artifacts & Gate Overrides (TST-DOM-007)", () => {
  it("evaluates factual milestones strictly from telemetry, gates, crew, and artifacts", () => {
    const mission = createSampleMission();
    const initialMilestones = evaluateMissionMilestones(
      mission,
      DEFAULT_SPACEPORT_CREW,
      DEFAULT_PROTOTYPE_ARTIFACTS
    );

    const blockerMilestone = initialMilestones.find(
      (m) => m.code === "zero_blockers"
    );
    const gatesMilestone = initialMilestones.find(
      (m) => m.code === "gates_certified"
    );
    const evidenceMilestone = initialMilestones.find(
      (m) => m.code === "evidence_vault"
    );

    // GSL-01 has PAY-108 blocked -> zero_blockers is false; 2 artifacts -> evidence_vault is true
    expect(blockerMilestone?.achieved).toBe(false);
    expect(gatesMilestone?.achieved).toBe(false);
    expect(evidenceMilestone?.achieved).toBe(true);
    expect(evidenceMilestone?.metricText).toBe("2/2");

    // Unblock PAY-108 -> zero_blockers flips to true
    const blockedPayload = mission.payloads.find((p) => p.isBlocked)!;
    const unblockedMission = togglePayloadBlocked(mission, blockedPayload.id);
    const afterUnblock = evaluateMissionMilestones(
      unblockedMission,
      DEFAULT_SPACEPORT_CREW,
      removeMissionArtifact(DEFAULT_PROTOTYPE_ARTIFACTS, "art-asvs-audit")
    );
    expect(
      afterUnblock.find((m) => m.code === "zero_blockers")?.achieved
    ).toBe(true);
    expect(
      afterUnblock.find((m) => m.code === "evidence_vault")?.achieved
    ).toBe(false);
  });

  it("supports authorized Launch Gate override with justification and pure artifact CRUD", () => {
    const mission = createSampleMission();
    const holdGate = mission.launchGates.find((g) => g.status === "hold")!;

    // Ignores short reasons (< 10 chars)
    const ignored = overrideLaunchGateStatus(
      mission,
      holdGate.id,
      "too short",
      "2026-12-05T12:00:00.000Z"
    );
    expect(
      ignored.launchGates.find((g) => g.id === holdGate.id)?.status
    ).toBe("hold");

    const overridden = overrideLaunchGateStatus(
      mission,
      holdGate.id,
      "Compensating CSP edge headers active and reviewed by SecOps-01.",
      "2026-12-05T12:00:00.000Z"
    );
    const overriddenGate = overridden.launchGates.find(
      (g) => g.id === holdGate.id
    )!;
    expect(overriddenGate.status).toBe("go");
    expect(overriddenGate.overrideReason).toContain("SecOps-01");

    // Standard cycling clears override metadata
    const cycled = toggleLaunchGateStatus(overridden, holdGate.id);
    expect(
      cycled.launchGates.find((g) => g.id === holdGate.id)?.overrideReason
    ).toBeNull();

    const { artifacts, created } = addMissionArtifact(
      DEFAULT_PROTOTYPE_ARTIFACTS,
      mission.id,
      {
        title: "SAD Architecture v1.1",
        artifactType: "diagram",
        artifactUrl: "https://docs.example.com/sad-v11",
        launchGateId: holdGate.id,
        traceabilityRef: "adr-0004",
      },
      { id: "art-3", createdAtIso: "2026-12-05T12:00:00.000Z" }
    );
    expect(artifacts).toHaveLength(3);
    expect(created.traceabilityRef).toBe("ADR-0004");
    expect(removeMissionArtifact(artifacts, "art-3")).toHaveLength(2);
  });
});
