"use client";

import { useId, useState, type FormEvent } from "react";
import { UpdatePayloadInputSchema } from "@/application/validation/mission-schemas";
import type {
  PayloadPriority,
  UpdatePayloadInput,
} from "@/domain/types";
import type { Dictionary } from "@/i18n/get-dictionary";

interface EditPayloadFormProps {
  initialTitle: string;
  initialSummary: string;
  initialPriority: PayloadPriority;
  initialPoints: number;
  initialAssignee: string;
  dict: Dictionary;
  isPending: boolean;
  onSave: (input: UpdatePayloadInput) => void;
  onCancel: () => void;
}

const PRIORITIES: readonly PayloadPriority[] = [
  "critical",
  "high",
  "medium",
  "low",
];

type ErrorKey = keyof Dictionary["missionControl"]["createPayload"]["errors"];

export function EditPayloadForm({
  initialTitle,
  initialSummary,
  initialPriority,
  initialPoints,
  initialAssignee,
  dict,
  isPending,
  onSave,
  onCancel,
}: EditPayloadFormProps) {
  const ep = dict.missionControl.editPayload;
  const mc = dict.missionControl;
  const formId = useId();

  const [title, setTitle] = useState(initialTitle);
  const [summary, setSummary] = useState(initialSummary);
  const [priority, setPriority] = useState<PayloadPriority>(initialPriority);
  const [estimatePoints, setEstimatePoints] = useState(String(initialPoints));
  const [assigneeCallsign, setAssigneeCallsign] = useState(initialAssignee);
  const [errorKeys, setErrorKeys] = useState<readonly ErrorKey[]>([]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsedPoints = Number(estimatePoints);
    const result = UpdatePayloadInputSchema.safeParse({
      title,
      summary,
      priority,
      estimatePoints: Number.isNaN(parsedPoints) ? -1 : parsedPoints,
      assigneeCallsign,
    });

    if (!result.success) {
      setErrorKeys(
        Array.from(
          new Set(result.error.issues.map((i) => i.message as ErrorKey))
        )
      );
      return;
    }

    setErrorKeys([]);
    onSave(result.data);
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-2.5 rounded-lg border border-accent-orbital/40 bg-surface-panel p-3"
    >
      {errorKeys.length > 0 && (
        <ul
          role="alert"
          className="list-disc pl-4 text-[11px] text-telemetry-scrub"
        >
          {errorKeys.map((key) => (
            <li key={key}>{mc.createPayload.errors[key] ?? key}</li>
          ))}
        </ul>
      )}

      <div className="flex flex-col gap-1">
        <label
          htmlFor={`${formId}-title`}
          className="text-[11px] text-text-secondary"
        >
          {ep.titleLabel}
        </label>
        <input
          id={`${formId}-title`}
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="min-h-8 rounded border border-border-subtle bg-surface-canvas px-2 text-xs text-text-primary"
        />
      </div>

      <div className="flex flex-col gap-1">
        <label
          htmlFor={`${formId}-summary`}
          className="text-[11px] text-text-secondary"
        >
          {ep.summaryLabel}
        </label>
        <input
          id={`${formId}-summary`}
          type="text"
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          className="min-h-8 rounded border border-border-subtle bg-surface-canvas px-2 text-xs text-text-primary"
        />
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="flex flex-col gap-1">
          <label
            htmlFor={`${formId}-priority`}
            className="text-[11px] text-text-secondary"
          >
            {ep.priorityLabel}
          </label>
          <select
            id={`${formId}-priority`}
            value={priority}
            onChange={(e) => setPriority(e.target.value as PayloadPriority)}
            className="min-h-8 rounded border border-border-subtle bg-surface-canvas px-1.5 text-xs text-text-primary"
          >
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {mc.priorities[p]}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label
            htmlFor={`${formId}-points`}
            className="text-[11px] text-text-secondary"
          >
            {ep.pointsLabel}
          </label>
          <input
            id={`${formId}-points`}
            type="number"
            min={0}
            max={100}
            value={estimatePoints}
            onChange={(e) => setEstimatePoints(e.target.value)}
            className="tabular-telemetry min-h-8 rounded border border-border-subtle bg-surface-canvas px-2 font-mono text-xs text-text-primary"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label
            htmlFor={`${formId}-assignee`}
            className="text-[11px] text-text-secondary"
          >
            {ep.assigneeLabel}
          </label>
          <input
            id={`${formId}-assignee`}
            type="text"
            value={assigneeCallsign}
            onChange={(e) => setAssigneeCallsign(e.target.value)}
            className="min-h-8 rounded border border-border-subtle bg-surface-canvas px-2 font-mono text-xs text-text-primary"
          />
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={onCancel}
          className="min-h-7 rounded border border-border-subtle px-2.5 text-xs text-text-secondary hover:text-text-primary"
        >
          {ep.cancel}
        </button>
        <button
          type="submit"
          disabled={isPending}
          className="min-h-7 rounded bg-accent-orbital px-3 text-xs font-medium text-accent-orbital-fg hover:opacity-90 disabled:opacity-50"
        >
          {ep.save}
        </button>
      </div>
    </form>
  );
}
