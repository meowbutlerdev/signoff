<!--
  PR title should follow Conventional Commits (e.g., `feat: add layout preset`, `fix: handle empty commit rollup`).
  Target branch must be `main`.
-->

## Summary

<!-- Briefly explain what this PR changes and why. -->

## Related Issues

<!-- Link related issues, e.g., `Closes #123` or `Refs #456`. Remove if not applicable. -->

- Closes #

## Type of Change

- [ ] Bug fix (`fix:`)
- [ ] New feature (`feat:`)
- [ ] Performance improvement (`perf:`)
- [ ] Refactoring / Maintenance (`refactor:` / `chore:`)
- [ ] Documentation (`docs:`)
- [ ] Breaking change (add `!` to PR title or include `BREAKING CHANGE:` footer)

## Breaking Changes & Migration Notes

<!-- If this introduces a breaking change, describe the impact and how users should migrate. Otherwise leave blank or remove. -->

## How Has This Been Tested?

<!-- Describe the tests you ran and how reviewers can verify your changes. -->

- [ ] Unit / Snapshot tests (`npm test`)
- [ ] Typecheck & SVG validation (`npm run typecheck && npm run verify:svgs`)
- [ ] Production & Playground builds (`npm run build && npm run build:playground`)
- [ ] Manual verification (describe steps below)

## Checklist

- [ ] Branch is cut from up-to-date `main` and targets `main`.
- [ ] PR is focused on a single, well-scoped change.
- [ ] All tests, typecheck, SVG verification, and build checks pass locally.
- [ ] `dist/index.cjs` is rebuilt via `npm run build` if `src/` changed (and `npm run examples` if SVG layouts changed intentionally).
- [ ] Public docs ([README.md](https://github.com/meowbutlerdev/signoff/blob/main/README.md), all localized `docs/i18n/README.*.md` if present, `profile.config.schema.json`, and `skills/signoff/SKILL.md` as applicable) are kept in sync if public behavior changed.
- [ ] I did **not** manually edit version numbers or `CHANGELOG.md` (handled by Release Please).
