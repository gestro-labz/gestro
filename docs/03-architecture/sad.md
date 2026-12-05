# Gestrô — Software Architecture Document (SAD)

| Metadata | Value |
| :--- | :--- |
| **Document ID** | `DOC-004` |
| **Version** | `1.0.0` |
| **Status** | Approved Baseline (Phase 0B) |
| **Standard Basis** | ISO/IEC/IEEE 42010:2022 [1] |
| **Owners** | Software Architecture, Platform Ops & Security |
| **Traceability** | `REQ-F-001`..`REQ-F-030`, `REQ-NF-001`..`REQ-NF-012`, `ADR-0001`..`ADR-0005` |

---

## 1. Architecture Description Framework

This Software Architecture Document (SAD) is structured in accordance with **ISO/IEC/IEEE 42010:2022** [1]. It captures the architectural stakeholders, core concerns, viewpoints, runtime topology, and module boundaries governing the **Gestrô** platform.

### Stakeholders & Architectural Concerns

| Stakeholder | Key Concerns | Addressed Viewpoints |
| :--- | :--- | :--- |
| **End Users (Flight Directors & Crew)** | Sub-second perceived load, seamless methodology switching, bilingual UX (`en-US` / `pt-BR`), accessibility [2]. | Runtime/Cache View, Presentation View |
| **Software Architects & Engineers** | Clean separation of pure domain logic from Next.js/Supabase frameworks, testability, zero hydration or cache bugs [3], [4]. | Module/Hexagonal View |
| **Security & Governance Officers** | Multi-tenant RLS isolation, OWASP ASVS v5.0.0 session safety [5], NIST SP 800-218 build hygiene [6], auditability. | Security & Deployment View |

---

## 2. System Context Viewpoint

```mermaid
flowchart TB
    USER["Gestrô Users\n(Flight Director, Architect, Crew, QA, Sponsor)"]
    VERCEL["Vercel Edge & Next.js 16 Runtime\n(Proxy i18n, App Router, Cache Components)"]
    SUPABASE["Supabase Platform\n(PostgreSQL + RLS, Auth, Realtime, Storage)"]
    CI["GitHub Actions CI/CD\n(Typecheck, Lint, i18n Parity, Vitest, Playwright)"]

    USER -->|"HTTPS / TLS 1.3"| VERCEL
    VERCEL -->|"Server-Only DAL & Authenticated JWT"| SUPABASE
    CI -->|"Automated Quality Gates & Preview Deployments"| VERCEL
```

---

## 3. Clean / Hexagonal Module Viewpoint (`src/`)

To uphold **ISO/IEC 25010:2023** maintainability and flexibility [7] alongside DDD boundaries [3], `src/` follows strict inward dependency rules:

| Layer Directory | Responsibility | Allowed Dependencies | Forbidden Dependencies |
| :--- | :--- | :--- | :--- |
| `src/domain/` | Entities, value objects, methodology policy engines, readiness scoring, domain errors. | Pure TypeScript (`zod` optional for value schema). | `react`, `next/*`, `@supabase/*`, DOM APIs. |
| `src/application/` | Use cases, repository port interfaces, DTO mappers, fixture adapters. | `src/domain/` | `next/*` UI components, direct SQL/Supabase calls. |
| `src/infrastructure/` | `server-only` Data Access Layer (DAL), Supabase SSR/browser clients, Realtime hook (`useMissionRealtime`), client `spaceport-store`, auth session guards, generated types. | `src/domain/`, `src/application/`, `server-only`, `@supabase/*` | React UI components. |
| `src/i18n/` | Locale registry (`en-US`, `pt-BR`), typed dictionary schemas, `getDictionary()`. | `server-only` (server dictionary loader), Next root params. | Domain business rules. |
| `src/components/` | Space Launchpad UI primitives, Portfolio Overview, Mission Control workbench, Crew Capacity Deck, accessibility controls. | `src/domain/` types, `src/i18n/` dictionary types, `react`. | Direct database credentials or `server-only` modules in Client Components. |
| `src/app/[lang]/` | Next.js 16 App Router layouts, `/[lang]`, `/[lang]/missions`, `/[lang]/mission-control`, `<Suspense>` boundaries, error/loading states. | All application/infrastructure/component facades. | Hard-coded copy or un-suspended runtime session reads. |

---

## 4. Next.js 16.5 Runtime, Cache Components & i18n Viewpoint

