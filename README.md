<div align="center">

  <h1>Signoff</h1>

  <p>Zero-config GitHub Action that generates Dark/Light adaptive engineering verification &amp; audit SVGs for your GitHub profile.</p>

  <p>
    <a href="https://github.com/meowbutlerdev/signoff/releases"><img src="https://img.shields.io/github/v/release/meowbutlerdev/signoff?style=flat" alt="Release" /></a>
    <a href="https://github.com/meowbutlerdev/signoff/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/meowbutlerdev/signoff/ci.yml?style=flat" alt="Build Status" /></a>
    <a href="https://github.com/meowbutlerdev/signoff/blob/main/LICENSE"><img src="https://img.shields.io/github/license/meowbutlerdev/signoff?style=flat" alt="License" /></a>
  </p>

  <p>
    <a href="https://signoff-playground.meowbutlerdev.workers.dev/"><strong>Playground ↗</strong></a> ·
    <a href="https://github.com/meowbutlerdev/signoff#layouts--previews">Preview</a> ·
    <a href="https://github.com/meowbutlerdev/signoff#quick-start-beginner-guide">Quick Start</a> ·
    <a href="https://github.com/meowbutlerdev/signoff#customization-guide">Usage</a> ·
    <a href="https://github.com/meowbutlerdev/signoff#how-metrics-work">How Metrics Work</a> ·
    <a href="https://github.com/meowbutlerdev/signoff#faq">FAQ</a>
  </p>

  <p>
    <strong>English</strong> ·
    <a href="https://github.com/meowbutlerdev/signoff/blob/main/docs/i18n/README.ko.md">한국어</a> ·
    <a href="https://github.com/meowbutlerdev/signoff/blob/main/docs/i18n/README.ja.md">日本語</a> ·
    <a href="https://github.com/meowbutlerdev/signoff/blob/main/docs/i18n/README.zh-CN.md">简体中文</a>
  </p>

</div>

---

## Features

Most GitHub profile cards were built for an era when commit streaks, contribution graphs, and tech-stack badges told the story. In the era of AI coding agents and vibe coding, raw commit volume alone no longer shows real engineering ownership. **Signoff** pulls live telemetry from the GitHub GraphQL API and highlights what you actually reviewed, tested, verified in CI, and shipped across **5 selectable layouts** (4 compact 1-card presets + a 4-card full dashboard).

- **Zero-config setup:** Drop a minimal workflow into `<username>/<username>` — no fork, no external server, and no `profile.config.yml` required.
- **Unified verification signals:** Surfaces PR reviews, merged PRs, CI pass rate, shipped releases, repository guardrails (CI, automated tests, AI coding rules), hardening commit ratio, and local GPG/SSH signatures.
- **Privacy-safe by default:** Even with `include_private_stats: true` and a PAT, private repository PR, commit, and release titles/tags are never exposed in any SVG.
- **Dark & Light adaptive:** Renders matching dark and light SVGs via `<picture>` and respects `prefers-reduced-motion`.

---

## Layouts & Previews

All 5 layouts share the same data pipeline and customization options (`colors`, `lookback_months`, `include_private_stats`, `title`, `bio`, `status`, `period_display`).

| Layout | Size | Output Files | Best For |
| --- | --- | --- | --- |
| **`telemetry`** *(default)* | `800×246` | `telemetry-{dark,light}.svg` | Compact all-in-one dashboard with guardrail bar, top-4 metrics, and code hygiene bar |
| **`bento`** | `840×290` | `bento-{dark,light}.svg` | Modular bento grid with guardrail donut chart and verified signal tiles |
| **`passport`** | `760×264` | `passport-{dark,light}.svg` | Structured audit rows (`GUARDRAILS`, `GOVERNANCE`, `DELIVERY`, `HYGIENE`, `IDENTITY`) + circular seal |
| **`terminal`** | `720×dynamic` | `terminal-{dark,light}.svg` | Minimal CLI output style; automatically hides zero-count rows and adjusts height |
| **`full`** | `880px` × 4 | `{hero,ledger,audit-log,signoff}-{dark,light}.svg` | Full 4-card dashboard with selectable `modules` |

