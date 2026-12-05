"use client";

import { useEffect } from "react";
import { createSupabaseBrowserClient } from "./browser";

interface UseMissionRealtimeOptions {
  enabled: boolean;
  spaceportId: string;
  onSync: () => void;
}

/**
 * Subscribes to Supabase Realtime postgres_changes on operational tables
 * scoped by spaceport_id when running in authenticated Live Supabase mode.
 */
export function useMissionRealtime({
  enabled,
  spaceportId,
  onSync,
}: UseMissionRealtimeOptions) {
  useEffect(() => {
    if (!enabled || !spaceportId) return;

    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;

    const channel = supabase
      .channel(`spaceport-telemetry-${spaceportId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "missions",
          filter: `spaceport_id=eq.${spaceportId}`,
        },
        onSync
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "payload_items",
          filter: `spaceport_id=eq.${spaceportId}`,
        },
        onSync
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "launch_gates",
          filter: `spaceport_id=eq.${spaceportId}`,
        },
        onSync
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "audit_events",
          filter: `spaceport_id=eq.${spaceportId}`,
        },
        onSync
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "spaceport_members",
          filter: `spaceport_id=eq.${spaceportId}`,
        },
        onSync
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "gate_webhooks",
          filter: `spaceport_id=eq.${spaceportId}`,
        },
        onSync
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "gate_webhook_deliveries",
          filter: `spaceport_id=eq.${spaceportId}`,
        },
        onSync
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "mission_artifacts",
          filter: `spaceport_id=eq.${spaceportId}`,
        },
        onSync
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [enabled, spaceportId, onSync]);
}
