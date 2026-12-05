# Gestrô — Space Launchpad Design System Specification

| Metadata | Value |
| :--- | :--- |
| **Document ID** | `DOC-006` |
| **Version** | `1.0.0` |
| **Status** | Approved Baseline (Phase 0B) |
| **Accessibility Target** | W3C WCAG 2.2 Level AA [1] & ISO/IEC 25010:2023 [2] |
| **Owners** | Product Design, Frontend Engineering & Accessibility QA |
| **Traceability** | `REQ-F-022`..`REQ-F-024`, `REQ-NF-005`, `REQ-NF-006`, `ADR-0005` |

---

## 1. Visual Philosophy: Calibrated Mission Control

Gestrô's interface embodies a **Space Launchpad / Mission Control** aesthetic designed for sustained engineering focus and playful ("lúdico") clarity:

- **Restraint Over Visual Noise:** Deep orbital surfaces use low-glare slate/indigo neutrals rather than pure `#000000`, reserving vibrant telemetry accents strictly for actionable status signals (`Go`, `Hold`, `Scrub`, `Orbital Action`).
- **Dual-Theme Parity:** Every semantic token supports **Orbital Slate** (dark-first default) and **Daylight Telemetry** (high-clarity light theme) with verified **WCAG 2.2 Level AA** contrast (`>= 4.5:1` body text, `>= 3:1` UI components and focus outlines) [1].
- **Never Color-Only:** Every status cue (`Go`, `Caution / Hold`, `Critical / Scrub`) combines semantic color, distinct iconography, and explicit localized text (`en-US` / `pt-BR`) [1].

---

## 2. Semantic Color Tokens (Tailwind CSS v4 `@theme`)

| Semantic Token | Orbital Slate (Dark) | Daylight Telemetry (Light) | Usage & Contrast Intent |
| :--- | :--- | :--- | :--- |
| `--color-surface-canvas` | `#0B1020` | `#F6F8FC` | Primary mission deck backdrop |
| `--color-surface-panel` | `#121A2F` | `#FFFFFF` | Launch cards, stage columns, gate drawers |
| `--color-surface-elevated` | `#192442` | `#EDF2FA` | Interactive hover surfaces and lens selectors |
| `--color-border-subtle` | `#253359` | `#D4DDF0` | Structural grid hairlines (`>= 3:1` interactive borders) |
| `--color-text-primary` | `#F1F5FF` | `#0F172A` | Primary headings and payload titles |
| `--color-text-secondary` | `#A5B4D4` | `#475569` | Supporting descriptions and metadata |
| `--color-accent-orbital` | `#38BDF8` | `#0284C7` | Primary interactive CTA, active lens, focus ring |
| `--color-telemetry-go` | `#34D399` | `#059669` | Nominal / Go launch gates & completed stages |
| `--color-telemetry-caution` | `#FBBF24` | `#D97706` | Caution / Hold gates & WIP warnings |
| `--color-telemetry-scrub` | `#FB7185` | `#E11D48` | Critical blockers / No-Go scrub states |

---

## 3. Typography & Telemetry Hierarchy

Gestrô pairs the pre-configured `Geist` Sans and `Geist Mono` font families from [layout.tsx](file:///home/luciano-douglas/www/gestro/src/app/layout.tsx) [3]:

| Role | Font Family | Scale & Weight | Styling Rules |
| :--- | :--- | :--- | :--- |
| **Mission Display** | `Geist Sans` | `1.875rem`–`3rem` (`700`) | Tight tracking (`-0.025em`), concise hero headers |
| **Section / Stage Heading** | `Geist Sans` | `1.125rem`–`1.5rem` (`600`) | Clear hierarchy with semantic `<h1..h3>` landmarks [1] |
| **Payload Body Copy** | `Geist Sans` | `0.875rem`–`1rem` (`400`–`500`) | Line height `1.5` for comfortable scanning |
| **Telemetry & Codes** | `Geist Mono` | `0.75rem`–`0.875rem` (`500`) | `font-variant-numeric: tabular-nums` for scores, WIP (`3/4`), mission codes (`GSL-01`), and timestamps |

---

## 4. Motion & Playful Micro-Interaction Budget

- **Duration Cap:** State transitions (lens switching, gate toggles, gauge arc updates) stay within **`150ms`–`280ms`** using smooth `cubic-bezier(0.22, 1, 0.36, 1)` easing.
- **Reduced Motion Compliance:** Under `@media (prefers-reduced-motion: reduce)`, all transitions and SVG arc animations collapse to immediate state updates (`0.01ms`) [1].
- **Target Size & Focus:** Interactive buttons, checkboxes, and lens tabs enforce a minimum **`24x24px`** target area (`>= 36x36px` preferred) and high-visibility `2px` `:focus-visible` outline rings with `2px` offset per **WCAG 2.2** (`2.4.11` Focus Appearance & `2.5.8` Target Size Minimum) [1].

---

## 5. Core Space Launchpad Component Inventory

| Component | Purpose | Accessibility & Behavioral Contract |
| :--- | :--- | :--- |
| `TelemetryBadge` | Renders `Go`, `Hold`, or `Scrub` status | Pairs semantic token + Lucide icon + localized text; optional `aria-live="polite"` on dynamic status change. |
| `ReadinessGauge` | SVG orbital readiness arc (`0`–`100%`) | Uses `role="meter"`, `aria-valuemin="0"`, `aria-valuemax="100"`, `aria-valuenow`, and localized `aria-valuetext`. |
| `MethodologyLensSwitcher` | Switches `Kanban`, `Scrum`, `Waterfall`, `Hybrid` | Uses `role="tablist"` / `role="tab"` with `aria-selected` and full arrow-key / `Tab` keyboard navigation. |
| `LaunchCard` | Renders `PayloadItem` or `FlightStage` unit | Semantic heading, keyboard-focusable actions, clear trace badges (`REQ-*`, `ADR-*`). |
| `CommandButton` | Primary, secondary, and ghost Mission Control triggers | Minimum `36px` height, disabled states via `aria-disabled` or native `disabled`, high-contrast focus ring. |
| `LocaleSwitcher` | Switches `en-US` ↔ `pt-BR` via Next.js router | Updates locale cookie and navigates to the equivalent localized path without losing context [3]. |
| `ThemeToggle` | Toggles `Orbital Slate` ↔ `Daylight Telemetry` | Persists theme preference cleanly with zero hydration mismatch and `aria-pressed` state. |

---

## References

[1] World Wide Web Consortium (W3C), *Web Content Accessibility Guidelines (WCAG) 2.2*, W3C Recommendation, Oct. 5, 2023. [Online]. Available: https://www.w3.org/TR/WCAG22/
[2] *Systems and software engineering — Systems and software Quality Requirements and Evaluation (SQuaRE) — Product quality model*, ISO/IEC Standard 25010:2023, Nov. 2023.
[3] Vercel, *Next.js 16 Documentation — App Router, Proxy, Cache Components, and Internationalization*, Next.js v16.5.0 Official Distribution Documentation (`node_modules/next/dist/docs/`), 2026.