> **Preview note:** Each compact layout below shows both a **Hybrid** profile (signed commits present → `[✓ GPG/SSH]` badge shown) and a **Solo** profile (no signed commits → `[✓ GPG/SSH]` badge omitted automatically).

### 1. `telemetry` (Default · 800×246)

<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/telemetry-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/telemetry-light.svg" />
  <img alt="Telemetry Layout (Hybrid)" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/telemetry-dark.svg" width="800" />
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/telemetry-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/telemetry-light.svg" />
  <img alt="Telemetry Layout (Solo, unsigned)" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/telemetry-dark.svg" width="800" />
</picture>

</div>

<details>
<summary>Optional <code>include_audit_log: true</code> preview (Telemetry · 800px)</summary>
<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/telemetry-audit-log-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/telemetry-audit-log-light.svg" />
  <img alt="Telemetry Audit Log" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/telemetry-audit-log-dark.svg" width="800" />
</picture>

</div>

> The image above is a static preview. When enabled in your profile (`clickable_audit_log: true`, default), each row is split into a clickable SVG link that opens the corresponding GitHub PR, commit, release tag, or custom `adr_logs[].url`.

</details>

### 2. `bento` (Modular Grid · 840×290)

<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/bento-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/bento-light.svg" />
  <img alt="Bento Layout (Hybrid)" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/bento-dark.svg" width="840" />
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/bento-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/bento-light.svg" />
  <img alt="Bento Layout (Solo, unsigned)" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/bento-dark.svg" width="840" />
</picture>

</div>

<details>
<summary>Optional <code>include_audit_log: true</code> preview (Bento · 840px)</summary>
<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/bento-audit-log-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/bento-audit-log-light.svg" />
  <img alt="Bento Audit Log" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/bento-audit-log-dark.svg" width="840" />
</picture>

</div>

> Static preview only. With `clickable_audit_log: true` (default), every row links directly to its GitHub PR, commit, release, or `adr_logs[].url`.

</details>

### 3. `passport` (Audit Passport · 760×264)

<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/passport-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/passport-light.svg" />
  <img alt="Passport Layout (Hybrid)" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/passport-dark.svg" width="760" />
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/passport-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/passport-light.svg" />
  <img alt="Passport Layout (Solo, unsigned)" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/passport-dark.svg" width="760" />
</picture>

</div>

<details>
<summary>Optional <code>include_audit_log: true</code> preview (Passport · 760px)</summary>
<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/passport-audit-log-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/passport-audit-log-light.svg" />
  <img alt="Passport Audit Log" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/passport-audit-log-dark.svg" width="760" />
</picture>

</div>

> Static preview only. With `clickable_audit_log: true` (default), every row links directly to its GitHub PR, commit, release, or `adr_logs[].url`.

</details>

### 4. `terminal` (CLI Output · 720×Dynamic)

<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/terminal-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/terminal-light.svg" />
  <img alt="Terminal Layout (Hybrid)" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/terminal-dark.svg" width="720" />
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/terminal-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/terminal-light.svg" />
  <img alt="Terminal Layout (Solo, unsigned)" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/terminal-dark.svg" width="720" />
</picture>

</div>

<details>
<summary>Optional <code>include_audit_log: true</code> preview (Terminal · 720px)</summary>
<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/terminal-audit-log-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/terminal-audit-log-light.svg" />
  <img alt="Terminal Audit Log" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/terminal-audit-log-dark.svg" width="720" />
</picture>

</div>

> Static preview only. With `clickable_audit_log: true` (default), every row links directly to its GitHub PR, commit, release, or `adr_logs[].url`.

</details>

### 5. `full` (4-Card Dashboard · 880px)

<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/hero-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/hero-light.svg" />
  <img alt="Full Layout — Hero" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/hero-dark.svg" width="880" />
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/ledger-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/ledger-light.svg" />
  <img alt="Full Layout — Ledger" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/ledger-dark.svg" width="880" />
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/audit-log-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/audit-log-light.svg" />
  <img alt="Full Layout — Audit Log" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/audit-log-dark.svg" width="880" />
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/signoff-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/signoff-light.svg" />
  <img alt="Full Layout — Sign-off" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/signoff-dark.svg" width="880" />
