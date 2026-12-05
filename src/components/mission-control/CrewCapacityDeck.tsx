import { Pencil, PlusCircle, Trash2, Users } from "lucide-react";
import { useState } from "react";
import {
  CreateCrewMemberInputSchema,
  UpdateCrewMemberInputSchema,
} from "@/application/validation/mission-schemas";
import type {
  CreateCrewMemberInput,
  CrewUtilization,
  GateStatus,
  SpaceportRole,
  UpdateCrewMemberInput,
} from "@/domain/types";
import type { Dictionary } from "@/i18n/get-dictionary";
import { CommandButton } from "../ui/CommandButton";
import { TelemetryBadge } from "../ui/TelemetryBadge";

interface CrewActionResult {
  ok: boolean;
  error?: string;
}

interface CrewCapacityDeckProps {
  utilization: readonly CrewUtilization[];
  dict: Dictionary;
  isPending?: boolean;
  onAddCrew?: (
    input: CreateCrewMemberInput
  ) => Promise<CrewActionResult> | CrewActionResult;
  onUpdateCrew?: (
    memberId: string,
    input: UpdateCrewMemberInput
  ) => Promise<CrewActionResult> | CrewActionResult;
  onDeleteCrew?: (
    memberId: string,
    callsign: string
  ) => Promise<CrewActionResult> | CrewActionResult;
}

const ROLE_ORDER: readonly SpaceportRole[] = [
  "commander",
  "flight_director",
  "architect",
  "crew",
  "qa_officer",
  "observer",
];

const BAR_COLORS: Record<GateStatus, string> = {
  go: "bg-telemetry-go",
  hold: "bg-telemetry-caution",
  scrub: "bg-telemetry-scrub",
};

type CrewErrorKey = keyof Dictionary["missionControl"]["crewPanel"]["errors"];

function resolveCrewError(
  dict: Dictionary,
  code: string | undefined
): string | null {
  if (!code) return null;
  const errors = dict.missionControl.crewPanel.errors;
  if (code in errors) {
    return errors[code as CrewErrorKey];
  }
  return code;
}

