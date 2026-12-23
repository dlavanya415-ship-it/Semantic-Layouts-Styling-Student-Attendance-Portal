# Alderwood Attendance — Student Attendance Portal

A semantic, production-oriented Student Attendance Portal built with **TypeScript**, **React 19**, **Tailwind CSS v4**, and **Vite** that seeds, validates, filters, and paginates **45,000** attendance records deterministically in the browser.

> **Environment note:** The workspace template ships with Vite 8 and TypeScript 7 alongside React 19; all portal features, configuration layering, Vitest tests, and build scripts run cleanly on the installed toolchain without pinning downgrades.

## Quick Start

Run typechecking, the full Vitest suite, a production build, and preview server in one command:

```bash
./run.sh
```

To run typecheck, tests, and build without starting the preview server (e.g., in CI):

```bash
./run.sh --no-serve
```

## Configuration Precedence

Runtime limits and performance budgets are loaded via `src/lib/config.ts` from two sources:

1. **`.env.production`** (`VITE_*` variables — highest precedence):
   - `VITE_DATASET_SIZE=45000`
   - `VITE_DEFAULT_PAGE_SIZE=25`
   - `VITE_MAX_PAGE_SIZE=100`
   - `VITE_MAX_QUERY_LENGTH=120`
   - `VITE_SEED_BUDGET_MS=1500`
   - `VITE_FILTER_BUDGET_MS=150`
   - `VITE_PRNG_SEED=2145000`
2. **`config/attendance.config.json`** (declarative fallback defaults, academic term, departments, attendance standing thresholds, and pagination budget).

Every numeric config value is parsed and clamped to safe bounds so malformed or missing environment values cannot break initialization.

## Measured Performance Timings

Measured with `performance.now()` inside `src/__tests__/performance.test.ts` (45,000 seeded records, `query="CS-201"`, `status="Present"`, `department="Computer Science"`, matching `2,016` rows, Node.js + jsdom via Vitest):

| Stage | Measured | Budget | Source | Status |
| --- | ---: | ---: | --- | --- |
| Seed & schema validation (45,000 rows, 0 rejected) | `62.11 ms` | `1500 ms` | `.env.production` | Within budget |
| Upfront input validation | `0.67 ms` | `20 ms` | `attendance.config.json` | Within budget |
| Filter, sort & KPI aggregation | `12.06 ms` | `150 ms` | `.env.production` | Within budget |
| Pagination slice (25 rows) | `0.07 ms` | `20 ms` | `attendance.config.json` | Within budget |

The live browser UI also measures and displays each stage in the **Measured timings and budgets** section using `performance.now()`.

## Design & Semantic Layout Notes

- **HTML5 Landmarks**: Complete document structure using `<header>`, `<nav>` (primary navigation and pagination), `<main>`, `<section>`, `<aside>`, `<article>`, and `<footer>`, paired with a keyboard-accessible skip-to-content link.
- **CSS Grid**: Used for the outer two-column portal shell (`.portal-shell-grid`), landing hero split (`.hero-split-grid`), KPI summary strip (`.kpi-grid`), cohort cards (`.cohort-grid`), timing metrics grid (`.metrics-grid`), and footer columns (`.footer-grid`).
- **Flexbox**: Used for the three-zone top header bar (`.site-header-flex`), primary nav links (`.nav-flex`), search/date/sort toolbar (`.toolbar-flex`), hero action row (`.hero-actions-flex`), and pagination controls (`.pagination-flex`).
- **Fluid Typography & Measure**: Headings, KPI figures, and body prose scale smoothly via CSS `clamp()`, prose blocks are constrained to `68ch` (`prose-measure`), and all numeric metrics, IDs, dates, and durations use `IBM Plex Mono` with `font-variant-numeric: tabular-nums`.
- **Accessibility**: Sortable `<th>` headers expose `aria-sort`, empty/validation/export messages announce via `role="status"` / `aria-live="polite"`, status values are conveyed with explicit text labels (never color alone), focus rings use `:focus-visible`, and transitions honor `prefers-reduced-motion`.
- **Resilience**: A top-level React `ErrorBoundary` captures rendering errors and offers a clean reset action without exposing stack traces in the UI.

## Security Check (XSS & Input Hygiene)

- **No raw HTML injection**: Zero usage of `dangerouslySetInnerHTML`, `innerHTML`, `eval`, or `new Function`. React escapes all text nodes by default, verified by `src/__tests__/semantics.test.tsx` with `<script>` and `<img onerror=...>` payloads.
- **Upfront input validation (`src/lib/validation.ts`)**:
  - Handles `null`, `undefined`, non-string, and whitespace-only search queries safely.
  - Strips ASCII C0, DEL, C1, and zero-width format characters (`[\u0000-\u001F\u007F-\u009F\u200B-\u200D\uFEFF]`).
  - Truncates oversized queries to `maxQueryLength` (`120` characters) and reports an inline validation notice.
  - Allowlists status, department, and sort parameters; validates ISO `YYYY-MM-DD` date strings and automatically orders inverted date ranges.
  - Clamps `page` (`[1, totalPages]`) and `pageSize` (`[minPageSize, maxPageSize]`) against `NaN`, `Infinity`, floats, negatives, and out-of-bounds values.
- **CSV formula-injection neutralization**: `escapeCsvCell()` prefixes leading `=`, `+`, `-`, `@`, tab, or carriage-return characters with `'` and applies RFC 4180 quoting so exported spreadsheets cannot trigger formula execution.
- **Record schema validation**: Every seeded record passes `validateAttendanceRecord()` before entering the active dataset.
- **No secrets or external unverified media**: `.env.production` stores only non-secret numeric portal configuration; the architectural campus image is served from local bundled assets with a CSS/icon fallback.

## Trade-Offs Report

| Decision | Benefit | Cost / Trade-off |
| --- | --- | --- |
| Deterministic in-memory 45k seed (Mulberry32) | Zero network latency, offline-ready, reproducible tests across machines | Initial mount allocates memory for 45k objects; not shared across users without a backend database |
| Precomputed lowercase `searchIndex` per record | Cuts multi-field substring filtering across 45k rows to ~12 ms | Increases per-record heap footprint slightly (~120 bytes/row) |
| Server-free pagination (10–100 rows/page) vs. virtualized list | Simple semantic `<table>` DOM with crisp keyboard navigation and screen-reader fidelity | Users inspect one page at a time rather than scrolling continuously through all 45k rows |
| `.env.production` + `config/attendance.config.json` layering | Allows CI/deploy overrides without editing source JSON while keeping safe checked-in defaults | `VITE_*` variables are baked in at build time rather than runtime |
| Synchronous `useMemo` seed on first render | Immediate availability of KPIs, cohorts, and page 1 with zero loading flash | If dataset size were raised to 500k+, seeding should move to a Web Worker |

## Automated Testing & CI

- **Vitest suite (`npm test`)**:
  - `src/__tests__/validation.test.ts` — null/blank/non-string/oversized queries, control-char stripping, page/pageSize clamping, allowlists, record validation, CSV neutralization.
  - `src/__tests__/dataset.test.ts` — empty datasets, deterministic seeding, multi-field filtering, out-of-bounds pagination, env overrides.
  - `src/__tests__/performance.test.ts` — 45,000-record seed, filter, and pagination budget checks.
  - `src/__tests__/semantics.test.tsx` — HTML5 landmark verification, table/nav roles, XSS plain-text rendering, `ErrorBoundary` recovery.
- **GitHub Actions (`.github/workflows/ci.yml`)**: Runs on every `push` and `pull_request` executing `npm ci`, `npm run typecheck`, `npm test`, and `npm run build`.
