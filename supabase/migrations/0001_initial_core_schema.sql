-- Gestrô Initial Core Schema (Phase 0C Foundation)
-- Explicitly qualified under public.* with strict multi-tenant Row-Level Security (RLS).

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Core Tenant & Portfolio Tables
CREATE TABLE IF NOT EXISTS public.spaceports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  default_locale text NOT NULL DEFAULT 'en-US' CHECK (default_locale IN ('en-US', 'pt-BR')),
  created_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.spaceport_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  spaceport_id uuid NOT NULL REFERENCES public.spaceports (id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  role text NOT NULL CHECK (
    role IN ('commander', 'flight_director', 'architect', 'crew', 'qa_officer', 'observer')
  ),
  capacity_percent integer NOT NULL DEFAULT 100 CHECK (capacity_percent BETWEEN 0 AND 100),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (spaceport_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.programs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  spaceport_id uuid NOT NULL REFERENCES public.spaceports (id) ON DELETE CASCADE,
  code text NOT NULL,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (spaceport_id, code)
);

CREATE TABLE IF NOT EXISTS public.missions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  spaceport_id uuid NOT NULL REFERENCES public.spaceports (id) ON DELETE CASCADE,
  program_id uuid NOT NULL REFERENCES public.programs (id) ON DELETE CASCADE,
  mission_code text NOT NULL,
  name text NOT NULL,
  status text NOT NULL DEFAULT 'pre_launch' CHECK (
    status IN ('pre_launch', 'countdown', 'in_orbit', 'mission_complete', 'scrubbed')
  ),
  active_lens text NOT NULL DEFAULT 'hybrid' CHECK (
    active_lens IN ('kanban', 'scrum', 'waterfall', 'hybrid')
  ),
  methodology_profile jsonb NOT NULL DEFAULT '{
    "primaryLens": "hybrid",
    "enforceWipLimits": true,
    "requireSequentialGates": true,
    "sprintCadenceDays": 14,
    "allowGateOverrideWithReason": true
  }'::jsonb,
  target_launch_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (spaceport_id, mission_code)
);

CREATE TABLE IF NOT EXISTS public.flight_stages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  spaceport_id uuid NOT NULL REFERENCES public.spaceports (id) ON DELETE CASCADE,
  mission_id uuid NOT NULL REFERENCES public.missions (id) ON DELETE CASCADE,
  position integer NOT NULL CHECK (position > 0),
  stage_key text NOT NULL,
  name text NOT NULL,
  stage_mode text NOT NULL DEFAULT 'iterative' CHECK (stage_mode IN ('iterative', 'phase_gate')),
  wip_limit integer CHECK (wip_limit IS NULL OR wip_limit > 0),
  schedule_window jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (mission_id, stage_key)
);

CREATE TABLE IF NOT EXISTS public.payload_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  spaceport_id uuid NOT NULL REFERENCES public.spaceports (id) ON DELETE CASCADE,
  mission_id uuid NOT NULL REFERENCES public.missions (id) ON DELETE CASCADE,
  stage_id uuid NOT NULL REFERENCES public.flight_stages (id) ON DELETE CASCADE,
  payload_code text NOT NULL,
  title text NOT NULL,
  payload_type text NOT NULL DEFAULT 'task' CHECK (
    payload_type IN ('feature', 'task', 'defect', 'doc', 'gate_evidence', 'risk')
  ),
  priority text NOT NULL DEFAULT 'medium' CHECK (priority IN ('critical', 'high', 'medium', 'low')),
  estimate_points integer NOT NULL DEFAULT 1 CHECK (estimate_points >= 0),
  assignee_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  traceability_refs jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_blocked boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (mission_id, payload_code)
);

