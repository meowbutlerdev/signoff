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
- **Test:** `npm test` (single file: `npx vitest run tests/render.test.ts`; watch: `npm run test:watch`)
- **Lint & Format:** None configured; enforce strict TypeScript via `npm run typecheck`.
- **Typecheck / Build:** `npm run typecheck && npm run build && npm run build:playground && npm run verify:svgs` (regenerate examples when SVG layouts change intentionally: `npm run examples`)

## Architecture & Conventions
- **Pipeline Flow:** `src/config/` → `src/github/` (`queries.ts`, `fetcher.ts`, `stages.ts`, `analyzer.ts`, `guardrails.ts`, `fallback.ts`) + `src/classifier/` → `src/svg/` (`primitives.ts`, layout renderers) + `src/theme/tokens.ts` → `src/readme/updater.ts` → `src/git/committer.ts`.
- **Committed Production Bundle:** GitHub Actions executes `dist/index.cjs` directly (`action.yml`). CI fails if `dist/index.cjs` is out of sync with `src/`—always run `npm run build` and commit `dist/index.cjs` when `src/` changes.
- **Privacy & Fallback Safety:** Never leak private repository names, titles, or tags into SVGs or logs. When `preserve_on_error` is enabled and API fallback triggers, preserve existing SVGs untouched.
- **Zero-Dependency Classifier:** Keep `src/classifier/lexicon.ts` deterministic and free of external NLP dependencies; pair positive hardening roots with typo/docs/comment exclusions.
- **Commits & Releases:** Follow Conventional Commits (`feat:`, `fix:`, `perf:`, `deprecated:`, `removed:`, `security:`, `docs:`, etc.). Branch off `main`. Package versions (`package.json`, `package-lock.json`, `.release-please-manifest.json`) and `CHANGELOG.md` are managed automatically by Release Please—never edit them manually. Keep `README.md`, `docs/i18n/README.*.md`, `action.yml`, and `profile.config.schema.json` synchronized when inputs, layouts, or metrics change.

## Boundaries
- **Always:**
  - Run `npm run typecheck`, `npm test`, `npm run build`, `npm run build:playground`, and `npm run verify:svgs` before concluding.
  - Keep changes scoped to the requested task; avoid unrelated refactoring.
  - Keep `dist/index.cjs` rebuilt and staged whenever `src/` changes.
  - Read existing sibling SVG renderers or tests before introducing new patterns.
- **Ask First:**
  - Adding new runtime dependencies in `package.json` or changing the Node.js engine version.
  - Modifying `action.yml` public input contracts, `profile.config.schema.json`, or `.github/workflows/`.
  - Deleting files, changing `playground/` Wrangler deployment config, or altering privacy/fallback defaults.
- **Never:**
  - Commit secrets, GitHub tokens, `.env` files, or `node_modules/`.
  - Hand-edit `dist/index.cjs`, `playground/dist/`, package versions, or `CHANGELOG.md` (always managed by build scripts or Release Please).
  - Bypass failing tests, snapshots (`tests/__snapshots__/`), or strict TypeScript errors (`@ts-ignore`, `any` casts).

## Further Context
- See `profile.config.example.yml` and `profile.config.schema.json` for supported layout and config contracts.
- See `CONTRIBUTING.md` for contributor rules (including adding languages to `src/classifier/lexicon.ts`) and `SECURITY.md` for security handling.
