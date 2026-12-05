"use client";

import { AlertTriangle, Database, Download, GitBranch, Search } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  buildSpaceportTraceabilityMatrix,
  serializeTraceabilityCsv,
  serializeTraceabilityJson,
} from "@/domain/traceability";
import type { Mission, MissionArtifact, TraceabilityPrefix } from "@/domain/types";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/get-dictionary";
import { useSpaceportStore } from "@/infrastructure/persistence/spaceport-store";
import { CommandButton } from "../ui/CommandButton";

interface TraceabilityMatrixViewProps {
  initialMissions: readonly Mission[];
  initialArtifacts: readonly MissionArtifact[];
  dict: Dictionary;
  lang: Locale;
  dataSource: "supabase" | "local-prototype";
  userEmail: string | null;
}

const PREFIX_OPTIONS: readonly ("ALL" | TraceabilityPrefix)[] = [
  "ALL",
  "REQ",
  "ADR",
  "BC",
  "TST",
];

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function TraceabilityMatrixView({
  initialMissions,
  initialArtifacts,
  dict,
  lang,
  dataSource,
  userEmail,
}: TraceabilityMatrixViewProps) {
  const store = useSpaceportStore(initialMissions);
  const isLiveSupabase = dataSource === "supabase";
  const missions = isLiveSupabase ? initialMissions : store.missions;
  const artifacts = isLiveSupabase ? initialArtifacts : store.artifacts;

  const [query, setQuery] = useState("");
  const [prefix, setPrefix] = useState<"ALL" | TraceabilityPrefix>("ALL");

  const matrix = useMemo(
    () => buildSpaceportTraceabilityMatrix(missions, artifacts),
    [missions, artifacts]
  );

  const filteredEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return matrix.entries.filter((entry) => {
      if (prefix !== "ALL" && entry.prefix !== prefix) return false;
      if (!q) return true;
      return (
        entry.ref.toLowerCase().includes(q) ||
        entry.missionCodes.some((c) => c.toLowerCase().includes(q)) ||
        entry.payloadCodes.some((c) => c.toLowerCase().includes(q)) ||
        entry.artifactTitles.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [matrix.entries, prefix, query]);

  const tr = dict.traceability;

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
      {/* Data Source Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface-panel px-4 py-2.5 text-xs">
        <span className="inline-flex items-center gap-2">
          <Database
            className={`h-4 w-4 ${
              isLiveSupabase ? "text-telemetry-go" : "text-accent-orbital"
            }`}
            aria-hidden="true"
          />
          <span className="font-mono font-medium text-text-primary">
            {isLiveSupabase ? dict.nav.liveDbBadge : dict.nav.prototypeBadge}
          </span>
          {userEmail && (
            <span className="text-text-secondary">· {userEmail}</span>
          )}
        </span>
        <Link
          href={`/${lang}/mission-control`}
          className="font-mono font-medium text-accent-orbital hover:underline"
        >
          {dict.nav.missionControl}
        </Link>
      </div>

      {/* Header */}
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-accent-orbital">
            <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{tr.eyebrow}</span>
          </span>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-text-primary">
            {tr.title}
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-text-secondary">
            {tr.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <CommandButton
            variant="secondary"
            onClick={() =>
              triggerDownload(
                "gestro-traceability-matrix.json",
                serializeTraceabilityJson(matrix),
                "application/json"
              )
            }
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{tr.exportJson}</span>
          </CommandButton>
          <CommandButton
            variant="primary"
            onClick={() =>
              triggerDownload(
                "gestro-traceability-matrix.csv",
                serializeTraceabilityCsv(matrix),
                "text/csv;charset=utf-8"
              )
            }
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{tr.exportCsv}</span>
          </CommandButton>
        </div>
      </header>

      {/* KPI Strip */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-border-subtle bg-surface-panel p-5">
          <span className="text-xs text-text-secondary">{tr.kpis.totalRefs}</span>
          <p className="tabular-telemetry mt-1 font-mono text-3xl font-bold text-text-primary">
            {matrix.entries.length}
          </p>
        </div>
        <div className="rounded-2xl border border-border-subtle bg-surface-panel p-5">
          <span className="text-xs text-text-secondary">
            {tr.kpis.coveragePercent}
          </span>
          <p className="tabular-telemetry mt-1 font-mono text-3xl font-bold text-telemetry-go">
            {matrix.coveragePercent}%
          </p>
        </div>
        <div className="rounded-2xl border border-border-subtle bg-surface-panel p-5">
          <span className="text-xs text-text-secondary">
            {tr.kpis.linkedArtifacts}
          </span>
          <p className="tabular-telemetry mt-1 font-mono text-3xl font-bold text-text-primary">
            {artifacts.length}
          </p>
        </div>
        <div className="rounded-2xl border border-border-subtle bg-surface-panel p-5">
          <span className="text-xs text-text-secondary">
            {tr.kpis.orphanPayloads}
          </span>
          <p className="tabular-telemetry mt-1 font-mono text-3xl font-bold text-text-primary">
            {matrix.orphanPayloads.length}
          </p>
        </div>
      </section>

      {/* Filters */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-surface-panel p-4">
        <div className="relative min-w-[240px] flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label={tr.searchPlaceholder}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tr.searchPlaceholder}
            className="min-h-9 w-full rounded-lg border border-border-subtle bg-surface-canvas pl-9 pr-3 font-mono text-xs text-text-primary placeholder:text-text-secondary/60"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {PREFIX_OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={prefix === option}
              onClick={() => setPrefix(option)}
              className={`min-h-8 rounded-lg border px-3 py-1 font-mono text-xs font-medium transition-colors ${
                prefix === option
                  ? "border-accent-orbital bg-accent-orbital text-accent-orbital-fg"
                  : "border-border-subtle bg-surface-canvas text-text-secondary hover:text-text-primary"
              }`}
            >
              {option === "ALL" ? tr.allPrefixes : option}
            </button>
          ))}
        </div>
      </section>

      {/* Matrix Table */}
      <section className="overflow-x-auto rounded-2xl border border-border-subtle bg-surface-panel p-4">
        {filteredEntries.length === 0 ? (
          <p className="p-4 text-center text-xs text-text-secondary">
            {tr.empty}
          </p>
        ) : (
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border-subtle font-mono text-text-secondary">
                <th className="py-2.5 pr-4">{tr.refColumn}</th>
                <th className="py-2.5 pr-4">{tr.prefixLabel}</th>
                <th className="py-2.5 pr-4">{tr.missionsColumn}</th>
                <th className="py-2.5 pr-4">{tr.payloadsColumn}</th>
                <th className="py-2.5 pr-4">{tr.artifactsColumn}</th>
                <th className="py-2.5 text-right">{tr.totalColumn}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle/60">
              {filteredEntries.map((entry) => (
                <tr key={entry.ref}>
                  <td className="py-3 pr-4 font-mono font-semibold text-accent-orbital">
                    {entry.ref}
                  </td>
                  <td className="py-3 pr-4 font-mono text-text-secondary">
                    {entry.prefix}
                  </td>
                  <td className="py-3 pr-4 font-mono text-text-primary">
                    {entry.missionCodes.join(", ")}
                  </td>
                  <td className="py-3 pr-4 font-mono text-text-primary">
                    {entry.payloadCodes.length > 0
                      ? entry.payloadCodes.join(", ")
                      : "—"}
                  </td>
                  <td className="py-3 pr-4 text-text-secondary">
                    {entry.artifactTitles.length > 0
                      ? entry.artifactTitles.join(", ")
                      : "—"}
                  </td>
                  <td className="tabular-telemetry py-3 text-right font-mono font-semibold text-text-primary">
                    {entry.totalLinks}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {/* Orphan Payloads */}
      <section className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-surface-panel p-6">
        <h2 className="inline-flex items-center gap-2 text-base font-semibold text-text-primary">
          <AlertTriangle
            className="h-4 w-4 text-telemetry-caution"
            aria-hidden="true"
          />
          <span>{tr.orphansHeading}</span>
        </h2>

        {matrix.orphanPayloads.length === 0 ? (
          <p className="rounded-xl border border-telemetry-go/40 bg-telemetry-go/5 px-4 py-3 text-xs text-telemetry-go">
            {tr.orphansEmpty}
          </p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {matrix.orphanPayloads.map((orphan) => (
              <li
                key={`${orphan.missionCode}-${orphan.payloadCode}`}
                className="flex items-center justify-between gap-2 rounded-xl border border-border-subtle bg-surface-canvas px-4 py-2.5 text-xs"
              >
                <span className="font-mono font-semibold text-accent-orbital">
                  {orphan.missionCode} · {orphan.payloadCode}
                </span>
                <span className="truncate text-text-secondary">
                  {orphan.title}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
