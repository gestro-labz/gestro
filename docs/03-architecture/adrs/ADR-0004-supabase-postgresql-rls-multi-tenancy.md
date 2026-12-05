# ADR-0004: Supabase PostgreSQL with Multi-Tenant Row-Level Security (RLS)

| Metadata | Value |
| :--- | :--- |
| **ADR ID** | `ADR-0004` |
| **Status** | Accepted |
| **Date** | 2026-12-04 |
| **Traceability** | `REQ-F-001`..`REQ-F-004`, `REQ-NF-008`, `REQ-NF-009`, `TST-SEC-001` |

---

## Context

Gestrô requires multi-tenant workspace (`Spaceport`) isolation, relational integrity across missions/stages/gates, real-time telemetry synchronization, and verifiable access control complying with **OWASP ASVS v5.0.0** [1] and **NIST SP 800-218** [2].

## Decision

Use **Supabase PostgreSQL** (`public.*` explicitly qualified tables) paired with **Supabase Auth** (`@supabase/ssr`) and mandatory **Row-Level Security (RLS)** on every tenant-scoped table. Every core table carries `spaceport_id` to allow fast, index-backed RLS predicates (`public.is_spaceport_member` and `public.has_spaceport_role`) enforced both in PostgreSQL and in the Next.js `server-only` Data Access Layer [1], [3].

## Alternatives Considered

- **Application-layer-only tenant filtering (no RLS):** Rejected because a single missing `WHERE spaceport_id = ...` clause could cause cross-tenant data leakage [1].
- **Database-per-tenant sharding in Phase 0:** Rejected as operationally premature for MVP v0.1.

## Consequences

- **Positive:** Defense-in-depth tenant isolation at the database engine boundary, clean migration tracking via `pnpm supabase`, and auto-generated TypeScript types.
- **Trade-off:** All DDL migrations must author RLS policies and indexes together and pass Supabase security/performance advisors.

## References

[1] OWASP Foundation, *Application Security Verification Standard (ASVS)*, Version 5.0.0, May 2025. [Online]. Available: https://owasp.org/www-project-application-security-verification-standard/
[2] M. Souppaya, K. Scarfone, and D. Dodson, *Secure Software Development Framework (SSDF) Version 1.1: Recommendations for Mitigating the Risk of Software Vulnerabilities*, NIST Special Publication 800-218, National Institute of Standards and Technology, Gaithersburg, MD, USA, Feb. 2022 (Rev. 1 / v1.2 Draft, Dec. 2025). [Online]. Available: https://csrc.nist.gov/pubs/sp/800/218/final
[3] Vercel, *Next.js 16 Documentation — App Router, Proxy, Cache Components, and Internationalization*, Next.js v16.5.0 Official Distribution Documentation (`node_modules/next/dist/docs/`), 2026.
