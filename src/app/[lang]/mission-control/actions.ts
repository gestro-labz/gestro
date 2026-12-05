"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import {
  CreateCrewMemberInputSchema,
  CreateGateWebhookInputSchema,
  CreateLaunchGateInputSchema,
  CreateMissionArtifactInputSchema,
  CreateMissionInputSchema,
  CreatePayloadInputSchema,
  MethodologyProfilePatchSchema,
  MissionStatusSchema,
  OverrideLaunchGateInputSchema,
  UpdateCrewMemberInputSchema,
  UpdateFlightStageInputSchema,
  UpdateMissionBudgetInputSchema,
  UpdatePayloadInputSchema,
} from "@/application/validation/mission-schemas";
import { evaluateLaunchGates } from "@/domain/telemetry";
import type { GateCategory, GateStatus, MethodologyLens } from "@/domain/types";
import { hasLocale } from "@/i18n/config";
import type { Json } from "@/infrastructure/supabase/database.types";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";
import { dispatchGateStatusWebhooks } from "@/infrastructure/webhooks/gate-webhook-dispatcher";

const GATE_CYCLE: Record<GateStatus, GateStatus> = {
  hold: "go",
  go: "scrub",
  scrub: "hold",
};

function revalidateMissionRoutes(lang: string) {
  const locale = hasLocale(lang) ? lang : "en-US";
  revalidatePath(`/${locale}/missions`);
  revalidatePath(`/${locale}/mission-control`);
  revalidatePath(`/${locale}/traceability`);
}

async function requireAuthenticatedClient() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return null;
  return { supabase, user };
}

export async function createPayloadAction(params: {
  lang: string;
  missionId: string;
  spaceportId: string;
  missionCode: string;
  input: unknown;
}): Promise<{ ok: boolean; error?: string }> {
  const ctx = await requireAuthenticatedClient();
  if (!ctx) return { ok: false, error: "unauthorized" };

  const parsed = CreatePayloadInputSchema.safeParse(params.input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "invalid" };
  }

  const { data: existingPayloads } = await ctx.supabase
    .from("payload_items")
    .select("payload_code")
    .eq("mission_id", params.missionId);

  let maxNum = 100;
  for (const row of existingPayloads ?? []) {
    const match = /^PAY-(\d+)$/.exec(row.payload_code);
    if (match) {
      const n = Number(match[1]);
      if (n > maxNum) maxNum = n;
    }
  }
  const nextCode = `PAY-${maxNum + 1}`;

  const { data: inserted, error } = await ctx.supabase
    .from("payload_items")
    .insert({
      spaceport_id: params.spaceportId,
      mission_id: params.missionId,
      stage_id: parsed.data.stageId,
      payload_code: nextCode,
      title: parsed.data.title,
      summary: parsed.data.summary,
      payload_type: parsed.data.payloadType,
      priority: parsed.data.priority,
      estimate_points: parsed.data.estimatePoints,
      assignee_callsign: parsed.data.assigneeCallsign,
      traceability_refs: parsed.data.traceabilityRefs,
      created_by: ctx.user.id,
    })
    .select("id")
    .single();

  if (error || !inserted) {
    return { ok: false, error: error?.message ?? "insert_failed" };
  }

  await ctx.supabase.from("audit_events").insert({
    spaceport_id: params.spaceportId,
    actor_id: ctx.user.id,
    entity_type: "payload_item",
    entity_id: inserted.id,
    action: "payload_created",
    metadata: {
      entityCode: nextCode,
      detail: parsed.data.title,
      actorCallsign: parsed.data.assigneeCallsign,
    },
  });

  revalidateMissionRoutes(params.lang);
  return { ok: true };
}