</picture>

</div>

> In your live profile, `audit-log` defaults to `clickable_audit_log: true`, so clicking any row opens the corresponding GitHub PR, commit, release tag, or `adr_logs[].url` directly.

---

## Quick Start (Beginner Guide)

Follow these 5 steps (plus an optional Step 6 for private/organization stats) to add Signoff to your GitHub profile in about 2 minutes.

### Step 1. Create your GitHub profile repository
If you don't have one yet, click **New repository** on GitHub and set:
- **Repository name:** Your exact GitHub username (e.g. `octocat/octocat`)
- **Visibility:** **Public**
- **Initialize:** Check **Add a README file**

### Step 2 (Optional). Add markers to `README.md`
Open `README.md` in your profile repository and paste these two HTML comments where you want the card(s) to appear (if omitted, Signoff appends them to the bottom of `README.md` automatically):

```markdown
<!-- SIGNOFF-PROFILE:START -->
<!-- SIGNOFF-PROFILE:END -->
```

### Step 3. Create the GitHub Actions workflow
In your profile repository, create `.github/workflows/signoff.yml` (via **Add file → Create new file**) and paste:

```yaml
name: Update Signoff Profile

on:
  schedule:
    # Pick any off-peak UTC time (avoid 00:00 UTC, which GitHub Actions may delay or drop)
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

### Step 4. Verify Actions write permission
Go to your profile repository's **Settings → Actions → General → Workflow permissions**, confirm **Read and write permissions** is enabled (the workflow also declares `permissions: contents: write`), and click **Save** if changed.

### Step 5. Run the workflow once
Open the **Actions** tab → select **Update Signoff Profile** → click **Run workflow**.  
Within a minute, Signoff generates SVGs under `assets/signoff/` and updates your `README.md` automatically. After that, it refreshes daily on your configured schedule (choose any off-peak minute/hour instead of `00:00 UTC` to avoid GitHub Actions queue drops).

### Step 6 (Optional). Include private or organization stats with `GH_PAT`
By default, `GITHUB_TOKEN` reads your public activity with zero secret setup. Add a Personal Access Token only if you want **private/org numeric stats** (`include_private_stats: "true"`) or **5× higher free API quota** (1,000 → 5,000 points/hr, helpful for `lookback_months: "all"` on very active accounts).

Choose the token type that matches your scope:

- **Personal private repositories only (Recommended — least privilege):**  
  Go to GitHub **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**. Set **Resource owner** to your account, select **All repositories**, and grant **Read-only** access to **Contents**, **Metadata**, **Pull requests**, **Commit statuses**, and **Checks**.
- **Including private repositories across multiple Organizations:**  
  Because a Fine-grained PAT is scoped to a single resource owner, use a **Classic PAT** (**Tokens (classic) → Generate new token (classic)**) with **`repo`** and **`read:org`** checked if you need to aggregate private repositories across multiple organizations in one run.

Then save the token in your profile repository under **Settings → Secrets and variables → Actions → New repository secret** as `GH_PAT`, and update `.github/workflows/signoff.yml`:

```yaml
      - uses: meowbutlerdev/signoff@v1
        with:
          github_token: ${{ secrets.GH_PAT }}
          has_pat: "true"
          include_private_stats: "true"
          auto_commit: "true"
