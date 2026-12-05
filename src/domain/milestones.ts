import { calculateCrewCapacity } from "./crew";
import { calculateMissionTelemetry } from "./telemetry";
import type {
  CreateMissionArtifactInput,
  CrewMember,
  Mission,
  MissionArtifact,
  MissionMilestone,
} from "./types";

export const DEFAULT_PROTOTYPE_ARTIFACTS: readonly MissionArtifact[] = [
  {
    id: "art-srs-v1",
    missionId: "mission-gsl-01",
    launchGateId: "gate-docs-sync",
    artifactType: "spec",
    title: "SRS v1.0 Baseline Specification",
    artifactUrl: "https://docs.gestro.example.com/srs-v1",
    traceabilityRef: "REQ-F-001",
    createdAtIso: "2026-12-04T10:00:00.000Z",
  },
  {
    id: "art-asvs-audit",
    missionId: "mission-gsl-01",
    launchGateId: "gate-sec-rls",
    artifactType: "qa_report",
    title: "OWASP ASVS v5.0.0 Security Audit Report",
    artifactUrl: "https://docs.gestro.example.com/asvs-audit",
    traceabilityRef: "TST-SEC-001",
    createdAtIso: "2026-12-04T11:30:00.000Z",
  },
];

/**
 * Pure helper to attach a validated artifact record to a Spaceport collection.
 */
export function addMissionArtifact(
  artifacts: readonly MissionArtifact[],
  missionId: string,
  input: CreateMissionArtifactInput,
  options: { id: string; createdAtIso: string }
): { artifacts: readonly MissionArtifact[]; created: MissionArtifact } {
  const created: MissionArtifact = {
    id: options.id,
    missionId,
    launchGateId: input.launchGateId,
    artifactType: input.artifactType,
    title: input.title.trim(),
    artifactUrl: input.artifactUrl.trim(),
    traceabilityRef: input.traceabilityRef.trim().toUpperCase(),
    createdAtIso: options.createdAtIso,
  };

  return {
    artifacts: [created, ...artifacts],
    created,
  };
}

/**
 * Pure helper to remove an attached artifact record by ID.
 */
export function removeMissionArtifact(
  artifacts: readonly MissionArtifact[],
  artifactId: string
): readonly MissionArtifact[] {
  return artifacts.filter((artifact) => artifact.id !== artifactId);
}

/**
 * Computes factual, non-manipulative Verified Engineering Milestones strictly tied to
 * live mission telemetry, mandatory gates, crew balance, and evidence artifacts (REQ-F-024).
 */
export function evaluateMissionMilestones(
  mission: Mission,
  crew: readonly CrewMember[],
  missionArtifacts: readonly MissionArtifact[]
): readonly MissionMilestone[] {
  const telemetry = calculateMissionTelemetry(mission);
  const crewUtilization = calculateCrewCapacity([mission], crew);
  const overAllocatedCount = crewUtilization.filter(
    (entry) => entry.isOverAllocated
  ).length;

  return [
    {
      id: `${mission.id}-zero-blockers`,
      code: "zero_blockers",
      achieved: telemetry.blockerCount === 0 && mission.payloads.length > 0,
      metricText: `${telemetry.blockerCount}`,
    },
    {
      id: `${mission.id}-gates-certified`,
      code: "gates_certified",
      achieved:
        telemetry.mandatoryGatesTotal > 0 &&
        telemetry.mandatoryGatesGo === telemetry.mandatoryGatesTotal,
      metricText: `${telemetry.mandatoryGatesGo}/${telemetry.mandatoryGatesTotal}`,
    },
    {
      id: `${mission.id}-crew-balanced`,
      code: "crew_balanced",
      achieved: crew.length > 0 && overAllocatedCount === 0,
      metricText: `${overAllocatedCount}`,
    },
    {
      id: `${mission.id}-evidence-vault`,
      code: "evidence_vault",
      achieved: missionArtifacts.length >= 2,
      metricText: `${missionArtifacts.length}/2`,
    },
    {
      id: `${mission.id}-orbital-liftoff`,
      code: "orbital_liftoff",
      achieved:
        telemetry.readinessPercent === 100 && telemetry.gateStatus === "go",
      metricText: `${telemetry.readinessPercent}%`,
    },
  ];
}
