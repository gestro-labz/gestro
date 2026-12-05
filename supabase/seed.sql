-- Gestrô Local Development & RLS Verification Seed Data
-- Idempotent seed creating two isolated tenant Spaceports (Spaceport A & Spaceport B).

DO $$
DECLARE
  v_user_a uuid := '11111111-1111-4111-8111-111111111111';
  v_user_b uuid := '22222222-2222-4222-8222-222222222222';

  v_sp_a uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
  v_sp_b uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2';

  v_prg_a uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa10';
  v_prg_b uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb20';

  v_m1 uuid := '10000000-0000-4000-8000-000000000001';
  v_m2 uuid := '10000000-0000-4000-8000-000000000002';
  v_m3 uuid := '10000000-0000-4000-8000-000000000003';
  v_mb uuid := '20000000-0000-4000-8000-000000000001';

  v_m1_s1 uuid := '10000000-0001-4000-8000-000000000001';
  v_m1_s2 uuid := '10000000-0001-4000-8000-000000000002';
  v_m1_s3 uuid := '10000000-0001-4000-8000-000000000003';
  v_m1_s4 uuid := '10000000-0001-4000-8000-000000000004';

  v_m2_s1 uuid := '10000000-0002-4000-8000-000000000001';
  v_m2_s2 uuid := '10000000-0002-4000-8000-000000000002';
  v_m2_s3 uuid := '10000000-0002-4000-8000-000000000003';
  v_m2_s4 uuid := '10000000-0002-4000-8000-000000000004';

  v_m3_s1 uuid := '10000000-0003-4000-8000-000000000001';
  v_m3_s2 uuid := '10000000-0003-4000-8000-000000000002';
  v_m3_s3 uuid := '10000000-0003-4000-8000-000000000003';
  v_m3_s4 uuid := '10000000-0003-4000-8000-000000000004';

  v_mb_s1 uuid := '20000000-0001-4000-8000-000000000001';
