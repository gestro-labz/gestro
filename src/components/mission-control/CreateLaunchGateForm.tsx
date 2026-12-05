"use client";

import { PlusCircle } from "lucide-react";
import { useState, type FormEvent } from "react";
import { CreateLaunchGateInputSchema } from "@/application/validation/mission-schemas";
import type { CreateLaunchGateInput, GateCategory } from "@/domain/types";
import type { Dictionary } from "@/i18n/get-dictionary";
import { CommandButton } from "../ui/CommandButton";

interface CreateLaunchGateFormProps {
  defaultStageId: string | null;
  dict: Dictionary;
  isPending: boolean;
  onCreate: (input: CreateLaunchGateInput) => void;
  onCancel: () => void;
}

const CATEGORIES: readonly GateCategory[] = ["dev", "docs", "qa", "security"];

type ErrorKey = keyof Dictionary["missionControl"]["createGate"]["errors"];

export function CreateLaunchGateForm({
  defaultStageId,
  dict,
  isPending,
  onCreate,
  onCancel,
}: CreateLaunchGateFormProps) {
  const cg = dict.missionControl.createGate;
  const categories = dict.missionControl.gatesPanel.categories;

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<GateCategory>("qa");
  const [isMandatory, setIsMandatory] = useState(true);
  const [errorKeys, setErrorKeys] = useState<readonly ErrorKey[]>([]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = CreateLaunchGateInputSchema.safeParse({
      category,
      title,
      stageId: defaultStageId,
      isMandatory,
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
    onCreate(result.data);
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-3 rounded-xl border border-accent-orbital/40 bg-surface-canvas p-4"
    >
      <h3 className="text-sm font-semibold text-text-primary">{cg.heading}</h3>

      {errorKeys.length > 0 && (
        <ul
          role="alert"
          className="list-disc pl-4 text-xs text-telemetry-scrub"
        >
          {errorKeys.map((key) => (
            <li key={key}>{cg.errors[key] ?? key}</li>
          ))}
        </ul>
      )}

      <div className="grid gap-3 md:grid-cols-[1fr_180px]">
        <div className="flex flex-col gap-1">
          <label
            htmlFor="gate-title-input"
            className="text-xs font-medium text-text-secondary"
          >
            {cg.titleLabel}
          </label>
          <input
            id="gate-title-input"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={cg.titlePlaceholder}
            className="min-h-9 rounded-lg border border-border-subtle bg-surface-panel px-3 text-sm text-text-primary placeholder:text-text-secondary/60"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label
            htmlFor="gate-category-select"
            className="text-xs font-medium text-text-secondary"
          >
            {cg.categoryLabel}
          </label>
          <select
            id="gate-category-select"
            value={category}
            onChange={(e) => setCategory(e.target.value as GateCategory)}
            className="min-h-9 rounded-lg border border-border-subtle bg-surface-panel px-3 text-sm text-text-primary"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {categories[cat]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-text-primary">
          <input
            type="checkbox"
            checked={isMandatory}
            onChange={(e) => setIsMandatory(e.target.checked)}
            className="h-4 w-4 accent-accent-orbital"
          />
          <span>{cg.mandatoryLabel}</span>
        </label>

        <div className="flex items-center gap-2">
          <CommandButton variant="ghost" onClick={onCancel}>
            {cg.cancel}
          </CommandButton>
          <CommandButton type="submit" variant="primary" disabled={isPending}>
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            <span>{cg.submit}</span>
          </CommandButton>
        </div>
      </div>
    </form>
  );
}
