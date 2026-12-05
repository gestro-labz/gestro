# Gestrô — Quality Assurance, Testing & Security Strategy

| Metadata | Value |
| :--- | :--- |
| **Document ID** | `DOC-007` |
| **Version** | `1.0.0` |
| **Status** | Approved Baseline (Phase 0B) |
| **Standards Basis** | ISO/IEC/IEEE 29119-1..3 [1]–[3], ISO/IEC 25010:2023 [4], OWASP ASVS v5.0.0 [5], NIST SP 800-218 [6] |
| **Owners** | Quality Assurance, Information Security & Platform Engineering |
| **Traceability** | `REQ-NF-001`..`REQ-NF-012`, `TST-*`, `ADR-0001`..`ADR-0005` |

---

## 1. Dev ↔ Technical Writing ↔ QA Synchronization Protocol

In accordance with **ISO/IEC/IEEE 12207:2026** [7] and Gestrô Labz governance, Quality Assurance and Technical Documentation are embedded directly into every increment rather than treated as trailing phases:

```mermaid
flowchart LR
    SPEC["1. Spec & Traceability\n(REQ-*, ADR-*, IEEE Refs)"]
    DEV["2. Clean Implementation\n(Domain, DAL, i18n, UI)"]
    QA["3. Automated & Browser QA\n(Unit, E2E, WCAG 2.2, ASVS)"]
    SYNC["4. Sync Gate\n(Update docs/README.md & Release Go)"]

    SPEC --> DEV --> QA --> SYNC
    QA -->|"Defect or Spec Drift"| SPEC
```

No feature or schema change achieves **Go (`LaunchGate` Passed)** status until:
1. Automated static, unit, i18n-parity, and build gates pass;
2. Relevant specifications in `docs/` and `docs/README.md` reflect the implemented behavior; and
3. Security and accessibility invariants are verified.

---

## 2. Multi-Layer Test Pyramid (`ISO/IEC/IEEE 29119`)

Structured per **ISO/IEC/IEEE 29119-1, 29119-2, and 29119-3** [1]–[3]:

| Test Suite ID | Layer & Tooling | Scope & Verification Target | Target Gate |
| :--- | :--- | :--- | :--- |
| `TST-DOM-001` | Domain Unit (`Vitest`) | `Mission`, `FlightStage`, `PayloadItem`, and `MethodologyProfile` invariants | `>= 90%` coverage; 100% pass |
| `TST-DOM-002` | Domain Unit (`Vitest`) | Methodology lens projections (`kanban` WIP alerts, `scrum` sprint metrics, `waterfall` gates, `hybrid` blend) | 100% pass |
| `TST-DOM-003` | Domain Unit (`Vitest`) | Launch Readiness score (`0`–`100%`) and `Go` / `Hold` / `Scrub` gate evaluation | 100% pass |
| `TST-DOM-004` | Domain Unit (`Vitest`) | Crew utilization (`INV-05` over-allocation), multi-mission creation & portfolio rollups | 100% pass |
| `TST-DOM-005` | Domain Unit (`Vitest`) | Intelligent risk & bottleneck diagnostics (`REQ-F-025`), payload editing & gate creation | `>= 90%` domain coverage (`pnpm test:coverage`) |
| `TST-DOM-006` | Domain Unit (`Vitest`) | Launch Gate webhook URL SSRF blocking, dispatch eligibility, payload structure & CRUD (`REQ-F-031`) | `>= 90%` domain coverage (`pnpm test:coverage`) |
| `TST-DOM-007` | Domain Unit (`Vitest`) | Verified Engineering Milestones (`REQ-F-024`), Gate Overrides with justification (`REQ-F-016`) & Artifacts Vault (`REQ-F-021`) | `>= 90%` domain coverage (`pnpm test:coverage`) |
| `TST-DOM-008` | Domain Unit (`Vitest`) | Mission lifecycle gate guardrails (`REQ-F-008`), financial/effort envelope telemetry & `budget_overrun` diagnostics (`REQ-F-020`), stage WIP/mode updates, and Traceability Matrix + CSV formula neutralization (`REQ-F-017`) | `>= 90%` domain coverage (`pnpm test:coverage`) |
| `TST-APP-001` | Application Validation (`Vitest`) | Zod schemas (`CreatePayloadInputSchema`, `MethodologyProfilePatchSchema`, `MissionStatusSchema`, `UpdateMissionBudgetInputSchema`, `UpdateFlightStageInputSchema`) & ref parsing | `>= 90%` application coverage (`pnpm test:coverage`) |
| `TST-I18N-001` | Static / Script (`pnpm check:i18n`) | Recursive key-tree parity and non-empty string validation across `en-US` and `pt-BR` | 100% parity; 0 drift |
| `TST-CMP-001` | Component (`Testing Library`) | `TelemetryBadge`, `ReadinessGauge`, `MissionControlWorkbench`, `MissionBudgetAndLifecyclePanel`, `CrewCapacityDeck` rendering, lifecycle alerts, budget edits & `aria-describedby` stage controls | 100% pass |
| `TST-CMP-002` | Component (`Testing Library`) | `PortfolioOverview` & `CreateMissionPanel` mission commissioning and telemetry rollups | 100% pass |
| `TST-E2E-001` | E2E (`Playwright`) | `src/proxy.ts` locale redirect (`/` → `/en-US` or `/pt-BR`), runtime language toggle (`en-US` ↔ `pt-BR`), zero hydration/console errors | 100% pass |
| `TST-E2E-002` | E2E (`Playwright`) | Interactive `/mission-control` lens switching (4 methodologies), payload create/edit, Launch Gate creation & portfolio commissioning | 100% pass |
| `TST-E2E-003` | E2E (`Playwright`) | Crew Roster CRUD lifecycle and SSRF-blocked/HTTPS Launch Gate Webhook notification log (`REQ-F-031`, `REQ-F-032`) | 100% pass |
| `TST-E2E-004` | E2E (`Playwright`) | Verified Engineering Milestones strip, Gate Override with justification, and SSRF-validated Mission Artifacts Vault | 100% pass |
| `TST-E2E-005` | E2E (`Playwright`) | Lifecycle transition guardrail alert, inline budget envelope update + `budget_overrun` diagnostic, inline stage WIP limit update, and bilingual `/traceability` prefix filtering & search | 100% pass |
| `TST-A11Y-001` | Browser / Chrome DevTools | WCAG 2.2 AA contrast (`>= 4.5:1`), keyboard tab/arrow navigation, secondary-button `aria-describedby` semantics, target size (`>= 24x24px`), `prefers-reduced-motion` [8] | 0 critical/serious issues |
| `TST-SEC-001` | DB & Security Audit (`pnpm test:rls`) | Live Supabase PostgreSQL RLS cross-tenant isolation across missions (including budget envelope columns), flight stages (`wip_limit`), crew roster, webhooks, artifacts, and append-only audit/delivery logs [5] | 0 critical/high findings |