```

> Private repository PR, commit, and release titles/tags are **strictly excluded** from all SVGs regardless of token type.

---

## Customization Guide

Customize Signoff directly in your workflow's `with:` inputs or by adding an optional `profile.config.yml` at the root of your profile repository (see [`profile.config.example.yml`](https://github.com/meowbutlerdev/signoff/blob/main/profile.config.example.yml) and [`docs/workflows/signoff.example.yml`](https://github.com/meowbutlerdev/signoff/blob/main/docs/workflows/signoff.example.yml)). Try the **[Live Preview](https://signoff-playground.meowbutlerdev.workers.dev/)** online (or run `npm run dev` locally with your own GitHub token) to preview Dark/Light layouts and copy ready-made workflow & config snippets.

### Switch layout & append `audit-log`
```yaml
- uses: meowbutlerdev/signoff@v1
  with:
    layout: "bento"             # telemetry (default) | bento | passport | terminal | full
    include_audit_log: "true"   # append audit-log below compact layouts
    clickable_audit_log: "true" # default; set "false" for a single static audit-log.svg
    auto_commit: "true"
```

### Choose where the audited period appears (`period_display`)
Allowed targets: `card`, `hero`, `ledger`, `signoff`, `readme` (defaults to `["card"]` for compact layouts and `["ledger", "readme"]` for `full`).

```yaml
# Workflow input:
period_display: "card,readme"  # or "none" to hide everywhere

# Or in profile.config.yml:
period_display: [card, readme] # [] hides everywhere
```

### Select specific cards in `full` layout (`modules`)
```yaml
layout: "full"
modules: [hero, ledger, audit-log] # pick any subset of hero, ledger, audit-log, signoff
```

### Customize accent colors (`colors`)
Override any of the 4 semantic accent colors (applied to both dark and light themes):
```yaml
colors:
  emerald: "#3FB950" # verified seal, checkmarks, APPROVED / CI PASSED / SIGNED
  cyan: "#58A6FF"    # @handle, MERGED, ADR, Releases
  amber: "#D29922"   # REFACTOR, HARDEN
  crimson: "#F85149" # FIX, SECURITY
```

### Pin specific KPIs (`pin_kpis`)
Pin up to 4 KPIs in exact priority order across `telemetry`, `bento`, and `full` (`ledger`) layouts:
```yaml
# Available keys: pr_reviews, merged_prs, guardrailed_repos, shipped_releases, ci_checks, hardening_ratio, signed_commits
pin_kpis: [hardening_ratio, signed_commits]
```

### Filter & balance audit log sources (`audit_log_strategy`, `audit_log_sources`, `status_labels`)
```yaml
audit_log_limit: 5 # 1–10
audit_log_strategy: "balanced" # chronological (default) | balanced (prevents 1 repo/source from crowding out releases & reviews)
audit_log_sources: [adr, review, pr, release, commit]
show_verification_statuses: [APPROVED, MERGED, CI PASSED, SIGNED] # also supports RELEASED
status_labels:
  CI PASSED: "CI OK"
  SIGNED: "GPG SIGNED"
```

### Add custom badges & team keywords (`custom_badges`, `hardening_keywords`)
Custom badges (`2–9` uppercase chars) are evaluated before built-in commit classification:
```yaml
custom_badges:
  - name: "PERF"
    color: "cyan" # emerald | cyan | amber | crimson
    keywords: ["perf:", "⚡", "latency", "benchmark"]
  - name: "INFRA"
    color: "amber"
    keywords: ["infra:", "docker", "k8s", "terraform"]

hardening_keywords: ["[incident]", "[qa]"]
exclude_keywords: ["[WIP]"]
```

### Pin manual ADR entries (`adr_logs`)
Manual ADR entries always appear at the top of `audit-log`. Set `url` to an `http(s)` link to make the row clickable when `clickable_audit_log: true`:
```yaml
adr_logs:
  - hash: "a4f9c12"
    badge: "ADR" # built-in or any custom_badges name
    title: "ADR-014: Isolate WAL compaction onto dedicated worker pool"
    date: "2026-12"
    repo: "architecture"
    # url: optional http(s) link opened when clicking this row
```

> **IDE autocomplete & hover tooltips:** Put `# yaml-language-server: $schema=https://raw.githubusercontent.com/meowbutlerdev/signoff/main/profile.config.schema.json` on line 1 of `profile.config.yml` for live schema validation in VS Code, Cursor, and JetBrains IDEs.

---

## Action Inputs

