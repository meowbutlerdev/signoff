# AGENTS.md

## Project Overview
- **Purpose:** Zero-config GitHub Action and local preview playground that audits GitHub engineering activity (reviews, hardening commits, PRs) and renders Dark/Light adaptive SVG profile cards.
- **Tech Stack:** TypeScript 5.7 (strict ESM), Node.js >=24, `npm`, `esbuild` (CJS bundle to `dist/index.cjs`), `vitest`, `tsx`, `zod`, `@octokit/graphql`, Cloudflare Wrangler (`wrangler.jsonc` for `playground/`).
- **Entry Points:**
  - `src/index.ts` — Action/CLI entrypoint orchestrating config load, GitHub fetch, analysis, SVG render, README update, and auto-commit.
  - `src/config/loader.ts` — YAML (`profile.config.yml`) + Action env input parsing and Zod validation.
  - `src/github/fetcher.ts` — GraphQL/REST audit data fetcher with rate-limit guardrails and fallback handling.

## Commands
Run these commands to verify changes before finishing any task:
- **Install:** `npm ci` (or `npm install`)
- **Dev:** `npm run dev` (local Dark/Light SVG playground at `http://localhost:4173`)
- **Test:** `npm test` (single file: `npx vitest run tests/render.test.ts`; watch: `npm run test:watch`; bundle smoke test: `npm run test:smoke`)
- **Lint & Format:** `npm run lint` (`biome check .`; auto-fix: `npm run lint:fix`; format only: `npm run format`)
- **Typecheck / Build:** `npm run lint && npm run typecheck && npm run build && npm run test:smoke && npm run build:playground && npm run verify:svgs` (regenerate examples when SVG layouts change intentionally: `npm run examples`)

## Architecture & Conventions
- **Pipeline Flow:** `src/config/` → `src/github/` (`queries.ts`, `fetcher.ts`, `stages.ts`, `analyzer.ts`, `guardrails.ts`, `fallback.ts`) + `src/classifier/` → `src/svg/` (`primitives.ts`, layout renderers) + `src/theme/tokens.ts` → `src/readme/updater.ts` → `src/git/committer.ts`.
- **Committed Production Bundle:** GitHub Actions executes `dist/index.cjs` directly (`action.yml`). CI fails if `dist/index.cjs` is out of sync with `src/`—always run `npm run build` and commit `dist/index.cjs` when `src/` changes.
- **Privacy & Fallback Safety:** Never leak private repository names, titles, or tags into SVGs or logs. When `preserve_on_error` is enabled and API fallback triggers, preserve existing SVGs untouched.
- **Zero-Dependency Classifier:** Keep `src/classifier/lexicon.ts` deterministic and free of external NLP dependencies; pair positive hardening roots with typo/docs/comment exclusions.
- **Branching & Releases:** `main` is the single long-lived branch (both latest development and release branch) and is protected. Always cut a short-lived branch from `main` (e.g., `feat/...`, `fix/...`) and merge via Pull Request after all required CI checks (`verify`) pass.
- **Commits & Versioning:** Follow Conventional Commits. Versions and `CHANGELOG.md` are automated by Release Please (`.github/workflows/release-please.yml`) on `main`.
- **Docs Sync & Links:** Keep `README.md`, all localized README variants (`docs/i18n/README.*.md`, if present), `action.yml`, `profile.config.schema.json`, and `skills/signoff/SKILL.md` synchronized when inputs, layouts, or metrics change. For links to files, sections, or images within this repository in public markdown docs, use absolute GitHub URLs instead of relative paths so they do not break on external registries; external third-party URLs should keep their own direct URLs.

## Boundaries
- **Always:**
  - Create a dedicated branch from up-to-date `main` before making edits; keep `main` always releasable.
  - Run `npm run typecheck`, `npm test`, `npm run build`, `npm run build:playground`, and `npm run verify:svgs` before concluding.
  - Keep changes scoped to the requested task; avoid unrelated refactoring.
  - Keep `dist/index.cjs` rebuilt and staged whenever `src/` changes.
  - Read existing sibling SVG renderers or tests before introducing new patterns.
  - Keep `README.md`, all localized README variants (`docs/i18n/README.*.md`, if present), and `skills/signoff/SKILL.md` in sync whenever public Action inputs, config options, or breaking behaviors change.
- **Ask First:**
  - Adding new runtime dependencies in `package.json` or changing the Node.js engine version.
  - Modifying `action.yml` public input contracts, `profile.config.schema.json`, or `.github/workflows/`.
  - Deleting files, changing `playground/` Wrangler deployment config, or altering privacy/fallback defaults.
- **Never:**
  - Push or commit directly to `main` (branch protection is enabled; all changes must go through a PR).
  - Manually edit version numbers or `CHANGELOG.md` (managed automatically by Release Please).
  - Commit secrets, GitHub tokens, `.env` files, or `node_modules/`.
  - Hand-edit `dist/index.cjs` or `playground/dist/` (always generate via build scripts).
  - Bypass failing tests, snapshots (`tests/__snapshots__/`), or strict TypeScript errors (`@ts-ignore`, `any` casts).

## Skills & Further Context
Load internal development skills under `.agents/skills/` only when performing their specific workflow:
- `update-svg-layouts` — Modifying SVG layout renderers, theme tokens, or regenerating `docs/examples/` and snapshots.
- `add-action-input-or-config` — Adding or updating `action.yml` inputs, `profile.config.yml` options, Zod validation, and JSON Schema.
- `extend-commit-lexicon` — Adding new language roots and exclusion patterns to `src/classifier/lexicon.ts`.

Additional references:
- Public user integration cheatsheet (for external Action consumers, not repo development): `skills/signoff/SKILL.md`
- Supported layout and config contracts: `profile.config.example.yml`, `profile.config.schema.json`
- See [CONTRIBUTING.md](https://github.com/meowbutlerdev/signoff/blob/main/CONTRIBUTING.md) and [SECURITY.md](https://github.com/meowbutlerdev/signoff/blob/main/SECURITY.md).
