# ADR-0001: Next.js 16.5 Cache Components, Partial Prefetching & Proxy Routing

| Metadata | Value |
| :--- | :--- |
| **ADR ID** | `ADR-0001` |
| **Status** | Accepted |
| **Date** | 2026-12-04 |
| **Traceability** | `REQ-NF-002`, `REQ-NF-003`, `REQ-NF-008`, `TST-E2E-001` |

---

## Context

The repository is initialized on **Next.js `16.5.0`** with `cacheComponents: true` and `partialPrefetching: true` enabled in [next.config.ts](file:///home/luciano-douglas/www/gestro/next.config.ts). Per the installed Next.js 16 documentation [1], Next.js 16 replaces `middleware.ts` with `proxy.ts`, enforces `<Suspense>` boundaries around request-time session reads when Cache Components are enabled, and separates shared caching (`'use cache'`) from user-scoped private caching (`'use cache: private'`).

## Decision

1. Adopt **`src/proxy.ts`** as the sole request-interception entry point for locale negotiation and optimistic routing checks [1].
2. Keep static layout shells and locale dictionary reads prerenderable via `'use cache'`.
3. Isolate all Supabase session, cookie, and tenant data reads inside a **`server-only` Data Access Layer (DAL)** rendered strictly behind explicit React `<Suspense>` boundaries (using `'use cache: private'` only where session-derived caching is safe) [1], [2].

## Alternatives Considered

- **Disable `cacheComponents` globally:** Rejected because it sacrifices Partial Prerendering, static shell streaming, and partial prefetching performance benefits [1].
- **Use legacy `middleware.ts` for full auth checks:** Rejected because `middleware.ts` is deprecated in Next.js 16 and Proxy must not serve as a full authorization layer [1], [2].

## Consequences

- **Positive:** Near-instant static shell delivery, zero cross-user cache leaks, and clean build-time validation.
- **Trade-off:** Developers must wrap dynamic session components in `<Suspense>` boundaries and verify builds with `pnpm build` [1].

## References

[1] Vercel, *Next.js 16 Documentation — App Router, Proxy, Cache Components, and Internationalization*, Next.js v16.5.0 Official Distribution Documentation (`node_modules/next/dist/docs/`), 2026.
[2] OWASP Foundation, *Application Security Verification Standard (ASVS)*, Version 5.0.0, May 2025. [Online]. Available: https://owasp.org/www-project-application-security-verification-standard/
