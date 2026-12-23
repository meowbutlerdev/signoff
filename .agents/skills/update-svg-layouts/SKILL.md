---
name: update-svg-layouts
description: >
  Modify or extend Signoff SVG layout renderers, theme tokens, or metric display rules,
  then regenerate example SVGs, snapshots, and production bundles.
  Use when editing files under `src/svg/`, `src/theme/tokens.ts`, or `scripts/generate-examples.ts`.
  Do not use for GitHub GraphQL fetching, commit lexicon edits, or user workflow setup.
---

# Update SVG Layouts

## Goal
Update one or more SVG layout renderers (`telemetry`, `bento`, `passport`, `terminal`, `full`) while preserving accessibility, Dark/Light parity, deterministic snapshots, and up-to-date `docs/examples/` and `dist/index.cjs`.

## Prerequisites
- Read `src/svg/primitives.ts`, `src/theme/tokens.ts`, and `src/types.ts` (`LAYOUT_WIDTHS`, `ALL_LAYOUTS`).
- Read the sibling renderer you are modifying (e.g., `src/svg/telemetry.ts`, `src/svg/bento.ts`, `src/svg/passport.ts`, `src/svg/terminal.ts`, `src/svg/hero.ts`, `src/svg/ledger.ts`, `src/svg/audit-log.ts`, `src/svg/audit-log-split.ts`, `src/svg/signoff.ts`).
- Read `tests/render.test.ts` and `scripts/generate-examples.ts` to understand validation assertions.

## Workflow
1. **Implement SVG changes:** Update the renderer under `src/svg/` (and `src/theme/tokens.ts` if adding/adjusting color tokens). Pass every dynamic string through `escapeXml()` and render via `renderSvgDocument()` so `role="img"`, `<title>`, `<desc>`, and `prefers-reduced-motion: reduce` remain intact.
2. **Keep layout dimensions aligned:** Ensure the root `viewBox` width matches `LAYOUT_WIDTHS[layout]` in `src/types.ts` (`telemetry`: 800, `bento`: 840, `passport`: 760, `terminal`: 720, `full`: 880).
3. **Update tests and snapshots:** Add or adjust assertions in `tests/render.test.ts`. When visual changes are intentional, update snapshots with `npx vitest run -u tests/render.test.ts`.
4. **Regenerate example SVGs and bundles:** Run `npm run examples` to update `docs/examples/`, then run `npm run build` and `npm run build:playground`.

## Constraints
- Never bypass `escapeXml()` for repository names, commit messages, handles, or custom badge text.
- Never leak private repository titles, names, or release tags into any SVG output.
- Never hand-edit `dist/index.cjs` or `docs/examples/**/*.svg`; always generate them via npm scripts.

## Verification Checklist
- [ ] `npm run typecheck` passes with zero errors
- [ ] `npm test` passes (including `tests/__snapshots__/render.test.ts.snap`)
- [ ] `npm run verify:svgs` passes for all 5 layouts + seal states (dark & light)
- [ ] `npm run build && npm run build:playground` succeeds and `dist/index.cjs` is updated
