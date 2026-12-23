# Contributing to Signoff

First off, thank you for considering contributing to **Signoff**! Contributions of all kinds help make engineering accountability verifiable and accessible across languages.

Following these guidelines helps communicate that you respect the time of the maintainers managing this project. In return, we will reciprocate that respect when reviewing your issues, discussing ideas, and helping finalize your pull requests.

> **Before making a major change**, please open an issue or start a discussion first to align on the scope and approach. This saves you time and ensures your work fits the project's direction.

## Code of Conduct

This project and everyone participating in it are governed by our [Code of Conduct](https://github.com/meowbutlerdev/signoff/blob/main/CODE_OF_CONDUCT.md). By participating, you are expected to uphold this code. Please report unacceptable behavior to `meowbutlerdev@gmail.com` or privately via [GitHub Security Advisories](https://github.com/meowbutlerdev/signoff/security/advisories/new) (see [SECURITY.md](https://github.com/meowbutlerdev/signoff/blob/main/SECURITY.md) for details).

## Ways to Contribute

We welcome many forms of contribution—not just code:

- Reporting bugs and triaging existing issues
- Improving documentation, examples, or translations (`docs/i18n/`)
- Adding new language support to the multilingual commit classifier (`src/classifier/lexicon.ts`)
- Suggesting enhancements and sharing feedback
- Submitting code fixes and new features

### What Doesn't Belong in the Issue Tracker

Please do **not** use GitHub Issues for general support or usage questions. Instead, use [GitHub Discussions](https://github.com/meowbutlerdev/signoff/discussions).

## Security Vulnerabilities

**Please do not report security vulnerabilities through public GitHub Issues or Pull Requests.**

If you discover a security issue, follow the private reporting instructions in our [Security Policy](https://github.com/meowbutlerdev/signoff/blob/main/SECURITY.md).

## Reporting a Bug

Before creating a bug report, please search existing issues to avoid duplicates. When filing a new report, use our **Bug Report** issue form and include:

1. **Version:** Which version or tag of `signoff` are you using (e.g., `@v1` or `v1.2.2`)?
2. **Environment:** GitHub Actions runner OS, Node.js version, workflow configuration, token type (`GITHUB_TOKEN` / `GH_PAT`), and layout preset.
3. **Steps to reproduce:** Minimal, clear steps to trigger the issue.
4. **Expected behavior:** What you expected to happen.
5. **Actual behavior:** What actually happened (include `[signoff]` workflow logs, error messages, or screenshots).

## Suggesting an Enhancement

> **Project Philosophy:** Keep Signoff zero-config, privacy-safe by default (never exposing private repository titles or tags), and lightweight with deterministic, zero-dependency commit classification and accessible Dark/Light adaptive SVGs.

When proposing a new feature or enhancement, open an issue using our **Feature Request** form describing:

- **The problem or use case:** Why is this change needed?
- **Proposed solution:** How should it work from a user's perspective?
- **Alternatives considered:** Any workarounds or other approaches you explored.

## Your First Contribution

Unsure where to start? Look for issues labeled:

- `good first issue` — Self-contained tasks suited for newcomers.
- `help wanted` — Issues that need extra attention and community help.

### Contributing a New Language to the Commit Classifier

Signoff uses a deterministic, zero-dependency multilingual lexicon in `src/classifier/lexicon.ts`. To add support for a new language (e.g., Spanish, German, French, Portuguese):

1. Add concise engineering hardening roots to `MULTILINGUAL_LEXICON` (`SECURITY`, `FIX`, `REFACTOR`, `HARDEN`).
2. Add corresponding typo, docs, and comment exclusion patterns to `DEFAULT_EXCLUDE_PATTERNS` so non-code edits do not inflate hardening ratios.
3. Add positive and negative test cases in `tests/classifier.test.ts`.
4. Run `npm test && npm run build` and commit the updated `dist/index.cjs` bundle.

### Small & Obvious Fixes

For minor changes that do not alter functionality—such as fixing typos, grammar, broken links, formatting, or comments—you do not need to open an issue first. Feel free to submit a Pull Request directly.

## Pull Request Process

### Branching Model

This repository uses a **single-branch (`main`) workflow**:

- `main` is both the latest integration branch and the release branch—it must remain releasable at all times.
- **`main` is protected:** direct pushes and force pushes are disabled. Every change—including maintainer changes—must be made on a separate short-lived branch cut from `main` and merged via a Pull Request.
- Use descriptive branch prefixes: `feat/`, `fix/`, `docs/`, `refactor/`, `test/`, or `chore/` (e.g., `feat/add-layout-preset`).

### Step-by-Step Workflow

1. **Fork & Clone** the repository, sync with the latest `main`, and create a dedicated branch off `main`:
   ```bash
   git checkout main
   git pull origin main
   git checkout -b feat/short-description
   ```
2. **Set up & Make your changes** following the project's coding style (use `npm run dev` to preview Dark/Light cards at `http://localhost:4173`):
   ```bash
   npm ci
   ```
3. **Write & Run tests** to ensure typecheck, unit/snapshot tests, SVG validation, and production bundles pass:
   ```bash
   npm run typecheck
   npm test
   npm run verify:svgs
   npm run build
   npm run build:playground
   ```
   If SVG layouts changed intentionally, regenerate example SVGs with `npm run examples` before running `npm run verify:svgs`.
4. **Update documentation** ([README.md](https://github.com/meowbutlerdev/signoff/blob/main/README.md), `docs/i18n/README.*.md`, `profile.config.schema.json`, or `skills/signoff/SKILL.md`) if your change affects Action inputs, defaults, layouts, or metrics. Do **not** manually edit version numbers or `CHANGELOG.md`—they are managed automatically by Release Please.
5. **Submit a Pull Request** targeting `main` using the PR template, with a Conventional Commit title, a summary of what changed and why, and a link to any related issue (e.g., `Closes #123`).

### PR Checklist

Before requesting a review, please confirm that:

- [ ] Your branch was created from an up-to-date `main` and targets `main`.
- [ ] Your PR focuses on a single, well-scoped change.
- [ ] Your PR title / commits follow [Conventional Commits](https://www.conventionalcommits.org/).
- [ ] No unnecessary build artifacts, debug logs, or unused dependencies are left behind.
- [ ] `npm run typecheck`, `npm test`, and `npm run verify:svgs` pass locally.
- [ ] `dist/index.cjs` is rebuilt via `npm run build` (and `npm run build:playground` passes if playground files changed).
- [ ] Relevant documentation ([README.md](https://github.com/meowbutlerdev/signoff/blob/main/README.md), `docs/i18n/README.*.md`, `skills/signoff/SKILL.md`) has been updated (leave `CHANGELOG.md` and version numbers to Release Please).

### Code Review & Merge Policy

- The maintainer typically reviews new Pull Requests within **5 business days**.
- Because `main` is protected, every PR must pass all required CI status checks (`verify`) and maintainer review before merging (`Required approvals: 0` for single-maintainer workflow).
- PRs are merged into `main` via **Squash and merge**—ensure the PR title follows Conventional Commits so Release Please generates accurate release notes and SemVer bumps.
- If feedback is requested and there is no response for **14 days**, we may close the PR as stale (you are always welcome to reopen it when ready).
- Versioning follows [SemVer](https://semver.org/) and both version numbers and `CHANGELOG.md` are managed automatically by Release Please on `main`—do not edit them manually in your PR.

## Conventions

- **Code Style:** Follow the project's strict TypeScript configuration and run `npm run typecheck` before committing.
- **Commit Messages:** We follow [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `perf:`, `docs:`, `refactor:`, `test:`, `chore:`, etc.—use `!` or `BREAKING CHANGE:` for breaking changes).
- **Legal:** By submitting a contribution, you agree that your work will be licensed under the project's [MIT License](https://github.com/meowbutlerdev/signoff/blob/main/LICENSE).

## Community

Have questions or want to discuss ideas with other contributors? Join us in [GitHub Discussions](https://github.com/meowbutlerdev/signoff/discussions).
