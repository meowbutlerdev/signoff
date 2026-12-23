# Contributing to Signoff

First off, thank you for considering contributing to **Signoff**! Contributions of all kinds help make engineering accountability verifiable and accessible across languages.

Following these guidelines helps communicate that you respect the time of the maintainers managing this project. In return, we will reciprocate that respect when reviewing your issues, discussing ideas, and helping finalize your pull requests.

> **Before making a major change**, please open an issue or start a discussion first to align on the scope and approach. This saves you time and ensures your work fits the project's direction.

## Code of Conduct

This project and everyone participating in it are governed by our [Code of Conduct](./CODE_OF_CONDUCT.md). By participating, you are expected to uphold this code. Please report unacceptable behavior privately via GitHub Private Vulnerability Reporting under the repository's **Security** tab (see [SECURITY.md](./SECURITY.md) for details).

## Ways to Contribute

We welcome many forms of contribution—not just code:

- Reporting bugs and triaging existing issues
- Improving documentation, examples, or translations (`docs/i18n/`)
- Adding new language support to the multilingual commit classifier (`src/classifier/lexicon.ts`)
- Suggesting enhancements and sharing feedback
- Submitting code fixes and new features

### What Doesn't Belong in the Issue Tracker

Please do **not** use GitHub Issues for general support or usage questions. Instead, use **GitHub Discussions** in this repository.

## Security Vulnerabilities

**Please do not report security vulnerabilities through public GitHub Issues or Pull Requests.**

If you discover a security issue, follow the private reporting instructions in our [Security Policy](./SECURITY.md).

## Reporting a Bug

Before creating a bug report, please search existing issues to avoid duplicates. When filing a new report, include:

1. **Version:** Which version or tag of Signoff are you using (e.g., `@v1`)?
2. **Environment:** GitHub Actions runner OS, Node.js version, workflow configuration, and layout preset.
3. **Steps to reproduce:** Minimal, clear steps to trigger the issue.
4. **Expected behavior:** What you expected to happen.
5. **Actual behavior:** What actually happened (include error messages, workflow logs, or screenshots).

## Suggesting an Enhancement

> **Project Philosophy:** Keep Signoff zero-config, privacy-safe by default (never exposing private repository titles or tags), and lightweight with deterministic, zero-dependency commit classification and accessible Dark/Light adaptive SVGs.

When proposing a new feature or enhancement, open an issue describing:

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

### Step-by-Step Workflow

1. **Fork & Clone** the repository and create a new branch from `main`:
   ```bash
   git checkout -b feat/short-description
   ```
2. **Set up & Make your changes** following the project's coding style (use `npm run dev` to preview Dark/Light cards at `http://localhost:4173`):
   ```bash
   npm install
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
4. **Update documentation** (`README.md` and `docs/i18n/README.*.md`) if your change affects Action inputs, defaults, layouts, or metrics.
5. **Submit a Pull Request** with a clear title, a summary of what changed and why, and a link to any related issue (e.g., `Closes #123`).

### PR Checklist

Before requesting a review, please confirm that:

- [ ] Your PR focuses on a single, well-scoped change.
- [ ] No unnecessary build artifacts, debug logs, or unused dependencies are left behind.
- [ ] `npm run typecheck`, `npm test`, and `npm run verify:svgs` pass locally.
- [ ] `dist/index.cjs` is rebuilt via `npm run build` (and `npm run build:playground` passes if playground files changed).
- [ ] User-facing docs (`README.md` and `docs/i18n/README.*.md`) are updated in sync when inputs, defaults, or metrics change.

### Code Review & Merge Policy

- Maintainers typically review new Pull Requests within **5 business days**.
- A PR requires approval from **at least 1 maintainer** and passing CI checks before it can be merged.
- If feedback is requested and there is no response for **14 days**, we may close the PR as stale (you are always welcome to reopen it when ready).
- Versioning follows [SemVer](https://semver.org/) and is managed automatically via Release Please—do not manually bump version numbers or edit `CHANGELOG.md` in your PR.

## Commits & Releases

- Follow [Conventional Commits](https://www.conventionalcommits.org/) for commit messages and PR titles (`feat:`, `fix:`, `perf:`, `deprecated:`, `removed:`, `security:`, `docs:`, `chore:`, etc.).
- Package version numbers (`package.json`, `package-lock.json`, `.release-please-manifest.json`) and `CHANGELOG.md` are managed automatically by Release Please—do not edit them manually.

## Conventions

- **Code Style:** Follow the project's strict TypeScript configuration and run `npm run typecheck` before committing.
- **Legal:** By submitting a contribution, you agree that your work will be licensed under the project's [MIT License](./LICENSE).

## Community

Have questions or want to discuss ideas with other contributors? Join us in **GitHub Discussions** in this repository.
