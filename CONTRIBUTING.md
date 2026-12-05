# Contributing to Gestrô

**Gestrô** (*"Gestão inteligente, projetos que decolam!"* / *"Smart management, projects that take off!"*) is developed by **Gestrô Labz** under strict lifecycle discipline aligned with ISO/IEC/IEEE 12207:2026 [1] and NIST SP 800-218 (SSDF) [2]. Every contribution must maintain continuous synchronization across **Development**, **Technical Writing**, and **Quality Assurance**.

## 1. Core Engineering & Documentation Invariants

1. **Language Standardization (`en-US`):**
   - All source files, types, database schemas, SQL identifiers, comments, and technical documentation under `docs/` MUST be authored in **`en-US`**.
   - Never hard-code user-facing UI strings inside components; every label, alert, and telemetry message must be defined in localized dictionaries (`en-US` and `pt-BR`) with 100% key-tree parity [3].
2. **IEEE Bibliographic Discipline:**
   - Every architectural, requirements, design, or QA specification in `docs/` MUST cite authoritative, current sources in **IEEE format** (`[1]`, `[2]`, ordered by first appearance) and never introduce unverified or fabricated citations.
3. **Methodology Agnosticism:**
   - Never couple core domain entities (`Spaceport`, `Program`, `Mission`, `FlightStage`, `PayloadItem`, `LaunchGate`) to a single delivery framework. Agile (Scrum, Kanban), Traditional (Waterfall, Stage-Gate), and Hybrid flows operate as composable lenses and policies.
4. **Package Manager:**
   - Always use **`pnpm`** (`pnpm install`, `pnpm dev`, `pnpm test`, `pnpm build`). Do not commit `package-lock.json` or `yarn.lock`.

## 2. Version Control & Branching Workflow

Gestrô follows **trunk-based development** over `main` with short-lived, scope-focused branches:

- `feat/<scope>-<short-slug>` — New capabilities or domain modules
- `fix/<scope>-<short-slug>` — Defect resolutions and regression tests
- `docs/<scope>-<short-slug>` — Specifications, ADRs, and traceability updates
- `refactor/<scope>-<short-slug>` — Structural improvements without behavior changes
- `test/<scope>-<short-slug>` — Test coverage, E2E suites, and QA gates
- `chore/<scope>-<short-slug>` — Tooling, CI, or dependency maintenance

### Commit Message Format (Conventional Commits)

Use concise `en-US` Conventional Commits with optional scope and traceability reference:

```text
<type>(<scope>): <imperative summary>

Refs: REQ-F-012, ADR-0003, TST-DOM-002
```

Allowed `<type>` values: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`, `ci`, `perf`, `build`.

## 3. Dev ↔ Technical Writing ↔ QA Synchronization Checklist

Before opening a Pull Request, execute the full verification gate:

```bash
pnpm typecheck
pnpm lint
pnpm check:i18n
pnpm test
pnpm build
```

Additionally verify:
- **Traceability:** Affected `REQ-*`, `BC-*`, `ADR-*`, and `TST-*` identifiers are updated in `docs/README.md`.
- **Database & Security:** Any Supabase DDL change uses `pnpm supabase` migrations, qualifies schemas explicitly (`public.*`), enforces Row-Level Security (RLS), and satisfies OWASP ASVS v5.0.0 controls [4].
- **Accessibility:** UI changes meet WCAG 2.2 Level AA contrast, keyboard navigation, and reduced-motion requirements [5].

## References

[1] *Systems and software engineering — Software life cycle processes*, ISO/IEC/IEEE Standard 12207:2026, 2nd ed., Apr. 2026.
[2] M. Souppaya, K. Scarfone, and D. Dodson, *Secure Software Development Framework (SSDF) Version 1.1: Recommendations for Mitigating the Risk of Software Vulnerabilities*, NIST Special Publication 800-218, National Institute of Standards and Technology, Gaithersburg, MD, USA, Feb. 2022 (Rev. 1 / v1.2 Draft, Dec. 2025). [Online]. Available: https://csrc.nist.gov/pubs/sp/800/218/final
[3] Vercel, *Next.js 16 Documentation — App Router, Proxy, Cache Components, and Internationalization*, Next.js v16.5.0 Official Distribution Documentation (`node_modules/next/dist/docs/`), 2026.
[4] OWASP Foundation, *Application Security Verification Standard (ASVS)*, Version 5.0.0, May 2025. [Online]. Available: https://owasp.org/www-project-application-security-verification-standard/
[5] World Wide Web Consortium (W3C), *Web Content Accessibility Guidelines (WCAG) 2.2*, W3C Recommendation, Oct. 5, 2023. [Online]. Available: https://www.w3.org/TR/WCAG22/