CREATE TABLE IF NOT EXISTS public.launch_gates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  spaceport_id uuid NOT NULL REFERENCES public.spaceports (id) ON DELETE CASCADE,
  mission_id uuid NOT NULL REFERENCES public.missions (id) ON DELETE CASCADE,
  stage_id uuid REFERENCES public.flight_stages (id) ON DELETE CASCADE,
  category text NOT NULL CHECK (category IN ('dev', 'docs', 'qa', 'security')),
  title text NOT NULL,
  is_mandatory boolean NOT NULL DEFAULT true,
  gate_status text NOT NULL DEFAULT 'hold' CHECK (gate_status IN ('go', 'hold', 'scrub')),
  verified_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  spaceport_id uuid NOT NULL REFERENCES public.spaceports (id) ON DELETE CASCADE,
  actor_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  entity_type text NOT NULL,
  entity_id uuid NOT NULL,
  action text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

-- 2. Composite Indexes
CREATE INDEX IF NOT EXISTS idx_spaceport_members_user_spaceport
  ON public.spaceport_members (user_id, spaceport_id);

CREATE INDEX IF NOT EXISTS idx_missions_spaceport_program
  ON public.missions (spaceport_id, program_id);

CREATE INDEX IF NOT EXISTS idx_flight_stages_mission_pos
  ON public.flight_stages (mission_id, position);

CREATE INDEX IF NOT EXISTS idx_payload_items_stage_priority
  ON public.payload_items (stage_id, priority);

CREATE INDEX IF NOT EXISTS idx_launch_gates_mission_status
  ON public.launch_gates (mission_id, gate_status);

CREATE INDEX IF NOT EXISTS idx_audit_events_spaceport_created
  ON public.audit_events (spaceport_id, created_at DESC);

