import type {
  Mission,
  MissionArtifact,
  OrphanPayloadSummary,
  SpaceportTraceabilityMatrix,
  TraceabilityEntry,
  TraceabilityPrefix,
} from "./types";

function extractPrefix(ref: string): TraceabilityPrefix {
  const upper = ref.trim().toUpperCase();
  if (upper.startsWith("ADR-")) return "ADR";
  if (upper.startsWith("BC-")) return "BC";
  if (upper.startsWith("TST-")) return "TST";
  return "REQ";
}

function escapeCsvCell(raw: string): string {
  // Neutralize CSV/spreadsheet formula injection (OWASP CSV Injection mitigation)
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

/**
 * Builds a Spaceport-wide live traceability matrix correlating REQ-*, ADR-*, BC-*,
 * and TST-* references across Missions, Payloads, and Evidence Artifacts (REQ-F-017).
 */
export function buildSpaceportTraceabilityMatrix(
  missions: readonly Mission[],
  artifacts: readonly MissionArtifact[]
): SpaceportTraceabilityMatrix {
  const byRef = new Map<
    string,
    {
      missionCodes: Set<string>;
      payloadCodes: Set<string>;
      artifactTitles: Set<string>;
    }
  >();

  const missionCodeById = new Map(missions.map((m) => [m.id, m.missionCode]));
  const orphanPayloads: OrphanPayloadSummary[] = [];
  let totalPayloads = 0;
  let tracedPayloads = 0;

  for (const mission of missions) {
    for (const payload of mission.payloads) {
      totalPayloads += 1;
      if (payload.traceabilityRefs.length === 0) {
        orphanPayloads.push({
          missionCode: mission.missionCode,
          payloadCode: payload.code,
          title: payload.customTitle ?? payload.titleKey,
        });
        continue;
      }

      tracedPayloads += 1;
      for (const rawRef of payload.traceabilityRefs) {
        const ref = rawRef.trim().toUpperCase();
        if (!ref) continue;
        const bucket = byRef.get(ref) ?? {
          missionCodes: new Set<string>(),
          payloadCodes: new Set<string>(),
          artifactTitles: new Set<string>(),
        };
        bucket.missionCodes.add(mission.missionCode);
        bucket.payloadCodes.add(payload.code);
        byRef.set(ref, bucket);
      }
    }
  }

  for (const artifact of artifacts) {
    const ref = artifact.traceabilityRef.trim().toUpperCase();
    if (!ref) continue;
    const bucket = byRef.get(ref) ?? {
      missionCodes: new Set<string>(),
      payloadCodes: new Set<string>(),
      artifactTitles: new Set<string>(),
    };
    const mCode = missionCodeById.get(artifact.missionId);
    if (mCode) bucket.missionCodes.add(mCode);
    bucket.artifactTitles.add(artifact.title);
    byRef.set(ref, bucket);
  }

  const entries: TraceabilityEntry[] = Array.from(byRef.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([ref, bucket]) => ({
      ref,
      prefix: extractPrefix(ref),
      missionCodes: Array.from(bucket.missionCodes).sort(),
      payloadCodes: Array.from(bucket.payloadCodes).sort(),
      artifactTitles: Array.from(bucket.artifactTitles).sort(),
      totalLinks: bucket.payloadCodes.size + bucket.artifactTitles.size,
    }));

  const coveragePercent =
    totalPayloads > 0 ? Math.round((tracedPayloads / totalPayloads) * 100) : 100;

  return {
    entries,
    orphanPayloads,
    totalPayloads,
    tracedPayloads,
    coveragePercent,
  };
}

/**
 * Serializes a SpaceportTraceabilityMatrix into formula-safe CSV text.
 */
export function serializeTraceabilityCsv(
  matrix: SpaceportTraceabilityMatrix
): string {
  const header = [
    "Reference",
    "Category",
    "Missions",
    "Payloads",
    "Artifacts",
    "TotalLinks",
  ].join(",");

  const rows = matrix.entries.map((entry) =>
    [
      escapeCsvCell(entry.ref),
      escapeCsvCell(entry.prefix),
      escapeCsvCell(entry.missionCodes.join("; ")),
      escapeCsvCell(entry.payloadCodes.join("; ")),
      escapeCsvCell(entry.artifactTitles.join("; ")),
      String(entry.totalLinks),
    ].join(",")
  );

  return [header, ...rows].join("\n");
}

/**
 * Serializes a SpaceportTraceabilityMatrix into formatted JSON text.
 */
export function serializeTraceabilityJson(
  matrix: SpaceportTraceabilityMatrix
): string {
  return JSON.stringify(matrix, null, 2);
}
