"use client";

import { PlusCircle, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { CreateMissionInputSchema } from "@/application/validation/mission-schemas";
import type { CreateMissionInput, MethodologyLens } from "@/domain/types";
import type { Dictionary } from "@/i18n/get-dictionary";
import { CommandButton } from "../ui/CommandButton";

interface CreateMissionPanelProps {
  dict: Dictionary;
  onCreate: (input: CreateMissionInput) => void;
  onCancel: () => void;
}

const LENS_OPTIONS: readonly MethodologyLens[] = [
  "hybrid",
  "kanban",
  "scrum",
  "waterfall",
];

type ErrorKey = keyof Dictionary["portfolio"]["createMission"]["errors"];

export function CreateMissionPanel({
  dict,
  onCreate,
  onCancel,
}: CreateMissionPanelProps) {
  const cm = dict.portfolio.createMission;
  const lenses = dict.missionControl.lenses;

  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [primaryLens, setPrimaryLens] = useState<MethodologyLens>("hybrid");
  const [sprintCadenceDays, setSprintCadenceDays] = useState("14");
  const [enforceWipLimits, setEnforceWipLimits] = useState(true);
  const [requireSequentialGates, setRequireSequentialGates] = useState(true);
  const [errorKeys, setErrorKeys] = useState<readonly ErrorKey[]>([]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const parsedCadence = Number(sprintCadenceDays);
    const result = CreateMissionInputSchema.safeParse({
      title,
      subtitle,
      primaryLens,
      enforceWipLimits,
      requireSequentialGates,
      sprintCadenceDays: Number.isNaN(parsedCadence) ? -1 : parsedCadence,
    });

    if (!result.success) {
      const unique = Array.from(
        new Set(result.error.issues.map((i) => i.message as ErrorKey))
      );
      setErrorKeys(unique);
      return;
    }

    setErrorKeys([]);
    onCreate(result.data);
  }

  return (
    <section
      aria-labelledby="create-mission-heading"
      className="rounded-2xl border border-accent-orbital/40 bg-surface-panel p-6"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2
          id="create-mission-heading"
          className="inline-flex items-center gap-2 text-base font-semibold text-text-primary"
        >
          <PlusCircle className="h-4 w-4 text-accent-orbital" aria-hidden="true" />
          <span>{cm.heading}</span>
        </h2>
        <button
          type="button"
          onClick={onCancel}
          aria-label={cm.cancel}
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
            {errorKeys.map((key) => (
              <li key={key}>{cm.errors[key] ?? key}</li>
            ))}
          </ul>
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="mission-title"
            className="text-xs font-medium text-text-secondary"
          >
            {cm.titleLabel}
          </label>
          <input
            id="mission-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={cm.titlePlaceholder}
            aria-invalid={errorKeys.includes("titleLength")}
            className="min-h-9 rounded-lg border border-border-subtle bg-surface-canvas px-3 py-1.5 text-sm text-text-primary placeholder:text-text-secondary/60"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="mission-lens"
              className="text-xs font-medium text-text-secondary"
            >
              {cm.lensLabel}
            </label>
            <select
              id="mission-lens"
              value={primaryLens}
              onChange={(e) => setPrimaryLens(e.target.value as MethodologyLens)}
              className="min-h-9 rounded-lg border border-border-subtle bg-surface-canvas px-3 py-1.5 text-sm text-text-primary"
            >
              {LENS_OPTIONS.map((lens) => (
                <option key={lens} value={lens}>
                  {lenses[lens].label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="mission-cadence"
              className="text-xs font-medium text-text-secondary"
            >
              {cm.cadenceLabel}
            </label>
            <input
              id="mission-cadence"
              type="number"
              min={7}
              max={30}
              value={sprintCadenceDays}
              onChange={(e) => setSprintCadenceDays(e.target.value)}
              aria-invalid={errorKeys.includes("cadenceRange")}
              className="tabular-telemetry min-h-9 rounded-lg border border-border-subtle bg-surface-canvas px-3 py-1.5 font-mono text-sm text-text-primary"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5 md:col-span-2">
          <label
            htmlFor="mission-subtitle"
            className="text-xs font-medium text-text-secondary"
          >
            {cm.subtitleLabel}
          </label>
          <input
            id="mission-subtitle"
            type="text"
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            placeholder={cm.subtitlePlaceholder}
            aria-invalid={errorKeys.includes("subtitleLength")}
            className="min-h-9 rounded-lg border border-border-subtle bg-surface-canvas px-3 py-1.5 text-sm text-text-primary placeholder:text-text-secondary/60"
          />
        </div>

        <div className="flex flex-wrap items-center gap-4 md:col-span-2">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-text-primary">
            <input
              type="checkbox"
              checked={enforceWipLimits}
              onChange={(e) => setEnforceWipLimits(e.target.checked)}
              className="h-4 w-4 accent-accent-orbital"
            />
            <span>{cm.enforceWip}</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-text-primary">
            <input
              type="checkbox"
              checked={requireSequentialGates}
              onChange={(e) => setRequireSequentialGates(e.target.checked)}
              className="h-4 w-4 accent-accent-orbital"
            />
            <span>{cm.requireGates}</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 md:col-span-2">
          <CommandButton variant="ghost" onClick={onCancel}>
            {cm.cancel}
          </CommandButton>
          <CommandButton type="submit" variant="primary">
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            <span>{cm.submit}</span>
          </CommandButton>
        </div>
      </form>
    </section>
  );
}