export async function updatePayloadAction(params: {
  lang: string;
  spaceportId: string;
  payloadId: string;
  payloadCode: string;
  input: unknown;
}): Promise<{ ok: boolean; error?: string }> {
  const ctx = await requireAuthenticatedClient();
  if (!ctx) return { ok: false, error: "unauthorized" };

  const parsed = UpdatePayloadInputSchema.safeParse(params.input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "invalid" };
  }

  const { error } = await ctx.supabase
    .from("payload_items")
    .update({
      title: parsed.data.title,
      summary: parsed.data.summary,
      priority: parsed.data.priority,
      estimate_points: parsed.data.estimatePoints,
      assignee_callsign: parsed.data.assigneeCallsign,
    })
    .eq("id", params.payloadId);

  if (error) {
    return { ok: false, error: error.message };
  }

  await ctx.supabase.from("audit_events").insert({
    spaceport_id: params.spaceportId,
    actor_id: ctx.user.id,
    entity_type: "payload_item",
    entity_id: params.payloadId,
    action: "payload_updated",
    metadata: {
      entityCode: params.payloadCode,
      detail: parsed.data.title,
      actorCallsign: parsed.data.assigneeCallsign,
    },
  });

  revalidateMissionRoutes(params.lang);
  return { ok: true };
}

export async function createLaunchGateAction(params: {
  lang: string;
  spaceportId: string;
  missionId: string;
  input: unknown;
}): Promise<{ ok: boolean; error?: string }> {
  const ctx = await requireAuthenticatedClient();
  if (!ctx) return { ok: false, error: "unauthorized" };

  const parsed = CreateLaunchGateInputSchema.safeParse(params.input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "invalid" };
  }

  const { data: inserted, error } = await ctx.supabase
    .from("launch_gates")
    .insert({
      spaceport_id: params.spaceportId,
      mission_id: params.missionId,
      stage_id: parsed.data.stageId,
      category: parsed.data.category,
      title: parsed.data.title,
      is_mandatory: parsed.data.isMandatory,
      gate_status: "hold",
    })
    .select("id")
    .single();

  if (error || !inserted) {
    return { ok: false, error: error?.message ?? "insert_failed" };
  }

  await ctx.supabase.from("audit_events").insert({
    spaceport_id: params.spaceportId,
    actor_id: ctx.user.id,
    entity_type: "launch_gate",
    entity_id: inserted.id,
    action: "gate_created",
    metadata: {
      entityCode: parsed.data.category.toUpperCase(),
      detail: parsed.data.title,
    },
  });

  revalidateMissionRoutes(params.lang);
  return { ok: true };
}

export async function movePayloadAction(params: {
  lang: string;
  spaceportId: string;
  payloadId: string;
  payloadCode: string;
  targetStageId: string;
  targetStageLabel: string;
}): Promise<{ ok: boolean }> {
  const ctx = await requireAuthenticatedClient();
  if (!ctx) return { ok: false };

  const { error } = await ctx.supabase
    .from("payload_items")
    .update({ stage_id: params.targetStageId })
    .eq("id", params.payloadId);

  if (error) return { ok: false };

  await ctx.supabase.from("audit_events").insert({
    spaceport_id: params.spaceportId,
    actor_id: ctx.user.id,
    entity_type: "payload_item",
    entity_id: params.payloadId,
    action: "payload_moved",
    metadata: {
      entityCode: params.payloadCode,
      detail: params.targetStageLabel,
    },
  });

  revalidateMissionRoutes(params.lang);
  return { ok: true };
}

export async function togglePayloadBlockedAction(params: {
  lang: string;
  spaceportId: string;
  payloadId: string;
  payloadCode: string;
  nextBlocked: boolean;
  detail: string;
}): Promise<{ ok: boolean }> {
  const ctx = await requireAuthenticatedClient();
  if (!ctx) return { ok: false };

  const { error } = await ctx.supabase
    .from("payload_items")
    .update({ is_blocked: params.nextBlocked })
    .eq("id", params.payloadId);

  if (error) return { ok: false };

  await ctx.supabase.from("audit_events").insert({
    spaceport_id: params.spaceportId,
    actor_id: ctx.user.id,
    entity_type: "payload_item",
    entity_id: params.payloadId,
    action: "payload_block_toggled",
    metadata: {
      entityCode: params.payloadCode,
      detail: params.detail,
    },
  });

  revalidateMissionRoutes(params.lang);
  return { ok: true };
}

