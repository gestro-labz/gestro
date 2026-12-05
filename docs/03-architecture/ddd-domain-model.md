# Gestrô — Domain-Driven Design (DDD) Domain Model

| Metadata | Value |
| :--- | :--- |
| **Document ID** | `DOC-003` |
| **Version** | `1.0.0` |
| **Status** | Approved Baseline (Phase 0B) |
| **Theoretical Basis** | Strategic & Tactical DDD [1], [2] |
| **Owners** | Domain Architecture, Engineering & QA |
| **Traceability** | `REQ-F-001`..`REQ-F-030`, `ADR-0003`, `BC-01`..`BC-06` |

---

## 1. Strategic Domain Analysis

Gestrô models software delivery governance as a cohesive domain ecosystem rather than a collection of framework-specific trackers. Following **Domain-Driven Design (DDD)** [1], [2], the system partitions subdomains into:

- **Core Domain (Competitive Differentiator):**
  - `BC-02: Mission & Portfolio Core` — Methodology-agnostic modeling of Programs, Missions, and composable delivery policies across Agile [3], [4], Traditional [5], and Hybrid workflows.
  - `BC-03: Flight Execution & Work Tracking` — Polymorphic projection of `FlightStage` and `PayloadItem` aggregates across Kanban, Scrum, Waterfall, and Hybrid lenses.
  - `BC-04: Governance, QA & Launch Gates` — Embedded Dev–Docs–QA synchronization gates (`Go` / `Hold` / `No-Go`) and requirement-to-test traceability.
- **Supporting Subdomains:**
  - `BC-05: Crew & Resource Allocation` — Member capacity, skill assignments, and budget envelopes.
  - `BC-06: Telemetry, Gamification & Intelligent Insights` — Launch readiness scoring, bottleneck detection, and non-manipulative orbital milestone telemetry.
- **Generic Subdomain:**
  - `BC-01: Identity & Spaceport Tenancy` — Multi-tenant workspaces, authentication, RBAC roles, and PostgreSQL RLS enforcement.

---

## 2. Context Map

```mermaid
flowchart LR
    IAM["BC-01: Identity & Spaceport Tenancy"]
    MISSION["BC-02: Mission & Portfolio Core"]
    EXEC["BC-03: Flight Execution & Work Tracking"]
    GOV["BC-04: Governance, QA & Launch Gates"]
    RES["BC-05: Crew & Resource Allocation"]
    TEL["BC-06: Telemetry, Gamification & AI Insights"]

    IAM -->|"Customer-Supplier (Tenant & Role Context)"| MISSION
    IAM -->|"Shared Kernel (RBAC Claims)"| GOV
    MISSION -->|"Conformist (MethodologyPolicy)"| EXEC
    MISSION -->|"Open Host Service (Mission Scope)"| RES
    EXEC -->|"Domain Events (Stage & Payload Transitions)"| GOV
    EXEC -->|"Domain Events (Flow & WIP Signals)"| TEL
    GOV -->|"Domain Events (Gate Go or No-Go)"| TEL
    RES -->|"Domain Events (Crew Capacity Load)"| TEL
```

---

## 3. Ubiquitous Language & Methodology Mapping

Every code symbol, database table, and domain event uses the canonical **Space Launchpad Ubiquitous Language**. Presentation lenses project localized terminology for Agile [3], [4], Traditional [5], or Hybrid practitioners without mutating underlying semantics:

| Canonical Term (`en-US` Code / DB) | Space Launchpad UI Metaphor | Scrum Lens [3] | Kanban Lens [4] | Waterfall / Stage-Gate Lens [5] |
| :--- | :--- | :--- | :--- | :--- |
| `Spaceport` | Launch Complex / Spaceport | Organization / Workspace | Organization / Workspace | Enterprise PMO |
| `Program` | Launch Program | Product / Value Stream | Service / Value Stream | Program / Portfolio |
| `Mission` | Space Mission | Product Release / Increment | Continuous Delivery Stream | Project Charter |
| `FlightStage` | Flight Stage / Orbit Phase | Sprint / Iteration | Workflow Column / Class of Service | Lifecycle Phase |
| `PayloadItem` | Mission Payload | Product Backlog Item / Story | Work Item / Card | WBS Work Package / Deliverable |
| `LaunchGate` | Pre-Flight Go/No-Go Gate | Definition of Done / Sprint Goal | Explicit Flow Policy / Exit Criteria | Phase Gate / Quality Sign-off |
| `TelemetrySignal` | Mission Telemetry | Velocity, Sprint Burndown | WIP, Throughput, Cycle Time | SPI, CPI, Critical Path Variance |

---

## 4. Tactical Domain Building Blocks

### 4.1 Aggregates & Entities

1. **`Spaceport` (`BC-01`):** Root aggregate defining tenant boundary, localized default settings, and `SpaceportMember` role bindings.
2. **`Program` (`BC-02`):** Portfolio grouping of related Missions with strategic objectives and sponsor governance.
3. **`Mission` (`BC-02`):** Root aggregate holding `missionCode` (e.g., `GSL-01`), `MethodologyProfile`, `ReadinessState`, active `FlightStage` sequence, and attached `LaunchGate` policies.
4. **`FlightStage` (`BC-03`):** Ordered container within a Mission carrying optional `wipLimit` (Kanban), `timeboxWindow` (Scrum), or `phaseDependency` (Waterfall) metadata.
5. **`PayloadItem` (`BC-03`):** Atomic unit of engineering, documentation, QA, or risk work (`code`, `title`, `payloadType`, `priority`, `estimatePoints`, `status`, `assigneeId`, `traceabilityRefs`).
6. **`LaunchGate` (`BC-04`):** Verification gate attached to a Mission or FlightStage containing categorized checklist items (`dev`, `docs`, `qa`, `security`) and mandatory sign-off state.
7. **`ResourceAllocation` (`BC-05`):** Binds a `SpaceportMember` to a `Mission` with capacity percentage (`0`–`100`) and role allocation.

