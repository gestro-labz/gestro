-- Gestrô Migration 0005: Unbound Crew Roster CRUD & Launch Gate Webhooks
-- 1. Allow unbound crew roster rows (user_id nullable) with per-spaceport case-insensitive callsign uniqueness
-- 2. Allow commanders and flight directors to update spaceport crew capacity & roles
-- 3. Create public.gate_webhooks & append-only public.gate_webhook_deliveries with covering FK indexes and RLS
-- 4. Enable Supabase Realtime publication for spaceport_members, gate_webhooks, and gate_webhook_deliveries

ALTER TABLE public.spaceport_members
  ALTER COLUMN user_id DROP NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_spaceport_members_spaceport_callsign
  ON public.spaceport_members (spaceport_id, lower(callsign));

DROP POLICY IF EXISTS "spaceport_members_update_commander" ON public.spaceport_members;
CREATE POLICY "spaceport_members_update_lead" ON public.spaceport_members
  FOR UPDATE TO authenticated
  USING (public.has_spaceport_role(spaceport_id, ARRAY['commander', 'flight_director']))
  WITH CHECK (public.has_spaceport_role(spaceport_id, ARRAY['commander', 'flight_director']));

-- Launch Gate Webhooks Configuration Table
CREATE TABLE IF NOT EXISTS public.gate_webhooks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  spaceport_id uuid NOT NULL REFERENCES public.spaceports (id) ON DELETE CASCADE,
  label text NOT NULL,
  target_url text NOT NULL,
  subscribed_statuses text[] NOT NULL DEFAULT ARRAY['go', 'hold', 'scrub']::text[]
    CHECK (
      subscribed_statuses <@ ARRAY['go', 'hold', 'scrub']::text[]
      AND cardinality(subscribed_statuses) > 0
    ),
  signing_secret text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

-- Append-Only Launch Gate Notification & Webhook Delivery Log
CREATE TABLE IF NOT EXISTS public.gate_webhook_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  spaceport_id uuid NOT NULL REFERENCES public.spaceports (id) ON DELETE CASCADE,
  webhook_id uuid REFERENCES public.gate_webhooks (id) ON DELETE SET NULL,
  mission_id uuid NOT NULL REFERENCES public.missions (id) ON DELETE CASCADE,
  gate_id uuid NOT NULL REFERENCES public.launch_gates (id) ON DELETE CASCADE,
  gate_title text NOT NULL,
  previous_status text NOT NULL CHECK (previous_status IN ('go', 'hold', 'scrub')),
  next_status text NOT NULL CHECK (next_status IN ('go', 'hold', 'scrub')),
  delivery_status text NOT NULL CHECK (delivery_status IN ('delivered', 'failed', 'skipped_ssrf', 'recorded')),
  http_status integer,
  response_summary text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

-- Covering indexes for all foreign keys
CREATE INDEX IF NOT EXISTS idx_gate_webhooks_spaceport_id
  ON public.gate_webhooks (spaceport_id);

CREATE INDEX IF NOT EXISTS idx_gate_webhooks_created_by
  ON public.gate_webhooks (created_by);

CREATE INDEX IF NOT EXISTS idx_gate_webhook_deliveries_spaceport_id
  ON public.gate_webhook_deliveries (spaceport_id);

CREATE INDEX IF NOT EXISTS idx_gate_webhook_deliveries_webhook_id
  ON public.gate_webhook_deliveries (webhook_id);

CREATE INDEX IF NOT EXISTS idx_gate_webhook_deliveries_mission_id
  ON public.gate_webhook_deliveries (mission_id);

CREATE INDEX IF NOT EXISTS idx_gate_webhook_deliveries_gate_id
  ON public.gate_webhook_deliveries (gate_id);

-- Row-Level Security (RLS)
ALTER TABLE public.gate_webhooks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gate_webhook_deliveries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "gate_webhooks_select_member" ON public.gate_webhooks
  FOR SELECT TO authenticated
  USING (public.is_spaceport_member(spaceport_id));

CREATE POLICY "gate_webhooks_insert_lead" ON public.gate_webhooks
  FOR INSERT TO authenticated
  WITH CHECK (public.has_spaceport_role(spaceport_id, ARRAY['commander', 'flight_director', 'architect']));

CREATE POLICY "gate_webhooks_update_lead" ON public.gate_webhooks
  FOR UPDATE TO authenticated
  USING (public.has_spaceport_role(spaceport_id, ARRAY['commander', 'flight_director', 'architect']))
  WITH CHECK (public.has_spaceport_role(spaceport_id, ARRAY['commander', 'flight_director', 'architect']));

CREATE POLICY "gate_webhooks_delete_lead" ON public.gate_webhooks
  FOR DELETE TO authenticated
  USING (public.has_spaceport_role(spaceport_id, ARRAY['commander', 'flight_director', 'architect']));

CREATE POLICY "gate_webhook_deliveries_select_member" ON public.gate_webhook_deliveries
  FOR SELECT TO authenticated
  USING (public.is_spaceport_member(spaceport_id));

CREATE POLICY "gate_webhook_deliveries_insert_lead" ON public.gate_webhook_deliveries
  FOR INSERT TO authenticated
  WITH CHECK (
    public.has_spaceport_role(
      spaceport_id,
      ARRAY['commander', 'flight_director', 'architect', 'qa_officer']
    )
  );

-- Enable Supabase Realtime on new operational tables
DO $$
DECLARE
  v_table text;
  v_tables text[] := ARRAY[
    'spaceport_members',
    'gate_webhooks',
    'gate_webhook_deliveries'
  ];
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH v_table IN ARRAY v_tables LOOP
      IF NOT EXISTS (
        SELECT 1
        FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = v_table
      ) THEN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', v_table);
      END IF;
    END LOOP;
  END IF;
END $$;
