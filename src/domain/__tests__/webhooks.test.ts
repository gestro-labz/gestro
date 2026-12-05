import { describe, expect, it } from "vitest";
import {
  addGateWebhook,
  buildGateWebhookPayload,
  recordGateNotificationDelivery,
  removeGateWebhook,
  shouldDispatchWebhook,
  toggleGateWebhook,
  validateWebhookUrl,
} from "../webhooks";

describe("Launch Gate Webhooks & SSRF Guard Domain (TST-DOM-006)", () => {
  it("accepts external HTTPS endpoints and blocks HTTP, loopback, RFC1918, ULA, and metadata URLs", () => {
    expect(validateWebhookUrl("https://hooks.example.com/gestro-gates")).toEqual({
      valid: true,
      normalizedUrl: "https://hooks.example.com/gestro-gates",
    });

    expect(validateWebhookUrl("not a url")).toEqual({
      valid: false,
      reason: "invalid_url",
    });

    expect(validateWebhookUrl("https://user:pass@hooks.example.com/hook")).toEqual({
      valid: false,
      reason: "invalid_url",
    });

    expect(validateWebhookUrl("http://hooks.example.com/gestro")).toEqual({
      valid: false,
      reason: "https_required",
    });

    const blockedUrls = [
      "https://localhost/webhook",
      "https://sub.localhost/webhook",
      "https://127.0.0.1/webhook",
      "https://10.0.0.5/webhook",
      "https://172.16.10.2/webhook",
      "https://192.168.1.44/webhook",
      "https://169.254.169.254/latest/meta-data",
      "https://0.0.0.0/hook",
      "https://[::1]/hook",
      "https://[fd00::1]/hook",
      "https://[fe80::1]/hook",
      "https://metadata.google.internal/computeMetadata/v1/",
      "https://service.local/hook",
      "https://intranet/hook",
    ];

    for (const url of blockedUrls) {
      expect(validateWebhookUrl(url)).toEqual({
        valid: false,
        reason: "private_network_blocked",
      });
    }
  });

  it("evaluates dispatch eligibility, builds payload, and runs pure webhook CRUD helpers", () => {
    const { webhooks, created } = addGateWebhook(
      [],
      {
        label: "Security Release Ops",
        targetUrl: "https://hooks.example.com/gestro",
        subscribedStatuses: ["go", "scrub"],
      },
      {
        id: "wh-1",
        secretHint: "abcd",
        createdAtIso: "2026-12-05T12:00:00.000Z",
      }
    );

    expect(webhooks).toHaveLength(1);
    expect(created.hasSigningSecret).toBe(true);
    expect(shouldDispatchWebhook(created, "go")).toBe(true);
    expect(shouldDispatchWebhook(created, "hold")).toBe(false);

    const pausedList = toggleGateWebhook(webhooks, "wh-1");
    expect(pausedList[0]?.isActive).toBe(false);
    expect(shouldDispatchWebhook(pausedList[0]!, "go")).toBe(false);

    const payload = buildGateWebhookPayload({
      spaceportId: "sp-1",
      missionId: "m-1",
      missionCode: "GSL-01",
      gateId: "gate-1",
      gateCategory: "security",
      gateTitle: "Verify CSP",
      previousStatus: "hold",
      nextStatus: "go",
      occurredAtIso: "2026-12-05T12:00:00.000Z",
    });
    expect(payload.event).toBe("launch_gate.status_changed");
    expect(payload.nextStatus).toBe("go");

    const deliveries = recordGateNotificationDelivery([], {
      id: "del-1",
      webhookId: "wh-1",
      webhookLabel: "Security Release Ops",
      missionId: "m-1",
      gateId: "gate-1",
      gateTitle: "Verify CSP",
      previousStatus: "hold",
      nextStatus: "go",
      deliveryStatus: "recorded",
      httpStatus: null,
      responseSummary: "Queued",
      createdAtIso: "2026-12-05T12:00:00.000Z",
    });
    expect(deliveries).toHaveLength(1);

    expect(removeGateWebhook(pausedList, "wh-1")).toHaveLength(0);
  });
});