### 4.2 Value Objects

- **`MethodologyProfile`:** Immutable configuration (`primaryLens`: `'kanban' | 'scrum' | 'waterfall' | 'hybrid'`, `enforceWipLimits`: boolean, `requireSequentialGates`: boolean, `sprintCadenceDays`: number | null).
- **`TelemetryScore`:** Immutable readout (`readinessPercent`: `0..100`, `gateStatus`: `'go' | 'hold' | 'scrub'`, `wipWarnings`: number, `blockerCount`: number).
- **`TraceabilityLink`:** Typed link referencing `REQ-*`, `ADR-*`, `TST-*`, or VCS pull requests.
- **`LocalizedCopyKey`:** Reference key resolved strictly through `en-US` / `pt-BR` dictionaries.

### 4.3 Domain Invariants

- **INV-01 (Tenant Integrity):** Every `Program`, `Mission`, `FlightStage`, `PayloadItem`, and `LaunchGate` belongs to exactly one `Spaceport`; cross-Spaceport references are forbidden.
- **INV-02 (Methodology Lens Safety):** Changing `MethodologyProfile.primaryLens` NEVER deletes or mutates `PayloadItem` history; stages map deterministically across lenses.
- **INV-03 (WIP Policy Evaluation):** When `enforceWipLimits` is enabled and active items in a `FlightStage` reach or exceed `wipLimit`, the stage transitions to `caution` telemetry state [4].
- **INV-04 (Launch Gate Enforcement):** A Mission or FlightStage with unverified mandatory `LaunchGate` checks evaluates to `hold` (or `scrub` if critical blockers exist) and blocks `Go` liftoff certification [6].
- **INV-05 (Non-Negative Capacity):** Total allocated capacity across active `PayloadItem` / `Mission` assignments triggers an over-allocation diagnostic when exceeding `100%`.

---

## 5. Polymorphic Methodology Adapter Rules

```mermaid
stateDiagram-v2
    [*] --> PreLaunch
    PreLaunch --> Countdown: "Mandatory Gates Configured"
    Countdown --> InOrbit: "All Mandatory LaunchGates = Go"
    Countdown --> Scrubbed: "Critical Blocker or Manual Scrub"
    InOrbit --> MissionComplete: "All Payloads Completed & Verified"
    Scrubbed --> Countdown: "Blockers Resolved & Re-verified"
    MissionComplete --> [*]
```

The domain projection engine maps unified `FlightStage` and `PayloadItem` collections into four interchangeable lenses:

1. **Kanban Lens (`kanban`):** Projects stages as continuous flow columns, highlights explicit WIP limits (`activeCount / wipLimit`), and surfaces cycle-time bottlenecks [4].
2. **Scrum Lens (`scrum`):** Groups active iterative stages into Sprint Orbit increments, aggregates committed vs. completed estimate points, and highlights Sprint Goal & DoD readiness [3].
3. **Waterfall / Stage-Gate Lens (`waterfall`):** Orders stages strictly along a sequential lifecycle timeline, visualizes predecessor/successor gate dependencies, and highlights Phase Gate sign-offs [5].
4. **Hybrid Lens (`hybrid`):** Combines iterative engineering execution lanes with upstream/downstream Waterfall compliance and release `LaunchGate` milestones [5].

---

## 6. Domain Events

| Event Name | Producer | Consumers | Trigger Condition |
| :--- | :--- | :--- | :--- |
| `MissionMethodologySwitched` | `BC-02` | `BC-03`, `BC-06` | Active methodology lens or policy updated |
| `PayloadStageTransitioned` | `BC-03` | `BC-04`, `BC-06` | `PayloadItem` moved between `FlightStage` lanes |
| `StageWipThresholdExceeded` | `BC-03` | `BC-06` | Stage payload count exceeds configured `wipLimit` |
| `LaunchGateEvaluated` | `BC-04` | `BC-02`, `BC-06` | Mandatory Dev/Docs/QA gate transitions `Go` ↔ `Hold` ↔ `Scrub` |
| `CrewCapacityExceeded` | `BC-05` | `BC-06` | Member allocation exceeds `100%` |

---

## References

[1] E. Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*. Boston, MA, USA: Addison-Wesley, 2003.
[2] V. Vernon, *Implementing Domain-Driven Design*. Upper Saddle River, NJ, USA: Addison-Wesley, 2013.
[3] K. Schwaber and J. Sutherland, *The Scrum Guide: The Definitive Guide to Scrum: The Rules of the Game*, Nov. 2020. [Online]. Available: https://scrumguides.org/
[4] J. Daniel, D. Vacanti, and Kanban Guide Contributors, *The Kanban Guide*, May 2025. [Online]. Available: https://kanbanguides.org/
[5] Project Management Institute, *A Guide to the Project Management Body of Knowledge (PMBOK® Guide)*, 8th ed. Newtown Square, PA, USA: Project Management Institute, Nov. 2025.
[6] *Systems and software engineering — Software life cycle processes*, ISO/IEC/IEEE Standard 12207:2026, 2nd ed., Apr. 2026.
