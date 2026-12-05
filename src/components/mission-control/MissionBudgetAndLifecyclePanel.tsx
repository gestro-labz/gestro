"use client";

import { Coins, Compass, Pencil } from "lucide-react";
import { useState } from "react";
import { UpdateMissionBudgetInputSchema } from "@/application/validation/mission-schemas";
import { calculateMissionBudgetTelemetry } from "@/domain/telemetry";
import type {
  BudgetCurrency,
  Mission,
  MissionStatus,
  UpdateMissionBudgetInput,
} from "@/domain/types";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/get-dictionary";
import { CommandButton } from "../ui/CommandButton";
import { TelemetryBadge } from "../ui/TelemetryBadge";

interface ActionResult {
  ok: boolean;
  error?: string;
}

interface MissionBudgetAndLifecyclePanelProps {
  mission: Mission;
  lang: Locale;
  dict: Dictionary;
  isPending?: boolean;
  onTransitionStatus: (
    nextStatus: MissionStatus
  ) => Promise<ActionResult> | ActionResult;
  onUpdateBudget: (
    input: UpdateMissionBudgetInput
  ) => Promise<ActionResult> | ActionResult;
}

const MISSION_STATUSES: readonly MissionStatus[] = [
  "pre_launch",
  "countdown",
  "in_orbit",
  "mission_complete",
  "scrubbed",
];

const CURRENCIES: readonly BudgetCurrency[] = ["USD", "BRL", "EUR"];

