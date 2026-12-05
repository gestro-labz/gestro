import "server-only";
import { connection } from "next/server";
import { DEFAULT_SPACEPORT_CREW } from "@/domain/crew";
import {
  createSampleMission,
  createSpaceportMissions,
} from "@/domain/fixtures";
import { DEFAULT_PROTOTYPE_ARTIFACTS } from "@/domain/milestones";
import type {
  AuditEvent,
  CrewMember,
  GateWebhook,
  GateWebhookDelivery,
  Mission,
  MissionArtifact,
} from "@/domain/types";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";
import {
  mapArtifactRows,
  mapAuditRows,
  mapCrewRows,
  mapMissionRows,
  mapWebhookDeliveryRows,
  mapWebhookRows,
} from "./supabase-mapper";

export interface SpaceportSnapshot {
  source: "supabase" | "local-prototype";
  userEmail: string | null;
  spaceportId: string | null;
  missions: readonly Mission[];
  crew: readonly CrewMember[];
  auditEvents: readonly AuditEvent[];
  webhooks: readonly GateWebhook[];
  webhookDeliveries: readonly GateWebhookDelivery[];
  artifacts: readonly MissionArtifact[];
}

function createPrototypeSnapshot(): SpaceportSnapshot {
  return {
    source: "local-prototype",
    userEmail: null,
    spaceportId: null,
    missions: createSpaceportMissions(),
    crew: DEFAULT_SPACEPORT_CREW,
    auditEvents: [],
    webhooks: [],
    webhookDeliveries: [],
    artifacts: DEFAULT_PROTOTYPE_ARTIFACTS,
  };
}

/**
 * Server-only Data Access Layer snapshot loader.
 * Verifies the authenticated user via supabase.auth.getUser() and loads
 * RLS-scoped PostgreSQL data when signed in; falls back to deterministic
 * domain fixtures when unauthenticated or when Supabase env vars are absent.
 */
export async function getSpaceportSnapshot(): Promise<SpaceportSnapshot> {
  await connection();
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return createPrototypeSnapshot();
  }

  try {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return createPrototypeSnapshot();
    }

    const [
      { data: missionsData, error: missionsError },
      { data: stagesData },
      { data: payloadsData },
      { data: gatesData },
      { data: membersData },
      { data: auditData },
      { data: webhooksData },
      { data: webhookDeliveriesData },
      { data: artifactsData },
    ] = await Promise.all([
      supabase
        .from("missions")
        .select("*")
        .order("mission_code", { ascending: true }),
      supabase
        .from("flight_stages")
        .select("*")
        .order("position", { ascending: true }),
      supabase
        .from("payload_items")
        .select("*")
        .order("payload_code", { ascending: true }),
      supabase
        .from("launch_gates")
        .select("*")
        .order("created_at", { ascending: true }),
      supabase
        .from("spaceport_members")
        .select("*")
        .order("created_at", { ascending: true }),
      supabase
        .from("audit_events")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(30),
      supabase
        .from("gate_webhooks")
        .select(
          "id, spaceport_id, label, target_url, subscribed_statuses, is_active, created_by, created_at, signing_secret"
        )
        .order("created_at", { ascending: false }),
      supabase
        .from("gate_webhook_deliveries")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(20),
      supabase
        .from("mission_artifacts")
        .select("*")
        .order("created_at", { ascending: false }),
    ]);

    if (missionsError || !missionsData || missionsData.length === 0) {
      return createPrototypeSnapshot();
    }

    const mappedMissions = mapMissionRows({
      missions: missionsData,
      stages: stagesData ?? [],
      payloads: payloadsData ?? [],
      gates: gatesData ?? [],
    });

    const mappedCrew =
      membersData && membersData.length > 0
        ? mapCrewRows(membersData)
        : DEFAULT_SPACEPORT_CREW;

    const mappedAudit = auditData ? mapAuditRows(auditData) : [];
    const mappedWebhooks = webhooksData ? mapWebhookRows(webhooksData) : [];
    const webhookLabelsById = new Map(
      mappedWebhooks.map((hook) => [hook.id, hook.label])
    );
    const mappedWebhookDeliveries = webhookDeliveriesData
      ? mapWebhookDeliveryRows(webhookDeliveriesData, webhookLabelsById)
      : [];
    const mappedArtifacts = artifactsData ? mapArtifactRows(artifactsData) : [];

    return {
      source: "supabase",
      userEmail: user.email ?? null,
      spaceportId: missionsData[0]?.spaceport_id ?? null,
      missions: mappedMissions,
      crew: mappedCrew,
      auditEvents: mappedAudit,
      webhooks: mappedWebhooks,
      webhookDeliveries: mappedWebhookDeliveries,
      artifacts: mappedArtifacts,
    };
  } catch {
    return createPrototypeSnapshot();
  }
}

export async function getSpaceportMissions(): Promise<readonly Mission[]> {
  const snapshot = await getSpaceportSnapshot();
  return snapshot.missions;
}

export async function getActiveMission(): Promise<Mission> {
  return createSampleMission();
}
