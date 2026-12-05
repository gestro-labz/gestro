"use client";

import { useCallback, useSyncExternalStore } from "react";
import {
  addCrewMember,
  DEFAULT_SPACEPORT_CREW,
  removeCrewMember,
  updateCrewMember,
} from "@/domain/crew";
import {
  addMissionArtifact,
  DEFAULT_PROTOTYPE_ARTIFACTS,
  removeMissionArtifact,
} from "@/domain/milestones";
import { createAuditEvent, createMission } from "@/domain/operations";
import type {
  AuditAction,
  AuditEvent,
  CreateCrewMemberInput,
  CreateGateWebhookInput,
  CreateMissionArtifactInput,
  CreateMissionInput,
  CrewMember,
  GateStatus,
  GateWebhook,
  GateWebhookDelivery,
  Mission,
  MissionArtifact,
  UpdateCrewMemberInput,
} from "@/domain/types";
import {
  addGateWebhook,
  recordGateNotificationDelivery,
  removeGateWebhook,
  shouldDispatchWebhook,
  toggleGateWebhook,
} from "@/domain/webhooks";

export interface SpaceportState {
  missions: readonly Mission[];
  activeMissionId: string;
  auditEvents: readonly AuditEvent[];
  crew: readonly CrewMember[];
  webhooks: readonly GateWebhook[];
  webhookDeliveries: readonly GateWebhookDelivery[];
  artifacts: readonly MissionArtifact[];
}

export const SPACEPORT_STORAGE_KEY = "gestro-spaceport-v1";
const STORE_CHANGE_EVENT = "gestro-spaceport-change";

const defaultStateCache = new WeakMap<readonly Mission[], SpaceportState>();
let lastRawSnapshot: string | null = null;
let lastParsedSnapshot: SpaceportState | null = null;

function getDefaultState(initialMissions: readonly Mission[]): SpaceportState {
  const cached = defaultStateCache.get(initialMissions);
  if (cached) return cached;

  const fallback: SpaceportState = {
    missions: initialMissions,
    activeMissionId: initialMissions[0]?.id ?? "",
    auditEvents: [],
    crew: DEFAULT_SPACEPORT_CREW,
    webhooks: [],
    webhookDeliveries: [],
    artifacts: DEFAULT_PROTOTYPE_ARTIFACTS,
  };
  defaultStateCache.set(initialMissions, fallback);
  return fallback;
}

function readClientSnapshot(initialMissions: readonly Mission[]): SpaceportState {
  if (typeof window === "undefined") {
    return getDefaultState(initialMissions);
  }

  const raw = window.localStorage.getItem(SPACEPORT_STORAGE_KEY);
  if (!raw) {
    return getDefaultState(initialMissions);
  }

  if (raw === lastRawSnapshot && lastParsedSnapshot) {
    return lastParsedSnapshot;
  }

  try {
    const parsed = JSON.parse(raw) as Partial<SpaceportState>;
    if (
      Array.isArray(parsed.missions) &&
      parsed.missions.length > 0 &&
      typeof parsed.activeMissionId === "string"
    ) {
      const normalized: SpaceportState = {
        missions: parsed.missions,
        activeMissionId: parsed.activeMissionId,
        auditEvents: Array.isArray(parsed.auditEvents) ? parsed.auditEvents : [],
        crew:
          Array.isArray(parsed.crew) && parsed.crew.length > 0
            ? parsed.crew
            : DEFAULT_SPACEPORT_CREW,
        webhooks: Array.isArray(parsed.webhooks) ? parsed.webhooks : [],
        webhookDeliveries: Array.isArray(parsed.webhookDeliveries)
          ? parsed.webhookDeliveries
          : [],
        artifacts: Array.isArray(parsed.artifacts)
          ? parsed.artifacts
          : DEFAULT_PROTOTYPE_ARTIFACTS,
      };
      lastRawSnapshot = raw;
      lastParsedSnapshot = normalized;
      return normalized;
    }
  } catch {
    // Corrupted localStorage falls back cleanly to initial fixtures.
  }

  return getDefaultState(initialMissions);
}