export async function deletePayloadAction(params: {
  lang: string;
  spaceportId: string;
  payloadId: string;
  payloadCode: string;
  detail: string;
}): Promise<{ ok: boolean }> {
  const ctx = await requireAuthenticatedClient();
  if (!ctx) return { ok: false };

  const { error } = await ctx.supabase
    .from("payload_items")
    .delete()
    .eq("id", params.payloadId);

  if (error) return { ok: false };

  await ctx.supabase.from("audit_events").insert({
    spaceport_id: params.spaceportId,
    actor_id: ctx.user.id,
    entity_type: "payload_item",
    entity_id: params.payloadId,
    action: "payload_deleted",
    metadata: {
      entityCode: params.payloadCode,
      detail: params.detail,
    },
  });

  revalidateMissionRoutes(params.lang);
  return { ok: true };
}

export async function toggleLaunchGateAction(params: {
  lang: string;
  spaceportId: string;
  missionId?: string;
  missionCode?: string;
  gateId: string;
  currentStatus: GateStatus;
  categoryLabel: string;
  detail: string;
}): Promise<{ ok: boolean }> {
  const ctx = await requireAuthenticatedClient();
  if (!ctx) return { ok: false };

  const { data: gateRow } = await ctx.supabase
    .from("launch_gates")
    .select("mission_id, category, title")
    .eq("id", params.gateId)
    .single();

  const nextStatus = GATE_CYCLE[params.currentStatus];

  const { error } = await ctx.supabase
    .from("launch_gates")
    .update({
      gate_status: nextStatus,
      verified_by: nextStatus === "go" ? ctx.user.id : null,
      verified_at: nextStatus === "go" ? new Date().toISOString() : null,
      override_reason: null,
      overridden_by: null,
      overridden_at: null,
    })
    .eq("id", params.gateId);

  if (error) return { ok: false };

  await ctx.supabase.from("audit_events").insert({
    spaceport_id: params.spaceportId,
    actor_id: ctx.user.id,
    entity_type: "launch_gate",
    entity_id: params.gateId,
    action: "gate_toggled",
    metadata: {
      entityCode: params.categoryLabel,
      detail: `${params.detail} -> ${nextStatus.toUpperCase()}`,
    },
  });

  const resolvedMissionId = params.missionId ?? gateRow?.mission_id;
  if (resolvedMissionId && gateRow) {
    let resolvedMissionCode = params.missionCode;
    if (!resolvedMissionCode) {
      const { data: missionRow } = await ctx.supabase
        .from("missions")
        .select("mission_code")
        .eq("id", resolvedMissionId)
        .single();
      resolvedMissionCode = missionRow?.mission_code ?? "GSL";
    }

    await dispatchGateStatusWebhooks({
      supabase: ctx.supabase,
      actorId: ctx.user.id,
      spaceportId: params.spaceportId,
      missionId: resolvedMissionId,
      missionCode: resolvedMissionCode,
      gateId: params.gateId,
      gateCategory: gateRow.category as GateCategory,
      gateTitle: params.detail,
      previousStatus: params.currentStatus,
      nextStatus,
    });
  }

  revalidateMissionRoutes(params.lang);
  return { ok: true };
}

export async function updateMethodologyProfileAction(params: {
  lang: string;
  spaceportId: string;
  missionId: string;
  missionCode: string;
  activeLens: MethodologyLens;
  methodologyProfile: NonNullable<Json>;
  action: "lens_switched" | "policy_updated";
  detail: string;
}): Promise<{ ok: boolean }> {
  const ctx = await requireAuthenticatedClient();
  if (!ctx) return { ok: false };

  const parsed = MethodologyProfilePatchSchema.safeParse({
    primaryLens: params.activeLens,
  });
  if (!parsed.success) return { ok: false };

  const { error } = await ctx.supabase
    .from("missions")
    .update({
      active_lens: params.activeLens,
      methodology_profile: params.methodologyProfile,
    })
    .eq("id", params.missionId);

  if (error) return { ok: false };

  await ctx.supabase.from("audit_events").insert({
    spaceport_id: params.spaceportId,
    actor_id: ctx.user.id,
    entity_type: "mission",
    entity_id: params.missionId,
    action: params.action,
    metadata: {
      entityCode: params.missionCode,
      detail: params.detail,
    },
  });

  revalidateMissionRoutes(params.lang);
  return { ok: true };
}