function formatCurrencyCents(
  cents: number,
  currency: BudgetCurrency,
  lang: Locale
): string {
  return new Intl.NumberFormat(lang, {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(cents / 100);
}

type LifecycleErrorKey =
  keyof Dictionary["missionControl"]["lifecyclePanel"]["errors"];

function resolveLifecycleError(
  dict: Dictionary,
  code: string | undefined
): string | null {
  if (!code) return null;
  const errors = dict.missionControl.lifecyclePanel.errors;
  if (code in errors) {
    return errors[code as LifecycleErrorKey];
  }
  return code;
}

export function MissionBudgetAndLifecyclePanel({
  mission,
  lang,
  dict,
  isPending = false,
  onTransitionStatus,
  onUpdateBudget,
}: MissionBudgetAndLifecyclePanelProps) {
  const lp = dict.missionControl.lifecyclePanel;
  const budgetTelemetry = calculateMissionBudgetTelemetry(mission);

  const [lifecycleError, setLifecycleError] = useState<string | null>(null);
  const [isEditingBudget, setIsEditingBudget] = useState(false);
  const [plannedInput, setPlannedInput] = useState(
    String(Math.round(budgetTelemetry.plannedCents / 100))
  );
  const [spentInput, setSpentInput] = useState(
    String(Math.round(budgetTelemetry.spentCents / 100))
  );
  const [currencyInput, setCurrencyInput] = useState<BudgetCurrency>(
    budgetTelemetry.currency
  );
  const [plannedEffortInput, setPlannedEffortInput] = useState(
    String(budgetTelemetry.plannedEffortPoints)
  );
  const [budgetError, setBudgetError] = useState<string | null>(null);

  async function handleStatusClick(status: MissionStatus) {
    if (status === mission.status) return;
    const res = await onTransitionStatus(status);
    if (!res.ok) {
      setLifecycleError(resolveLifecycleError(dict, res.error));
      return;
    }
    setLifecycleError(null);
  }

  function openBudgetEditor() {
    setPlannedInput(String(Math.round(budgetTelemetry.plannedCents / 100)));
    setSpentInput(String(Math.round(budgetTelemetry.spentCents / 100)));
    setCurrencyInput(budgetTelemetry.currency);
    setPlannedEffortInput(String(budgetTelemetry.plannedEffortPoints));
    setBudgetError(null);
    setIsEditingBudget(true);
  }

  async function handleBudgetSubmit(event: React.FormEvent) {
    event.preventDefault();
    const plannedUnits = Number(plannedInput);
    const spentUnits = Number(spentInput);
    const plannedPts = Number(plannedEffortInput);

    const candidate = {
      plannedCents: Number.isFinite(plannedUnits)
        ? Math.round(plannedUnits * 100)
        : -1,
      spentCents: Number.isFinite(spentUnits)
        ? Math.round(spentUnits * 100)
        : -1,
      currency: currencyInput,
      plannedEffortPoints: Number.isFinite(plannedPts) ? plannedPts : -1,
    };

    const parsed = UpdateMissionBudgetInputSchema.safeParse(candidate);
    if (!parsed.success) {
      setBudgetError(resolveLifecycleError(dict, parsed.error.issues[0]?.message));
      return;
    }

    const res = await onUpdateBudget(parsed.data);
    if (!res.ok) {
      setBudgetError(resolveLifecycleError(dict, res.error));
      return;
    }

    setBudgetError(null);
    setIsEditingBudget(false);
  }

  const variancePrefix = budgetTelemetry.effortVariancePoints > 0 ? "+" : "";

  return (
    <section
      aria-labelledby="lifecycle-budget-heading"
      className="flex flex-col gap-4 rounded-2xl border border-border-subtle bg-surface-panel p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2
            id="lifecycle-budget-heading"
            className="inline-flex items-center gap-2 text-lg font-semibold text-text-primary"
          >
            <Compass
              className="h-5 w-5 text-accent-orbital"
              aria-hidden="true"
            />
            <span>{lp.heading}</span>
          </h2>
          <p className="mt-1 text-sm text-text-secondary">{lp.subheading}</p>
        </div>

        <CommandButton
          variant="secondary"
          disabled={isPending}
          onClick={() => {
            if (isEditingBudget) {
              setIsEditingBudget(false);
            } else {
              openBudgetEditor();
            }
          }}
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{lp.editBudgetButton}</span>
        </CommandButton>
      </div>

      {/* Mission Lifecycle State Machine Controls */}
      <div className="flex flex-wrap items-center gap-2">
        {MISSION_STATUSES.map((status) => {
          const isActive = mission.status === status;
          return (
            <button
              key={status}
              type="button"
              disabled={isPending}
              aria-pressed={isActive}
              onClick={() => void handleStatusClick(status)}
              className={`min-h-8 rounded-lg border px-3 py-1 font-mono text-xs font-medium transition-colors ${
                isActive
                  ? "border-accent-orbital bg-accent-orbital text-accent-orbital-fg"
                  : "border-border-subtle bg-surface-canvas text-text-secondary hover:border-accent-orbital/60 hover:text-text-primary"
              }`}
            >
              {lp.statuses[status]}
            </button>
          );
        })}
      </div>

      {lifecycleError && (
        <p
          role="alert"
          className="rounded-xl border border-telemetry-scrub/50 bg-telemetry-scrub/10 px-4 py-2.5 text-xs text-telemetry-scrub"
        >
          {lifecycleError}
        </p>
      )}

      {/* Budget & Effort Envelope Telemetry Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-border-subtle bg-surface-canvas p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-text-secondary">
              {lp.plannedBudgetLabel}
            </span>
            <Coins
              className="h-4 w-4 text-accent-orbital"
              aria-hidden="true"
            />
          </div>
          <p className="tabular-telemetry mt-1 font-mono text-lg font-semibold text-text-primary">
            {formatCurrencyCents(
              budgetTelemetry.plannedCents,
              budgetTelemetry.currency,
              lang
            )}
          </p>
        </div>

        <div className="rounded-xl border border-border-subtle bg-surface-canvas p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-text-secondary">
              {lp.spentBudgetLabel}
            </span>
            <TelemetryBadge
              status={budgetTelemetry.telemetryState}
              label={`${budgetTelemetry.budgetUtilizationPercent}%`}
            />
          </div>
          <p className="tabular-telemetry mt-1 font-mono text-lg font-semibold text-text-primary">
            {formatCurrencyCents(
              budgetTelemetry.spentCents,
              budgetTelemetry.currency,
              lang
            )}
          </p>
        </div>

        <div className="rounded-xl border border-border-subtle bg-surface-canvas p-4">
          <span className="text-xs text-text-secondary">
            {lp.plannedEffortLabel} / {lp.allocatedEffortLabel}
          </span>
          <p className="tabular-telemetry mt-1 font-mono text-lg font-semibold text-text-primary">
            {budgetTelemetry.allocatedEffortPoints} /{" "}
            {budgetTelemetry.plannedEffortPoints}{" "}
            {dict.missionControl.payloadActions.pointsShort}
          </p>
        </div>

        <div className="rounded-xl border border-border-subtle bg-surface-canvas p-4">
          <span className="text-xs text-text-secondary">{lp.varianceLabel}</span>
          <p className="tabular-telemetry mt-1 font-mono text-lg font-semibold text-text-primary">
            {variancePrefix}
            {budgetTelemetry.effortVariancePoints}{" "}
            {dict.missionControl.payloadActions.pointsShort}
          </p>
        </div>
      </div>

      {isEditingBudget && (
        <form
          onSubmit={handleBudgetSubmit}
          noValidate
          className="flex flex-col gap-3 rounded-xl border border-accent-orbital/40 bg-surface-canvas p-4"
        >
          <h3 className="text-sm font-semibold text-text-primary">
            {lp.budgetHeading}
          </h3>
          {budgetError && (
            <p
              role="alert"
              className="rounded-lg border border-telemetry-scrub/50 bg-telemetry-scrub/10 px-3 py-2 text-xs text-telemetry-scrub"
            >
              {budgetError}
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex flex-col gap-1">
              <label
                htmlFor="budget-planned-input"
                className="text-xs font-medium text-text-secondary"
              >
                {lp.plannedBudgetLabel}
              </label>
              <input
                id="budget-planned-input"
                type="number"
                min={0}
                value={plannedInput}
                onChange={(e) => setPlannedInput(e.target.value)}
                className="min-h-9 rounded-lg border border-border-subtle bg-surface-panel px-3 font-mono text-sm text-text-primary"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="budget-spent-input"
                className="text-xs font-medium text-text-secondary"
              >
                {lp.spentBudgetLabel}
              </label>
              <input
                id="budget-spent-input"
                type="number"
                min={0}
                value={spentInput}
                onChange={(e) => setSpentInput(e.target.value)}
                className="min-h-9 rounded-lg border border-border-subtle bg-surface-panel px-3 font-mono text-sm text-text-primary"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="budget-currency-select"
                className="text-xs font-medium text-text-secondary"
              >
                {lp.currencyLabel}
              </label>
              <select
                id="budget-currency-select"
                value={currencyInput}
                onChange={(e) =>
                  setCurrencyInput(e.target.value as BudgetCurrency)
                }
                className="min-h-9 rounded-lg border border-border-subtle bg-surface-panel px-3 font-mono text-sm text-text-primary"
              >
                {CURRENCIES.map((cur) => (
                  <option key={cur} value={cur}>
                    {cur}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="budget-effort-input"
                className="text-xs font-medium text-text-secondary"
              >
                {lp.plannedEffortLabel}
              </label>
              <input
                id="budget-effort-input"
                type="number"
                min={0}
                max={1000}
                value={plannedEffortInput}
                onChange={(e) => setPlannedEffortInput(e.target.value)}
                className="min-h-9 rounded-lg border border-border-subtle bg-surface-panel px-3 font-mono text-sm text-text-primary"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <CommandButton type="submit" variant="primary" disabled={isPending}>
              {lp.saveBudgetButton}
            </CommandButton>
            <CommandButton
              type="button"
              variant="ghost"
              disabled={isPending}
              onClick={() => setIsEditingBudget(false)}
            >
              {lp.cancel}
            </CommandButton>
          </div>
        </form>
      )}
    </section>
  );
}
