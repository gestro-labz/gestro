# ADR-0005: Space Launchpad Design System & WCAG 2.2 Level AA Accessibility

| Metadata | Value |
| :--- | :--- |
| **ADR ID** | `ADR-0005` |
| **Status** | Accepted |
| **Date** | 2026-12-04 |
| **Traceability** | `REQ-F-022`..`REQ-F-024`, `REQ-NF-005`, `REQ-NF-006`, `TST-A11Y-001` |

---

## Context

Gestrô balances a playful ("lúdico") **Space Launchpad / Mission Control** visual identity with enterprise-grade operational legibility for engineers and project leaders. Generic high-saturation dark-mode themes often fail contrast thresholds, overwhelm users with decorative motion, and lack light-mode parity.

## Decision

Define a dual-theme semantic token system in Tailwind CSS v4 (`@theme inline` in [globals.css](file:///home/luciano-douglas/www/gestro/src/app/globals.css)) featuring **Orbital Slate** (dark-first default) and **Daylight Telemetry** (high-clarity light theme), calibrated to satisfy **WCAG 2.2 Level AA** (`>= 4.5:1` text contrast, `>= 3:1` UI graphics contrast, visible focus rings, `>= 24x24px` target sizes) [1] and **ISO/IEC 25010:2023** Interaction Capability [2]. Pair `Geist` Sans with tabular `Geist Mono` for telemetry readouts, cap decorative transitions at `<= 300ms`, and honor `prefers-reduced-motion: reduce`.

## Alternatives Considered

- **Hard-coded dark-only neon theme:** Rejected due to contrast failures, readability fatigue in bright environments, and accessibility non-compliance [1].
- **Unstyled utility classes without semantic tokens:** Rejected because component drift undermines Design System consistency.

## Consequences

- **Positive:** Cohesive Space Launchpad aesthetics across dark and light modes, zero color-only status indicators, and verifiable accessibility compliance [1], [2].
- **Trade-off:** Every new UI token and status badge must be validated against contrast ratios in both themes.

## References

[1] World Wide Web Consortium (W3C), *Web Content Accessibility Guidelines (WCAG) 2.2*, W3C Recommendation, Oct. 5, 2023. [Online]. Available: https://www.w3.org/TR/WCAG22/
[2] *Systems and software engineering — Systems and software Quality Requirements and Evaluation (SQuaRE) — Product quality model*, ISO/IEC Standard 25010:2023, Nov. 2023.