export async function createMissionAction(params: {
  lang: string;
  input: unknown;
}): Promise<{ ok: boolean; error?: string }> {
  const ctx = await requireAuthenticatedClient();
  if (!ctx) return { ok: false, error: "unauthorized" };

  const parsed = CreateMissionInputSchema.safeParse(params.input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "invalid" };
  }

  const { data: existingMissions } = await ctx.supabase
    .from("missions")
    .select("mission_code, spaceport_id, program_id");

  const spaceportId = existingMissions?.[0]?.spaceport_id;
  const programId = existingMissions?.[0]?.program_id;
  if (!spaceportId || !programId) {
    return { ok: false, error: "missing_spaceport" };
  }

  let maxNum = 0;
  for (const row of existingMissions ?? []) {
    const match = /^GSL-(\d+)$/.exec(row.mission_code);
    if (match) {
      const n = Number(match[1]);
      if (n > maxNum) maxNum = n;
    }
  }
  const missionCode = `GSL-${String(maxNum + 1).padStart(2, "0")}`;

  const { data: missionRow, error: missionError } = await ctx.supabase
    .from("missions")
    .insert({
      spaceport_id: spaceportId,
      program_id: programId,
      mission_code: missionCode,
      name: parsed.data.title,
      description: parsed.data.subtitle,
      status: "pre_launch",
      active_lens: parsed.data.primaryLens,
      methodology_profile: {
        primaryLens: parsed.data.primaryLens,
        enforceWipLimits: parsed.data.enforceWipLimits,
        requireSequentialGates: parsed.data.requireSequentialGates,
        sprintCadenceDays: parsed.data.sprintCadenceDays,
        allowGateOverrideWithReason: true,
      },
    })
    .select("id")
    .single();

  if (missionError || !missionRow) {
    return { ok: false, error: missionError?.message ?? "insert_failed" };
  }

  const { data: stagesInserted } = await ctx.supabase
    .from("flight_stages")
    .insert([
      {
        spaceport_id: spaceportId,
        mission_id: missionRow.id,
        position: 1,
        stage_key: "preflight",
        name: "Pre-Flight Prep",
        stage_kind: "backlog",
        stage_mode: "phase_gate",
        wip_limit: null,
      },
      {
        spaceport_id: spaceportId,
        mission_id: missionRow.id,
        position: 2,
        stage_key: "ignition",
        name: "Ignition & Build",
        stage_kind: "active",
        stage_mode: "iterative",
        wip_limit: 3,
      },
      {
        spaceport_id: spaceportId,
        mission_id: missionRow.id,
        position: 3,
        stage_key: "ascent",
        name: "Ascent QA Gate",
        stage_kind: "verification",
        stage_mode: "phase_gate",
        wip_limit: 2,
      },
      {
        spaceport_id: spaceportId,
        mission_id: missionRow.id,
        position: 4,
        stage_key: "orbit",
        name: "In Orbit",
        stage_kind: "orbit",
        stage_mode: "iterative",
        wip_limit: null,
      },
    ])
    .select("id, stage_key");

  const stageByKey = new Map(
    (stagesInserted ?? []).map((s) => [s.stage_key, s.id])
  );

  await ctx.supabase.from("launch_gates").insert([
    {
      spaceport_id: spaceportId,
      mission_id: missionRow.id,
      stage_id: stageByKey.get("ignition") ?? null,
      category: "dev",
      title: "sampleMission.gates.devTypesLint",
      is_mandatory: true,
      gate_status: "hold",
    },
    {
      spaceport_id: spaceportId,
      mission_id: missionRow.id,
      stage_id: stageByKey.get("preflight") ?? null,
      category: "docs",
      title: "sampleMission.gates.docsIeeeSync",
      is_mandatory: true,
      gate_status: "hold",
    },
    {
      spaceport_id: spaceportId,
      mission_id: missionRow.id,
      stage_id: stageByKey.get("ascent") ?? null,
      category: "qa",
      title: "sampleMission.gates.qaDomainCoverage",
      is_mandatory: true,
      gate_status: "hold",
    },
    {
      spaceport_id: spaceportId,
      mission_id: missionRow.id,
      stage_id: stageByKey.get("ascent") ?? null,
      category: "security",
      title: "sampleMission.gates.secRlsPolicies",
      is_mandatory: true,
      gate_status: "hold",
    },
  ]);

  await ctx.supabase.from("audit_events").insert({
    spaceport_id: spaceportId,
    actor_id: ctx.user.id,
    entity_type: "mission",
    entity_id: missionRow.id,
    action: "mission_created",
    metadata: {
      entityCode: missionCode,
      detail: parsed.data.title,
    },
  });

  revalidateMissionRoutes(params.lang);
  return { ok: true };
}

