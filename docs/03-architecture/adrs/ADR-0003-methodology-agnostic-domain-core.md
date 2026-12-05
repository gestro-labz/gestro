# ADR-0003: Methodology-Agnostic Domain Core with Composable Lenses

| Metadata | Value |
| :--- | :--- |
| **ADR ID** | `ADR-0003` |
| **Status** | Accepted |
| **Date** | 2026-12-04 |
| **Traceability** | `REQ-F-005`..`REQ-F-013`, `REQ-NF-011`, `TST-DOM-001`..`TST-DOM-003` |

---

## Context

Software teams use diverse delivery frameworks—Scrum [1], Kanban [2], Waterfall/Stage-Gate [3], and Hybrid combinations—across the project lifecycle [4]. Hard-coding separate database tables or domain models per methodology creates synchronization drift and blocks hybrid governance.

## Decision

Model a single methodology-agnostic domain core (`Mission`, `FlightStage`, `PayloadItem`, `LaunchGate`) governed by a declarative `MethodologyProfile` value object and pure TypeScript policy adapters (`kanban`, `scrum`, `waterfall`, `hybrid`) [5], [6]. Presentation lenses transform how stages, WIP limits, sprint commitments, and phase-gate milestones are rendered without altering underlying payload records.

## Alternatives Considered

- **Separate modules/tables per methodology (ScrumBoard vs. WaterfallPlan):** Rejected due to data duplication, migration complexity, and inability to switch lenses dynamically on live missions.
- **Unstructured generic cards without policy rules:** Rejected because Scrum commitments, Kanban WIP limits [2], and Waterfall phase gates [3] require deterministic domain invariant validation.

## Consequences

- **Positive:** Seamless runtime lens switching (`kanban` ↔ `scrum` ↔ `waterfall` ↔ `hybrid`), unified telemetry scoring, and minimal schema maintenance [5], [6].
- **Trade-off:** Requires well-defined policy adapter contracts and thorough domain unit tests across all four lenses.

## References

[1] K. Schwaber and J. Sutherland, *The Scrum Guide: The Definitive Guide to Scrum: The Rules of the Game*, Nov. 2020. [Online]. Available: https://scrumguides.org/
[2] J. Daniel, D. Vacanti, and Kanban Guide Contributors, *The Kanban Guide*, May 2025. [Online]. Available: https://kanbanguides.org/
[3] Project Management Institute, *A Guide to the Project Management Body of Knowledge (PMBOK® Guide)*, 8th ed. Newtown Square, PA, USA: Project Management Institute, Nov. 2025.
[4] *Systems and software engineering — Software life cycle processes*, ISO/IEC/IEEE Standard 12207:2026, 2nd ed., Apr. 2026.
[5] E. Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*. Boston, MA, USA: Addison-Wesley, 2003.
[6] V. Vernon, *Implementing Domain-Driven Design*. Upper Saddle River, NJ, USA: Addison-Wesley, 2013.
