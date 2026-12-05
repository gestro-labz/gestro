"use client";

import { BellRing, PauseCircle, PlayCircle, PlusCircle, ShieldCheck, Trash2 } from "lucide-react";
import { useState } from "react";
import { CreateGateWebhookInputSchema } from "@/application/validation/mission-schemas";
import type {
  CreateGateWebhookInput,
  GateStatus,
  GateWebhook,
  GateWebhookDelivery,
  GateWebhookDeliveryStatus,
} from "@/domain/types";
import type { Dictionary } from "@/i18n/get-dictionary";
import { CommandButton } from "../ui/CommandButton";
import { TelemetryBadge } from "../ui/TelemetryBadge";

interface WebhookActionResult {
  ok: boolean;
  error?: string;
}

interface GateWebhooksPanelProps {
  webhooks: readonly GateWebhook[];
  deliveries: readonly GateWebhookDelivery[];
  dict: Dictionary;
  isPending?: boolean;
  onCreateWebhook: (
    input: CreateGateWebhookInput
  ) => Promise<WebhookActionResult> | WebhookActionResult;
  onToggleWebhook: (
    webhook: GateWebhook
  ) => Promise<void> | void;
  onDeleteWebhook: (
    webhook: GateWebhook
  ) => Promise<void> | void;
}

const GATE_STATUSES: readonly GateStatus[] = ["go", "hold", "scrub"];

const DELIVERY_BADGE_MAP: Record<GateWebhookDeliveryStatus, GateStatus> = {
  delivered: "go",
  recorded: "go",
  failed: "scrub",
  skipped_ssrf: "hold",
};

type WebhookErrorKey =
  keyof Dictionary["missionControl"]["webhooksPanel"]["errors"];

function resolveWebhookError(
  dict: Dictionary,
  code: string | undefined
): string | null {
  if (!code) return null;
  const errors = dict.missionControl.webhooksPanel.errors;
  if (code in errors) {
    return errors[code as WebhookErrorKey];
  }
  return code;
}