---

## 3. OWASP ASVS v5.0.0 & NIST SP 800-218 Security Control Matrix

| Control Domain | Standard Mapping | Gestrô Implementation Control |
| :--- | :--- | :--- |
| **Session & Auth** | OWASP ASVS v5.0.0 [5] | Supabase Auth cookies (`@supabase/ssr`), session validation inside `server-only` DAL behind `<Suspense>` [9]; Proxy never trusted alone. |
| **Access Control / Multi-Tenancy** | OWASP ASVS v5.0.0 [5] | Mandatory PostgreSQL RLS on all `public.*` tenant tables scoped by `spaceport_id` and `has_spaceport_role()`. |
| **Input Validation** | OWASP ASVS v5.0.0 [5] | Strict `zod` schema validation on all domain inputs, Server Actions, and JSONB methodology policies. |
| **Secure Build & Supply Chain** | NIST SP 800-218 [6] | Pinned `pnpm-lock.yaml`, automated CI quality gates, zero committed secrets (`.env*` ignored), and `SECURITY.md` disclosure process. |
| **HTTP Hardening** | OWASP ASVS v5.0.0 [5] | CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy` in `vercel.json`. |
| **SSRF, Webhook & Export Integrity** | OWASP ASVS v5.0.0 [5] | Outbound Launch Gate webhooks enforce HTTPS, block loopback/RFC1918/metadata targets (`validateWebhookUrl`), disable redirects, sign payloads via HMAC-SHA256 (`X-Gestro-Signature-256`), and redact raw secrets; Traceability Matrix CSV exports (`serializeTraceabilityCsv`) prefix spreadsheet formula triggers (`=`, `+`, `-`, `@`, `\t`, `\r`) with `'`. |

---

## 4. Release Verification Runbook (`gestro-sync-gate`)

Every pull request and milestone release executes:

```bash
pnpm typecheck
pnpm lint
pnpm check:i18n
pnpm test:coverage
pnpm test:rls
pnpm build
pnpm test:e2e
```

For UI, routing, or database milestones, additionally execute `pnpm test:e2e`, Chrome DevTools accessibility/performance inspection, and Supabase MCP `get_advisors` (`security` and `performance`).

---

## References

[1] *Software and systems engineering — Software testing — Part 1: General concepts*, ISO/IEC/IEEE Standard 29119-1:2022, 2nd ed., Jan. 2022.
[2] *Software and systems engineering — Software testing — Part 2: Test processes*, ISO/IEC/IEEE Standard 29119-2:2021, 2nd ed., Oct. 2021.
[3] *Software and systems engineering — Software testing — Part 3: Test documentation*, ISO/IEC/IEEE Standard 29119-3:2021, 2nd ed., Oct. 2021.
[4] *Systems and software engineering — Systems and software Quality Requirements and Evaluation (SQuaRE) — Product quality model*, ISO/IEC Standard 25010:2023, Nov. 2023.
[5] OWASP Foundation, *Application Security Verification Standard (ASVS)*, Version 5.0.0, May 2025. [Online]. Available: https://owasp.org/www-project-application-security-verification-standard/
[6] M. Souppaya, K. Scarfone, and D. Dodson, *Secure Software Development Framework (SSDF) Version 1.1: Recommendations for Mitigating the Risk of Software Vulnerabilities*, NIST Special Publication 800-218, National Institute of Standards and Technology, Gaithersburg, MD, USA, Feb. 2022 (Rev. 1 / v1.2 Draft, Dec. 2025). [Online]. Available: https://csrc.nist.gov/pubs/sp/800/218/final
[7] *Systems and software engineering — Software life cycle processes*, ISO/IEC/IEEE Standard 12207:2026, 2nd ed., Apr. 2026.
[8] World Wide Web Consortium (W3C), *Web Content Accessibility Guidelines (WCAG) 2.2*, W3C Recommendation, Oct. 5, 2023. [Online]. Available: https://www.w3.org/TR/WCAG22/
[9] Vercel, *Next.js 16 Documentation — App Router, Proxy, Cache Components, and Internationalization*, Next.js v16.5.0 Official Distribution Documentation (`node_modules/next/dist/docs/`), 2026.