Per [next.config.ts](file:///home/luciano-douglas/www/gestro/next.config.ts) and the installed Next.js `16.5.0` specification [4], Gestrô enables `cacheComponents: true` and `partialPrefetching: true`.

```mermaid
sequenceDiagram
    participant Browser as Client Browser
    participant Proxy as Next.js 16 Proxy (src/proxy.ts)
    participant Shell as Static App Shell (app/[lang])
    participant Suspense as Suspense Boundary
    participant DAL as Server-Only DAL
    participant DB as Supabase Postgres (RLS)

    Browser->>Proxy: GET /mission-control
    Proxy->>Proxy: Resolve locale from cookie or Accept-Language
    Proxy-->>Browser: 307 Redirect to /en-US/mission-control or /pt-BR/mission-control
    Browser->>Shell: GET /en-US/mission-control
    Shell->>Shell: Serve prerendered static shell & cached dictionary ('use cache')
    Shell-->>Browser: Stream Static Shell + Telemetry Skeleton immediately
    Shell->>Suspense: Evaluate dynamic request-scoped segment
    Suspense->>DAL: getCurrentMissionContext() ('use cache: private' or live DAL)
    DAL->>DB: Query with verified user session JWT
    DB-->>DAL: RLS-filtered Mission & Payload rows
    DAL-->>Suspense: Typed Mission DTO
    Suspense-->>Browser: Stream live Mission Control data
```

### Key Next.js 16.5 Architectural Rules
1. **`src/proxy.ts` (Replacing Deprecated `middleware.ts`):** Handles locale negotiation (`@formatjs/intl-localematcher` + `negotiator`) and optimistic path forwarding while skipping `/_next`, `/api`, and static asset extensions [4]. Authorization is NEVER delegated solely to Proxy.
2. **Static Shell + `<Suspense>` Streaming:** Because `cacheComponents: true` is active, any component reading `cookies()`, `headers()`, or authenticated Supabase sessions MUST sit inside a `<Suspense>` boundary so static shells prerender without build errors [4].
3. **Directive Hygiene:** Shared static content (marketing landing shell, locale dictionaries, design-system showcase) uses `'use cache'`, while session-derived user reads use `'use cache: private'` or dynamic DAL execution behind `<Suspense>` [4].
4. **Root Global Error Boundary (`src/app/global-error.tsx`):** Because the root `layout.tsx` resides under `src/app/[lang]/layout.tsx` for internationalized routing, `src/app/global-error.tsx` provides an explicit standalone `<html>`/`<body>` error boundary so `cacheComponents: true` production builds prerender cleanly without falling back to an unrooted `/_global-error` shell [4].

---

## 5. Security & Deployment Viewpoint

- **Edge & Transport Security:** `vercel.json` attaches strict `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy` headers [5], [6].
- **Authentication & Authorization:** `server-only` DAL verifies the Supabase session (`await connection()` + `supabase.auth.getUser()`) before every mutation or private read (`ADR-0004`), backed by PostgreSQL Row-Level Security (RLS) on every tenant table and bound-account self-lockout prevention during Crew Roster deletion [5].
- **SSRF-Hardened Outbound Webhooks (`src/infrastructure/webhooks/gate-webhook-dispatcher.ts`):** Validates HTTPS-only external URLs (blocking loopback, RFC1918, ULA, `.local`/`.internal`, and cloud metadata hosts via `validateWebhookUrl()`), disables HTTP redirects (`redirect: "error"`), enforces a 4-second timeout, signs payloads with HMAC-SHA256 (`X-Gestro-Signature-256`) without exposing raw signing secrets to client components, and persists every delivery result in append-only `public.gate_webhook_deliveries` [5], [6].
- **Continuous Integration & Git Governance (`.github/workflows/ci.yml`, `.husky/`):** Enforces local `lint-staged` (`pre-commit`) and Commitlint Conventional Commits (`commit-msg` + CI `commitlint` check), alongside `pnpm typecheck`, `pnpm lint`, `pnpm check:i18n`, `pnpm test:coverage` (v8 coverage), `pnpm build`, and headless Chromium Playwright E2E execution (`pnpm test:e2e`) on every push and pull request targeting `main` [6].
- **Evidence Vault, Lifecycle & Gate Override Accountability:** `public.mission_artifacts` stores SSRF-validated HTTPS specification/QA evidence links with optional `launch_gate_id` bindings, while `public.launch_gates` persists `override_reason`, `overridden_by`, and `overridden_at` alongside immutable `audit_events` (`gate_overridden`). Server Actions `transitionMissionStatusAction`, `updateMissionBudgetAction`, and `updateFlightStageAction` enforce Launch Gate prerequisites before `in_orbit`/`mission_complete`, validate financial/effort envelopes, and record `mission_status_changed`, `mission_budget_updated`, and `stage_updated` audit events [5].
- **Spaceport Traceability Matrix & Export Hygiene (`/[lang]/traceability`):** `TraceabilityMatrixView` invokes `buildSpaceportTraceabilityMatrix` to correlate `REQ-*`, `ADR-*`, `BC-*`, and `TST-*` identifiers across Missions, Payloads, and Artifacts, flag orphan payloads lacking references, and neutralize spreadsheet formula prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`) during CSV export per OWASP CSV Injection guidance [5]. Secondary action buttons follow WCAG 2.2 AA `aria-describedby` heading association instead of duplicating long item titles in `aria-label` [2].
- **Environment Isolation:** Public keys (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`) carry zero elevated privileges; secret keys remain server-side only and are never committed to version control [6].

---

## References

[1] *Software, systems and enterprise — Architecture description*, ISO/IEC/IEEE Standard 42010:2022, Nov. 2022.
[2] World Wide Web Consortium (W3C), *Web Content Accessibility Guidelines (WCAG) 2.2*, W3C Recommendation, Oct. 5, 2023. [Online]. Available: https://www.w3.org/TR/WCAG22/
[3] E. Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*. Boston, MA, USA: Addison-Wesley, 2003.
[4] Vercel, *Next.js 16 Documentation — App Router, Proxy, Cache Components, and Internationalization*, Next.js v16.5.0 Official Distribution Documentation (`node_modules/next/dist/docs/`), 2026.
[5] OWASP Foundation, *Application Security Verification Standard (ASVS)*, Version 5.0.0, May 2025. [Online]. Available: https://owasp.org/www-project-application-security-verification-standard/
[6] M. Souppaya, K. Scarfone, and D. Dodson, *Secure Software Development Framework (SSDF) Version 1.1: Recommendations for Mitigating the Risk of Software Vulnerabilities*, NIST Special Publication 800-218, National Institute of Standards and Technology, Gaithersburg, MD, USA, Feb. 2022 (Rev. 1 / v1.2 Draft, Dec. 2025). [Online]. Available: https://csrc.nist.gov/pubs/sp/800/218/final
[7] *Systems and software engineering — Systems and software Quality Requirements and Evaluation (SQuaRE) — Product quality model*, ISO/IEC Standard 25010:2023, Nov. 2023.
