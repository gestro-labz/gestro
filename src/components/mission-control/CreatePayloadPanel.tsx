"use client";

import { PlusCircle, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import {
  CreatePayloadInputSchema,
  parseTraceabilityRefs,
} from "@/application/validation/mission-schemas";
import type {
  CreatePayloadInput,
  FlightStage,
  PayloadPriority,
  PayloadType,
} from "@/domain/types";
import type { Dictionary } from "@/i18n/get-dictionary";
import { CommandButton } from "../ui/CommandButton";

interface CreatePayloadPanelProps {
  stages: readonly FlightStage[];
  dict: Dictionary;
  resolveStageLabel: (stage: FlightStage) => string;
  onCreate: (input: CreatePayloadInput) => void;
  onCancel: () => void;
}

const PAYLOAD_TYPES: readonly PayloadType[] = [
  "feature",
  "task",
  "defect",
  "doc",
  "gate_evidence",
  "risk",
];

const PRIORITIES: readonly PayloadPriority[] = [
  "critical",
  "high",
  "medium",
  "low",
];

type ErrorKey = keyof Dictionary["missionControl"]["createPayload"]["errors"];

export function CreatePayloadPanel({
  stages,
  dict,
  resolveStageLabel,
  onCreate,
  onCancel,
}: CreatePayloadPanelProps) {
  const cp = dict.missionControl.createPayload;
  const mc = dict.missionControl;

  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [payloadType, setPayloadType] = useState<PayloadType>("feature");
  const [priority, setPriority] = useState<PayloadPriority>("high");
  const [stageId, setStageId] = useState<string>(stages[0]?.id ?? "");
  const [estimatePoints, setEstimatePoints] = useState("3");
  const [assigneeCallsign, setAssigneeCallsign] = useState("Crew-01");
  const [traceabilityRaw, setTraceabilityRaw] = useState("REQ-F-010");
  const [errorKeys, setErrorKeys] = useState<readonly ErrorKey[]>([]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const parsedPoints = Number(estimatePoints);
    const candidate = {
      title,
      summary,
      payloadType,
      priority,
      estimatePoints: Number.isNaN(parsedPoints) ? -1 : parsedPoints,
      stageId,
      assigneeCallsign,
      traceabilityRefs: parseTraceabilityRefs(traceabilityRaw),
    };

    const result = CreatePayloadInputSchema.safeParse(candidate);
    if (!result.success) {
      const uniqueKeys = Array.from(
        new Set(result.error.issues.map((issue) => issue.message as ErrorKey))
      );
      setErrorKeys(uniqueKeys);
      return;
    }

    setErrorKeys([]);
    onCreate(result.data);
  }

  return (
    <section
      aria-labelledby="create-payload-heading"
      className="rounded-2xl border border-accent-orbital/40 bg-surface-panel p-5"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2
          id="create-payload-heading"
          className="inline-flex items-center gap-2 text-base font-semibold text-text-primary"
        >
          <PlusCircle className="h-4 w-4 text-accent-orbital" aria-hidden="true" />
          <span>{cp.heading}</span>
        </h2>
        <button
          type="button"
          onClick={onCancel}
          aria-label={cp.cancel}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border-subtle bg-surface-canvas text-text-secondary hover:text-text-primary"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {errorKeys.length > 0 && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-telemetry-scrub/50 bg-telemetry-scrub/10 px-4 py-3 text-xs text-telemetry-scrub"
        >
          <ul className="list-disc pl-4">
            {errorKeys.map((errKey) => (
              <li key={errKey}>{cp.errors[errKey] ?? errKey}</li>
            ))}
          </ul>
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <div className="flex flex-col gap-1.5 md:col-span-2">
          <label
            htmlFor="payload-title"
            className="text-xs font-medium text-text-secondary"
          >
            {cp.titleLabel}
          </label>
          <input
            id="payload-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={cp.titlePlaceholder}
            aria-invalid={errorKeys.includes("titleLength")}
            className="min-h-9 rounded-lg border border-border-subtle bg-surface-canvas px-3 py-1.5 text-sm text-text-primary placeholder:text-text-secondary/60"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="payload-stage"
            className="text-xs font-medium text-text-secondary"
          >
            {cp.stageLabel}
          </label>
          <select
            id="payload-stage"
            value={stageId}
            onChange={(e) => setStageId(e.target.value)}
            className="min-h-9 rounded-lg border border-border-subtle bg-surface-canvas px-3 py-1.5 text-sm text-text-primary"
          >
            {stages.map((stage) => (
              <option key={stage.id} value={stage.id}>
                {resolveStageLabel(stage)}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5 md:col-span-2 lg:col-span-3">
          <label
            htmlFor="payload-summary"
            className="text-xs font-medium text-text-secondary"
          >
            {cp.summaryLabel}
          </label>
          <input
            id="payload-summary"
            type="text"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder={cp.summaryPlaceholder}
            aria-invalid={errorKeys.includes("summaryLength")}
            className="min-h-9 rounded-lg border border-border-subtle bg-surface-canvas px-3 py-1.5 text-sm text-text-primary placeholder:text-text-secondary/60"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="payload-type"
            className="text-xs font-medium text-text-secondary"
          >
            {cp.typeLabel}
          </label>
          <select
            id="payload-type"
            value={payloadType}
            onChange={(e) => setPayloadType(e.target.value as PayloadType)}
            className="min-h-9 rounded-lg border border-border-subtle bg-surface-canvas px-3 py-1.5 text-sm text-text-primary"
          >
            {PAYLOAD_TYPES.map((typeOption) => (
              <option key={typeOption} value={typeOption}>
                {mc.payloadTypes[typeOption]}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="payload-priority"
            className="text-xs font-medium text-text-secondary"
          >
            {cp.priorityLabel}
          </label>
          <select
            id="payload-priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value as PayloadPriority)}
            className="min-h-9 rounded-lg border border-border-subtle bg-surface-canvas px-3 py-1.5 text-sm text-text-primary"
          >
            {PRIORITIES.map((priorityOption) => (
              <option key={priorityOption} value={priorityOption}>
                {mc.priorities[priorityOption]}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="payload-points"
            className="text-xs font-medium text-text-secondary"
          >
            {cp.pointsLabel}
          </label>
          <input
            id="payload-points"
            type="number"
            min={0}
            max={100}
            value={estimatePoints}
            onChange={(e) => setEstimatePoints(e.target.value)}
            aria-invalid={errorKeys.includes("estimateRange")}
            className="tabular-telemetry min-h-9 rounded-lg border border-border-subtle bg-surface-canvas px-3 py-1.5 font-mono text-sm text-text-primary"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="payload-assignee"
            className="text-xs font-medium text-text-secondary"
          >
            {cp.assigneeLabel}
          </label>
          <input
            id="payload-assignee"
            type="text"
            value={assigneeCallsign}
            onChange={(e) => setAssigneeCallsign(e.target.value)}
            placeholder={cp.assigneePlaceholder}
            aria-invalid={errorKeys.includes("assigneeRequired")}
            className="min-h-9 rounded-lg border border-border-subtle bg-surface-canvas px-3 py-1.5 font-mono text-sm text-text-primary placeholder:text-text-secondary/60"
          />
        </div>

        <div className="flex flex-col gap-1.5 md:col-span-2">
          <label
            htmlFor="payload-refs"
            className="text-xs font-medium text-text-secondary"
          >
            {cp.traceabilityLabel}
          </label>
          <input
            id="payload-refs"
            type="text"
            value={traceabilityRaw}
            onChange={(e) => setTraceabilityRaw(e.target.value)}
            placeholder={cp.traceabilityPlaceholder}
            aria-invalid={errorKeys.includes("traceabilityFormat")}
            className="min-h-9 rounded-lg border border-border-subtle bg-surface-canvas px-3 py-1.5 font-mono text-sm text-text-primary placeholder:text-text-secondary/60"
          />
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 md:col-span-2 lg:col-span-3">
          <CommandButton variant="ghost" onClick={onCancel}>
            {cp.cancel}
          </CommandButton>
          <CommandButton type="submit" variant="primary">
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            <span>{cp.submit}</span>
          </CommandButton>
        </div>
      </form>
    </section>
  );
}
