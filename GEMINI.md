# Gestrô Labz — Engineering, Documentation & Quality Charter

Project: **Gestrô** — *"Gestão inteligente, projetos que decolam!"* (*"Smart management, projects that take off!"*)

## 1. Product Vision & Methodology Agnosticism
- **Ecosystem Goal:** Gestrô is an integrated, intelligent, intuitive, interactive, playful ("lúdico"), and methodology-agnostic ecosystem for managing, governing, and tracking tasks, processes, and resources across the complete software project lifecycle.
- **Methodology Neutrality:** Core domain entities must never hard-code a single framework. Agile (Scrum, Kanban), Traditional (Waterfall, Stage-Gate), and Hybrid approaches must operate as composable views and policies over a unified domain core (`Spaceport`, `Program`, `Mission`, `FlightStage`, `PayloadItem`, `LaunchGate`, `TelemetrySignal`).
- **Experience Metaphor:** All user-facing experiences and microcopy should evoke a **Space Launchpad / Mission Control** experience without sacrificing clarity, accessibility (WCAG 2.2 AA), or professional governance rigor.

## 2. Language, Code & Internationalization (i18n) Invariants
- **Technical Documentation (`docs/`):** Written exclusively in clear, coherent, cohesive, detailed **`en-US`** Markdown.
- **Code & Identifiers:** All filenames, types, functions, database schemas, SQL columns, commits, and comments MUST be written in **`en-US`**.
- **Built-in i18n:** Never hard-code user-facing UI copy inside React components. Every UI string must be externalized into typed locale dictionaries (starting with `en-US` and `pt-BR`) served via Next.js 16 App Router `[lang]` routes and `src/proxy.ts`.

## 3. IEEE Bibliographic & Technical Writing Standards
- Every architectural, requirements, design, governance, or QA document in `docs/` MUST cite authoritative, high-credibility, relevant, and up-to-date references using the **IEEE citation style** (`[1]`, `[2]`, numbered in order of first appearance, with a `## References` section at the end).
- Prefer primary standards and official sources (ISO/IEC/IEEE, W3C, NIST, OWASP, PMI, peer-reviewed literature, and official framework specifications).
- **Zero-Fabrication Rule:** Never fabricate bibliographic entries, DOIs, publication years, or edition numbers. Verify editions and publication dates before citing; reject outdated or low-credibility sources.

## 4. Dev ↔ Technical Writing ↔ QA Synchronization Mandate
- **No Silent Drift:** Any change to domain models, database schemas, APIs, routing, security policies, or UI design tokens MUST update the corresponding documentation in `docs/` and automated tests in the same unit of work.
- **Traceability:** Requirements (`REQ-*`), Bounded Contexts (`BC-*`), Architecture Decisions (`ADR-*`), and Tests (`TST-*`) must maintain explicit cross-references in `docs/README.md`.
- **Quality & Security Baseline:** Adhere to ISO/IEC 25010:2023 quality characteristics, ISO/IEC/IEEE 29119 testing practices, OWASP ASVS v5.0.0 security controls, and NIST SP 800-218 (SSDF) secure development practices.

## 5. Stack-Specific Guardrails
- **Next.js 16.5+ (`cacheComponents: true`) & React 19:** Always consult `node_modules/next/dist/docs/` before adopting routing or caching APIs. Use `src/proxy.ts` (not deprecated `middleware.ts`), call `await connection()` (`next/server`) before initializing `@supabase/ssr` inside request-scoped DAL functions under `<Suspense>` (to avoid `blocking-prerender-current-time` `Date.now()` errors under `partialPrefetching`), centralize auth/data access in a `server-only` DAL, and maintain `src/app/global-error.tsx` when root layout lives at `src/app/[lang]/layout.tsx`. Run `next typegen && tsc --noEmit` in `typecheck`, prefer `useSyncExternalStore` with referentially cached snapshots over `setState` in `useEffect`, and keep `vi.mock("server-only", () => ({}))` in `vitest.setup.ts` for testing Client Components that import Server Actions.
- **Supabase Local vs. Remote, Security & PostgreSQL:** Use local Supabase (`http://127.0.0.1:54321`, git-ignored `.env.local`, `pnpm db:reset`, `pnpm db:types:local`, `pnpm test:rls`) for dev/test and remote Supabase (`pnpm db:push:prod`, `pnpm db:types:remote`, `get_advisors`) for production. Track all DDL changes via migrations, explicitly qualify schemas (e.g., `public.missions`), enforce Row-Level Security (RLS) on every tenant table, and verify server sessions via `supabase.auth.getUser()`. Generate webhook signing secrets in Node (`crypto.randomBytes`, never SQL `gen_random_bytes()` defaults or raw client exposure), and enforce HTTPS + SSRF private/loopback/metadata blocking + `redirect: "error"` on outbound URLs.
- **Package Manager:** Always use `pnpm` (never `npm` or `yarn`).
