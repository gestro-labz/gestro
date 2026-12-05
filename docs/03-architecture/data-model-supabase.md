# Gestrô — Supabase PostgreSQL Data Model & RLS Architecture

| Metadata | Value |
| :--- | :--- |
| **Document ID** | `DOC-005` |
| **Version** | `1.0.0` |
| **Status** | Approved Baseline (Phase 0B) |
| **Platform** | Supabase PostgreSQL 15+ (Schema `public.*`) |
| **Owners** | Data Architecture, Security & Backend Engineering |
| **Traceability** | `REQ-F-001`..`REQ-F-021`, `REQ-NF-008`, `ADR-0003`, `ADR-0004` |

---

## 1. Entity-Relationship Model

All tenant-scoped tables reside explicitly in the `public` schema, use `uuid` primary keys (`gen_random_uuid()`), include `created_at` / `updated_at` UTC timestamps, and enforce strict **Row-Level Security (RLS)** aligned with OWASP ASVS v5.0.0 [1] and DDD aggregate boundaries [2], [3].

```mermaid
erDiagram
    SPACEPORTS ||--o{ SPACEPORT_MEMBERS : "has members"
    SPACEPORTS ||--o{ PROGRAMS : "hosts"
    PROGRAMS ||--o{ MISSIONS : "contains"
    MISSIONS ||--o{ FLIGHT_STAGES : "sequences"
    MISSIONS ||--o{ LAUNCH_GATES : "enforces"
    FLIGHT_STAGES ||--o{ PAYLOAD_ITEMS : "carries"
    FLIGHT_STAGES ||--o{ LAUNCH_GATES : "optional stage gate"
    SPACEPORTS ||--o{ AUDIT_EVENTS : "logs"

    SPACEPORTS {
        uuid id PK
        text slug UK
        text name
        text default_locale
        timestamptz created_at
    }
    SPACEPORT_MEMBERS {
        uuid id PK
        uuid spaceport_id FK
        uuid user_id FK
        text role
        integer capacity_percent
        timestamptz created_at
    }
    PROGRAMS {
        uuid id PK
        uuid spaceport_id FK
        text code
        text name
        text description
        timestamptz created_at
    }
    MISSIONS {
        uuid id PK
        uuid spaceport_id FK
        uuid program_id FK
        text mission_code
        text name
        text status
        text active_lens
        jsonb methodology_profile
        timestamptz target_launch_at
    }
    FLIGHT_STAGES {
        uuid id PK
        uuid spaceport_id FK
        uuid mission_id FK
        integer position
        text stage_key
        text name
        text stage_mode
        integer wip_limit
        jsonb schedule_window
    }
    PAYLOAD_ITEMS {
        uuid id PK
        uuid spaceport_id FK
        uuid mission_id FK
        uuid stage_id FK
        text payload_code
        text title
        text payload_type
        text priority
        integer estimate_points
        uuid assignee_id
        jsonb traceability_refs
    }
    LAUNCH_GATES {
        uuid id PK
        uuid spaceport_id FK
        uuid mission_id FK
        uuid stage_id FK
        text category
        text title
        boolean is_mandatory
        text gate_status
        uuid verified_by
        timestamptz verified_at
    }
    AUDIT_EVENTS {
        uuid id PK
        uuid spaceport_id FK
        uuid actor_id
        text entity_type
        uuid entity_id
        text action
        jsonb metadata
        timestamptz created_at
    }
```

---

## 2. Methodology-Agnostic JSONB Policy Schemas

To prevent schema explosion while preserving strict relational integrity for core queries (`ADR-0003`), `public.missions.methodology_profile` stores a validated JSONB configuration matching the Zod domain schema:

```json
{
  "primaryLens": "hybrid",
  "enforceWipLimits": true,
  "requireSequentialGates": true,
  "sprintCadenceDays": 14,
  "allowGateOverrideWithReason": true
}
```

- **Scrum View [4]:** Queries `public.flight_stages` ordered by `position`, reading `schedule_window` (`startDate`, `endDate`, `sprintGoal`) and summing `payload_items.estimate_points`.
- **Kanban View [5]:** Evaluates `count(payload_items)` per `flight_stage` against `wip_limit` directly in domain/SQL projections.
- **Waterfall View [6]:** Orders `flight_stages` sequentially and inspects `public.launch_gates` (`is_mandatory`, `gate_status`) and `schedule_window` milestones.
- **Hybrid View [6]:** Exposes iterative `stage_mode = 'iterative'` lanes alongside `stage_mode = 'phase_gate'` governance milestones within the same Mission.

---

## 3. Multi-Tenant Row-Level Security (RLS) Matrix

Every table carries a denormalized `spaceport_id` foreign key so RLS policies evaluate cleanly with zero multi-hop joins on hot paths:

| Table | `SELECT` Policy | `INSERT` Policy | `UPDATE` Policy | `DELETE` Policy |
| :--- | :--- | :--- | :--- | :--- |
| `public.spaceports` | Active member of `id` | Authenticated user (creator becomes `commander`) | `commander` role only | `commander` role only |
| `public.spaceport_members` | Active member of `spaceport_id` | `commander` or `flight_director` | `commander` or `flight_director` | `commander` or self-leave (unbound roster rows removable by leads; `user_id` nullable) |
| `public.gate_webhooks` | Active member of `spaceport_id` | `commander`, `flight_director`, `architect` | `commander`, `flight_director`, `architect` | `commander`, `flight_director`, `architect` |
| `public.gate_webhook_deliveries` | Active member of `spaceport_id` | `commander`, `flight_director`, `architect`, `qa_officer` | **Forbidden (Append-only)** | **Forbidden (Append-only)** |
| `public.programs` | Active member of `spaceport_id` | `commander`, `flight_director`, `architect` | `commander`, `flight_director`, `architect` | `commander` |
| `public.missions` | Active member of `spaceport_id` | `commander`, `flight_director`, `architect` | `commander`, `flight_director`, `architect` | `commander` |
| `public.flight_stages` | Active member of `spaceport_id` | `commander`, `flight_director`, `architect` | `commander`, `flight_director`, `architect` | `commander`, `flight_director` |
| `public.payload_items` | Active member of `spaceport_id` | Any non-`observer` member | Any non-`observer` member | `commander`, `flight_director`, or creator |
| `public.launch_gates` | Active member of `spaceport_id` | `commander`, `flight_director`, `architect`, `qa_officer` | `commander`, `flight_director`, `qa_officer` (incl. `override_reason`/`overridden_by`) | `commander`, `flight_director` |
| `public.mission_artifacts` | Active member of `spaceport_id` | `commander`, `flight_director`, `architect`, `crew`, `qa_officer` | **Immutable metadata** | `commander`, `flight_director`, `architect`, or creator |
| `public.audit_events` | Active member of `spaceport_id` | Server/Trigger or authenticated member action | **Forbidden (Append-only)** | **Forbidden (Append-only)** |

Helper predicate and bootstrap functions (defined with `SECURITY DEFINER` and pinned `search_path = public`):
- `public.is_spaceport_member(target_spaceport_id uuid)`
- `public.has_spaceport_role(target_spaceport_id uuid, allowed_roles text[])`
- `public.bootstrap_user_spaceport(spaceport_name text, spaceport_slug text, user_callsign text)` (added in `0002_crew_stages_and_bootstrap.sql` alongside crew callsigns/capacities, `stage_kind`, and payload summaries)

---

## 4. Indexing, Performance & Migration Discipline

1. **Composite Tenant Indexes:**
   - `idx_spaceport_members_user_spaceport` on `public.spaceport_members (user_id, spaceport_id)`
   - `idx_missions_spaceport_program` on `public.missions (spaceport_id, program_id)`
   - `idx_flight_stages_mission_pos` on `public.flight_stages (mission_id, position)`
   - `idx_payload_items_stage_priority` on `public.payload_items (stage_id, priority)`
   - `idx_launch_gates_mission_status` on `public.launch_gates (mission_id, gate_status)`
2. **Migration, Environment Split & Type-Sync Workflow:**
   - All DDL changes are tracked sequentially in `supabase/migrations/*.sql` (`0001_initial_core_schema.sql`, `0002_crew_stages_and_bootstrap.sql`, `0003_enable_realtime_publication.sql`, `0004_advisor_security_performance_hardening.sql`, `0005_crew_roster_and_gate_webhooks.sql`, `0006_mission_artifacts_and_gate_overrides.sql`, `0007_mission_budget_and_lifecycle.sql` adding `budget_planned_cents`, `budget_spent_cents`, `budget_currency`, and `planned_effort_points` on `public.missions` under existing tenant RLS).
   - **Development & Testing (Local Stack):** Run `pnpm db:reset` (applies migrations and `supabase/seed.sql` with isolated test tenants) and `pnpm db:types:local`, pointing `.env.local` to `http://127.0.0.1:54321`.
   - **Production (Remote Supabase):** Link the remote project (`pnpm supabase link --project-ref <REMOTE_PROJECT_REF>`), apply migrations with `pnpm db:push:prod`, regenerate remote types via `pnpm db:types:remote`, and verify Supabase security/performance advisors (`get_advisors`).

---

## References

[1] OWASP Foundation, *Application Security Verification Standard (ASVS)*, Version 5.0.0, May 2025. [Online]. Available: https://owasp.org/www-project-application-security-verification-standard/
[2] E. Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*. Boston, MA, USA: Addison-Wesley, 2003.
[3] V. Vernon, *Implementing Domain-Driven Design*. Upper Saddle River, NJ, USA: Addison-Wesley, 2013.
[4] K. Schwaber and J. Sutherland, *The Scrum Guide: The Definitive Guide to Scrum: The Rules of the Game*, Nov. 2020. [Online]. Available: https://scrumguides.org/
[5] J. Daniel, D. Vacanti, and Kanban Guide Contributors, *The Kanban Guide*, May 2025. [Online]. Available: https://kanbanguides.org/
[6] Project Management Institute, *A Guide to the Project Management Body of Knowledge (PMBOK® Guide)*, 8th ed. Newtown Square, PA, USA: Project Management Institute, Nov. 2025.
