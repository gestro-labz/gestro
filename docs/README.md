# Gestrô — Technical Documentation Hub & Traceability Matrix

| Metadata | Value |
| :--- | :--- |
| **Document ID** | `DOC-000` |
| **Version** | `1.0.0` |
| **Status** | Phase 6 Complete (Orbit v1.0 — Lifecycle Guardrails, Budget Envelope, Stage Config & Traceability Matrix) |
| **Organization** | Gestrô Labz |
| **Project Slogan** | *"Gestão inteligente, projetos que decolam!"* (*"Smart management, projects that take off!"*) |
| **Standards Alignment** | ISO/IEC/IEEE 12207:2026 [1], ISO/IEC/IEEE 29148:2018 [2], ISO/IEC/IEEE 42010:2022 [3] |

---

## 1. Document Control Register

All specifications are authored in **`en-US` Markdown** with verified **IEEE bibliographic citations** and maintained in strict synchronization with source code and QA suites [1].

| Doc ID | Title | Relative Path | Status | Primary Owners |
| :--- | :--- | :--- | :--- | :--- |
| `DOC-000` | Documentation Hub & Traceability Matrix | [README.md](./README.md) | Approved | Technical Writing & QA |
| `DOC-001` | Product Vision & Discovery Specification | [product-vision.md](./01-discovery/product-vision.md) | Approved | Product Strategy & Design |
| `DOC-002` | Software Requirements Specification (SRS) | [srs.md](./02-requirements/srs.md) | Approved | Requirements & QA |
| `DOC-003` | Domain-Driven Design (DDD) Domain Model | [ddd-domain-model.md](./03-architecture/ddd-domain-model.md) | Approved | Domain Architecture |
| `DOC-004` | Software Architecture Document (SAD) | [sad.md](./03-architecture/sad.md) | Approved | Software Architecture |
| `DOC-005` | Supabase PostgreSQL Data Model & RLS | [data-model-supabase.md](./03-architecture/data-model-supabase.md) | Approved | Data & Security Engineering |
| `DOC-006` | Space Launchpad Design System Specification | [design-system.md](./04-design/design-system.md) | Approved | Product Design & A11y QA |
| `DOC-007` | QA, Testing & Security Strategy | [qa-and-security-strategy.md](./05-quality-security/qa-and-security-strategy.md) | Approved | QA & InfoSec |

### Architecture Decision Records (ADRs)

| ADR ID | Decision Title | Relative Path | Status |
| :--- | :--- | :--- | :--- |
| `ADR-0001` | Next.js 16.5 Cache Components, Partial Prefetching & Proxy Routing | [ADR-0001](./03-architecture/adrs/ADR-0001-nextjs-16-cache-components-and-proxy.md) | Accepted |
| `ADR-0002` | Integrated Internationalization (`en-US` & `pt-BR`) Architecture | [ADR-0002](./03-architecture/adrs/ADR-0002-integrated-i18n-architecture.md) | Accepted |
| `ADR-0003` | Methodology-Agnostic Domain Core with Composable Lenses | [ADR-0003](./03-architecture/adrs/ADR-0003-methodology-agnostic-domain-core.md) | Accepted |
| `ADR-0004` | Supabase PostgreSQL with Multi-Tenant Row-Level Security (RLS) | [ADR-0004](./03-architecture/adrs/ADR-0004-supabase-postgresql-rls-multi-tenancy.md) | Accepted |
| `ADR-0005` | Space Launchpad Design System & WCAG 2.2 Level AA Accessibility | [ADR-0005](./03-architecture/adrs/ADR-0005-space-launchpad-design-system-and-a11y.md) | Accepted |

### Repository Governance & Operations

- [CONTRIBUTING.md](../CONTRIBUTING.md) — Git branching, Conventional Commits, and Dev–Docs–QA PR expectations.
- [SECURITY.md](../SECURITY.md) — Vulnerability disclosure, OWASP ASVS v5.0.0 [4], and NIST SP 800-218 [5] security posture.

---

## 2. End-to-End Traceability Matrix (`REQ` ↔ `BC` ↔ `ADR` ↔ `TST`)

Per **ISO/IEC/IEEE 29148:2018** [2] and **ISO/IEC/IEEE 29119-1:2022** [6], every core requirement maps explicitly across domain contexts, architectural decisions, and verification suites:

| Requirement Range | Domain Summary | Bounded Context | Architecture Decision(s) | Verification Suite(s) |
| :--- | :--- | :--- | :--- | :--- |
| `REQ-F-001`..`REQ-F-004` | Supabase Auth, Spaceport Multi-Tenancy, RBAC, Audit | `BC-01` | `ADR-0001`, `ADR-0004` | `TST-SEC-001` |
| `REQ-F-005`..`REQ-F-009` | Spaceport → Program → Mission hierarchy, lifecycle gate guardrails, stage WIP/mode config & Methodology-Agnostic Profiles | `BC-02` | `ADR-0003` | `TST-DOM-001`, `TST-DOM-002`, `TST-DOM-008`, `TST-E2E-005` |
| `REQ-F-010`..`REQ-F-014` | `PayloadItem` tracking, CRUD, WIP limits, filtering, Dependencies | `BC-03` | `ADR-0003` | `TST-DOM-002`, `TST-APP-001`, `TST-E2E-002` |
| `REQ-F-015`..`REQ-F-018`, `REQ-F-031` | `LaunchGate` Go/No-Go checklists, Audit Log, Overrides, live `/traceability` Matrix & Signed Webhooks | `BC-04` | `ADR-0003`, `ADR-0004` | `TST-DOM-003`, `TST-DOM-006`, `TST-DOM-007`, `TST-DOM-008`, `TST-CMP-001`, `TST-E2E-002`, `TST-E2E-003`, `TST-E2E-004`, `TST-E2E-005` |
| `REQ-F-019`..`REQ-F-021`, `REQ-F-032` | Crew Roster CRUD, financial & effort envelopes, Artifacts Evidence Vault, capacity thresholds (`INV-05`), portfolio rollups | `BC-05` | `ADR-0004` | `TST-DOM-004`, `TST-DOM-007`, `TST-DOM-008`, `TST-CMP-001`, `TST-CMP-002`, `TST-E2E-003`, `TST-E2E-004`, `TST-E2E-005` |
| `REQ-F-022`..`REQ-F-025` | Launch Readiness Score, Telemetry Signals, Verified Milestones, Intelligent Diagnostics (`budget_overrun`) | `BC-06` | `ADR-0003`, `ADR-0005` | `TST-DOM-003`, `TST-DOM-005`, `TST-DOM-007`, `TST-DOM-008`, `TST-CMP-001` |
| `REQ-F-026`..`REQ-F-030` | Next.js 16 `proxy.ts` i18n (`en-US` / `pt-BR`), theme toggle, offline fixtures | Cross-Cutting | `ADR-0001`, `ADR-0002`, `ADR-0005` | `TST-I18N-001`, `TST-E2E-001` |
| `REQ-NF-001`..`REQ-NF-004` | Domain determinism, Cache Components performance, responsiveness | Cross-Cutting | `ADR-0001`, `ADR-0003` | `TST-DOM-001`, `TST-E2E-001` |
| `REQ-NF-005`..`REQ-NF-006` | WCAG 2.2 AA contrast, focus, keyboard navigation, reduced motion [7] | Cross-Cutting | `ADR-0005` | `TST-CMP-001`, `TST-A11Y-001` |
| `REQ-NF-007`..`REQ-NF-012` | Reliability, OWASP ASVS v5.0.0 [4], NIST SSDF [5], Clean Architecture | Cross-Cutting | `ADR-0001`..`ADR-0005` | `TST-SEC-001`, `gestro-sync-gate` |

---

## References

[1] *Systems and software engineering — Software life cycle processes*, ISO/IEC/IEEE Standard 12207:2026, 2nd ed., Apr. 2026.
[2] *Systems and software engineering — Life cycle processes — Requirements engineering*, ISO/IEC/IEEE Standard 29148:2018, Nov. 2018.
[3] *Software, systems and enterprise — Architecture description*, ISO/IEC/IEEE Standard 42010:2022, Nov. 2022.
[4] OWASP Foundation, *Application Security Verification Standard (ASVS)*, Version 5.0.0, May 2025. [Online]. Available: https://owasp.org/www-project-application-security-verification-standard/
[5] M. Souppaya, K. Scarfone, and D. Dodson, *Secure Software Development Framework (SSDF) Version 1.1: Recommendations for Mitigating the Risk of Software Vulnerabilities*, NIST Special Publication 800-218, National Institute of Standards and Technology, Gaithersburg, MD, USA, Feb. 2022 (Rev. 1 / v1.2 Draft, Dec. 2025). [Online]. Available: https://csrc.nist.gov/pubs/sp/800/218/final
[6] *Software and systems engineering — Software testing — Part 1: General concepts*, ISO/IEC/IEEE Standard 29119-1:2022, 2nd ed., Jan. 2022.
[7] World Wide Web Consortium (W3C), *Web Content Accessibility Guidelines (WCAG) 2.2*, W3C Recommendation, Oct. 5, 2023. [Online]. Available: https://www.w3.org/TR/WCAG22/
