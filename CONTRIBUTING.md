# Contributing to Signoff

Thank you for helping make engineering accountability verifiable and accessible across languages!

## Local Setup

```bash
npm install
npm run dev          # Dual Dark/Light preview at http://localhost:4173
npm test             # Run Vitest unit & SVG snapshot tests
npm run typecheck    # TypeScript strict check
npm run examples     # Regenerate docs/examples SVGs
npm run verify:svgs  # Verify example SVGs (XML, viewBox, accessibility, reduced-motion)
npm run build        # Rebuild dist/index.cjs bundle
npm run build:playground # Build static playground configurator (playground/dist)
```

## Contributing a New Language to the Commit Classifier

Signoff uses a deterministic, zero-dependency multilingual lexicon in `src/classifier/lexicon.ts`.

To add support for your language (e.g. Spanish, German, French, Portuguese):
1. Add concise engineering hardening roots to `MULTILINGUAL_LEXICON` (`SECURITY`, `FIX`, `REFACTOR`, `HARDEN`).
2. Add corresponding typo/docs/comment exclusion patterns to `DEFAULT_EXCLUDE_PATTERNS` so non-code edits do not inflate hardening ratios.
3. Add positive and negative test cases in `tests/classifier.test.ts`.
4. Run `npm test && npm run build` and commit the updated `dist/index.cjs` bundle.

## Pull Request Checklist

- [ ] `npm run typecheck` passes with zero errors
- [ ] `npm test` passes (update snapshots only when SVG layout changes intentionally)
- [ ] `npm run verify:svgs` passes
- [ ] `dist/index.cjs` is rebuilt via `npm run build`
- [ ] User-facing docs (`README.md` and `docs/i18n/README.*.md`) are updated in sync when inputs, defaults, or metrics change