| Input | Default | Description |
| --- | --- | --- |
| `github_token` | `${{ github.token }}` | Token for GitHub GraphQL API requests |
| `username` | `profile.config.yml` or `${{ github.repository_owner }}` | Target GitHub username |
| `config_path` | `profile.config.yml` | Optional path to config file |
| `output_dir` | `assets/signoff` | Output directory for generated SVGs |
| `readme_path` | `README.md` | Path to README containing markers |
| `layout` | `telemetry` | Layout preset: `telemetry`, `bento`, `passport`, `terminal`, or `full` |
| `include_audit_log` | `"false"` | Append `audit-log` below compact 1-card layouts (ignored for `full`) |
| `clickable_audit_log` | `"true"` | Split `audit-log` into clickable per-row links (`"false"` renders a single static SVG) |
| `period_display` | *(layout default)* | Comma-separated targets (`card,hero,ledger,signoff,readme`) or `none` |
| `modules` | `hero,ledger,audit-log,signoff` | Comma-separated modules to render (`full` layout only) |
| `pin_kpis` | *(none)* | Comma-separated list of up to 4 KPI keys to pin first (`pr_reviews,merged_prs,guardrailed_repos,shipped_releases,ci_checks,hardening_ratio,signed_commits`) |
| `audit_log_limit` | `5` | Number of rows shown in `audit-log` (`1–10`) |
| `audit_log_strategy` | `chronological` | Audit log selection strategy: `chronological` (newest first) or `balanced` (source & repo diversity before chronological fill) |
| `lookback_months` | `12` | Aggregation window in months (`1+`) or `"all"` for full account history |
| `has_pat` | `"false"` | Set `"true"` when passing a PAT (`ghp_`, `github_pat_`, `gho_` auto-detected) |
| `include_private_stats` | `"false"` | Include private repos in numeric stats (private titles/tags are NEVER exposed) |
| `preserve_on_error` | `"true"` | Keep existing SVGs intact if GitHub API is temporarily unavailable |
| `auto_commit` | `"false"` | Automatically commit and push updated SVGs and `README.md` |
| `commit_message` | `chore(signoff): update verified engineering profile` | Commit message when `auto_commit` is `"true"` |
| `ai_classifier` | `"false"` | Opt-in OpenAI-compatible AI fallback classifier for ambiguous public commits (requires `ai_base_url`, `ai_api_key`, `ai_model`) |
| `ai_base_url` | *(none)* | OpenAI-compatible Chat Completions API base URL when `ai_classifier` is `"true"` (e.g. Gemini AI Studio, Groq, OpenRouter, OpenAI) |
| `ai_api_key` | *(none)* | Provider API key when `ai_classifier` is `"true"` (pass via `${{ secrets.AI_API_KEY }}`; never store in `profile.config.yml`) |
| `ai_model` | *(none)* | Model ID for the configured provider when `ai_classifier` is `"true"` (e.g. `gemini-2.5-flash`, `openai/gpt-oss-20b`, `openrouter/free`, `gpt-4o-mini`) |
| `dry_run` | `"false"` | Generate SVGs without modifying `README.md` or committing |

<details>
<summary>Optional: Configuring the OpenAI-compatible AI classifier (<code>ai_classifier: "true"</code>)</summary>

No default provider is hardcoded. Save your provider's API key as a repository secret (e.g. `AI_API_KEY`) and specify `ai_base_url`, `ai_model`, and `ai_api_key` together:

```yaml
      - uses: meowbutlerdev/signoff@v1
        with:
          auto_commit: "true"
          ai_classifier: "true"
          ai_base_url: "https://generativelanguage.googleapis.com/v1beta/openai"
          ai_model: "gemini-2.5-flash"
          ai_api_key: ${{ secrets.AI_API_KEY }}
```

| Provider | `ai_base_url` | Example `ai_model` |
| --- | --- | --- |
| **Google Gemini (AI Studio)** | `https://generativelanguage.googleapis.com/v1beta/openai` | `gemini-2.5-flash` |
| **Groq** | `https://api.groq.com/openai/v1` | `openai/gpt-oss-20b` |
| **OpenRouter** | `https://openrouter.ai/api/v1` | `openrouter/free` |
| **OpenAI** | `https://api.openai.com/v1` | `gpt-4o-mini` |

