# Gestrô — Software Requirements Specification (SRS)

| Metadata | Value |
| :--- | :--- |
| **Document ID** | `DOC-002` |
| **Version** | `1.0.0` |
| **Status** | Approved Baseline (Phase 0B) |
| **Standard Basis** | ISO/IEC/IEEE 29148:2018 [1] & ISO/IEC 25010:2023 [2] |
| **Owners** | Requirements Engineering, Architecture & QA |
| **Traceability** | Links `DOC-001` → `BC-01`..`BC-06`, `ADR-0001`..`ADR-0005`, `TST-*` |

---

## 1. Purpose, Scope & Conventions

This Software Requirements Specification (SRS) defines the verifiable functional and non-functional requirements for the **Gestrô** ecosystem in accordance with **ISO/IEC/IEEE 29148:2018** [1]. Requirements are categorized into Functional Requirements (`REQ-F-*`), mapped to Bounded Contexts (`BC-01`..`BC-06`), and Non-Functional Requirements (`REQ-NF-*`), mapped to **ISO/IEC 25010:2023** product quality characteristics [2].

### Requirement Priority Scale
- **P0 (Critical):** Mandatory for Phase 0 / MVP v0.1 launch readiness.
- **P1 (High):** Essential for Phase 1–2 operational completeness.
- **P2 (Planned):** Targeted for Phase 2–3 ecosystem expansion.

---

## 2. Functional Requirements (`REQ-F-*`)

### 2.1 BC-01: Identity & Spaceport Tenancy

| ID | Requirement Statement | Priority | Verification Method |
| :--- | :--- | :--- | :--- |
| `REQ-F-001` | The system shall authenticate users via Supabase Auth (email/password, magic link, or OAuth) and bind every session to verified `auth.uid()` claims [3]. | P0 | Integration / E2E |
| `REQ-F-002` | The system shall isolate all tenant data inside `Spaceport` workspaces enforced by PostgreSQL Row-Level Security (RLS) so members cannot read or mutate foreign Spaceport records [3]. | P0 | SQL / Security Test |
| `REQ-F-003` | The system shall support Role-Based Access Control (RBAC) within each Spaceport (`commander`, `flight_director`, `architect`, `crew`, `qa_officer`, `observer`). | P0 | Unit / RLS Test |
| `REQ-F-004` | The system shall allow Spaceport Commanders to invite members, assign roles, and revoke access with immutable audit logging. | P1 | Integration Test |

### 2.2 BC-02: Mission & Portfolio Core (Methodology Agnosticism)

| ID | Requirement Statement | Priority | Verification Method |
| :--- | :--- | :--- | :--- |
| `REQ-F-005` | The system shall organize work hierarchically under `Spaceport` → `Program` → `Mission` → `FlightStage` → `PayloadItem`. | P0 | Domain Unit Test |
| `REQ-F-006` | Each `Mission` shall store a declarative `MethodologyProfile` (`scrum`, `kanban`, `waterfall`, `hybrid`) that configures stage semantics and gate policies without duplicating task data [4]–[6]. | P0 | Domain Unit Test |
| `REQ-F-007` | The system shall allow authorized users to switch the active presentation lens (`kanban`, `scrum`, `waterfall`, `hybrid`) on any Mission at runtime while preserving the underlying `PayloadItem` state. | P0 | Unit / E2E Test |
| `REQ-F-008` | The system shall enforce mission lifecycle state transitions (`pre_launch`, `countdown`, `in_orbit`, `mission_complete`, `scrubbed`), blocking `in_orbit` and `mission_complete` while any mandatory `LaunchGate` is not `go`, and allow per-stage `wip_limit` (`1`–`20` or unlimited) and `stage_mode` (`iterative` \| `phase_gate`) configuration. | P0 | Domain / E2E / RLS Test |
| `REQ-F-009` | The system shall support hybrid governance where individual `FlightStage` nodes within one Mission may enforce either iterative cadence rules [4] or sequential phase-gate rules [6]. | P1 | Domain Unit Test |