-- 3. RLS Helper Functions (Pinned search_path)
CREATE OR REPLACE FUNCTION public.is_spaceport_member(target_spaceport_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.spaceport_members AS m
    WHERE m.spaceport_id = target_spaceport_id
      AND m.user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.has_spaceport_role(
  target_spaceport_id uuid,
  allowed_roles text[]
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.spaceport_members AS m
    WHERE m.spaceport_id = target_spaceport_id
      AND m.user_id = auth.uid()
      AND m.role = ANY (allowed_roles)
  );
$$;

-- 4. Enable Row-Level Security on All Tenant Tables
ALTER TABLE public.spaceports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spaceport_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.programs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.missions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flight_stages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payload_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.launch_gates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_events ENABLE ROW LEVEL SECURITY;

-- 5. RLS Policies
CREATE POLICY "spaceports_select_member" ON public.spaceports
  FOR SELECT TO authenticated
  USING (public.is_spaceport_member(id));

CREATE POLICY "spaceports_insert_authenticated" ON public.spaceports
  FOR INSERT TO authenticated
  WITH CHECK (created_by = auth.uid());

CREATE POLICY "spaceports_update_commander" ON public.spaceports
  FOR UPDATE TO authenticated
  USING (public.has_spaceport_role(id, ARRAY['commander']))
  WITH CHECK (public.has_spaceport_role(id, ARRAY['commander']));

CREATE POLICY "spaceports_delete_commander" ON public.spaceports
  FOR DELETE TO authenticated
  USING (public.has_spaceport_role(id, ARRAY['commander']));

CREATE POLICY "spaceport_members_select_member" ON public.spaceport_members
  FOR SELECT TO authenticated
  USING (public.is_spaceport_member(spaceport_id));

CREATE POLICY "spaceport_members_insert_lead" ON public.spaceport_members
  FOR INSERT TO authenticated
  WITH CHECK (public.has_spaceport_role(spaceport_id, ARRAY['commander', 'flight_director']));

CREATE POLICY "spaceport_members_update_commander" ON public.spaceport_members
  FOR UPDATE TO authenticated
  USING (public.has_spaceport_role(spaceport_id, ARRAY['commander']))
  WITH CHECK (public.has_spaceport_role(spaceport_id, ARRAY['commander']));

CREATE POLICY "spaceport_members_delete_commander_or_self" ON public.spaceport_members
  FOR DELETE TO authenticated
  USING (
    public.has_spaceport_role(spaceport_id, ARRAY['commander'])
    OR user_id = auth.uid()
  );

CREATE POLICY "programs_select_member" ON public.programs
  FOR SELECT TO authenticated
  USING (public.is_spaceport_member(spaceport_id));

CREATE POLICY "programs_write_leads" ON public.programs
  FOR ALL TO authenticated
  USING (public.has_spaceport_role(spaceport_id, ARRAY['commander', 'flight_director', 'architect']))
  WITH CHECK (public.has_spaceport_role(spaceport_id, ARRAY['commander', 'flight_director', 'architect']));

CREATE POLICY "missions_select_member" ON public.missions
  FOR SELECT TO authenticated
  USING (public.is_spaceport_member(spaceport_id));

CREATE POLICY "missions_write_leads" ON public.missions
  FOR ALL TO authenticated
  USING (public.has_spaceport_role(spaceport_id, ARRAY['commander', 'flight_director', 'architect']))
  WITH CHECK (public.has_spaceport_role(spaceport_id, ARRAY['commander', 'flight_director', 'architect']));

CREATE POLICY "flight_stages_select_member" ON public.flight_stages
  FOR SELECT TO authenticated
  USING (public.is_spaceport_member(spaceport_id));

CREATE POLICY "flight_stages_write_leads" ON public.flight_stages
  FOR ALL TO authenticated
  USING (public.has_spaceport_role(spaceport_id, ARRAY['commander', 'flight_director', 'architect']))
  WITH CHECK (public.has_spaceport_role(spaceport_id, ARRAY['commander', 'flight_director', 'architect']));

CREATE POLICY "payload_items_select_member" ON public.payload_items
  FOR SELECT TO authenticated
  USING (public.is_spaceport_member(spaceport_id));

CREATE POLICY "payload_items_insert_contributor" ON public.payload_items
  FOR INSERT TO authenticated
  WITH CHECK (
    public.has_spaceport_role(
      spaceport_id,
      ARRAY['commander', 'flight_director', 'architect', 'crew', 'qa_officer']
    )
  );

CREATE POLICY "payload_items_update_contributor" ON public.payload_items
  FOR UPDATE TO authenticated
  USING (
    public.has_spaceport_role(
      spaceport_id,
      ARRAY['commander', 'flight_director', 'architect', 'crew', 'qa_officer']
    )
  )
  WITH CHECK (
    public.has_spaceport_role(
      spaceport_id,
      ARRAY['commander', 'flight_director', 'architect', 'crew', 'qa_officer']
    )
  );

CREATE POLICY "payload_items_delete_lead_or_creator" ON public.payload_items
  FOR DELETE TO authenticated
  USING (
    public.has_spaceport_role(spaceport_id, ARRAY['commander', 'flight_director'])
    OR created_by = auth.uid()
  );

CREATE POLICY "launch_gates_select_member" ON public.launch_gates
  FOR SELECT TO authenticated
  USING (public.is_spaceport_member(spaceport_id));

CREATE POLICY "launch_gates_write_qa_or_lead" ON public.launch_gates
  FOR ALL TO authenticated
  USING (
    public.has_spaceport_role(
      spaceport_id,
      ARRAY['commander', 'flight_director', 'architect', 'qa_officer']
    )
  )
  WITH CHECK (
    public.has_spaceport_role(
      spaceport_id,
      ARRAY['commander', 'flight_director', 'architect', 'qa_officer']
    )
  );

CREATE POLICY "audit_events_select_member" ON public.audit_events
  FOR SELECT TO authenticated
  USING (public.is_spaceport_member(spaceport_id));

CREATE POLICY "audit_events_insert_member" ON public.audit_events
  FOR INSERT TO authenticated
  WITH CHECK (public.is_spaceport_member(spaceport_id));