> If any of `ai_base_url`, `ai_api_key`, or `ai_model` is omitted (or if the provider returns an error), Signoff logs a warning and falls back gracefully to the built-in rule-based classifier.

</details>

---

## How Metrics Work

### Circular Verification Seal (`hero` & `passport`)
Instead of arbitrary letter grades, the circular seal shows your live verification state directly from GitHub GraphQL telemetry:

<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/stamps-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/stamps-light.svg" />
  <img alt="Circular Verification Seal States (VERIFIED, PENDING, OFFLINE)" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/stamps-dark.svg" width="760" />
</picture>
</div>

- **`VERIFIED`** *(Emerald)* — Live GraphQL audit succeeded and at least 1 verification signal was confirmed in the window.
- **`PENDING`** *(Amber)* — Live GraphQL audit succeeded, but 0 verification signals were recorded in the window.
- **`OFFLINE`** *(Muted)* — Rendered from the offline fallback dataset (no token or transient API outage).

### Dynamic Top-4 KPIs & Signal Rules
From 7 candidate metrics (each with a fixed identity color), Signoff automatically promotes up to 4 non-zero KPIs in priority order:

1. **`PR REVIEWS`** *(Emerald)* — Completed PR reviews in the window (shows `% changes/comments` when substantive reviews are present).
2. **`MERGED PRs`** *(Cyan)* — Merged PRs authored by you (with team/OSS vs. personal breakdown).
3. **`GUARDRAILED REPOS`** *(Amber)* — Percentage of active non-fork repositories containing at least one of:
   - **CI configs:** `.github/workflows`, `.circleci`, `.travis.yml`, `Jenkinsfile`, `.gitlab-ci.yml`, `azure-pipelines.yml`, `bitbucket-pipelines.yml`, `.buildkite`, `.drone.yml`, `.cirrus.yml`, `.woodpecker*`, `ci_scripts`
   - **Tests:** `tests`, `test`, `__tests__`, `Tests`, `*Tests`, `*UITests`, `*.Tests`, `*_tests`, `spec` (with Ruby/RSpec), nested `src/{test,tests,__tests__,androidTest}` or `src/*_test.go` / `src/*.test.*`, or root runner configs (`vitest.config.*`, `jest.config.*`, `playwright.config.*`, `cypress.config.*`, `pytest.ini`, `phpunit.xml`, `.rspec`, etc.)
   - **AI guardrail docs:** `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.cursorrules`, `.cursor`, `.claude`, `.windsurfrules`, `.clinerules`, `.github/copilot-instructions.md`, `.github/instructions`
4. **`SHIPPED RELEASES`** *(Indigo)* — Published non-draft releases (in external/org repos, only releases authored by you; in your own repos, releases by you or repo automation).
5. **`CI CHECKS PASSED`** *(Teal)* — Commits with `SUCCESS` CI status rollup and pass rate, scoped to integration branches (default branch + `dev`/`develop` when present) so feature-branch debugging doesn't unfairly penalize pass rate.
6. **`HARDENING RATIO`** *(Crimson)* — Percentage of inspected commits classified as `fix`, `security`, `refactor`, or `test`/`harden` via the multilingual 3-stage classifier (English, Korean, Japanese, Chinese + Conventional Commits + Gitmoji + optional OpenAI-compatible AI fallback).
7. **`SIGNED COMMITS`** *(Violet)* — Commits with a valid local GPG/SSH signature (`signature.isValid && !wasSignedByGitHub`). Compact layouts display this cleanly as `[✓ GPG/SSH]` when at least 1 local signed commit exists, and omit the badge when 0.

### Branch & Repository Discovery
- Active non-fork repositories are discovered from both `commitContributionsByRepository` and `repositories(orderBy: PUSHED_AT DESC)`.
- Commits are inspected across **active branches** (`refs/heads/*`, including `dev`/`develop` and up to 20 non-default branches per repo), filtered strictly by your GitHub author ID and deduplicated by commit SHA (`oid`).
- Guardrail file detection merges the repository's default branch tree with `dev`/`develop` whenever `dev`/`develop` is more active and newer than the default branch, so setups hosted on integration branches are recognized accurately.

