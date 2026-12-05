-- Gestrô Migration 0006: Mission Artifacts Evidence Vault (REQ-F-021) & Launch Gate Overrides (REQ-F-016)

ALTER TABLE public.launch_gates
  ADD COLUMN IF NOT EXISTS override_reason text,
  ADD COLUMN IF NOT EXISTS overridden_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS overridden_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_launch_gates_overridden_by
  ON public.launch_gates (overridden_by);

CREATE TABLE IF NOT EXISTS public.mission_artifacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  spaceport_id uuid NOT NULL REFERENCES public.spaceports (id) ON DELETE CASCADE,
  mission_id uuid NOT NULL REFERENCES public.missions (id) ON DELETE CASCADE,
  launch_gate_id uuid REFERENCES public.launch_gates (id) ON DELETE SET NULL,
  artifact_type text NOT NULL CHECK (
    artifact_type IN ('spec', 'adr', 'diagram', 'qa_report', 'runbook', 'evidence')
  ),
  title text NOT NULL,
  artifact_url text NOT NULL,
  traceability_ref text NOT NULL DEFAULT '',
  created_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

-- Covering indexes for all foreign keys
CREATE INDEX IF NOT EXISTS idx_mission_artifacts_spaceport_id
  ON public.mission_artifacts (spaceport_id);

CREATE INDEX IF NOT EXISTS idx_mission_artifacts_mission_id
  ON public.mission_artifacts (mission_id);

CREATE INDEX IF NOT EXISTS idx_mission_artifacts_launch_gate_id
  ON public.mission_artifacts (launch_gate_id);

CREATE INDEX IF NOT EXISTS idx_mission_artifacts_created_by
  ON public.mission_artifacts (created_by);

-- Row-Level Security (RLS)
ALTER TABLE public.mission_artifacts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "mission_artifacts_select_member" ON public.mission_artifacts
  FOR SELECT TO authenticated
  USING (public.is_spaceport_member(spaceport_id));

CREATE POLICY "mission_artifacts_insert_crew" ON public.mission_artifacts
  FOR INSERT TO authenticated
  WITH CHECK (
    public.has_spaceport_role(
      spaceport_id,
      ARRAY['commander', 'flight_director', 'architect', 'crew', 'qa_officer']
    )
  );

CREATE POLICY "mission_artifacts_delete_lead_or_creator" ON public.mission_artifacts
  FOR DELETE TO authenticated
  USING (
    public.has_spaceport_role(spaceport_id, ARRAY['commander', 'flight_director', 'architect'])
    OR created_by = (select auth.uid())
  );

-- Enable Supabase Realtime on mission_artifacts
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'mission_artifacts'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.mission_artifacts;
    END IF;
  END IF;
END $$;
