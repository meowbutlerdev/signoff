---
name: extend-commit-lexicon
description: >
  Add or refine multilingual commit classification keywords and exclusion patterns in
  Signoff's deterministic, zero-dependency classifier.
  Use when editing `src/classifier/lexicon.ts`, `src/classifier/index.ts`, or `tests/classifier.test.ts`.
  Do not use for OpenAI-compatible AI classifier networking or SVG rendering changes.
---

# Extend Commit Lexicon

## Goal
Extend `MULTILINGUAL_LEXICON` and `DEFAULT_EXCLUDE_PATTERNS` so commits in additional languages or conventions are accurately classified into `SECURITY`, `FIX`, `REFACTOR`, or `HARDEN` without inflating hardening ratios on docs/typo/formatting commits.

## Prerequisites
- Read `src/classifier/lexicon.ts`, `src/classifier/index.ts`, and `tests/classifier.test.ts`.

## Workflow
1. **Add positive roots:** Update `MULTILINGUAL_LEXICON` in `src/classifier/lexicon.ts` under the appropriate bucket (`SECURITY`, `FIX`, `REFACTOR`, `HARDEN`). Use word-boundary regexes for Latin-script languages (`en` or equivalent regex entries) and concise substring roots for CJK scripts (`cjk`).
2. **Pair exclusion patterns:** Add matching typo, docs, comment, style, and formatting exclusion patterns to `DEFAULT_EXCLUDE_PATTERNS` so non-engineering edits (e.g., "README 수정", "fix typo") are excluded before hardening counts.
3. **Add positive and negative tests:** Add test cases in `tests/classifier.test.ts` verifying both expected badge assignment and exclusion of trivial docs/typo commits.
4. **Rebuild the Action bundle:** Run `npm run build` so `dist/index.cjs` reflects the updated lexicon.

## Constraints
- Keep `src/classifier/lexicon.ts` deterministic and 100% free of external NLP dependencies.
- Avoid overly broad roots that match feature commits or routine chore commits.
- Always pair new language support with exclusion tests in `tests/classifier.test.ts`.

## Verification Checklist
- [ ] `npx vitest run tests/classifier.test.ts` passes with both positive and negative cases
- [ ] `npm run typecheck && npm test` passes
- [ ] `npm run build` updates `dist/index.cjs` cleanly
