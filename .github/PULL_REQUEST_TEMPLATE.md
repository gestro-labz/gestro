## Summary

<!-- Describe what this change accomplishes and why it is needed. -->

## Traceability

- **Requirements:** `REQ-...`
- **Bounded Context(s):** `BC-...`
- **Architecture Decisions:** `ADR-...`
- **Test Suites:** `TST-...`

## Type of Change

- [ ] Feature (`feat`)
- [ ] Bug fix (`fix`)
- [ ] Documentation & Specs (`docs`)
- [ ] Refactor (`refactor`)
- [ ] Tests & QA (`test`)
- [ ] Build / CI / Tooling (`chore`, `ci`)

## Dev ↔ Technical Writing ↔ QA Synchronization Gate

- [ ] `pnpm typecheck`, `pnpm lint`, and `pnpm build` pass cleanly
- [ ] `pnpm test` (and `pnpm test:e2e` if UI/routes changed) pass cleanly
- [ ] `pnpm check:i18n` confirms 100% key parity across `en-US` and `pt-BR`
- [ ] Affected `docs/` specifications, ADRs, and `docs/README.md` are updated in sync
- [ ] Any newly cited documentation references follow IEEE style and are verified
- [ ] Supabase migrations (if any) enforce RLS and pass security/performance advisors
- [ ] UI changes verified for WCAG 2.2 Level AA contrast, keyboard navigation, and reduced-motion support
