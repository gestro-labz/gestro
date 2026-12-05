// @vitest-environment node
import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import type { Database } from "@/infrastructure/supabase/database.types";

const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321";
const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";

const SPACEPORT_A_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
const MISSION_A_ID = "10000000-0000-4000-8000-000000000001";
const STAGE_A_ID = "10000000-0001-4000-8000-000000000001";

function createAnonClient() {
  return createClient<Database>(SUPABASE_URL, SUPABASE_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

describe("Supabase PostgreSQL Multi-Tenant RLS (TST-SEC-001)", () => {
  it("enforces strict tenant isolation, mutation blocking, and append-only audit logs", async () => {
    const clientA = createAnonClient();
    const clientB = createAnonClient();

    const signInA = await clientA.auth.signInWithPassword({
      email: "commander@gestro.local",
      password: "GestroLaunch!2026",
    });
    expect(signInA.error).toBeNull();
    expect(signInA.data.user?.email).toBe("commander@gestro.local");

    const signInB = await clientB.auth.signInWithPassword({
      email: "outsider@gestro.local",
      password: "OrionLaunch!2026",
    });
    expect(signInB.error).toBeNull();
    expect(signInB.data.user?.email).toBe("outsider@gestro.local");

    // 1. Commander A sees GSL-01..03 and ZERO Orion missions
    const { data: missionsA, error: missionsAErr } = await clientA
      .from("missions")
      .select("mission_code, spaceport_id")
      .order("mission_code");
    expect(missionsAErr).toBeNull();
    expect(missionsA?.map((m) => m.mission_code)).toEqual([
      "GSL-01",
      "GSL-02",
      "GSL-03",
    ]);

    // 2. Commander B sees ORN-01 and ZERO Gestrô Spaceport A records
    const { data: missionsB } = await clientB
      .from("missions")
      .select("mission_code");
    expect(missionsB?.map((m) => m.mission_code)).toEqual(["ORN-01"]);

    const { data: payloadsCrossCheck } = await clientB
      .from("payload_items")
      .select("payload_code")
      .eq("spaceport_id", SPACEPORT_A_ID);
    expect(payloadsCrossCheck).toEqual([]);

    // 3. Commander B cannot INSERT, UPDATE, or DELETE in Spaceport A
    const crossInsert = await clientB.from("payload_items").insert({
      spaceport_id: SPACEPORT_A_ID,
      mission_id: MISSION_A_ID,
      stage_id: STAGE_A_ID,
      payload_code: "PAY-HACK",
      title: "Unauthorized cross-tenant write",
    });
    expect(crossInsert.error).not.toBeNull();

    const crossUpdate = await clientB
      .from("missions")
      .update({ name: "Tampered Name" })
      .eq("id", MISSION_A_ID)
      .select("id");
    expect(crossUpdate.data ?? []).toEqual([]);

    const crossDelete = await clientB
      .from("missions")
      .delete()
      .eq("id", MISSION_A_ID)
      .select("id");
    expect(crossDelete.data ?? []).toEqual([]);

    // 4. Append-only audit_events enforcement for Commander A
    const auditInsert = await clientA
      .from("audit_events")
      .insert({
        spaceport_id: SPACEPORT_A_ID,
        actor_id: signInA.data.user!.id,
        entity_type: "mission",
        entity_id: MISSION_A_ID,
        action: "policy_updated",
        metadata: { entityCode: "GSL-01", detail: "RLS verification test" },
      })
      .select("id")
      .single();
    expect(auditInsert.error).toBeNull();
    const auditId = auditInsert.data!.id;

    const auditUpdate = await clientA
      .from("audit_events")
      .update({ action: "tampered" })
      .eq("id", auditId)
      .select("id");
    expect(auditUpdate.data ?? []).toEqual([]);

    const auditDelete = await clientA
      .from("audit_events")
      .delete()
      .eq("id", auditId)
      .select("id");
    expect(auditDelete.data ?? []).toEqual([]);

    // 5. Commander A can create and clean up a payload inside Spaceport A
    const payloadCreate = await clientA
      .from("payload_items")
      .insert({
        spaceport_id: SPACEPORT_A_ID,
        mission_id: MISSION_A_ID,
        stage_id: STAGE_A_ID,
        payload_code: "PAY-999",
        title: "Ephemeral RLS Verification Payload",
        created_by: signInA.data.user!.id,
      })
      .select("id")
      .single();
    expect(payloadCreate.error).toBeNull();

    const payloadCleanup = await clientA
      .from("payload_items")
      .delete()
      .eq("id", payloadCreate.data!.id)
      .select("id");
    expect(payloadCleanup.error).toBeNull();
    expect(payloadCleanup.data).toHaveLength(1);

    // 6. Unbound Crew Roster CRUD & cross-tenant isolation
    const crewCreate = await clientA
      .from("spaceport_members")
      .insert({
        spaceport_id: SPACEPORT_A_ID,
        user_id: null,
        role: "crew",
        callsign: "RLS-Crew-99",
        max_capacity_points: 12,
      })
      .select("id")
      .single();
    expect(crewCreate.error).toBeNull();

    const crossCrewRead = await clientB
      .from("spaceport_members")
      .select("callsign")
      .eq("spaceport_id", SPACEPORT_A_ID);
    expect(crossCrewRead.data ?? []).toEqual([]);

    const crewDelete = await clientA
      .from("spaceport_members")
      .delete()
      .eq("id", crewCreate.data!.id)
      .select("id");
    expect(crewDelete.error).toBeNull();
    expect(crewDelete.data).toHaveLength(1);

    // 7. Gate Webhooks & Append-Only Deliveries RLS enforcement
    const webhookCreate = await clientA
      .from("gate_webhooks")
      .insert({
        spaceport_id: SPACEPORT_A_ID,
        label: "RLS Test Webhook",
        target_url: "https://hooks.example.com/rls-test",
        subscribed_statuses: ["go", "scrub"],
        signing_secret: "test-secret",
        created_by: signInA.data.user!.id,
      })
      .select("id")
      .single();
    expect(webhookCreate.error).toBeNull();

    const crossWebhookRead = await clientB
      .from("gate_webhooks")
      .select("id")
      .eq("spaceport_id", SPACEPORT_A_ID);
    expect(crossWebhookRead.data ?? []).toEqual([]);

    const { data: gateRow } = await clientA
      .from("launch_gates")
      .select("id")
      .eq("mission_id", MISSION_A_ID)
      .limit(1)
      .single();
    expect(gateRow).not.toBeNull();

    const deliveryInsert = await clientA
      .from("gate_webhook_deliveries")
      .insert({
        spaceport_id: SPACEPORT_A_ID,
        webhook_id: webhookCreate.data!.id,
        mission_id: MISSION_A_ID,
        gate_id: gateRow!.id,
        gate_title: "RLS Verification Gate",
        previous_status: "hold",
        next_status: "go",
        delivery_status: "recorded",
        response_summary: "RLS Verified",
      })
      .select("id")
      .single();
    expect(deliveryInsert.error).toBeNull();

    // Deliveries must be append-only (no UPDATE or DELETE allowed)
    const deliveryUpdate = await clientA
      .from("gate_webhook_deliveries")
      .update({ delivery_status: "failed" })
      .eq("id", deliveryInsert.data!.id)
      .select("id");
    expect(deliveryUpdate.data ?? []).toEqual([]);

    const webhookCleanup = await clientA
      .from("gate_webhooks")
      .delete()
      .eq("id", webhookCreate.data!.id)
      .select("id");
    expect(webhookCleanup.error).toBeNull();

    // 8. Mission Artifacts Vault RLS enforcement
    const artifactCreate = await clientA
      .from("mission_artifacts")
      .insert({
        spaceport_id: SPACEPORT_A_ID,
        mission_id: MISSION_A_ID,
        artifact_type: "adr",
        title: "RLS Verification Artifact",
        artifact_url: "https://docs.example.com/rls-adr",
        traceability_ref: "ADR-0004",
        created_by: signInA.data.user!.id,
      })
      .select("id")
      .single();
    expect(artifactCreate.error).toBeNull();

    const crossArtifactRead = await clientB
      .from("mission_artifacts")
      .select("id")
      .eq("spaceport_id", SPACEPORT_A_ID);
    expect(crossArtifactRead.data ?? []).toEqual([]);

    const crossArtifactDelete = await clientB
      .from("mission_artifacts")
      .delete()
      .eq("id", artifactCreate.data!.id)
      .select("id");
    expect(crossArtifactDelete.data ?? []).toEqual([]);

    const artifactCleanup = await clientA
      .from("mission_artifacts")
      .delete()
      .eq("id", artifactCreate.data!.id)
      .select("id");
    expect(artifactCleanup.error).toBeNull();
    expect(artifactCleanup.data).toHaveLength(1);

    // 9. Mission budget envelope & FlightStage WIP config RLS enforcement
    const budgetUpdateA = await clientA
      .from("missions")
      .update({
        budget_planned_cents: 13_000_000,
        budget_spent_cents: 8_100_000,
        budget_currency: "USD",
        planned_effort_points: 50,
      })
      .eq("id", MISSION_A_ID)
      .select("budget_planned_cents, planned_effort_points")
      .single();
    expect(budgetUpdateA.error).toBeNull();
    expect(budgetUpdateA.data?.budget_planned_cents).toBe(13_000_000);

    const crossBudgetTamper = await clientB
      .from("missions")
      .update({ budget_spent_cents: 999_999_999 })
      .eq("id", MISSION_A_ID)
      .select("id");
    expect(crossBudgetTamper.data ?? []).toEqual([]);

    await clientA
      .from("missions")
      .update({
        budget_planned_cents: 12_000_000,
        budget_spent_cents: 7_850_000,
        budget_currency: "USD",
        planned_effort_points: 45,
      })
      .eq("id", MISSION_A_ID);

    const stageA = await clientA
      .from("flight_stages")
      .select("id, wip_limit")
      .eq("mission_id", MISSION_A_ID)
      .eq("stage_key", "ignition")
      .single();
    expect(stageA.error).toBeNull();

    const stageUpdateA = await clientA
      .from("flight_stages")
      .update({ wip_limit: 4 })
      .eq("id", stageA.data!.id)
      .select("wip_limit")
      .single();
    expect(stageUpdateA.error).toBeNull();
    expect(stageUpdateA.data?.wip_limit).toBe(4);

    const crossStageTamper = await clientB
      .from("flight_stages")
      .update({ wip_limit: 19 })
      .eq("id", stageA.data!.id)
      .select("id");
    expect(crossStageTamper.data ?? []).toEqual([]);

    await clientA
      .from("flight_stages")
      .update({ wip_limit: stageA.data!.wip_limit })
      .eq("id", stageA.data!.id);
  });
});