export function GateWebhooksPanel({
  webhooks,
  deliveries,
  dict,
  isPending = false,
  onCreateWebhook,
  onToggleWebhook,
  onDeleteWebhook,
}: GateWebhooksPanelProps) {
  const wp = dict.missionControl.webhooksPanel;
  const statuses = dict.missionControl.statuses;

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [targetUrl, setTargetUrl] = useState("");
  const [selectedStatuses, setSelectedStatuses] = useState<GateStatus[]>([
    "go",
    "hold",
    "scrub",
  ]);
  const [formError, setFormError] = useState<string | null>(null);

  function toggleStatusSelection(status: GateStatus) {
    setSelectedStatuses((prev) =>
      prev.includes(status)
        ? prev.filter((item) => item !== status)
        : [...prev, status]
    );
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const candidate = {
      label: label.trim(),
      targetUrl: targetUrl.trim(),
      subscribedStatuses: selectedStatuses,
    };

    const parsed = CreateGateWebhookInputSchema.safeParse(candidate);
    if (!parsed.success) {
      setFormError(resolveWebhookError(dict, parsed.error.issues[0]?.message));
      return;
    }

    const res = await onCreateWebhook(parsed.data);
    if (!res.ok) {
      setFormError(resolveWebhookError(dict, res.error));
      return;
    }

    setFormError(null);
    setLabel("");
    setTargetUrl("");
    setSelectedStatuses(["go", "hold", "scrub"]);
    setIsAddOpen(false);
  }

  return (
    <section
      aria-labelledby="gate-webhooks-heading"
      className="flex flex-col gap-4 rounded-2xl border border-border-subtle bg-surface-panel p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2
            id="gate-webhooks-heading"
            className="inline-flex items-center gap-2 text-lg font-semibold text-text-primary"
          >
            <BellRing
              className="h-5 w-5 text-accent-orbital"
              aria-hidden="true"
            />
            <span>{wp.heading}</span>
          </h2>
          <p className="mt-1 text-sm text-text-secondary">{wp.subheading}</p>
        </div>

        <CommandButton
          variant="secondary"
          disabled={isPending}
          onClick={() => {
            setIsAddOpen((prev) => !prev);
            setFormError(null);
          }}
        >
          <PlusCircle className="h-4 w-4" aria-hidden="true" />
          <span>{wp.addButton}</span>
        </CommandButton>
      </div>

      {isAddOpen && (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex flex-col gap-3 rounded-xl border border-accent-orbital/40 bg-surface-canvas p-4"
        >
          <h3 className="text-sm font-semibold text-text-primary">
            {wp.addHeading}
          </h3>
          {formError && (
            <p
              role="alert"
              className="rounded-lg border border-telemetry-scrub/50 bg-telemetry-scrub/10 px-3 py-2 text-xs text-telemetry-scrub"
            >
              {formError}
            </p>
          )}

          <div className="grid gap-3 md:grid-cols-2">
            <div className="flex flex-col gap-1">
              <label
                htmlFor="webhook-label-input"
                className="text-xs font-medium text-text-secondary"
              >
                {wp.labelInput}
              </label>
              <input
                id="webhook-label-input"
                type="text"
                required
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder={wp.labelPlaceholder}
                className="min-h-9 rounded-lg border border-border-subtle bg-surface-panel px-3 text-sm text-text-primary placeholder:text-text-secondary/60"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="webhook-url-input"
                className="text-xs font-medium text-text-secondary"
              >
                {wp.urlInput}
              </label>
              <input
                id="webhook-url-input"
                type="url"
                required
                value={targetUrl}
                onChange={(e) => setTargetUrl(e.target.value)}
                placeholder={wp.urlPlaceholder}
                className="min-h-9 rounded-lg border border-border-subtle bg-surface-panel px-3 font-mono text-sm text-text-primary placeholder:text-text-secondary/60"
              />
            </div>
          </div>

          <fieldset className="flex flex-wrap items-center gap-4">
            <legend className="mb-1 text-xs font-medium text-text-secondary">
              {wp.statusTriggersLabel}
            </legend>
            {GATE_STATUSES.map((status) => (
              <label
                key={status}
                className="inline-flex cursor-pointer items-center gap-2 text-xs text-text-primary"
              >
                <input
                  type="checkbox"
                  checked={selectedStatuses.includes(status)}
                  onChange={() => toggleStatusSelection(status)}
                  className="h-4 w-4 rounded border-border-subtle"
                />
                <span>{statuses[status]}</span>
              </label>
            ))}
          </fieldset>

          <div className="flex flex-wrap items-center gap-2">
            <CommandButton type="submit" variant="primary" disabled={isPending}>
              {wp.submit}
            </CommandButton>
            <CommandButton
              type="button"
              variant="ghost"
              disabled={isPending}
              onClick={() => setIsAddOpen(false)}
            >
              {wp.cancel}
            </CommandButton>
          </div>
        </form>
      )}

      {webhooks.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border-subtle p-4 text-xs text-text-secondary">
          {wp.empty}
        </p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {webhooks.map((hook) => (
            <li
              key={hook.id}
              className="flex flex-col justify-between gap-3 rounded-xl border border-border-subtle bg-surface-canvas p-4"
            >
              <div className="flex flex-col gap-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-text-primary">
                    {hook.label}
                  </span>
                  <TelemetryBadge
                    status={hook.isActive ? "go" : "hold"}
                    label={hook.isActive ? wp.activeBadge : wp.pausedBadge}
                  />
                </div>
                <span className="break-all font-mono text-xs text-text-secondary">
                  {hook.targetUrl}
                </span>
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {hook.hasSigningSecret && (
                    <span className="inline-flex items-center gap-1 rounded bg-surface-elevated px-2 py-0.5 font-mono text-[11px] text-accent-orbital">
                      <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                      <span>
                        {wp.secretSignedBadge} ••••{hook.secretHint}
                      </span>
                    </span>
                  )}
                  {hook.subscribedStatuses.map((status) => (
                    <span
                      key={status}
                      className="rounded border border-border-subtle bg-surface-panel px-2 py-0.5 font-mono text-[10px] uppercase text-text-secondary"
                    >
                      {status}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border-subtle/70 pt-2">
                <CommandButton
                  type="button"
                  variant="ghost"
                  disabled={isPending}
                  onClick={() => void onToggleWebhook(hook)}
                  className="min-h-8 px-2.5 text-xs"
                >
                  {hook.isActive ? (
                    <>
                      <PauseCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{wp.pauseButton}</span>
                    </>
                  ) : (
                    <>
                      <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{wp.activateButton}</span>
                    </>
                  )}
                </CommandButton>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => void onDeleteWebhook(hook)}
                  aria-label={`${wp.deleteButton}: ${hook.label}`}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border-subtle bg-surface-panel text-text-secondary transition-colors hover:border-telemetry-scrub hover:text-telemetry-scrub disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-col gap-2 border-t border-border-subtle pt-4">
        <h3 className="text-sm font-semibold text-text-primary">
          {wp.deliveriesHeading}
        </h3>
        {deliveries.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border-subtle p-3 text-xs text-text-secondary">
            {wp.deliveriesEmpty}
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {deliveries.map((delivery) => (
              <li
                key={delivery.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle bg-surface-canvas px-4 py-2.5 text-xs"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <TelemetryBadge
                    status={DELIVERY_BADGE_MAP[delivery.deliveryStatus]}
                    label={wp.deliveryStatuses[delivery.deliveryStatus]}
                  />
                  <span className="font-mono font-semibold text-text-primary">
                    {delivery.webhookLabel}
                  </span>
                  <span className="text-text-secondary">
                    {delivery.gateTitle} ({delivery.previousStatus.toUpperCase()}{" "}
                    → {delivery.nextStatus.toUpperCase()})
                  </span>
                </div>
                <span className="tabular-telemetry font-mono text-[11px] text-text-secondary">
                  {delivery.responseSummary} · {delivery.createdAtIso.slice(11, 19)}{" "}
                  UTC
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