export function CrewCapacityDeck({
  utilization,
  dict,
  isPending = false,
  onAddCrew,
  onUpdateCrew,
  onDeleteCrew,
}: CrewCapacityDeckProps) {
  const cp = dict.missionControl.crewPanel;
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [addCallsign, setAddCallsign] = useState("");
  const [addRole, setAddRole] = useState<SpaceportRole>("crew");
  const [addCapacity, setAddCapacity] = useState("10");
  const [addError, setAddError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editCallsign, setEditCallsign] = useState("");
  const [editRole, setEditRole] = useState<SpaceportRole>("crew");
  const [editCapacity, setEditCapacity] = useState("10");
  const [editError, setEditError] = useState<string | null>(null);

  async function handleAddSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!onAddCrew) return;

    const candidate = {
      callsign: addCallsign.trim(),
      role: addRole,
      maxCapacityPoints: Number(addCapacity),
    };
    const parsed = CreateCrewMemberInputSchema.safeParse(candidate);
    if (!parsed.success) {
      setAddError(resolveCrewError(dict, parsed.error.issues[0]?.message));
      return;
    }

    const res = await onAddCrew(parsed.data);
    if (!res.ok) {
      setAddError(resolveCrewError(dict, res.error));
      return;
    }

    setAddError(null);
    setAddCallsign("");
    setAddRole("crew");
    setAddCapacity("10");
    setIsAddOpen(false);
  }

  function startEdit(entry: CrewUtilization) {
    setEditingId(entry.member.id);
    setEditCallsign(entry.member.callsign);
    setEditRole(entry.member.role);
    setEditCapacity(String(entry.member.maxCapacityPoints));
    setEditError(null);
  }

  async function handleEditSubmit(event: React.FormEvent, memberId: string) {
    event.preventDefault();
    if (!onUpdateCrew) return;

    const candidate = {
      callsign: editCallsign.trim(),
      role: editRole,
      maxCapacityPoints: Number(editCapacity),
    };
    const parsed = UpdateCrewMemberInputSchema.safeParse(candidate);
    if (!parsed.success) {
      setEditError(resolveCrewError(dict, parsed.error.issues[0]?.message));
      return;
    }

    const res = await onUpdateCrew(memberId, parsed.data);
    if (!res.ok) {
      setEditError(resolveCrewError(dict, res.error));
      return;
    }

    setEditError(null);
    setEditingId(null);
  }

  async function handleDelete(entry: CrewUtilization) {
    if (!onDeleteCrew) return;
    const res = await onDeleteCrew(entry.member.id, entry.member.callsign);
    if (!res.ok) {
      setEditError(resolveCrewError(dict, res.error));
    }
  }

  return (
    <section
      aria-labelledby="crew-capacity-heading"
      className="flex flex-col gap-4 rounded-2xl border border-border-subtle bg-surface-panel p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2
            id="crew-capacity-heading"
            className="inline-flex items-center gap-2 text-lg font-semibold text-text-primary"
          >
            <Users className="h-5 w-5 text-accent-orbital" aria-hidden="true" />
            <span>{cp.heading}</span>
          </h2>
          <p className="mt-1 text-sm text-text-secondary">{cp.subheading}</p>
        </div>

        {onAddCrew && (
          <CommandButton
            variant="secondary"
            disabled={isPending}
            onClick={() => {
              setIsAddOpen((prev) => !prev);
              setAddError(null);
            }}
          >
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            <span>{cp.addButton}</span>
          </CommandButton>
        )}
      </div>

      {isAddOpen && onAddCrew && (
        <form
          onSubmit={handleAddSubmit}
          className="flex flex-col gap-3 rounded-xl border border-accent-orbital/40 bg-surface-canvas p-4"
        >
          <h3 className="text-sm font-semibold text-text-primary">
            {cp.addHeading}
          </h3>
          {addError && (
            <p
              role="alert"
              className="rounded-lg border border-telemetry-scrub/50 bg-telemetry-scrub/10 px-3 py-2 text-xs text-telemetry-scrub"
            >
              {addError}
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="flex flex-col gap-1">
              <label
                htmlFor="add-crew-callsign"
                className="text-xs font-medium text-text-secondary"
              >
                {cp.callsignLabel}
              </label>
              <input
                id="add-crew-callsign"
                type="text"
                required
                value={addCallsign}
                onChange={(e) => setAddCallsign(e.target.value)}
                placeholder={cp.callsignPlaceholder}
                className="min-h-9 rounded-lg border border-border-subtle bg-surface-panel px-3 font-mono text-sm text-text-primary placeholder:text-text-secondary/60"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="add-crew-role"
                className="text-xs font-medium text-text-secondary"
              >
                {cp.roleLabel}
              </label>
              <select
                id="add-crew-role"
                value={addRole}
                onChange={(e) => setAddRole(e.target.value as SpaceportRole)}
                className="min-h-9 rounded-lg border border-border-subtle bg-surface-panel px-3 text-sm text-text-primary"
              >
                {ROLE_ORDER.map((role) => (
                  <option key={role} value={role}>
                    {cp.roles[role]}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="add-crew-capacity"
                className="text-xs font-medium text-text-secondary"
              >
                {cp.capacityInputLabel}
              </label>
              <input
                id="add-crew-capacity"
                type="number"
                min={1}
                max={50}
                required
                value={addCapacity}
                onChange={(e) => setAddCapacity(e.target.value)}
                className="min-h-9 rounded-lg border border-border-subtle bg-surface-panel px-3 font-mono text-sm text-text-primary"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <CommandButton type="submit" variant="primary" disabled={isPending}>
              {cp.saveAdd}
            </CommandButton>
            <CommandButton
              type="button"
              variant="ghost"
              disabled={isPending}
              onClick={() => setIsAddOpen(false)}
            >
              {cp.cancel}
            </CommandButton>
          </div>
        </form>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {utilization.map((entry) => {
          const barWidth = Math.min(100, Math.max(0, entry.utilizationPercent));
          const badgeLabel = entry.isOverAllocated
            ? cp.overAllocatedBadge
            : `${entry.utilizationPercent}%`;
          const isEditing = editingId === entry.member.id;

          return (
            <article
              key={entry.member.id}
              className="flex flex-col gap-3 rounded-xl border border-border-subtle bg-surface-canvas p-4"
            >
              {isEditing && onUpdateCrew ? (
                <form
                  onSubmit={(e) => handleEditSubmit(e, entry.member.id)}
                  className="flex flex-col gap-2.5"
                >
                  {editError && (
                    <p
                      role="alert"
                      className="rounded border border-telemetry-scrub/50 bg-telemetry-scrub/10 px-2 py-1 text-[11px] text-telemetry-scrub"
                    >
                      {editError}
                    </p>
                  )}
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor={`edit-crew-callsign-${entry.member.id}`}
                      className="text-[11px] font-medium text-text-secondary"
                    >
                      {cp.callsignLabel}
                    </label>
                    <input
                      id={`edit-crew-callsign-${entry.member.id}`}
                      type="text"
                      required
                      value={editCallsign}
                      onChange={(e) => setEditCallsign(e.target.value)}
                      className="min-h-8 rounded border border-border-subtle bg-surface-panel px-2 font-mono text-xs text-text-primary"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor={`edit-crew-role-${entry.member.id}`}
                      className="text-[11px] font-medium text-text-secondary"
                    >
                      {cp.roleLabel}
                    </label>
                    <select
                      id={`edit-crew-role-${entry.member.id}`}
                      value={editRole}
                      onChange={(e) =>
                        setEditRole(e.target.value as SpaceportRole)
                      }
                      className="min-h-8 rounded border border-border-subtle bg-surface-panel px-2 text-xs text-text-primary"
                    >
                      {ROLE_ORDER.map((role) => (
                        <option key={role} value={role}>
                          {cp.roles[role]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor={`edit-crew-capacity-${entry.member.id}`}
                      className="text-[11px] font-medium text-text-secondary"
                    >
                      {cp.capacityInputLabel}
                    </label>
                    <input
                      id={`edit-crew-capacity-${entry.member.id}`}
                      type="number"
                      min={1}
                      max={50}
                      required
                      value={editCapacity}
                      onChange={(e) => setEditCapacity(e.target.value)}
                      className="min-h-8 rounded border border-border-subtle bg-surface-panel px-2 font-mono text-xs text-text-primary"
                    />
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <CommandButton
                      type="submit"
                      variant="primary"
                      disabled={isPending}
                      className="min-h-8 px-2.5 text-xs"
                    >
                      {cp.saveEdit}
                    </CommandButton>
                    <CommandButton
                      type="button"
                      variant="ghost"
                      disabled={isPending}
                      onClick={() => setEditingId(null)}
                      className="min-h-8 px-2.5 text-xs"
                    >
                      {cp.cancel}
                    </CommandButton>
                  </div>
                </form>
              ) : (
                <>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-mono text-sm font-semibold text-text-primary">
                        {entry.member.callsign}
                      </h3>
                      <p className="mt-0.5 text-xs text-text-secondary">
                        {cp.roles[entry.member.role]}
                      </p>
                      {entry.member.isLinkedAccount && (
                        <span className="mt-1 inline-block rounded bg-accent-orbital/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-accent-orbital">
                          {cp.linkedBadge}
                        </span>
                      )}
                    </div>
                    <TelemetryBadge
                      status={entry.telemetryState}
                      label={badgeLabel}
                    />
                  </div>

                  <div
                    role="meter"
                    aria-label={`${entry.member.callsign} ${cp.capacityLabel}`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={entry.utilizationPercent}
                    aria-valuetext={`${entry.activePoints}/${entry.member.maxCapacityPoints} pts (${entry.utilizationPercent}%)`}
                    className="h-2 w-full overflow-hidden rounded-full bg-surface-elevated"
                  >
                    <div
                      className={`h-full rounded-full transition-[width] duration-200 ${BAR_COLORS[entry.telemetryState]}`}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs text-text-secondary">
                    <span className="tabular-telemetry font-mono">
                      {cp.capacityLabel}: {entry.activePoints}/
                      {entry.member.maxCapacityPoints}{" "}
                      {dict.missionControl.payloadActions.pointsShort}
                    </span>
                    <span className="tabular-telemetry font-mono">
                      {cp.activePayloadsLabel}: {entry.activePayloadCount}
                    </span>
                  </div>

                  {(onUpdateCrew || onDeleteCrew) && (
                    <div className="flex items-center justify-end gap-1.5 border-t border-border-subtle/70 pt-2">
                      {onUpdateCrew && (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => startEdit(entry)}
                          aria-label={`${cp.editButton}: ${entry.member.callsign}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border-subtle bg-surface-panel text-text-secondary transition-colors hover:border-accent-orbital hover:text-text-primary disabled:opacity-50"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                      {onDeleteCrew && !entry.member.isLinkedAccount && (
                        <button
                          type="button"
                          disabled={isPending || utilization.length <= 1}
                          onClick={() => void handleDelete(entry)}
                          aria-label={`${cp.deleteButton}: ${entry.member.callsign}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border-subtle bg-surface-panel text-text-secondary transition-colors hover:border-telemetry-scrub hover:text-telemetry-scrub disabled:opacity-40"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  )}
                </>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