### 2.3 BC-03: Flight Execution & Work Tracking

| ID | Requirement Statement | Priority | Verification Method |
| :--- | :--- | :--- | :--- |
| `REQ-F-010` | The system shall manage `PayloadItem` records with `code`, `title`, `description`, `payload_type` (`feature`, `task`, `defect`, `doc`, `gate_evidence`, `risk`), `priority`, `estimate`, and `status`. | P0 | Domain / DB Test |
| `REQ-F-011` | Under a Kanban or Hybrid policy, the system shall evaluate Work-In-Progress (WIP) limits per `FlightStage` and emit a `Caution` telemetry signal when a stage reaches or exceeds its WIP cap [5]. | P0 | Domain Unit Test |
| `REQ-F-012` | Under a Scrum policy, the system shall support time-boxed `FlightStage` sprints with sprint goal, capacity commitment, and remaining effort tracking [4]. | P0 | Domain Unit Test |
| `REQ-F-013` | Under a Waterfall or Hybrid policy, the system shall model predecessor/successor dependencies between `FlightStage` phases or `PayloadItem` packages and flag critical-path blockers [6]. | P1 | Domain Unit Test |
| `REQ-F-014` | The system shall allow filtering and grouping payloads by assignee, type, priority, readiness state, and linked requirement/ADR tag. | P1 | Component / E2E |

### 2.4 BC-04: Governance, QA & Launch Gates

| ID | Requirement Statement | Priority | Verification Method |
| :--- | :--- | :--- | :--- |
| `REQ-F-015` | Each `FlightStage` and `Mission` shall support configurable `LaunchGate` checklists enforcing **Development**, **Technical Documentation**, and **Quality Assurance** verification criteria [7]. | P0 | Domain / E2E Test |
| `REQ-F-016` | The system shall compute an automated `Go` / `Hold` / `No-Go` status from mandatory `LaunchGate` items and block stage advancement when mandatory gates are unverified unless an authorized override with justification (`10`–`240` chars, audited via `gate_overridden`) is recorded. | P0 | Domain / E2E / DB Test |
| `REQ-F-017` | The system shall support explicit traceability references (`REQ-*`, `ADR-*`, `BC-*`, `TST-*`) on `PayloadItem` and `MissionArtifact` records and expose a live `/[lang]/traceability` Matrix with orphan payload detection and formula-safe CSV/JSON exports [1], [7]. | P1 | Unit / Integration / E2E Test |
| `REQ-F-018` | The system shall record an append-only `AuditEvent` whenever mission state, methodology profile, gate sign-off, or member permissions change. | P1 | DB / Integration Test |
| `REQ-F-031` | The system shall allow Spaceport leads to register SSRF-validated HTTPS **Launch Gate Webhooks**, sign `launch_gate.status_changed` payloads with HMAC-SHA256, and record append-only delivery outcomes (`delivered`, `failed`, `skipped_ssrf`, `recorded`) [3]. | P1 | Domain / E2E / DB Test |

### 2.5 BC-05: Crew & Resource Allocation

| ID | Requirement Statement | Priority | Verification Method |
| :--- | :--- | :--- | :--- |
| `REQ-F-019` | The system shall assign Spaceport members to Missions and `PayloadItem` units with explicit capacity weights and role responsibilities [6]. | P1 | Domain / DB Test |
| `REQ-F-020` | The system shall track planned vs. spent financial budget envelopes (`USD`, `BRL`, `EUR`) and planned vs. allocated effort points per `Mission`, emitting `budget_overrun` diagnostics (`warning` `> 85%`, `critical` `> 100%`) alongside crew over-allocation thresholds. | P2 | Domain / Component / E2E / RLS Test |
| `REQ-F-021` | The system shall attach external HTTPS artifacts (`spec`, `adr`, `diagram`, `qa_report`, `runbook`, `evidence`, validated against SSRF and linked to traceability tags and `LaunchGate` items) to Missions in an evidence vault. | P2 | Domain / E2E / DB Test |
| `REQ-F-032` | The system shall support full Spaceport Crew Roster management (create, update role/capacity, remove unbound roster members) while enforcing case-insensitive callsign uniqueness and preventing removal of linked authenticated accounts. | P1 | Domain / E2E / DB Test |