export async function createCrewMemberAction(params: {
  lang: string;
  spaceportId: string;
  input: unknown;
}): Promise<{ ok: boolean; error?: string }> {
  const ctx = await requireAuthenticatedClient();
  if (!ctx) return { ok: false, error: "unauthorized" };

  const parsed = CreateCrewMemberInputSchema.safeParse(params.input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "invalid" };
  }

  const { data: inserted, error } = await ctx.supabase
    .from("spaceport_members")
    .insert({
      spaceport_id: params.spaceportId,
      user_id: null,
      callsign: parsed.data.callsign,
      role: parsed.data.role,
      max_capacity_points: parsed.data.maxCapacityPoints,
      capacity_percent: 100,
    })
    .select("id")
    .single();

  if (error || !inserted) {
    if (error?.code === "23505") {
      return { ok: false, error: "duplicate_callsign" };
    }
    return { ok: false, error: error?.message ?? "insert_failed" };
  }

  await ctx.supabase.from("audit_events").insert({
    spaceport_id: params.spaceportId,
    actor_id: ctx.user.id,
    entity_type: "spaceport_member",
    entity_id: inserted.id,
    action: "crew_added",
    metadata: {
      entityCode: parsed.data.callsign,
      detail: `${parsed.data.role} (${parsed.data.maxCapacityPoints} pts)`,
    },
  });

  revalidateMissionRoutes(params.lang);
  return { ok: true };
}

export async function updateCrewMemberAction(params: {
  lang: string;
  spaceportId: string;
  memberId: string;
  input: unknown;
}): Promise<{ ok: boolean; error?: string }> {
  const ctx = await requireAuthenticatedClient();
  if (!ctx) return { ok: false, error: "unauthorized" };

  const parsed = UpdateCrewMemberInputSchema.safeParse(params.input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "invalid" };
  }

  const { error } = await ctx.supabase
    .from("spaceport_members")
    .update({
      callsign: parsed.data.callsign,
      role: parsed.data.role,
      max_capacity_points: parsed.data.maxCapacityPoints,
    })
    .eq("id", params.memberId)
    .eq("spaceport_id", params.spaceportId);

  if (error) {
    if (error.code === "23505") {
      return { ok: false, error: "duplicate_callsign" };
    }
    return { ok: false, error: error.message };
  }

  await ctx.supabase.from("audit_events").insert({
    spaceport_id: params.spaceportId,
    actor_id: ctx.user.id,
    entity_type: "spaceport_member",
    entity_id: params.memberId,
    action: "crew_updated",
    metadata: {
      entityCode: parsed.data.callsign,
      detail: `${parsed.data.role} (${parsed.data.maxCapacityPoints} pts)`,
    },
  });

  revalidateMissionRoutes(params.lang);
  return { ok: true };
}

export async function deleteCrewMemberAction(params: {
  lang: string;
  spaceportId: string;
  memberId: string;
  callsign: string;
}): Promise<{ ok: boolean; error?: string }> {
  const ctx = await requireAuthenticatedClient();
  if (!ctx) return { ok: false, error: "unauthorized" };

  const { data: targetRow } = await ctx.supabase
    .from("spaceport_members")
    .select("id, user_id, role")
    .eq("id", params.memberId)
    .eq("spaceport_id", params.spaceportId)
    .single();

  if (!targetRow) {
    return { ok: false, error: "member_not_found" };
  }

  if (targetRow.user_id === ctx.user.id || targetRow.user_id !== null) {
    return { ok: false, error: "cannot_remove_linked" };
  }

  const { error } = await ctx.supabase
    .from("spaceport_members")
    .delete()
    .eq("id", params.memberId)
    .eq("spaceport_id", params.spaceportId);

  if (error) {
    return { ok: false, error: error.message };
  }

  await ctx.supabase.from("audit_events").insert({
    spaceport_id: params.spaceportId,
    actor_id: ctx.user.id,
    entity_type: "spaceport_member",
    entity_id: params.memberId,
    action: "crew_removed",
    metadata: {
      entityCode: params.callsign,
      detail: targetRow.role,
    },
  });

  revalidateMissionRoutes(params.lang);
  return { ok: true };
}

