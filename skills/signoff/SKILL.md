---
name: signoff
description: >
  Integration and usage cheatsheet for the `meowbutlerdev/signoff` GitHub Action (v1.2+).
  Use when setting up `.github/workflows/signoff.yml`, configuring `profile.config.yml`,
  choosing SVG layouts (`telemetry`, `bento`, `passport`, `terminal`, `full`), or troubleshooting
  Signoff Action inputs, `GH_PAT` private stats, or `ai_classifier`.
  Do not use for modifying Signoff's own source code (`src/`, `tests/`, `dist/index.cjs`).
---

# Signoff GitHub Action Cheatsheet (v1.2+)

## Install & Prerequisites
- **Target Repository:** Your GitHub profile repository (`<username>/<username>`, Public).
- **Action:** `uses: meowbutlerdev/signoff@v1` (Node.js 24 GitHub Action; zero config required).
- **Optional Config:** `profile.config.yml` at repo root with IDE schema header:
  ```yaml
  # yaml-language-server: $schema=https://raw.githubusercontent.com/meowbutlerdev/signoff/main/profile.config.schema.json
  ```
- **Live Preview:** `https://signoff-playground.meowbutlerdev.workers.dev/`

## Quick Start (Golden Path)
Add `.github/workflows/signoff.yml` to `<username>/<username>`:

```yaml
name: Update Signoff Profile

on:
  schedule:
    - cron: "17 3 * * *"
  workflow_dispatch:

permissions:
  contents: write

jobs:
  signoff:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - uses: meowbutlerdev/signoff@v1
        with:
          auto_commit: "true"
```

Optional markers in `README.md` (auto-appended to bottom if omitted):

```markdown
<!-- SIGNOFF-PROFILE:START -->
<!-- SIGNOFF-PROFILE:END -->
```

## Core Inputs Reference (`with:`)

| Input | Default | Notes |
| :--- | :--- | :--- |
| `layout` | `telemetry` | `telemetry` \| `bento` \| `passport` \| `terminal` \| `full` |
| `include_audit_log` | `"false"` | Append `audit-log` below compact layouts (ignored for `full`) |
| `clickable_audit_log` | `"true"` | Per-row clickable SVG links (`"false"` for single static SVG) |
| `lookback_months` | `"12"` | Positive integer months or `"all"` for full account history |
| `pin_kpis` | *(none)* | Comma-separated up to 4: `pr_reviews,merged_prs,guardrailed_repos,shipped_releases,ci_checks,hardening_ratio,signed_commits` |
| `audit_log_strategy` | `chronological` | `chronological` or `balanced` (prevents 1 repo/source dominating) |
| `period_display` | *(layout default)* | Comma-separated `card,hero,ledger,signoff,readme` or `none` |
| `include_private_stats` | `"false"` | Requires `github_token: ${{ secrets.GH_PAT }}` + `has_pat: "true"`; private titles/tags are never exposed |
| `preserve_on_error` | `"true"` | Keeps existing SVGs untouched if GitHub GraphQL API fails |
| `auto_commit` | `"false"` | Set `"true"` with `permissions: contents: write` to commit & push |
| `dry_run` | `"false"` | Generates SVGs under `output_dir` without editing `README.md` or committing |

## Common Recipes
- **Include private repo numeric stats:** Pass `github_token: ${{ secrets.GH_PAT }}`, `has_pat: "true"`, and `include_private_stats: "true"`. Use a Fine-grained PAT (Read-only: Contents, Metadata, Pull requests, Commit statuses, Checks) for personal repos, or Classic PAT (`repo`, `read:org`) for multi-org private repos.
- **Opt-in AI commit classifier:** Pass all four inputs together: `ai_classifier: "true"`, `ai_base_url` (OpenAI-compatible endpoint such as `https://generativelanguage.googleapis.com/v1beta/openai`), `ai_model`, and `ai_api_key: ${{ secrets.AI_API_KEY }}`.
- **Custom badges & pinned ADRs:** Define `colors`, `custom_badges`, `hardening_keywords`, `exclude_keywords`, and `adr_logs` in `profile.config.yml`.

## Pitfalls & Anti-Patterns (Read Before Writing YAML)
- **Do NOT** schedule `cron: "0 0 * * *"` (`00:00 UTC`) — GitHub Actions frequently delays or drops top-of-hour runs; pick an off-peak minute/hour (e.g., `17 3 * * *`).
- **Do NOT** put `ai_api_key` or GitHub tokens in `profile.config.yml` — Signoff rejects `ai_api_key` in YAML; always pass secrets via workflow `with:` inputs.
- **Do NOT** omit `permissions: contents: write` when `auto_commit: "true"` — pushing updated SVGs and `README.md` will fail with 403.
- **Gotcha:** Workflow `with:` inputs must be strings (`"true"`, `"12"`). If `GITHUB_TOKEN` hits the 1,000 pts/hr GraphQL quota with `lookback_months: "all"`, switch to `GH_PAT` (5,000 pts/hr).

## Verify Integration
Run the workflow manually via **Actions → Update Signoff Profile → Run workflow** (optionally with `dry_run: "true"` first) and confirm SVGs appear under `assets/signoff/` and between the `SIGNOFF-PROFILE` markers in `README.md`.
