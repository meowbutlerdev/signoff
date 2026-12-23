---
name: add-action-input-or-config
description: >
  Add or modify a GitHub Action input or `profile.config.yml` option end-to-end across
  TypeScript types, Zod loader, Action metadata, JSON Schema, examples, and documentation.
  Use when changing `action.yml`, `src/config/loader.ts`, `src/types.ts`, or `profile.config.schema.json`.
  Do not use for pure SVG styling tweaks or commit classifier lexicon updates.
---

# Add Action Input or Config Option

## Goal
Keep Signoff's public configuration contract 100% synchronized across runtime parsing (`src/config/loader.ts`), GitHub Action inputs (`action.yml`), IDE schema (`profile.config.schema.json`), example configs, docs, and the committed `dist/index.cjs` bundle.

## Prerequisites
- Read `src/types.ts` (`ProfileConfig`), `src/config/loader.ts`, `action.yml`, and `profile.config.schema.json`.
- Read `tests/config-and-analyzer.test.ts` to see how env overrides, YAML parsing, and defaults are tested.

## Workflow
1. **Update types & parser:** Add the field to `ProfileConfig` in `src/types.ts`, then add Zod schema validation, default resolution, and `INPUT_*` env parsing in `src/config/loader.ts`.
2. **Sync public contracts:**
   - Declare the input and default in `action.yml`.
   - Update `profile.config.schema.json` and `profile.config.example.yml`.
   - If the option affects Playground previews, check `playground/` and `scripts/dev-playground.ts`.
3. **Add unit tests:** Cover default value, valid YAML + env override precedence, and invalid input rejection in `tests/config-and-analyzer.test.ts`.
4. **Sync docs & rebuild bundle:** Update `README.md`, `docs/i18n/README.{ko,ja,zh-CN}.md`, and `skills/signoff/SKILL.md`. Rebuild `dist/index.cjs` with `npm run build`.

## Constraints
- Never accept secrets (such as `ai_api_key` or GitHub tokens) inside `profile.config.yml`; secrets must only come from Action inputs / environment variables.
- Preserve backward compatibility for existing `action.yml` inputs and `profile.config.yml` keys unless a breaking change is explicitly requested.
- Do not manually edit version numbers or `CHANGELOG.md`.

## Verification Checklist
- [ ] `action.yml`, `profile.config.schema.json`, `profile.config.example.yml`, and `src/config/loader.ts` agree on names, types, and defaults
- [ ] `npm run typecheck && npm test` passes
- [ ] `npm run build && npm run build:playground && npm run verify:svgs` passes
- [ ] `README.md`, `docs/i18n/README.*.md`, and `skills/signoff/SKILL.md` reflect the change