BEGIN
  -- 1. Seed two local auth users (Spaceport A Commander & Spaceport B Outsider)
  INSERT INTO auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    confirmation_token, recovery_token, email_change_token_new, email_change,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at, is_sso_user, is_anonymous
  )
  VALUES
    (
      '00000000-0000-0000-0000-000000000000',
      v_user_a, 'authenticated', 'authenticated', 'commander@gestro.local',
      extensions.crypt('GestroLaunch!2026', extensions.gen_salt('bf')),
      timezone('utc', now()), '', '', '', '',
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"callsign":"FlightDir-01"}'::jsonb,
      timezone('utc', now()), timezone('utc', now()), false, false
    ),
    (
      '00000000-0000-0000-0000-000000000000',
      v_user_b, 'authenticated', 'authenticated', 'outsider@gestro.local',
      extensions.crypt('OrionLaunch!2026', extensions.gen_salt('bf')),
      timezone('utc', now()), '', '', '', '',
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"callsign":"OrionCmd-01"}'::jsonb,
      timezone('utc', now()), timezone('utc', now()), false, false
    )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO auth.identities (
    id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
  )
  VALUES
    (
      v_user_a, v_user_a, v_user_a::text,
      jsonb_build_object('sub', v_user_a::text, 'email', 'commander@gestro.local'),
      'email', timezone('utc', now()), timezone('utc', now()), timezone('utc', now())
    ),
    (
      v_user_b, v_user_b, v_user_b::text,
      jsonb_build_object('sub', v_user_b::text, 'email', 'outsider@gestro.local'),
      'email', timezone('utc', now()), timezone('utc', now()), timezone('utc', now())
    )
  ON CONFLICT (id) DO NOTHING;

  -- 2. Spaceports & Memberships
  INSERT INTO public.spaceports (id, slug, name, default_locale, created_by)
  VALUES
    (v_sp_a, 'gestro-labz', 'Gestrô Labz Spaceport', 'en-US', v_user_a),
    (v_sp_b, 'orion-ops', 'Orion Orbital Ops', 'en-US', v_user_b)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.spaceport_members (spaceport_id, user_id, role, capacity_percent, callsign, max_capacity_points)
  VALUES
    (v_sp_a, v_user_a, 'commander', 100, 'FlightDir-01', 10),
    (v_sp_b, v_user_b, 'commander', 100, 'OrionCmd-01', 13)
  ON CONFLICT (spaceport_id, user_id) DO NOTHING;

  -- Unbound crew roster members for Spaceport A
  INSERT INTO public.spaceport_members (spaceport_id, user_id, role, capacity_percent, callsign, max_capacity_points)
  SELECT v_sp_a, NULL, 'architect', 100, 'Architect-01', 13
  WHERE NOT EXISTS (
    SELECT 1 FROM public.spaceport_members WHERE spaceport_id = v_sp_a AND lower(callsign) = lower('Architect-01')
  );

  INSERT INTO public.spaceport_members (spaceport_id, user_id, role, capacity_percent, callsign, max_capacity_points)
  SELECT v_sp_a, NULL, 'qa_officer', 100, 'QA-Lead-01', 10
  WHERE NOT EXISTS (
    SELECT 1 FROM public.spaceport_members WHERE spaceport_id = v_sp_a AND lower(callsign) = lower('QA-Lead-01')
  );

  -- 3. Programs
  INSERT INTO public.programs (id, spaceport_id, code, name, description)
  VALUES
    (v_prg_a, v_sp_a, 'PRG-01', 'Orbital Core Program', 'Unified software project lifecycle platform.'),
    (v_prg_b, v_sp_b, 'PRG-99', 'Orion Isolated Program', 'External tenant workspace for RLS boundary verification.')
  ON CONFLICT (id) DO NOTHING;

  -- 4. Missions (GSL-01, GSL-02, GSL-03 in Spaceport A; ORN-01 in Spaceport B)
  INSERT INTO public.missions (id, spaceport_id, program_id, mission_code, name, description, status, active_lens, methodology_profile, budget_planned_cents, budget_spent_cents, budget_currency, planned_effort_points)
  VALUES
    (
      v_m1, v_sp_a, v_prg_a, 'GSL-01',
      'Gestrô Mission Control v0.1',
      'Unifying Agile, Traditional, and Hybrid software lifecycle governance on a single orbital launchpad.',
      'countdown', 'hybrid',
      '{"primaryLens":"hybrid","enforceWipLimits":true,"requireSequentialGates":true,"sprintCadenceDays":14,"allowGateOverrideWithReason":true}'::jsonb,
      12000000, 7850000, 'USD', 45
    ),
    (
      v_m2, v_sp_a, v_prg_a, 'GSL-02',
      'Telemetry & Realtime API Orbit',
      'Scrum-driven orbital telemetry pipeline delivering real-time mission health signals.',
      'in_orbit', 'scrum',
      '{"primaryLens":"scrum","enforceWipLimits":true,"requireSequentialGates":false,"sprintCadenceDays":14,"allowGateOverrideWithReason":true}'::jsonb,
      8000000, 6200000, 'USD', 25
    ),
    (
      v_m3, v_sp_a, v_prg_a, 'GSL-03',
      'ISO/IEC 25010 & ASVS v5.0.0 Certification',
      'Waterfall stage-gate governance stream certifying security, accessibility, and IEEE traceability.',
      'countdown', 'waterfall',
      '{"primaryLens":"waterfall","enforceWipLimits":true,"requireSequentialGates":true,"sprintCadenceDays":21,"allowGateOverrideWithReason":false}'::jsonb,
      6000000, 5600000, 'USD', 20
    ),
    (
      v_mb, v_sp_b, v_prg_b, 'ORN-01',
      'Orion Confidential Payload',
      'Isolated tenant mission that Spaceport A members must never access.',
      'pre_launch', 'kanban',
      '{"primaryLens":"kanban","enforceWipLimits":true,"requireSequentialGates":false,"sprintCadenceDays":14,"allowGateOverrideWithReason":true}'::jsonb,
      5000000, 1200000, 'USD', 20
    )
  ON CONFLICT (id) DO NOTHING;

  -- 5. Flight Stages
  INSERT INTO public.flight_stages (id, spaceport_id, mission_id, position, stage_key, name, stage_kind, stage_mode, wip_limit, phase_dependency_id)
  VALUES
    (v_m1_s1, v_sp_a, v_m1, 1, 'preflight', 'Pre-Flight Prep', 'backlog', 'phase_gate', NULL, NULL),
    (v_m1_s2, v_sp_a, v_m1, 2, 'ignition', 'Ignition & Build', 'active', 'iterative', 3, v_m1_s1),
    (v_m1_s3, v_sp_a, v_m1, 3, 'ascent', 'Ascent QA Gate', 'verification', 'phase_gate', 2, v_m1_s2),
    (v_m1_s4, v_sp_a, v_m1, 4, 'orbit', 'In Orbit', 'orbit', 'iterative', NULL, v_m1_s3),

    (v_m2_s1, v_sp_a, v_m2, 1, 'preflight', 'Pre-Flight Prep', 'backlog', 'iterative', NULL, NULL),
    (v_m2_s2, v_sp_a, v_m2, 2, 'ignition', 'Ignition & Build', 'active', 'iterative', 3, v_m2_s1),
    (v_m2_s3, v_sp_a, v_m2, 3, 'ascent', 'Ascent QA Gate', 'verification', 'phase_gate', 2, v_m2_s2),
    (v_m2_s4, v_sp_a, v_m2, 4, 'orbit', 'In Orbit', 'orbit', 'iterative', NULL, v_m2_s3),

    (v_m3_s1, v_sp_a, v_m3, 1, 'preflight', 'Pre-Flight Prep', 'backlog', 'phase_gate', NULL, NULL),
    (v_m3_s2, v_sp_a, v_m3, 2, 'ignition', 'Ignition & Build', 'active', 'phase_gate', 2, v_m3_s1),
    (v_m3_s3, v_sp_a, v_m3, 3, 'ascent', 'Ascent QA Gate', 'verification', 'phase_gate', 2, v_m3_s2),
    (v_m3_s4, v_sp_a, v_m3, 4, 'orbit', 'In Orbit', 'orbit', 'phase_gate', NULL, v_m3_s3),

    (v_mb_s1, v_sp_b, v_mb, 1, 'preflight', 'Orion Prep', 'backlog', 'iterative', NULL, NULL)
  ON CONFLICT (id) DO NOTHING;

  -- 6. Payload Items
  INSERT INTO public.payload_items (
    spaceport_id, mission_id, stage_id, payload_code, title, summary, payload_type, priority, estimate_points, assignee_callsign, traceability_refs, is_blocked, created_by
  )
  VALUES
    (v_sp_a, v_m1, v_m1_s4, 'PAY-101', 'Establish Methodology-Agnostic DDD Core', 'Define Spaceport, Mission, FlightStage, and LaunchGate invariants with zero framework lock-in.', 'doc', 'critical', 5, 'Architect-01', '["REQ-F-005","ADR-0003"]'::jsonb, false, v_user_a),
    (v_sp_a, v_m1, v_m1_s4, 'PAY-102', 'Configure Next.js 16 Proxy & Dual-Locale Routing', 'Implement src/proxy.ts locale negotiation and static-shell caching for en-US and pt-BR.', 'feature', 'critical', 8, 'Platform-02', '["REQ-F-026","ADR-0001","ADR-0002"]'::jsonb, false, v_user_a),
    (v_sp_a, v_m1, v_m1_s3, 'PAY-103', 'Verify Multi-Tenant Supabase RLS Policies', 'Audit spaceport_id row-level security predicates and append-only audit_events trail.', 'gate_evidence', 'high', 5, 'SecOps-01', '["REQ-F-002","ADR-0004","TST-SEC-001"]'::jsonb, false, v_user_a),
    (v_sp_a, v_m1, v_m1_s3, 'PAY-104', 'Validate WCAG 2.2 AA Contrast & Keyboard Focus', 'Confirm Orbital Slate and Daylight Telemetry palettes pass contrast and meter ARIA checks.', 'task', 'high', 3, 'QA-Lead-01', '["REQ-NF-005","ADR-0005","TST-A11Y-001"]'::jsonb, false, v_user_a),
    (v_sp_a, v_m1, v_m1_s2, 'PAY-105', 'Build Live Methodology Lens Projection Engine', 'Enable instant switching across Kanban, Scrum, Waterfall, and Hybrid views.', 'feature', 'critical', 8, 'UI-Eng-03', '["REQ-F-007","REQ-F-022","TST-E2E-002"]'::jsonb, false, v_user_a),
    (v_sp_a, v_m1, v_m1_s2, 'PAY-106', 'Resolve WIP Alert Threshold Edge Case', 'Ensure Caution telemetry triggers cleanly when active payloads reach stage WIP cap.', 'defect', 'medium', 3, 'UI-Eng-03', '["REQ-F-011","TST-DOM-002"]'::jsonb, false, v_user_a),
    (v_sp_a, v_m1, v_m1_s2, 'PAY-107', 'Sync IEEE Bibliographic References & Matrix', 'Align SRS, SAD, ADRs, and QA strategy traceability identifiers in docs/README.md.', 'doc', 'medium', 2, 'TechWriter-01', '["REQ-NF-012"]'::jsonb, false, v_user_a),
    (v_sp_a, v_m1, v_m1_s1, 'PAY-108', 'Mitigate Cold-Start Telemetry Latency Risk', 'Wrap runtime session DAL calls in Suspense boundaries to keep static shell instant.', 'risk', 'high', 5, 'FlightDir-01', '["REQ-F-025"]'::jsonb, true, v_user_a),

    (v_sp_a, v_m2, v_m2_s4, 'PAY-201', 'Launch Realtime Telemetry Event Bus', 'Establish low-latency telemetry stream and RLS-scoped broadcast channels.', 'feature', 'critical', 8, 'Platform-02', '["REQ-F-023","ADR-0004"]'::jsonb, false, v_user_a),
    (v_sp_a, v_m2, v_m2_s4, 'PAY-202', 'Publish Mission Health Aggregator', 'Expose deterministic Go/Hold/Scrub health endpoints for portfolio rollups.', 'task', 'high', 5, 'Architect-01', '["REQ-F-022","TST-DOM-003"]'::jsonb, false, v_user_a),
    (v_sp_a, v_m2, v_m2_s2, 'PAY-203', 'Ship Orbital Readiness Gauge Primitives', 'Render animated SVG orbital readiness meters with WCAG 2.2 AA ARIA semantics.', 'feature', 'high', 5, 'UI-Eng-03', '["REQ-F-023","TST-CMP-001"]'::jsonb, false, v_user_a),
    (v_sp_a, v_m2, v_m2_s3, 'PAY-204', 'Author Telemetry Architecture Spec', 'Document telemetry schema contracts and latency SLAs in en-US IEEE specs.', 'doc', 'medium', 3, 'TechWriter-01', '["REQ-NF-012"]'::jsonb, false, v_user_a),

    (v_sp_a, v_m3, v_m3_s2, 'PAY-301', 'Complete OWASP ASVS v5.0.0 Security Audit', 'Execute OWASP ASVS v5.0.0 session, CSP, and multi-tenant isolation verification.', 'gate_evidence', 'critical', 8, 'SecOps-01', '["REQ-NF-008","ADR-0004"]'::jsonb, false, v_user_a),
    (v_sp_a, v_m3, v_m3_s3, 'PAY-302', 'Certify WCAG 2.2 AA Accessibility Sign-Off', 'Validate keyboard tablist navigation and >= 4.5:1 contrast across both themes.', 'gate_evidence', 'high', 5, 'QA-Lead-01', '["REQ-NF-005","TST-A11Y-001"]'::jsonb, false, v_user_a),
    (v_sp_a, v_m3, v_m3_s1, 'PAY-303', 'Finalize ISO/IEC 25010 Traceability Audit', 'Verify 100% traceability coverage from REQ-* to TST-* in docs/README.md.', 'doc', 'high', 5, 'TechWriter-01', '["REQ-NF-012"]'::jsonb, false, v_user_a),
    (v_sp_a, v_m3, v_m3_s4, 'PAY-304', 'Approve Stage-Gate Release Runbook', 'Configure automated production promotion checklist and rollback runbook.', 'task', 'medium', 3, 'FlightDir-01', '["REQ-NF-009"]'::jsonb, false, v_user_a),

    (v_sp_b, v_mb, v_mb_s1, 'ORN-901', 'Classified Tenant Secret Payload', 'Must never appear to Spaceport A users.', 'task', 'high', 5, 'OrionCmd-01', '["REQ-F-002"]'::jsonb, false, v_user_b)
  ON CONFLICT (mission_id, payload_code) DO NOTHING;

  -- 7. Launch Gates
  INSERT INTO public.launch_gates (spaceport_id, mission_id, stage_id, category, title, is_mandatory, gate_status)
  SELECT v_sp_a, v_m1, v_m1_s2, 'dev', 'sampleMission.gates.devTypesLint', true, 'go'
  WHERE NOT EXISTS (SELECT 1 FROM public.launch_gates WHERE mission_id = v_m1 AND title = 'sampleMission.gates.devTypesLint');

  INSERT INTO public.launch_gates (spaceport_id, mission_id, stage_id, category, title, is_mandatory, gate_status)
  SELECT v_sp_a, v_m1, v_m1_s1, 'docs', 'sampleMission.gates.docsIeeeSync', true, 'go'
  WHERE NOT EXISTS (SELECT 1 FROM public.launch_gates WHERE mission_id = v_m1 AND title = 'sampleMission.gates.docsIeeeSync');

  INSERT INTO public.launch_gates (spaceport_id, mission_id, stage_id, category, title, is_mandatory, gate_status)
  SELECT v_sp_a, v_m1, v_m1_s3, 'qa', 'sampleMission.gates.qaDomainCoverage', true, 'go'
  WHERE NOT EXISTS (SELECT 1 FROM public.launch_gates WHERE mission_id = v_m1 AND title = 'sampleMission.gates.qaDomainCoverage');

  INSERT INTO public.launch_gates (spaceport_id, mission_id, stage_id, category, title, is_mandatory, gate_status)
  SELECT v_sp_a, v_m1, v_m1_s3, 'qa', 'sampleMission.gates.qaA11yContrast', true, 'hold'
  WHERE NOT EXISTS (SELECT 1 FROM public.launch_gates WHERE mission_id = v_m1 AND title = 'sampleMission.gates.qaA11yContrast');

  INSERT INTO public.launch_gates (spaceport_id, mission_id, stage_id, category, title, is_mandatory, gate_status)
  SELECT v_sp_a, v_m1, v_m1_s3, 'security', 'sampleMission.gates.secRlsPolicies', true, 'hold'
  WHERE NOT EXISTS (SELECT 1 FROM public.launch_gates WHERE mission_id = v_m1 AND title = 'sampleMission.gates.secRlsPolicies');

  INSERT INTO public.launch_gates (spaceport_id, mission_id, stage_id, category, title, is_mandatory, gate_status)
  SELECT v_sp_a, v_m1, v_m1_s4, 'docs', 'sampleMission.gates.docsI18nParity', false, 'go'
  WHERE NOT EXISTS (SELECT 1 FROM public.launch_gates WHERE mission_id = v_m1 AND title = 'sampleMission.gates.docsI18nParity');

  INSERT INTO public.launch_gates (spaceport_id, mission_id, stage_id, category, title, is_mandatory, gate_status)
  SELECT v_sp_a, v_m2, v_m2_s2, 'dev', 'sampleMission.gates.devTypesLint', true, 'go'
  WHERE NOT EXISTS (SELECT 1 FROM public.launch_gates WHERE mission_id = v_m2 AND title = 'sampleMission.gates.devTypesLint');

  INSERT INTO public.launch_gates (spaceport_id, mission_id, stage_id, category, title, is_mandatory, gate_status)
  SELECT v_sp_a, v_m2, v_m2_s1, 'docs', 'sampleMission.gates.docsIeeeSync', true, 'go'
  WHERE NOT EXISTS (SELECT 1 FROM public.launch_gates WHERE mission_id = v_m2 AND title = 'sampleMission.gates.docsIeeeSync');

  INSERT INTO public.launch_gates (spaceport_id, mission_id, stage_id, category, title, is_mandatory, gate_status)
  SELECT v_sp_a, v_m2, v_m2_s3, 'qa', 'sampleMission.gates.qaDomainCoverage', true, 'go'
  WHERE NOT EXISTS (SELECT 1 FROM public.launch_gates WHERE mission_id = v_m2 AND title = 'sampleMission.gates.qaDomainCoverage');

  INSERT INTO public.launch_gates (spaceport_id, mission_id, stage_id, category, title, is_mandatory, gate_status)
  SELECT v_sp_a, v_m2, v_m2_s3, 'security', 'sampleMission.gates.secRlsPolicies', true, 'go'
  WHERE NOT EXISTS (SELECT 1 FROM public.launch_gates WHERE mission_id = v_m2 AND title = 'sampleMission.gates.secRlsPolicies');

  INSERT INTO public.launch_gates (spaceport_id, mission_id, stage_id, category, title, is_mandatory, gate_status)
  SELECT v_sp_a, v_m3, v_m3_s2, 'dev', 'sampleMission.gates.devTypesLint', true, 'go'
  WHERE NOT EXISTS (SELECT 1 FROM public.launch_gates WHERE mission_id = v_m3 AND title = 'sampleMission.gates.devTypesLint');

  INSERT INTO public.launch_gates (spaceport_id, mission_id, stage_id, category, title, is_mandatory, gate_status)
  SELECT v_sp_a, v_m3, v_m3_s1, 'docs', 'sampleMission.gates.docsIeeeSync', true, 'hold'
  WHERE NOT EXISTS (SELECT 1 FROM public.launch_gates WHERE mission_id = v_m3 AND title = 'sampleMission.gates.docsIeeeSync');

  INSERT INTO public.launch_gates (spaceport_id, mission_id, stage_id, category, title, is_mandatory, gate_status)
  SELECT v_sp_a, v_m3, v_m3_s3, 'qa', 'sampleMission.gates.qaA11yContrast', true, 'hold'
  WHERE NOT EXISTS (SELECT 1 FROM public.launch_gates WHERE mission_id = v_m3 AND title = 'sampleMission.gates.qaA11yContrast');

  INSERT INTO public.launch_gates (spaceport_id, mission_id, stage_id, category, title, is_mandatory, gate_status)
  SELECT v_sp_a, v_m3, v_m3_s3, 'security', 'sampleMission.gates.secRlsPolicies', true, 'scrub'
  WHERE NOT EXISTS (SELECT 1 FROM public.launch_gates WHERE mission_id = v_m3 AND title = 'sampleMission.gates.secRlsPolicies');

  INSERT INTO public.launch_gates (spaceport_id, mission_id, stage_id, category, title, is_mandatory, gate_status)
  SELECT v_sp_b, v_mb, v_mb_s1, 'security', 'sampleMission.gates.secRlsPolicies', true, 'hold'
  WHERE NOT EXISTS (SELECT 1 FROM public.launch_gates WHERE mission_id = v_mb AND title = 'sampleMission.gates.secRlsPolicies');

  -- 8. Baseline Mission Artifacts for GSL-01
  INSERT INTO public.mission_artifacts (spaceport_id, mission_id, artifact_type, title, artifact_url, traceability_ref, created_by)
  SELECT v_sp_a, v_m1, 'spec', 'SRS v1.0 Baseline Specification', 'https://docs.gestro.example.com/srs-v1', 'REQ-F-001', v_user_a
  WHERE NOT EXISTS (
    SELECT 1 FROM public.mission_artifacts WHERE mission_id = v_m1 AND title = 'SRS v1.0 Baseline Specification'
  );

  INSERT INTO public.mission_artifacts (spaceport_id, mission_id, artifact_type, title, artifact_url, traceability_ref, created_by)
  SELECT v_sp_a, v_m1, 'qa_report', 'OWASP ASVS v5.0.0 Security Audit Report', 'https://docs.gestro.example.com/asvs-audit', 'TST-SEC-001', v_user_a
  WHERE NOT EXISTS (
    SELECT 1 FROM public.mission_artifacts WHERE mission_id = v_m1 AND title = 'OWASP ASVS v5.0.0 Security Audit Report'
  );
END $$;