export async function createGateWebhookAction(params: {
  lang: string;
  spaceportId: string;
  input: unknown;
}): Promise<{ ok: boolean; error?: string }> {
  const ctx = await requireAuthenticatedClient();
  if (!ctx) return { ok: false, error: "unauthorized" };

  const parsed = CreateGateWebhookInputSchema.safeParse(params.input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "invalid" };
  }

  const signingSecret = randomBytes(24).toString("hex");

  const { data: inserted, error } = await ctx.supabase
    .from("gate_webhooks")
    .insert({
      spaceport_id: params.spaceportId,
      label: parsed.data.label,
      target_url: parsed.data.targetUrl,
      subscribed_statuses: parsed.data.subscribedStatuses,
      signing_secret: signingSecret,
      is_active: true,
      created_by: ctx.user.id,
    })
    .select("id")
    .single();

  if (error || !inserted) {
    return { ok: false, error: error?.message ?? "insert_failed" };
  }

  await ctx.supabase.from("audit_events").insert({
    spaceport_id: params.spaceportId,
    actor_id: ctx.user.id,
    entity_type: "gate_webhook",
    entity_id: inserted.id,
    action: "webhook_created",
    metadata: {
      entityCode: parsed.data.label,
      detail: parsed.data.targetUrl,
    },
  });

  revalidateMissionRoutes(params.lang);
  return { ok: true };
}

export async function toggleGateWebhookAction(params: {
  lang: string;
  spaceportId: string;
  webhookId: string;
  label: string;
  nextActive: boolean;
}): Promise<{ ok: boolean }> {
  const ctx = await requireAuthenticatedClient();
  if (!ctx) return { ok: false };

  const { error } = await ctx.supabase
    .from("gate_webhooks")
    .update({ is_active: params.nextActive })
    .eq("id", params.webhookId)
    .eq("spaceport_id", params.spaceportId);

  if (error) return { ok: false };

  await ctx.supabase.from("audit_events").insert({
    spaceport_id: params.spaceportId,
    actor_id: ctx.user.id,
    entity_type: "gate_webhook",
    entity_id: params.webhookId,
    action: "webhook_toggled",
    metadata: {
      entityCode: params.label,
      detail: params.nextActive ? "ACTIVE" : "PAUSED",
    },
  });

  revalidateMissionRoutes(params.lang);
  return { ok: true };
}

export async function deleteGateWebhookAction(params: {
  lang: string;
  spaceportId: string;
  webhookId: string;
  label: string;
  targetUrl: string;
}): Promise<{ ok: boolean }> {
  const ctx = await requireAuthenticatedClient();
  if (!ctx) return { ok: false };

  const { error } = await ctx.supabase
    .from("gate_webhooks")
    .delete()
    .eq("id", params.webhookId)
    .eq("spaceport_id", params.spaceportId);

  if (error) return { ok: false };

  await ctx.supabase.from("audit_events").insert({
    spaceport_id: params.spaceportId,
    actor_id: ctx.user.id,
    entity_type: "gate_webhook",
    entity_id: params.webhookId,
    action: "webhook_deleted",
    metadata: {
      entityCode: params.label,
      detail: params.targetUrl,
    },
  });

  revalidateMissionRoutes(params.lang);
  return { ok: true };
}

