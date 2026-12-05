---
name: gestro-sync-gate
description: >-
  Executes the Gestrô Labz Dev-Docs-QA synchronization gate before completing any feature,
  schema change, or milestone. Use when verifying readiness, running quality/security/i18n/a11y
  checks, or preparing a release or pull request.
---

# Gestrô Dev–Docs–QA Synchronization Gate

Run this gate before declaring any implementation task or milestone complete.

## Steps

1. **Static Analysis & Build Verification**
   - Run `pnpm typecheck`, `pnpm lint`, and `pnpm build`.
   - Confirm zero TypeScript, ESLint, or Next.js Cache Components prerender errors.

2. **Automated Quality Verification**
   - Run unit and component tests (`pnpm test`), domain/application coverage (`pnpm test:coverage`, confirming `>= 90%` in `src/domain/`), and E2E tests (`pnpm test:e2e` running `next start` on dedicated port `127.0.0.1:3100` with `reuseExistingServer: false` so it never collides with `next dev` on `:3000`).
   - Run i18n dictionary parity validation (`pnpm check:i18n`) to confirm `en-US` and `pt-BR` have identical key trees and zero empty entries.

3. **Security, Database, Deploy & Accessibility Audit**
   - Run multi-tenant PostgreSQL RLS integration tests (`pnpm test:rls`) against local Supabase and confirm `.env.local` still points to `http://127.0.0.1:54321` (even after `vercel link`) and is not tracked by Git.
   - For Supabase schema changes: verify RLS policies on all tenant tables and run Supabase MCP `get_advisors` (`security` and `performance`).
   - For Vercel production deploys: confirm `Framework Preset: Next.js` via `vercel project inspect` before `vercel deploy --prod`.
   - For UI changes: verify WCAG 2.2 AA contrast, keyboard focus order, semantic landmarks, and zero console/hydration errors via Chrome DevTools or browser inspection. When placing secondary action buttons inside clickable cards, use concise button text + `aria-describedby` pointing to the item title `id` instead of repeating the full title inside `aria-label` (avoiding accessible-name collisions in tests).

4. **Documentation & Traceability Sync**
   - Confirm affected specs under `docs/`, ADRs, and `docs/README.md` reflect the final implemented state.
   - Confirm all newly added docs satisfy `gestro-ieee-docs` IEEE citation verification rules and contain zero broken relative links.
