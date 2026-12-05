import "server-only";
import { createHmac } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { GateCategory, GateStatus, GateWebhookDeliveryStatus } from "@/domain/types";
import {
  buildGateWebhookPayload,
  shouldDispatchWebhook,
  validateWebhookUrl,
} from "@/domain/webhooks";
import type { Database } from "@/infrastructure/supabase/database.types";

interface DispatchGateWebhooksParams {
  supabase: SupabaseClient<Database>;
  actorId: string;
  spaceportId: string;
  missionId: string;
  missionCode: string;
  gateId: string;
  gateCategory: GateCategory;
  gateTitle: string;
  previousStatus: GateStatus;
  nextStatus: GateStatus;
}

/**
 * Signs and delivers Launch Gate status transitions to subscribed HTTPS webhooks,
 * enforcing runtime SSRF checks and persisting append-only delivery logs.
 */
export async function dispatchGateStatusWebhooks(
  params: DispatchGateWebhooksParams
): Promise<void> {
  try {
    const { data: hooks, error } = await params.supabase
      .from("gate_webhooks")
      .select("id, label, target_url, subscribed_statuses, signing_secret, is_active")
      .eq("spaceport_id", params.spaceportId);

    if (error || !hooks || hooks.length === 0) {
      return;
    }

    const matchingHooks = hooks.filter((hook) =>
      shouldDispatchWebhook(
        {
          isActive: hook.is_active,
          subscribedStatuses: hook.subscribed_statuses as GateStatus[],
        },
        params.nextStatus
      )
    );

    if (matchingHooks.length === 0) {
      return;
    }

    const occurredAtIso = new Date().toISOString();
    const payload = buildGateWebhookPayload({
      spaceportId: params.spaceportId,
      missionId: params.missionId,
      missionCode: params.missionCode,
      gateId: params.gateId,
      gateCategory: params.gateCategory,
      gateTitle: params.gateTitle,
      previousStatus: params.previousStatus,
      nextStatus: params.nextStatus,
      occurredAtIso,
    });
    const body = JSON.stringify(payload);

    for (const hook of matchingHooks) {
      const urlCheck = validateWebhookUrl(hook.target_url);
      let deliveryStatus: GateWebhookDeliveryStatus = "failed";
      let httpStatus: number | null = null;
      let responseSummary = "";

      if (!urlCheck.valid) {
        deliveryStatus = "skipped_ssrf";
        responseSummary = `Blocked target URL (${urlCheck.reason})`;
      } else {
        const signature = createHmac("sha256", hook.signing_secret)
          .update(body)
          .digest("hex");

        try {
          const response = await fetch(urlCheck.normalizedUrl, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "User-Agent": "Gestro-LaunchGate-Webhook/1.0",
              "X-Gestro-Event": "launch_gate.status_changed",
              "X-Gestro-Signature-256": `sha256=${signature}`,
            },
            body,
            redirect: "error",
            signal: AbortSignal.timeout(4000),
          });

          httpStatus = response.status;
          deliveryStatus = response.ok ? "delivered" : "failed";
          responseSummary = `HTTP ${response.status} ${response.statusText}`.trim();
        } catch (err) {
          deliveryStatus = "failed";
          responseSummary =
            err instanceof Error ? err.message.slice(0, 140) : "Request failed";
        }
      }

      await params.supabase.from("gate_webhook_deliveries").insert({
        spaceport_id: params.spaceportId,
        webhook_id: hook.id,
        mission_id: params.missionId,
        gate_id: params.gateId,
        gate_title: params.gateTitle,
        previous_status: params.previousStatus,
        next_status: params.nextStatus,
        delivery_status: deliveryStatus,
        http_status: httpStatus,
        response_summary: `${hook.label}: ${responseSummary}`.slice(0, 240),
      });

      await params.supabase.from("audit_events").insert({
        spaceport_id: params.spaceportId,
        actor_id: params.actorId,
        entity_type: "gate_webhook",
        entity_id: hook.id,
        action: "gate_webhook_dispatched",
        metadata: {
          entityCode: hook.label,
          detail: `${params.gateTitle} (${params.nextStatus.toUpperCase()}) -> ${deliveryStatus}`,
        },
      });
    }
  } catch {
    // Webhook delivery failures must never break Launch Gate state transitions.
  }
}