### `audit-log` Verification Tags
Right-side status tags appear only when backed by a verified GitHub signal (customizable via `show_verification_statuses` and `status_labels`):
- **`APPROVED`** — Public PR where you submitted an `APPROVED` review
- **`MERGED`** — Public PR you authored that was merged
- **`CI PASSED`** — Commit whose `statusCheckRollup` succeeded (`SUCCESS`)
- **`SIGNED`** — Commit with a valid local GPG/SSH signature (shown when `CI PASSED` is not already present), or a release backed by a verified signed tag (annotated or lightweight)
- **`RELEASED`** *(opt-in, hidden by default)* — Published release (omitted by default to avoid duplicating the left `RELEASE` badge; can be enabled in `show_verification_statuses`)

---

## FAQ

- **Can private repository titles or release tags leak into my public profile?**  
  No. Even with `GH_PAT` and `include_private_stats: "true"`, `repository.isPrivate` filtering strictly excludes private repository PR, commit, and release titles/tags from every SVG.
- **Does `lookback_months: "all"` cost money or fail on rate limits?**  
  No. Signoff is free to run. GitHub provides a free hourly GraphQL quota (`1,000 pts/hr` with `GITHUB_TOKEN`, `5,000 pts/hr` with `GH_PAT`). If the remaining quota drops near the safety floor, Signoff stops pagination gracefully with an Actions warning instead of failing.
- **Why are some `audit-log` rows blank on the right side?**  
  Right-side tags (`APPROVED`, `MERGED`, `CI PASSED`, `SIGNED`) only appear when a verified signal exists. Direct unsigned commits without CI leave the right column blank so commit titles get more room.
- **What happens if the GitHub API has a temporary outage?**  
  With `preserve_on_error: "true"` (default), existing SVGs in `assets/signoff/` are kept untouched rather than overwritten with fallback data.
- **Why was my scheduled workflow occasionally delayed or skipped?**  
  GitHub Actions experiences heavy load at the top of the hour—especially `00:00 UTC`—which can cause scheduled runs to be delayed or dropped. Pick any off-peak minute and hour (e.g. `17 3 * * *`), and note that GitHub automatically disables scheduled workflows in public repositories with no commits for 60 consecutive days (re-enable from the **Actions** tab if needed). If a `schedule` still stops firing after updating `cron`, toggle **Actions → `...` → Disable workflow → Enable workflow** to force re-registration. For strict on-time runs without drops, you can trigger `workflow_dispatch` manually (**Run workflow**) or via an external scheduler (e.g. Cloudflare Workers Cron Triggers or cron-job.org) calling the GitHub `workflow_dispatch` API with a minimal fine-grained PAT (`Actions: Read and write` on your profile repo only).

---

## Local Development

```bash
npm install
export GITHUB_TOKEN="$(gh auth token)"
npm run dev          # Live Dark/Light preview at http://localhost:4173
npm test             # Run Vitest unit & SVG snapshot tests
npm run typecheck    # Run strict TypeScript type check
npm run examples     # Regenerate docs/examples SVGs
npm run verify:svgs  # Validate SVG XML, viewBox, and reduced-motion rules
npm run build            # Bundle dist/index.cjs for GitHub Actions
npm run build:playground # Build static playground configurator (playground/dist)
```

## License

Licensed under the [MIT License](https://github.com/meowbutlerdev/signoff/blob/main/LICENSE).

See [CONTRIBUTING.md](https://github.com/meowbutlerdev/signoff/blob/main/CONTRIBUTING.md), [CODE_OF_CONDUCT.md](https://github.com/meowbutlerdev/signoff/blob/main/CODE_OF_CONDUCT.md), and [SECURITY.md](https://github.com/meowbutlerdev/signoff/blob/main/SECURITY.md) for contribution guidelines, community standards, and security policies.
