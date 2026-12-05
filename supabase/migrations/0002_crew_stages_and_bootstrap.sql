-- Gestrô Migration 0002: Crew Capacity Fields, Stage Kinds, Descriptions & Spaceport Bootstrap RPC

ALTER TABLE public.spaceport_members
  ADD COLUMN IF NOT EXISTS callsign text NOT NULL DEFAULT 'Crew-01',
  ADD COLUMN IF NOT EXISTS max_capacity_points integer NOT NULL DEFAULT 13
    CHECK (max_capacity_points > 0);

ALTER TABLE public.missions
  ADD COLUMN IF NOT EXISTS description text NOT NULL DEFAULT '';

ALTER TABLE public.flight_stages
  ADD COLUMN IF NOT EXISTS stage_kind text NOT NULL DEFAULT 'active'
    CHECK (stage_kind IN ('backlog', 'active', 'verification', 'orbit')),
  ADD COLUMN IF NOT EXISTS phase_dependency_id uuid
    REFERENCES public.flight_stages (id) ON DELETE SET NULL;

ALTER TABLE public.payload_items
  ADD COLUMN IF NOT EXISTS summary text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS assignee_callsign text NOT NULL DEFAULT 'Crew-01';

-- Bootstrap RPC: provisions an isolated Spaceport, Commander membership, Program,
-- initial Mission (GSL-01), 4 FlightStages, and 4 baseline LaunchGates for a newly authenticated user.
CREATE OR REPLACE FUNCTION public.bootstrap_user_spaceport(
  spaceport_name text,
  spaceport_slug text,
  user_callsign text DEFAULT 'Commander-01'
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_spaceport_id uuid;
  v_program_id uuid;
  v_mission_id uuid;
  v_stage_preflight uuid;
  v_stage_ignition uuid;
  v_stage_ascent uuid;
  v_stage_orbit uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to bootstrap a spaceport';
  END IF;

  INSERT INTO public.spaceports (slug, name, default_locale, created_by)
  VALUES (spaceport_slug, spaceport_name, 'en-US', v_user_id)
  RETURNING id INTO v_spaceport_id;

  INSERT INTO public.spaceport_members (
    spaceport_id,
    user_id,
    role,
    capacity_percent,
    callsign,
    max_capacity_points
  )
  VALUES (
    v_spaceport_id,
    v_user_id,
    'commander',
    100,
    COALESCE(NULLIF(trim(user_callsign), ''), 'Commander-01'),
    13
  );

  INSERT INTO public.programs (spaceport_id, code, name, description)
  VALUES (
    v_spaceport_id,
    'PRG-01',
    'Core Launch Program',
    'Primary orbital delivery stream.'
  )
  RETURNING id INTO v_program_id;

  INSERT INTO public.missions (
    spaceport_id,
    program_id,
    mission_code,
    name,
    description,
    status,
    active_lens
  )
  VALUES (
    v_spaceport_id,
    v_program_id,
    'GSL-01',
    'Initial Launch Mission',
    'Methodology-agnostic mission workspace ready for payload staging.',
    'pre_launch',
    'hybrid'
  )
  RETURNING id INTO v_mission_id;

  INSERT INTO public.flight_stages (
    spaceport_id, mission_id, position, stage_key, name, stage_kind, stage_mode, wip_limit
  )
  VALUES (
    v_spaceport_id, v_mission_id, 1, 'preflight', 'Pre-Flight Prep', 'backlog', 'phase_gate', NULL
  )
  RETURNING id INTO v_stage_preflight;

  INSERT INTO public.flight_stages (
    spaceport_id, mission_id, position, stage_key, name, stage_kind, stage_mode, wip_limit, phase_dependency_id
  )
  VALUES (
    v_spaceport_id, v_mission_id, 2, 'ignition', 'Ignition & Build', 'active', 'iterative', 3, v_stage_preflight
  )
  RETURNING id INTO v_stage_ignition;

  INSERT INTO public.flight_stages (
    spaceport_id, mission_id, position, stage_key, name, stage_kind, stage_mode, wip_limit, phase_dependency_id
  )
  VALUES (
    v_spaceport_id, v_mission_id, 3, 'ascent', 'Ascent QA Gate', 'verification', 'phase_gate', 2, v_stage_ignition
  )
  RETURNING id INTO v_stage_ascent;

  INSERT INTO public.flight_stages (
    spaceport_id, mission_id, position, stage_key, name, stage_kind, stage_mode, wip_limit, phase_dependency_id
  )
  VALUES (
    v_spaceport_id, v_mission_id, 4, 'orbit', 'In Orbit', 'orbit', 'iterative', NULL, v_stage_ascent
  )
  RETURNING id INTO v_stage_orbit;

  INSERT INTO public.launch_gates (spaceport_id, mission_id, stage_id, category, title, is_mandatory, gate_status)
  VALUES
    (v_spaceport_id, v_mission_id, v_stage_ignition, 'dev', 'sampleMission.gates.devTypesLint', true, 'hold'),
    (v_spaceport_id, v_mission_id, v_stage_preflight, 'docs', 'sampleMission.gates.docsIeeeSync', true, 'hold'),
    (v_spaceport_id, v_mission_id, v_stage_ascent, 'qa', 'sampleMission.gates.qaDomainCoverage', true, 'hold'),
    (v_spaceport_id, v_mission_id, v_stage_ascent, 'security', 'sampleMission.gates.secRlsPolicies', true, 'hold');

  INSERT INTO public.audit_events (spaceport_id, actor_id, entity_type, entity_id, action, metadata)
  VALUES (
    v_spaceport_id,
    v_user_id,
    'mission',
    v_mission_id,
    'mission_created',
    jsonb_build_object('entityCode', 'GSL-01', 'detail', 'Initial Launch Mission')
  );

  RETURN v_spaceport_id;
END;
$$;
