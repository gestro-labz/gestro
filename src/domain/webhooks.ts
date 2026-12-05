import type {
  CreateGateWebhookInput,
  GateCategory,
  GateStatus,
  GateWebhook,
  GateWebhookDelivery,
  GateWebhookEventPayload,
} from "./types";

export type WebhookUrlValidationResult =
  | { valid: true; normalizedUrl: string }
  | {
      valid: false;
      reason: "invalid_url" | "https_required" | "private_network_blocked";
    };

function isPrivateOrReservedIpv4(host: string): boolean {
  const parts = host.split(".");
  if (parts.length !== 4) return false;
  const octets = parts.map((part) => Number(part));
  if (octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return false;
  }

  const [a, b] = octets;
  if (a === 10 || a === 127 || a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  return false;
}

function isPrivateOrReservedHostname(hostname: string): boolean {
  const normalized = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!normalized) return true;

  if (
    normalized === "localhost" ||
    normalized.endsWith(".localhost") ||
    normalized.endsWith(".local") ||
    normalized.endsWith(".internal") ||
    normalized === "metadata" ||
    normalized === "metadata.google.internal"
  ) {
    return true;
  }

  // Block raw IPv6 loopback, unspecified, ULA (fc00::/7), link-local (fe80::/10), and mapped v4
  if (normalized.includes(":")) {
    if (
      normalized === "::1" ||
      normalized === "::" ||
      normalized.startsWith("fc") ||
      normalized.startsWith("fd") ||
      normalized.startsWith("fe8") ||
      normalized.startsWith("fe9") ||
      normalized.startsWith("fea") ||
      normalized.startsWith("feb") ||
      normalized.startsWith("::ffff:")
    ) {
      return true;
    }
  }

  if (isPrivateOrReservedIpv4(normalized)) {
    return true;
  }

  // Require FQDN dot unless valid external IPv6 literal
  if (!normalized.includes(":") && !normalized.includes(".")) {
    return true;
  }

  return false;
}

/**
 * Validates that a webhook target uses HTTPS and points to a public external endpoint,
 * preventing Server-Side Request Forgery (SSRF) against loopback, RFC1918, or metadata IPs.
 */
export function validateWebhookUrl(rawUrl: string): WebhookUrlValidationResult {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { valid: false, reason: "invalid_url" };
  }

  if (parsed.protocol !== "https:") {
    return { valid: false, reason: "https_required" };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, reason: "invalid_url" };
  }

  if (isPrivateOrReservedHostname(parsed.hostname)) {
    return { valid: false, reason: "private_network_blocked" };
  }

  return {
    valid: true,
    normalizedUrl: parsed.toString(),
  };
}

/**
 * Determines whether an active Launch Gate webhook subscribes to the next gate status.
 */
export function shouldDispatchWebhook(
  webhook: Pick<GateWebhook, "isActive" | "subscribedStatuses">,
  nextStatus: GateStatus
): boolean {
  return webhook.isActive && webhook.subscribedStatuses.includes(nextStatus);
}

/**
 * Builds a deterministic Launch Gate status change event payload for webhook delivery.
 */
export function buildGateWebhookPayload(params: {
  spaceportId: string;
  missionId: string;
  missionCode: string;
  gateId: string;
  gateCategory: GateCategory;
  gateTitle: string;
  previousStatus: GateStatus;
  nextStatus: GateStatus;
  occurredAtIso: string;
}): GateWebhookEventPayload {
  return {
    event: "launch_gate.status_changed",
    spaceportId: params.spaceportId,
    missionId: params.missionId,
    missionCode: params.missionCode,
    gateId: params.gateId,
    gateCategory: params.gateCategory,
    gateTitle: params.gateTitle,
    previousStatus: params.previousStatus,
    nextStatus: params.nextStatus,
    occurredAtIso: params.occurredAtIso,
  };
}

/**
 * Pure helper for adding a Launch Gate webhook in local-prototype mode.
 */
export function addGateWebhook(
  webhooks: readonly GateWebhook[],
  input: CreateGateWebhookInput,
  options: { id: string; secretHint: string; createdAtIso: string }
): { webhooks: readonly GateWebhook[]; created: GateWebhook } {
  const created: GateWebhook = {
    id: options.id,
    label: input.label.trim(),
    targetUrl: input.targetUrl.trim(),
    subscribedStatuses: [...input.subscribedStatuses],
    isActive: true,
    hasSigningSecret: true,
    secretHint: options.secretHint,
    createdAtIso: options.createdAtIso,
  };

  return {
    webhooks: [created, ...webhooks],
    created,
  };
}

/**
 * Pure helper for toggling a webhook's active flag.
 */
export function toggleGateWebhook(
  webhooks: readonly GateWebhook[],
  webhookId: string
): readonly GateWebhook[] {
  return webhooks.map((hook) =>
    hook.id === webhookId ? { ...hook, isActive: !hook.isActive } : hook
  );
}

/**
 * Pure helper for removing a webhook configuration.
 */
export function removeGateWebhook(
  webhooks: readonly GateWebhook[],
  webhookId: string
): readonly GateWebhook[] {
  return webhooks.filter((hook) => hook.id !== webhookId);
}

/**
 * Pure helper for recording notification deliveries when Launch Gates transition.
 */
export function recordGateNotificationDelivery(
  deliveries: readonly GateWebhookDelivery[],
  delivery: GateWebhookDelivery,
  limit = 20
): readonly GateWebhookDelivery[] {
  return [delivery, ...deliveries].slice(0, limit);
}
