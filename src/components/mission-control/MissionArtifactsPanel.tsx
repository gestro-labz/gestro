"use client";

import { ExternalLink, FileCode2, PlusCircle, Trash2 } from "lucide-react";
import { useState } from "react";
import { CreateMissionArtifactInputSchema } from "@/application/validation/mission-schemas";
import type {
  ArtifactType,
  CreateMissionArtifactInput,
  LaunchGate,
  MissionArtifact,
} from "@/domain/types";
import type { Dictionary } from "@/i18n/get-dictionary";
import { CommandButton } from "../ui/CommandButton";

interface ArtifactActionResult {
  ok: boolean;
  error?: string;
}

interface MissionArtifactsPanelProps {
  artifacts: readonly MissionArtifact[];
  gates: readonly LaunchGate[];
  resolveGateTitle: (gate: LaunchGate) => string;
  dict: Dictionary;
  isPending?: boolean;
  onCreateArtifact: (
    input: CreateMissionArtifactInput
  ) => Promise<ArtifactActionResult> | ArtifactActionResult;
  onDeleteArtifact: (artifact: MissionArtifact) => Promise<void> | void;
}

const ARTIFACT_TYPES: readonly ArtifactType[] = [
  "spec",
  "adr",
  "diagram",
  "qa_report",
  "runbook",
  "evidence",
];

type ArtifactErrorKey =
  keyof Dictionary["missionControl"]["artifactsPanel"]["errors"];

function resolveArtifactError(
  dict: Dictionary,
  code: string | undefined
): string | null {
  if (!code) return null;
  const errors = dict.missionControl.artifactsPanel.errors;
  if (code in errors) {
    return errors[code as ArtifactErrorKey];
  }
  return code;
}