export async function overrideLaunchGateAction(params: {
  lang: string;
  spaceportId: string;
  missionId: string;
  missionCode: string;
  gateId: string;
  previousStatus: GateStatus;
  categoryLabel: string;
  detail: string;
  input: unknown;
}): Promise<{ ok: boolean; error?: string }> {
  const ctx = await requireAuthenticatedClient();
  if (!ctx) return { ok: false, error: "unauthorized" };

  const parsed = OverrideLaunchGateInputSchema.safeParse(params.input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "invalid" };
  }

  const { data: gateRow } = await ctx.supabase
    .from("launch_gates")
    .select("category")
    .eq("id", params.gateId)
    .single();

  const nowIso = new Date().toISOString();
  const { error } = await ctx.supabase
    .from("launch_gates")
    .update({
      gate_status: "go",
      verified_by: ctx.user.id,
      verified_at: nowIso,
      override_reason: parsed.data.reason,
      overridden_by: ctx.user.id,
      overridden_at: nowIso,
    })
    .eq("id", params.gateId);

  if (error) {
    return { ok: false, error: error.message };
  }

  await ctx.supabase.from("audit_events").insert({
    spaceport_id: params.spaceportId,
    actor_id: ctx.user.id,
    entity_type: "launch_gate",
    entity_id: params.gateId,
    action: "gate_overridden",
    metadata: {
      entityCode: params.categoryLabel,
      detail: `${params.detail} — ${parsed.data.reason}`,
    },
  });

  if (gateRow) {
    await dispatchGateStatusWebhooks({
      supabase: ctx.supabase,
      actorId: ctx.user.id,
      spaceportId: params.spaceportId,
      missionId: params.missionId,
      missionCode: params.missionCode,
      gateId: params.gateId,
      gateCategory: gateRow.category as GateCategory,
      gateTitle: params.detail,
      previousStatus: params.previousStatus,
      nextStatus: "go",
    });
  }

  revalidateMissionRoutes(params.lang);
  return { ok: true };
}

export async function createMissionArtifactAction(params: {
  lang: string;
  spaceportId: string;
  missionId: string;
  missionCode: string;
  input: unknown;
}): Promise<{ ok: boolean; error?: string }> {
  const ctx = await requireAuthenticatedClient();
  if (!ctx) return { ok: false, error: "unauthorized" };

  const parsed = CreateMissionArtifactInputSchema.safeParse(params.input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "invalid" };
  }

  const { data: inserted, error } = await ctx.supabase
    .from("mission_artifacts")
    .insert({
      spaceport_id: params.spaceportId,
      mission_id: params.missionId,
      launch_gate_id: parsed.data.launchGateId || null,
      artifact_type: parsed.data.artifactType,
      title: parsed.data.title,
      artifact_url: parsed.data.artifactUrl,
      traceability_ref: parsed.data.traceabilityRef.toUpperCase(),
      created_by: ctx.user.id,
    })
    .select("id")
    .single();

  if (error || !inserted) {
    return { ok: false, error: error?.message ?? "insert_failed" };
  }

  await ctx.supabase.from("audit_events").insert({
    spaceport_id: params.spaceportId,
    actor_id: ctx.user.id,
    entity_type: "mission_artifact",
    entity_id: inserted.id,
    action: "artifact_attached",
    metadata: {
      entityCode: params.missionCode,
      detail: `${parsed.data.artifactType.toUpperCase()}: ${parsed.data.title}`,
    },
  });

  revalidateMissionRoutes(params.lang);
  return { ok: true };
}

export async function deleteMissionArtifactAction(params: {
  lang: string;
  spaceportId: string;
  missionCode: string;
  artifactId: string;
  title: string;
}): Promise<{ ok: boolean; error?: string }> {
  const ctx = await requireAuthenticatedClient();
  if (!ctx) return { ok: false, error: "unauthorized" };

  const { error } = await ctx.supabase
    .from("mission_artifacts")
    .delete()
    .eq("id", params.artifactId)
    .eq("spaceport_id", params.spaceportId);

  if (error) {
    return { ok: false, error: error.message };
  }

  await ctx.supabase.from("audit_events").insert({
    spaceport_id: params.spaceportId,
    actor_id: ctx.user.id,
    entity_type: "mission_artifact",
    entity_id: params.artifactId,
    action: "artifact_removed",
    metadata: {
      entityCode: params.missionCode,
      detail: params.title,
    },
  });

  revalidateMissionRoutes(params.lang);
  return { ok: true };
}

