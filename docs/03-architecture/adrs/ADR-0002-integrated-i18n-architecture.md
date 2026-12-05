# ADR-0002: Integrated Internationalization (`en-US` & `pt-BR`) Architecture

| Metadata | Value |
| :--- | :--- |
| **ADR ID** | `ADR-0002` |
| **Status** | Accepted |
| **Date** | 2026-12-04 |
| **Traceability** | `REQ-F-026`, `REQ-F-027`, `REQ-F-028`, `REQ-F-030`, `TST-I18N-001` |

---

## Context

Gestrô mandates **`en-US`** for all code identifiers, database columns, and technical documentation, paired with **built-in internationalization** supporting both `en-US` and `pt-BR` (matching the brand slogan *"Gestão inteligente, projetos que decolam!"* / *"Smart management, projects that take off!"*) [1].

## Decision

1. Nest all user-facing routes under `src/app/[lang]/` with `generateStaticParams()` generating `en-US` and `pt-BR` segments [1].
2. Perform locale detection (`gestro-locale` cookie override falling back to `Accept-Language` via `@formatjs/intl-localematcher` and `negotiator`) inside `src/proxy.ts`, defaulting to `en-US` [1].
3. Store all UI copy in strictly typed JSON dictionaries (`src/i18n/dictionaries/en-US.json` and `pt-BR.json`) loaded via a `server-only` `getDictionary(locale)` helper so translation payloads never bloat client bundles [1].
4. Enforce **100% recursive key parity** in CI using `pnpm check:i18n`.

## Alternatives Considered

- **Client-side-only translation library:** Rejected because it increases client JS bundle size and degrades SSR/Cache Components static shell rendering [1].
- **Single-language UI with future retrofit:** Rejected because retrofitting hard-coded strings introduces high refactor cost and violates Phase 0 requirements.

## Consequences

- **Positive:** Zero-bundle-overhead server localization, SEO-clean locale URLs, and automated drift detection.
- **Trade-off:** Every new UI feature must update both `en-US.json` and `pt-BR.json` in the same PR.

## References

[1] Vercel, *Next.js 16 Documentation — App Router, Proxy, Cache Components, and Internationalization*, Next.js v16.5.0 Official Distribution Documentation (`node_modules/next/dist/docs/`), 2026.