export function MissionArtifactsPanel({
  artifacts,
  gates,
  resolveGateTitle,
  dict,
  isPending = false,
  onCreateArtifact,
  onDeleteArtifact,
}: MissionArtifactsPanelProps) {
  const ap = dict.missionControl.artifactsPanel;
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [artifactType, setArtifactType] = useState<ArtifactType>("spec");
  const [artifactUrl, setArtifactUrl] = useState("");
  const [launchGateId, setLaunchGateId] = useState<string>("");
  const [traceabilityRef, setTraceabilityRef] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const gateById = new Map(gates.map((gate) => [gate.id, gate]));

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const candidate = {
      title: title.trim(),
      artifactType,
      artifactUrl: artifactUrl.trim(),
      launchGateId: launchGateId || null,
      traceabilityRef: traceabilityRef.trim(),
    };

    const parsed = CreateMissionArtifactInputSchema.safeParse(candidate);
    if (!parsed.success) {
      setFormError(resolveArtifactError(dict, parsed.error.issues[0]?.message));
      return;
    }

    const res = await onCreateArtifact(parsed.data);
    if (!res.ok) {
      setFormError(resolveArtifactError(dict, res.error));
      return;
    }

    setFormError(null);
    setTitle("");
    setArtifactType("spec");
    setArtifactUrl("");
    setLaunchGateId("");
    setTraceabilityRef("");
    setIsAddOpen(false);
  }

  return (
    <section
      aria-labelledby="artifacts-vault-heading"
      className="flex flex-col gap-4 rounded-2xl border border-border-subtle bg-surface-panel p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2
            id="artifacts-vault-heading"
            className="inline-flex items-center gap-2 text-lg font-semibold text-text-primary"
          >
            <FileCode2
              className="h-5 w-5 text-accent-orbital"
              aria-hidden="true"
            />
            <span>{ap.heading}</span>
          </h2>
          <p className="mt-1 text-sm text-text-secondary">{ap.subheading}</p>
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
          <span>{ap.addButton}</span>
        </CommandButton>
      </div>

      {isAddOpen && (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex flex-col gap-3 rounded-xl border border-accent-orbital/40 bg-surface-canvas p-4"
        >
          <h3 className="text-sm font-semibold text-text-primary">
            {ap.addHeading}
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
                htmlFor="artifact-title-input"
                className="text-xs font-medium text-text-secondary"
              >
                {ap.titleLabel}
              </label>
              <input
                id="artifact-title-input"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={ap.titlePlaceholder}
                className="min-h-9 rounded-lg border border-border-subtle bg-surface-panel px-3 text-sm text-text-primary placeholder:text-text-secondary/60"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="artifact-type-select"
                className="text-xs font-medium text-text-secondary"
              >
                {ap.typeLabel}
              </label>
              <select
                id="artifact-type-select"
                value={artifactType}
                onChange={(e) => setArtifactType(e.target.value as ArtifactType)}
                className="min-h-9 rounded-lg border border-border-subtle bg-surface-panel px-3 text-sm text-text-primary"
              >
                {ARTIFACT_TYPES.map((typeOption) => (
                  <option key={typeOption} value={typeOption}>
                    {ap.types[typeOption]}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1 md:col-span-2">
              <label
                htmlFor="artifact-url-input"
                className="text-xs font-medium text-text-secondary"
              >
                {ap.urlLabel}
              </label>
              <input
                id="artifact-url-input"
                type="url"
                required
                value={artifactUrl}
                onChange={(e) => setArtifactUrl(e.target.value)}
                placeholder={ap.urlPlaceholder}
                className="min-h-9 rounded-lg border border-border-subtle bg-surface-panel px-3 font-mono text-sm text-text-primary placeholder:text-text-secondary/60"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="artifact-gate-select"
                className="text-xs font-medium text-text-secondary"
              >
                {ap.gateLabel}
              </label>
              <select
                id="artifact-gate-select"
                value={launchGateId}
                onChange={(e) => setLaunchGateId(e.target.value)}
                className="min-h-9 rounded-lg border border-border-subtle bg-surface-panel px-3 text-sm text-text-primary"
              >
                <option value="">{ap.noGateOption}</option>
                {gates.map((gate) => (
                  <option key={gate.id} value={gate.id}>
                    {resolveGateTitle(gate)}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="artifact-trace-input"
                className="text-xs font-medium text-text-secondary"
              >
                {ap.traceabilityLabel}
              </label>
              <input
                id="artifact-trace-input"
                type="text"
                value={traceabilityRef}
                onChange={(e) => setTraceabilityRef(e.target.value)}
                placeholder={ap.traceabilityPlaceholder}
                className="min-h-9 rounded-lg border border-border-subtle bg-surface-panel px-3 font-mono text-sm text-text-primary placeholder:text-text-secondary/60"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <CommandButton type="submit" variant="primary" disabled={isPending}>
              {ap.submit}
            </CommandButton>
            <CommandButton
              type="button"
              variant="ghost"
              disabled={isPending}
              onClick={() => setIsAddOpen(false)}
            >
              {ap.cancel}
            </CommandButton>
          </div>
        </form>
      )}

      {artifacts.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border-subtle p-4 text-xs text-text-secondary">
          {ap.empty}
        </p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {artifacts.map((artifact) => {
            const linkedGate = artifact.launchGateId
              ? gateById.get(artifact.launchGateId)
              : undefined;

            return (
              <li
                key={artifact.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-border-subtle bg-surface-canvas p-4"
              >
                <div className="flex flex-col gap-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded bg-surface-elevated px-2 py-0.5 font-mono text-[11px] font-semibold text-accent-orbital">
                      {ap.types[artifact.artifactType]}
                    </span>
                    {artifact.traceabilityRef && (
                      <span className="rounded border border-border-subtle bg-surface-panel px-2 py-0.5 font-mono text-[11px] text-text-secondary">
                        {artifact.traceabilityRef}
                      </span>
                    )}
                  </div>
                  <h3 className="text-sm font-semibold text-text-primary">
                    {artifact.title}
                  </h3>
                  {linkedGate && (
                    <span className="text-xs text-text-secondary">
                      {resolveGateTitle(linkedGate)}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle/70 pt-2">
                  <a
                    href={artifact.artifactUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-mono text-xs text-accent-orbital hover:underline"
                  >
                    <span>{ap.openLink}</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>

                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => void onDeleteArtifact(artifact)}
                    aria-label={`${ap.deleteButton}: ${artifact.title}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border-subtle bg-surface-panel text-text-secondary transition-colors hover:border-telemetry-scrub hover:text-telemetry-scrub disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