export async function transitionMissionStatusAction(params: {
  lang: string;
  spaceportId: string;
  missionId: string;
  missionCode: string;
  nextStatus: unknown;
}): Promise<{ ok: boolean; error?: string }> {
  const ctx = await requireAuthenticatedClient();
  if (!ctx) return { ok: false, error: "unauthorized" };

  const parsed = MissionStatusSchema.safeParse(params.nextStatus);
  if (!parsed.success) {
    return { ok: false, error: "invalid_status" };
  }

  if (parsed.data === "in_orbit" || parsed.data === "mission_complete") {
    const { data: gates } = await ctx.supabase
      .from("launch_gates")
      .select("id, stage_id, category, title, is_mandatory, gate_status, override_reason, overridden_at")
      .eq("mission_id", params.missionId);

    const mappedGates = (gates ?? []).map((g) => ({
      id: g.id,
      stageId: g.stage_id,
      category: g.category as GateCategory,
      titleKey: g.title,
      isMandatory: g.is_mandatory,
      status: g.gate_status as GateStatus,
      overrideReason: g.override_reason,
      overriddenAtIso: g.overridden_at,
    }));

    if (evaluateLaunchGates(mappedGates) !== "go") {
      return { ok: false, error: "gates_not_nominal" };
    }
  }

  const { error } = await ctx.supabase
    .from("missions")
    .update({ status: parsed.data })
    .eq("id", params.missionId)
    .eq("spaceport_id", params.spaceportId);

  if (error) {
    return { ok: false, error: error.message };
  }

  await ctx.supabase.from("audit_events").insert({
    spaceport_id: params.spaceportId,
    actor_id: ctx.user.id,
    entity_type: "mission",
    entity_id: params.missionId,
    action: "mission_status_changed",
    metadata: {
      entityCode: params.missionCode,
      detail: parsed.data.toUpperCase(),
    },
  });

  revalidateMissionRoutes(params.lang);
  return { ok: true };
}

export async function updateMissionBudgetAction(params: {
  lang: string;
  spaceportId: string;
  missionId: string;
  missionCode: string;
  input: unknown;
}): Promise<{ ok: boolean; error?: string }> {
  const ctx = await requireAuthenticatedClient();
  if (!ctx) return { ok: false, error: "unauthorized" };

  const parsed = UpdateMissionBudgetInputSchema.safeParse(params.input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "invalid" };
  }

  const { error } = await ctx.supabase
    .from("missions")
    .update({
      budget_planned_cents: parsed.data.plannedCents,
      budget_spent_cents: parsed.data.spentCents,
      budget_currency: parsed.data.currency,
      planned_effort_points: parsed.data.plannedEffortPoints,
    })
    .eq("id", params.missionId)
    .eq("spaceport_id", params.spaceportId);

  if (error) {
    return { ok: false, error: error.message };
  }

  await ctx.supabase.from("audit_events").insert({
    spaceport_id: params.spaceportId,
    actor_id: ctx.user.id,
    entity_type: "mission",
    entity_id: params.missionId,
    action: "mission_budget_updated",
    metadata: {
      entityCode: params.missionCode,
      detail: `${parsed.data.currency} ${(parsed.data.spentCents / 100).toFixed(0)}/${(parsed.data.plannedCents / 100).toFixed(0)} · ${parsed.data.plannedEffortPoints} pts`,
    },
  });

  revalidateMissionRoutes(params.lang);
  return { ok: true };
}

export async function updateFlightStageAction(params: {
  lang: string;
  spaceportId: string;
  stageId: string;
  stageKey: string;
  input: unknown;
}): Promise<{ ok: boolean; error?: string }> {
  const ctx = await requireAuthenticatedClient();
  if (!ctx) return { ok: false, error: "unauthorized" };

  const parsed = UpdateFlightStageInputSchema.safeParse(params.input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "invalid" };
  }

  const { error } = await ctx.supabase
    .from("flight_stages")
    .update({
      wip_limit: parsed.data.wipLimit,
      stage_mode: parsed.data.stageMode,
    })
    .eq("id", params.stageId)
    .eq("spaceport_id", params.spaceportId);

  if (error) {
    return { ok: false, error: error.message };
  }

  await ctx.supabase.from("audit_events").insert({
    spaceport_id: params.spaceportId,
    actor_id: ctx.user.id,
    entity_type: "flight_stage",
    entity_id: params.stageId,
    action: "stage_updated",
    metadata: {
      entityCode: params.stageKey,
      detail: `WIP: ${parsed.data.wipLimit ?? "∞"} · ${parsed.data.stageMode}`,
    },
  });

  revalidateMissionRoutes(params.lang);
  return { ok: true };
}
