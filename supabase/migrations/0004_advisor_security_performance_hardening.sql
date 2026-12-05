-- Gestrô Migration 0004: Security & Performance Advisor Hardening
-- 1. Restrict SECURITY DEFINER helper execution from anon/PUBLIC
-- 2. Wrap auth.uid() in (select auth.uid()) to prevent per-row initplan re-evaluation
-- 3. Split FOR ALL write policies into INSERT/UPDATE/DELETE to eliminate multiple permissive SELECT policies
-- 4. Add covering indexes for all foreign keys

REVOKE ALL ON FUNCTION public.is_spaceport_member(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_spaceport_member(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.has_spaceport_role(uuid, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_spaceport_role(uuid, text[]) TO authenticated;

REVOKE ALL ON FUNCTION public.bootstrap_user_spaceport(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.bootstrap_user_spaceport(text, text, text) TO authenticated;

-- Fix auth_rls_initplan policies
DROP POLICY IF EXISTS "spaceports_insert_authenticated" ON public.spaceports;
CREATE POLICY "spaceports_insert_authenticated" ON public.spaceports
  FOR INSERT TO authenticated
  WITH CHECK (created_by = (select auth.uid()));

DROP POLICY IF EXISTS "spaceport_members_delete_commander_or_self" ON public.spaceport_members;
CREATE POLICY "spaceport_members_delete_commander_or_self" ON public.spaceport_members
  FOR DELETE TO authenticated
  USING (
    public.has_spaceport_role(spaceport_id, ARRAY['commander'])
    OR user_id = (select auth.uid())
  );

DROP POLICY IF EXISTS "payload_items_delete_lead_or_creator" ON public.payload_items;
CREATE POLICY "payload_items_delete_lead_or_creator" ON public.payload_items
  FOR DELETE TO authenticated
  USING (
    public.has_spaceport_role(spaceport_id, ARRAY['commander', 'flight_director'])
    OR created_by = (select auth.uid())
  );

-- Split FOR ALL policies into explicit INSERT / UPDATE / DELETE policies
DROP POLICY IF EXISTS "programs_write_leads" ON public.programs;
CREATE POLICY "programs_insert_leads" ON public.programs
  FOR INSERT TO authenticated
  WITH CHECK (public.has_spaceport_role(spaceport_id, ARRAY['commander', 'flight_director', 'architect']));
CREATE POLICY "programs_update_leads" ON public.programs
  FOR UPDATE TO authenticated
  USING (public.has_spaceport_role(spaceport_id, ARRAY['commander', 'flight_director', 'architect']))
  WITH CHECK (public.has_spaceport_role(spaceport_id, ARRAY['commander', 'flight_director', 'architect']));
CREATE POLICY "programs_delete_leads" ON public.programs
  FOR DELETE TO authenticated
  USING (public.has_spaceport_role(spaceport_id, ARRAY['commander', 'flight_director', 'architect']));

DROP POLICY IF EXISTS "missions_write_leads" ON public.missions;
CREATE POLICY "missions_insert_leads" ON public.missions
  FOR INSERT TO authenticated
  WITH CHECK (public.has_spaceport_role(spaceport_id, ARRAY['commander', 'flight_director', 'architect']));
CREATE POLICY "missions_update_leads" ON public.missions
  FOR UPDATE TO authenticated
  USING (public.has_spaceport_role(spaceport_id, ARRAY['commander', 'flight_director', 'architect']))
  WITH CHECK (public.has_spaceport_role(spaceport_id, ARRAY['commander', 'flight_director', 'architect']));
CREATE POLICY "missions_delete_leads" ON public.missions
  FOR DELETE TO authenticated
  USING (public.has_spaceport_role(spaceport_id, ARRAY['commander', 'flight_director', 'architect']));

DROP POLICY IF EXISTS "flight_stages_write_leads" ON public.flight_stages;
CREATE POLICY "flight_stages_insert_leads" ON public.flight_stages
  FOR INSERT TO authenticated
  WITH CHECK (public.has_spaceport_role(spaceport_id, ARRAY['commander', 'flight_director', 'architect']));
CREATE POLICY "flight_stages_update_leads" ON public.flight_stages
  FOR UPDATE TO authenticated
  USING (public.has_spaceport_role(spaceport_id, ARRAY['commander', 'flight_director', 'architect']))
  WITH CHECK (public.has_spaceport_role(spaceport_id, ARRAY['commander', 'flight_director', 'architect']));
CREATE POLICY "flight_stages_delete_leads" ON public.flight_stages
  FOR DELETE TO authenticated
  USING (public.has_spaceport_role(spaceport_id, ARRAY['commander', 'flight_director', 'architect']));

DROP POLICY IF EXISTS "launch_gates_write_qa_or_lead" ON public.launch_gates;
CREATE POLICY "launch_gates_insert_qa_or_lead" ON public.launch_gates
  FOR INSERT TO authenticated
  WITH CHECK (public.has_spaceport_role(spaceport_id, ARRAY['commander', 'flight_director', 'architect', 'qa_officer']));
CREATE POLICY "launch_gates_update_qa_or_lead" ON public.launch_gates
  FOR UPDATE TO authenticated
  USING (public.has_spaceport_role(spaceport_id, ARRAY['commander', 'flight_director', 'architect', 'qa_officer']))
  WITH CHECK (public.has_spaceport_role(spaceport_id, ARRAY['commander', 'flight_director', 'architect', 'qa_officer']));
CREATE POLICY "launch_gates_delete_qa_or_lead" ON public.launch_gates
  FOR DELETE TO authenticated
  USING (public.has_spaceport_role(spaceport_id, ARRAY['commander', 'flight_director', 'architect', 'qa_officer']));

-- Covering indexes for foreign keys
CREATE INDEX IF NOT EXISTS idx_audit_events_actor_id ON public.audit_events (actor_id);
CREATE INDEX IF NOT EXISTS idx_flight_stages_phase_dep ON public.flight_stages (phase_dependency_id);
CREATE INDEX IF NOT EXISTS idx_flight_stages_spaceport_id ON public.flight_stages (spaceport_id);
CREATE INDEX IF NOT EXISTS idx_launch_gates_spaceport_id ON public.launch_gates (spaceport_id);
CREATE INDEX IF NOT EXISTS idx_launch_gates_stage_id ON public.launch_gates (stage_id);
CREATE INDEX IF NOT EXISTS idx_launch_gates_verified_by ON public.launch_gates (verified_by);
CREATE INDEX IF NOT EXISTS idx_missions_program_id ON public.missions (program_id);
CREATE INDEX IF NOT EXISTS idx_payload_items_assignee_id ON public.payload_items (assignee_id);
CREATE INDEX IF NOT EXISTS idx_payload_items_created_by ON public.payload_items (created_by);
CREATE INDEX IF NOT EXISTS idx_payload_items_spaceport_id ON public.payload_items (spaceport_id);
CREATE INDEX IF NOT EXISTS idx_spaceports_created_by ON public.spaceports (created_by);
