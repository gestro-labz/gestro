import { describe, expect, it } from "vitest";
import {
  CreateCrewMemberInputSchema,
  CreateGateWebhookInputSchema,
  CreateMissionArtifactInputSchema,
  CreateMissionInputSchema,
  CreatePayloadInputSchema,
  MethodologyProfilePatchSchema,
  MissionStatusSchema,
  OverrideLaunchGateInputSchema,
  parseTraceabilityRefs,
  UpdateCrewMemberInputSchema,
  UpdateFlightStageInputSchema,
  UpdateMissionBudgetInputSchema,
} from "../validation/mission-schemas";

describe("Application Validation Schemas (TST-APP-001)", () => {
  it("validates a complete CreatePayloadInput cleanly", () => {
    const refs = parseTraceabilityRefs("req-f-010, adr-0003 , ");
    expect(refs).toEqual(["REQ-F-010", "ADR-0003"]);

    const result = CreatePayloadInputSchema.safeParse({
      title: "Implement Launch Gate Audit Feed",
      summary: "Expose append-only gate transitions inside Mission Control.",
      payloadType: "feature",
      priority: "high",
      estimatePoints: 5,
      stageId: "stage-preflight",
      assigneeCallsign: "Crew-02",
      traceabilityRefs: refs,
    });

    expect(result.success).toBe(true);
  });

  it("rejects invalid title length, negative points, and malformed traceability refs", () => {
    const result = CreatePayloadInputSchema.safeParse({
      title: "Hi",
      summary: "Too short title",
      payloadType: "task",
      priority: "medium",
      estimatePoints: -2,
      stageId: "stage-preflight",
      assigneeCallsign: "X",
      traceabilityRefs: ["INVALID-REF"],
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      const codes = result.error.issues.map((issue) => issue.message);
      expect(codes).toContain("titleLength");
      expect(codes).toContain("estimateRange");
      expect(codes).toContain("assigneeRequired");
      expect(codes).toContain("traceabilityFormat");
    }
  });

  it("validates MethodologyProfile patches", () => {
    expect(
      MethodologyProfilePatchSchema.safeParse({
        enforceWipLimits: false,
        requireSequentialGates: true,
        primaryLens: "scrum",
      }).success
    ).toBe(true);

    expect(
      MethodologyProfilePatchSchema.safeParse({
        primaryLens: "invalid-lens",
      }).success
    ).toBe(false);
  });

  it("validates CreateMissionInputSchema boundaries", () => {
    expect(
      CreateMissionInputSchema.safeParse({
        title: "Orbital Telemetry v0.2",
        subtitle: "Multi-spaceport synchronization",
        primaryLens: "scrum",
        enforceWipLimits: true,
        requireSequentialGates: false,
        sprintCadenceDays: 14,
      }).success
    ).toBe(true);

    const invalid = CreateMissionInputSchema.safeParse({
      title: "AB",
      subtitle: "Valid",
      primaryLens: "kanban",
      enforceWipLimits: true,
      requireSequentialGates: true,
      sprintCadenceDays: 45,
    });
    expect(invalid.success).toBe(false);
  });

  it("validates Crew CRUD and Gate Webhook SSRF schemas", () => {
    expect(
      CreateCrewMemberInputSchema.safeParse({
        callsign: "Telemetry-04",
        role: "architect",
        maxCapacityPoints: 15,
      }).success
    ).toBe(true);

    expect(
      UpdateCrewMemberInputSchema.safeParse({
        callsign: "X",
        role: "crew",
        maxCapacityPoints: 80,
      }).success
    ).toBe(false);

    expect(
      CreateGateWebhookInputSchema.safeParse({
        label: "Ops Hook",
        targetUrl: "https://hooks.example.com/gestro",
        subscribedStatuses: ["go", "scrub"],
      }).success
    ).toBe(true);

    const ssrfBlocked = CreateGateWebhookInputSchema.safeParse({
      label: "Local Probe",
      targetUrl: "https://127.0.0.1/admin",
      subscribedStatuses: ["go"],
    });
    expect(ssrfBlocked.success).toBe(false);
    if (!ssrfBlocked.success) {
      expect(ssrfBlocked.error.issues[0]?.message).toBe("privateNetworkBlocked");
    }
  });

  it("validates Gate Override reason and Mission Artifact SSRF + traceability schemas", () => {
    expect(
      OverrideLaunchGateInputSchema.safeParse({
        reason: "Compensating security control approved by FlightDir-01.",
      }).success
    ).toBe(true);

    const shortOverride = OverrideLaunchGateInputSchema.safeParse({
      reason: "urgent",
    });
    expect(shortOverride.success).toBe(false);
    if (!shortOverride.success) {
      expect(shortOverride.error.issues[0]?.message).toBe(
        "overrideReasonLength"
      );
    }

    expect(
      CreateMissionArtifactInputSchema.safeParse({
        title: "SAD Component Blueprint",
        artifactType: "diagram",
        artifactUrl: "https://docs.example.com/sad",
        launchGateId: null,
        traceabilityRef: "ADR-0003",
      }).success
    ).toBe(true);

    const badArtifact = CreateMissionArtifactInputSchema.safeParse({
      title: "Private Leak",
      artifactType: "spec",
      artifactUrl: "https://10.0.0.1/secret",
      launchGateId: null,
      traceabilityRef: "BAD-REF",
    });
    expect(badArtifact.success).toBe(false);
    if (!badArtifact.success) {
      const codes = badArtifact.error.issues.map((i) => i.message);
      expect(codes).toContain("privateNetworkBlocked");
      expect(codes).toContain("traceabilityFormat");
    }
  });

  it("validates MissionStatus, UpdateMissionBudgetInput, and UpdateFlightStageInput schemas", () => {
    expect(MissionStatusSchema.safeParse("in_orbit").success).toBe(true);
    expect(MissionStatusSchema.safeParse("launched_invalid").success).toBe(
      false
    );

    expect(
      UpdateMissionBudgetInputSchema.safeParse({
        plannedCents: 12_000_000,
        spentCents: 7_500_000,
        currency: "BRL",
        plannedEffortPoints: 45,
      }).success
    ).toBe(true);

    const badBudget = UpdateMissionBudgetInputSchema.safeParse({
      plannedCents: -100,
      spentCents: 500,
      currency: "USD",
      plannedEffortPoints: 2500,
    });
    expect(badBudget.success).toBe(false);
    if (!badBudget.success) {
      const codes = badBudget.error.issues.map((i) => i.message);
      expect(codes).toContain("budgetRange");
      expect(codes).toContain("effortRange");
    }

    expect(
      UpdateFlightStageInputSchema.safeParse({
        wipLimit: null,
        stageMode: "iterative",
      }).success
    ).toBe(true);

    expect(
      UpdateFlightStageInputSchema.safeParse({
        wipLimit: 25,
        stageMode: "phase_gate",
      }).success
    ).toBe(false);
  });
});
