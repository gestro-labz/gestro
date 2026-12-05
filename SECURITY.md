# Security Policy

**Gestrô Labz** treats security, tenant isolation, and supply-chain integrity as foundational engineering invariants across the **Gestrô** lifecycle. Our security posture aligns with the **OWASP Application Security Verification Standard (ASVS) v5.0.0** [1] and the **NIST Secure Software Development Framework (SSDF, SP 800-218)** [2].

## 1. Supported Versions

| Release Track | Status | Security Updates |
| :--- | :--- | :--- |
| `0.1.x` (Phase 0 / MVP) | Active Development | Covered on `main` |
| Pre-`0.1.0` snapshots | Unsupported | Upgrade to `main` |

## 2. Architectural Security Baseline

1. **Multi-Tenant Isolation (Supabase PostgreSQL RLS):**
   - Every tenant-scoped table under `public.*` MUST enforce Row-Level Security (RLS) policies scoped by `auth.uid()` and verified `public.spaceport_members` roles.
   - Service-role keys MUST NEVER be exposed to browser bundles or client-accessible environment variables (`NEXT_PUBLIC_*`).
2. **Server-Only Data Access Layer (Next.js 16.5+):**
   - Session verification, authorization checks, and database queries MUST be centralized inside a `server-only` Data Access Layer (DAL) behind `<Suspense>` boundaries so `cacheComponents: true` never leaks private user state into shared server caches [3].
   - `src/proxy.ts` performs only optimistic routing/locale checks and never acts as the sole authorization barrier [3].
3. **HTTP & Transport Hardening:**
   - Security headers (`Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`) are enforced at the edge via `vercel.json`.
4. **Secrets & Dependency Hygiene:**
   - Never commit `.env*` secrets, API tokens, or service-account JSON credentials.
   - Audit dependencies regularly and pin lockfiles (`pnpm-lock.yaml`).

## 3. Reporting a Vulnerability

If you discover a security vulnerability in Gestrô:

1. **Do NOT open a public GitHub issue** with exploit details or sensitive traces.
2. Report the finding privately to the Gestrô Labz security maintainers via the repository's private security advisory channel (or designated maintainer contact), providing:
   - Affected component, route, or SQL policy;
   - Minimal reproduction steps or proof-of-concept;
   - Potential impact assessment (data exposure, privilege escalation, tenant boundary bypass);
   - Any suggested remediation.
3. Maintainers will acknowledge receipt within **48 hours**, triage severity, and coordinate a fix and disclosure timeline prior to public release notes.

## References

[1] OWASP Foundation, *Application Security Verification Standard (ASVS)*, Version 5.0.0, May 2025. [Online]. Available: https://owasp.org/www-project-application-security-verification-standard/
[2] M. Souppaya, K. Scarfone, and D. Dodson, *Secure Software Development Framework (SSDF) Version 1.1: Recommendations for Mitigating the Risk of Software Vulnerabilities*, NIST Special Publication 800-218, National Institute of Standards and Technology, Gaithersburg, MD, USA, Feb. 2022 (Rev. 1 / v1.2 Draft, Dec. 2025). [Online]. Available: https://csrc.nist.gov/pubs/sp/800/218/final
[3] Vercel, *Next.js 16 Documentation — App Router, Proxy, Cache Components, and Internationalization*, Next.js v16.5.0 Official Distribution Documentation (`node_modules/next/dist/docs/`), 2026.