function writeClientState(next: SpaceportState) {
  const raw = JSON.stringify(next);
  lastRawSnapshot = raw;
  lastParsedSnapshot = next;
  window.localStorage.setItem(SPACEPORT_STORAGE_KEY, raw);
  window.dispatchEvent(new Event(STORE_CHANGE_EVENT));
}

function subscribeSpaceport(callback: () => void) {
  window.addEventListener(STORE_CHANGE_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(STORE_CHANGE_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

export function clearSpaceportStorageCache() {
  lastRawSnapshot = null;
  lastParsedSnapshot = null;
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(SPACEPORT_STORAGE_KEY);
  }
}

export function useSpaceportStore(initialMissions: readonly Mission[]) {
  const getSnapshot = useCallback(
    () => readClientSnapshot(initialMissions),
    [initialMissions]
  );
  const getServerSnapshot = useCallback(
    () => getDefaultState(initialMissions),
    [initialMissions]
  );

  const state = useSyncExternalStore(
    subscribeSpaceport,
    getSnapshot,
    getServerSnapshot
  );

  const selectMission = useCallback(
    (missionId: string) => {
      const current = readClientSnapshot(initialMissions);
      if (!current.missions.some((m) => m.id === missionId)) return;
      writeClientState({
        ...current,
        activeMissionId: missionId,
      });
    },
    [initialMissions]
  );

  const updateMission = useCallback(
    (
      missionId: string,
      updater: (mission: Mission) => Mission,
      audit?: { action: AuditAction; entityCode: string; detail: string }
    ) => {
      const current = readClientSnapshot(initialMissions);
      const nextMissions = current.missions.map((m) =>
        m.id === missionId ? updater(m) : m
      );
      const nextEvents = audit
        ? [
            createAuditEvent({
              id: `evt-${Date.now()}-${audit.entityCode}`,
              timestampIso: new Date().toISOString(),
              actorCallsign: "FlightDir-01",
              action: audit.action,
              entityCode: audit.entityCode,
              detail: audit.detail,
            }),
            ...current.auditEvents.slice(0, 29),
          ]
        : current.auditEvents;

      writeClientState({
        ...current,
        missions: nextMissions,
        auditEvents: nextEvents,
      });
    },
    [initialMissions]
  );

  const addMission = useCallback(
    (input: CreateMissionInput) => {
      const current = readClientSnapshot(initialMissions);
      const created = createMission(current.missions, input);
      const nextEvents = [
        createAuditEvent({
          id: `evt-${Date.now()}-${created.missionCode}`,
          timestampIso: new Date().toISOString(),
          actorCallsign: "FlightDir-01",
          action: "mission_created",
          entityCode: created.missionCode,
          detail: created.customTitle ?? "",
        }),
        ...current.auditEvents.slice(0, 29),
      ];

      writeClientState({
        ...current,
        missions: [...current.missions, created],
        activeMissionId: created.id,
        auditEvents: nextEvents,
      });

      return created;
    },
    [initialMissions]
  );

  const addCrew = useCallback(
    (input: CreateCrewMemberInput) => {
      const current = readClientSnapshot(initialMissions);
      const res = addCrewMember(current.crew, input);
      if (!res.ok || !res.member) return res;

      const auditEvent = createAuditEvent({
        id: `evt-${Date.now()}-${res.member.callsign}`,
        timestampIso: new Date().toISOString(),
        actorCallsign: "FlightDir-01",
        action: "crew_added",
        entityCode: res.member.callsign,
        detail: `${res.member.role} (${res.member.maxCapacityPoints} pts)`,
      });

      writeClientState({
        ...current,
        crew: res.crew,
        auditEvents: [auditEvent, ...current.auditEvents.slice(0, 29)],
      });
      return res;
    },
    [initialMissions]
  );

  const updateCrew = useCallback(
    (memberId: string, input: UpdateCrewMemberInput) => {
      const current = readClientSnapshot(initialMissions);
      const res = updateCrewMember(current.crew, memberId, input);
      if (!res.ok || !res.member) return res;

      const auditEvent = createAuditEvent({
        id: `evt-${Date.now()}-${res.member.callsign}`,
        timestampIso: new Date().toISOString(),
        actorCallsign: "FlightDir-01",
        action: "crew_updated",
        entityCode: res.member.callsign,
        detail: `${res.member.role} (${res.member.maxCapacityPoints} pts)`,
      });

      writeClientState({
        ...current,
        crew: res.crew,
        auditEvents: [auditEvent, ...current.auditEvents.slice(0, 29)],
      });
      return res;
    },
    [initialMissions]
  );

  const removeCrew = useCallback(
    (memberId: string) => {
      const current = readClientSnapshot(initialMissions);
      const res = removeCrewMember(current.crew, memberId);
      if (!res.ok || !res.member) return res;

      const auditEvent = createAuditEvent({
        id: `evt-${Date.now()}-${res.member.callsign}`,
        timestampIso: new Date().toISOString(),
        actorCallsign: "FlightDir-01",
        action: "crew_removed",
        entityCode: res.member.callsign,
        detail: res.member.role,
      });

      writeClientState({
        ...current,
        crew: res.crew,
        auditEvents: [auditEvent, ...current.auditEvents.slice(0, 29)],
      });
      return res;
    },
    [initialMissions]
  );

  const addWebhook = useCallback(
    (input: CreateGateWebhookInput) => {
      const current = readClientSnapshot(initialMissions);
      const nowIso = new Date().toISOString();
      const { webhooks, created } = addGateWebhook(current.webhooks, input, {
        id: `wh-${Date.now()}`,
        secretHint: Math.random().toString(16).slice(2, 6).padEnd(4, "0"),
        createdAtIso: nowIso,
      });

      const auditEvent = createAuditEvent({
        id: `evt-${Date.now()}-${created.label}`,
        timestampIso: nowIso,
        actorCallsign: "FlightDir-01",
        action: "webhook_created",
        entityCode: created.label,
        detail: created.targetUrl,
      });

      writeClientState({
        ...current,
        webhooks,
        auditEvents: [auditEvent, ...current.auditEvents.slice(0, 29)],
      });
      return created;
    },
    [initialMissions]
  );

  const toggleWebhook = useCallback(
    (webhookId: string) => {
      const current = readClientSnapshot(initialMissions);
      const target = current.webhooks.find((h) => h.id === webhookId);
      if (!target) return;

      const nextActive = !target.isActive;
      const webhooks = toggleGateWebhook(current.webhooks, webhookId);
      const auditEvent = createAuditEvent({
        id: `evt-${Date.now()}-${target.label}`,
        timestampIso: new Date().toISOString(),
        actorCallsign: "FlightDir-01",
        action: "webhook_toggled",
        entityCode: target.label,
        detail: nextActive ? "ACTIVE" : "PAUSED",
      });

      writeClientState({
        ...current,
        webhooks,
        auditEvents: [auditEvent, ...current.auditEvents.slice(0, 29)],
      });
    },
    [initialMissions]
  );

  const removeWebhook = useCallback(
    (webhookId: string) => {
      const current = readClientSnapshot(initialMissions);
      const target = current.webhooks.find((h) => h.id === webhookId);
      if (!target) return;

      const webhooks = removeGateWebhook(current.webhooks, webhookId);
      const auditEvent = createAuditEvent({
        id: `evt-${Date.now()}-${target.label}`,
        timestampIso: new Date().toISOString(),
        actorCallsign: "FlightDir-01",
        action: "webhook_deleted",
        entityCode: target.label,
        detail: target.targetUrl,
      });

      writeClientState({
        ...current,
        webhooks,
        auditEvents: [auditEvent, ...current.auditEvents.slice(0, 29)],
      });
    },
    [initialMissions]
  );

  const recordGateNotifications = useCallback(
    (params: {
      missionId: string;
      gateId: string;
      gateTitle: string;
      previousStatus: GateStatus;
      nextStatus: GateStatus;
    }) => {
      const current = readClientSnapshot(initialMissions);
      const matching = current.webhooks.filter((hook) =>
        shouldDispatchWebhook(hook, params.nextStatus)
      );
      if (matching.length === 0) return;

      let deliveries = current.webhookDeliveries;
      let events = current.auditEvents;
      const nowIso = new Date().toISOString();

      for (const hook of matching) {
        deliveries = recordGateNotificationDelivery(deliveries, {
          id: `del-${Date.now()}-${hook.id}`,
          webhookId: hook.id,
          webhookLabel: hook.label,
          missionId: params.missionId,
          gateId: params.gateId,
          gateTitle: params.gateTitle,
          previousStatus: params.previousStatus,
          nextStatus: params.nextStatus,
          deliveryStatus: "recorded",
          httpStatus: null,
          responseSummary: `${hook.label}: Queued (${params.previousStatus.toUpperCase()} -> ${params.nextStatus.toUpperCase()})`,
          createdAtIso: nowIso,
        });

        events = [
          createAuditEvent({
            id: `evt-${Date.now()}-${hook.label}`,
            timestampIso: nowIso,
            actorCallsign: "FlightDir-01",
            action: "gate_webhook_dispatched",
            entityCode: hook.label,
            detail: `${params.gateTitle} -> ${params.nextStatus.toUpperCase()}`,
          }),
          ...events,
        ].slice(0, 30);
      }

      writeClientState({
        ...current,
        webhookDeliveries: deliveries,
        auditEvents: events,
      });
    },
    [initialMissions]
  );

  const addArtifact = useCallback(
    (missionId: string, missionCode: string, input: CreateMissionArtifactInput) => {
      const current = readClientSnapshot(initialMissions);
      const nowIso = new Date().toISOString();
      const { artifacts, created } = addMissionArtifact(
        current.artifacts,
        missionId,
        input,
        {
          id: `art-${Date.now()}`,
          createdAtIso: nowIso,
        }
      );

      const auditEvent = createAuditEvent({
        id: `evt-${Date.now()}-${missionCode}`,
        timestampIso: nowIso,
        actorCallsign: "FlightDir-01",
        action: "artifact_attached",
        entityCode: missionCode,
        detail: `${created.artifactType.toUpperCase()}: ${created.title}`,
      });

      writeClientState({
        ...current,
        artifacts,
        auditEvents: [auditEvent, ...current.auditEvents.slice(0, 29)],
      });
      return created;
    },
    [initialMissions]
  );

  const removeArtifact = useCallback(
    (artifactId: string, missionCode: string, title: string) => {
      const current = readClientSnapshot(initialMissions);
      const artifacts = removeMissionArtifact(current.artifacts, artifactId);
      const auditEvent = createAuditEvent({
        id: `evt-${Date.now()}-${missionCode}`,
        timestampIso: new Date().toISOString(),
        actorCallsign: "FlightDir-01",
        action: "artifact_removed",
        entityCode: missionCode,
        detail: title,
      });

      writeClientState({
        ...current,
        artifacts,
        auditEvents: [auditEvent, ...current.auditEvents.slice(0, 29)],
      });
    },
    [initialMissions]
  );

  const resetSpaceport = useCallback(() => {
    clearSpaceportStorageCache();
    window.dispatchEvent(new Event(STORE_CHANGE_EVENT));
  }, []);

  const activeMission =
    state.missions.find((m) => m.id === state.activeMissionId) ??
    state.missions[0];

  return {
    missions: state.missions,
    activeMission,
    auditEvents: state.auditEvents,
    crew: state.crew,
    webhooks: state.webhooks,
    webhookDeliveries: state.webhookDeliveries,
    artifacts: state.artifacts,
    selectMission,
    updateMission,
    addMission,
    addCrew,
    updateCrew,
    removeCrew,
    addWebhook,
    toggleWebhook,
    removeWebhook,
    recordGateNotifications,
    addArtifact,
    removeArtifact,
    resetSpaceport,
  };
}