### 2.6 BC-06: Telemetry, Gamification & Intelligent Insights

| ID | Requirement Statement | Priority | Verification Method |
| :--- | :--- | :--- | :--- |
| `REQ-F-022` | The system shall compute a deterministic **Launch Readiness Score** (`0`–`100%`) derived from payload completion, mandatory Launch Gate verification, active blocker count, and WIP health. | P0 | Domain Unit Test |
| `REQ-F-023` | The system shall present live Mission Control telemetry indicators (`Nominal / Go`, `Caution / Hold`, `Critical / Scrub`) pairing semantic colors with icons and accessible text labels [8]. | P0 | Component / A11y Test |
| `REQ-F-024` | The system shall deliver non-manipulative milestone recognition (e.g., successful stage liftoff, zero-defect gate clearance) tied strictly to verified engineering outcomes. | P2 | Component Test |
| `REQ-F-025` | The system shall provide intelligent risk and bottleneck diagnostics (e.g., stale payloads, gate drift, capacity spikes) grounded in mission telemetry. | P2 | Domain Unit Test |

### 2.7 Cross-Cutting Internationalization & Experience

| ID | Requirement Statement | Priority | Verification Method |
| :--- | :--- | :--- | :--- |
| `REQ-F-026` | The system shall route all public and application pages under explicit locale prefixes (`/en-US/...` and `/pt-BR/...`) using Next.js 16 `src/proxy.ts` locale negotiation [9]. | P0 | E2E / Routing Test |
| `REQ-F-027` | The system shall externalize 100% of UI copy into typed locale dictionaries (`en-US`, `pt-BR`) and enforce structural key parity via automated CI validation [9]. | P0 | `pnpm check:i18n` |
| `REQ-F-028` | The system shall allow users to switch language (`en-US` ↔ `pt-BR`) and theme (`Orbital Slate` dark ↔ `Daylight Telemetry` light) while preserving the active route and Mission Control context. | P0 | E2E Test |
| `REQ-F-029` | The Phase 0 Mission Control prototype shall operate deterministically against typed in-memory domain fixtures when Supabase credentials are not yet provisioned, using identical domain contracts. | P0 | Unit / E2E Test |
| `REQ-F-030` | All user-facing numbers, dates, and telemetry percentages shall format via locale-aware `Intl` APIs. | P0 | Unit / Component Test |

---

## 3. Non-Functional Requirements (`REQ-NF-*`)

Mapped to **ISO/IEC 25010:2023** product quality characteristics [2]:

| ID | ISO/IEC 25010 Characteristic | Requirement Statement | Target Metric / Standard |
| :--- | :--- | :--- | :--- |
| `REQ-NF-001` | Functional Suitability | Domain calculations (readiness score, WIP violations, gate status) shall be pure, deterministic, and 100% unit-tested. | `>= 90%` domain line/branch coverage [10] |
| `REQ-NF-002` | Performance Efficiency | Static shell routes shall leverage Next.js 16 `cacheComponents` and `partialPrefetching` for near-instant navigation [9]. | LCP `<= 2.5s`, INP `<= 200ms`, CLS `<= 0.1` |
| `REQ-NF-003` | Performance Efficiency | Runtime/session queries shall stream behind React `<Suspense>` boundaries without blocking static shell delivery [9]. | Zero un-suspended runtime build errors |
| `REQ-NF-004` | Compatibility | Layouts and interactive controls shall operate across modern evergreen desktop and mobile viewports. | Responsive `390px`–`1440px+` |
| `REQ-NF-005` | Interaction Capability | UI shall conform to **WCAG 2.2 Level AA** contrast (`>= 4.5:1` normal text, `>= 3:1` UI graphics), visible focus indicators, and full keyboard operability [8]. | Zero WCAG 2.2 AA critical/serious violations [8] |
| `REQ-NF-006` | Interaction Capability | Motion and telemetry animations shall honor `prefers-reduced-motion: reduce` and keep transitions concise (`<= 300ms`). | 100% reduced-motion compliance |
| `REQ-NF-007` | Reliability | Interactive state transitions and domain validations shall fail gracefully with typed error boundaries and actionable recovery cues. | Zero unhandled runtime exceptions |
| `REQ-NF-008` | Security | Application authentication, session management, and tenant access control shall satisfy **OWASP ASVS v5.0.0** baseline controls [3]. | Zero cross-tenant RLS leaks; `server-only` DAL |
| `REQ-NF-009` | Security | Secure software development practices shall align with **NIST SP 800-218 (SSDF)** [11], enforcing CSP headers, Zod input validation, and zero committed secrets. | Security headers active; zero high/critical CVEs |
| `REQ-NF-010` | Maintainability | Codebase shall enforce Clean/Hexagonal separation (`domain`, `application`, `infrastructure`, `presentation`) with strict TypeScript and ESLint. | Zero `tsc --noEmit` or ESLint errors |
| `REQ-NF-011` | Flexibility | Adding a new methodology lens or locale dictionary shall require zero breaking changes to core database tables or domain entities. | Open-closed policy/dictionary registry |
| `REQ-NF-012` | Maintainability | All code, schemas, specs, and tests shall stay synchronized via mandatory Dev–Docs–QA PR gates and `docs/README.md` traceability [7]. | 100% traced Phase 0 `REQ-*` items |

---

## References

[1] *Systems and software engineering — Life cycle processes — Requirements engineering*, ISO/IEC/IEEE Standard 29148:2018, Nov. 2018.
[2] *Systems and software engineering — Systems and software Quality Requirements and Evaluation (SQuaRE) — Product quality model*, ISO/IEC Standard 25010:2023, Nov. 2023.
[3] OWASP Foundation, *Application Security Verification Standard (ASVS)*, Version 5.0.0, May 2025. [Online]. Available: https://owasp.org/www-project-application-security-verification-standard/
[4] K. Schwaber and J. Sutherland, *The Scrum Guide: The Definitive Guide to Scrum: The Rules of the Game*, Nov. 2020. [Online]. Available: https://scrumguides.org/
[5] J. Daniel, D. Vacanti, and Kanban Guide Contributors, *The Kanban Guide*, May 2025. [Online]. Available: https://kanbanguides.org/
[6] Project Management Institute, *A Guide to the Project Management Body of Knowledge (PMBOK® Guide)*, 8th ed. Newtown Square, PA, USA: Project Management Institute, Nov. 2025.
[7] *Systems and software engineering — Software life cycle processes*, ISO/IEC/IEEE Standard 12207:2026, 2nd ed., Apr. 2026.
[8] World Wide Web Consortium (W3C), *Web Content Accessibility Guidelines (WCAG) 2.2*, W3C Recommendation, Oct. 5, 2023. [Online]. Available: https://www.w3.org/TR/WCAG22/
[9] Vercel, *Next.js 16 Documentation — App Router, Proxy, Cache Components, and Internationalization*, Next.js v16.5.0 Official Distribution Documentation (`node_modules/next/dist/docs/`), 2026.
[10] *Software and systems engineering — Software testing — Part 1: General concepts*, ISO/IEC/IEEE Standard 29119-1:2022, 2nd ed., Jan. 2022.
[11] M. Souppaya, K. Scarfone, and D. Dodson, *Secure Software Development Framework (SSDF) Version 1.1: Recommendations for Mitigating the Risk of Software Vulnerabilities*, NIST Special Publication 800-218, National Institute of Standards and Technology, Gaithersburg, MD, USA, Feb. 2022 (Rev. 1 / v1.2 Draft, Dec. 2025). [Online]. Available: https://csrc.nist.gov/pubs/sp/800/218/final
