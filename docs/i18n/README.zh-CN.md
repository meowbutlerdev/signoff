<div align="center">

  <h1>Signoff</h1>

  <p>一款 Zero-Config 的 GitHub Action，为 GitHub 主页自动生成自适应深色／浅色模式的工程验证与审计 SVG 卡片。</p>

  <p>
    <a href="https://github.com/meowbutlerdev/signoff/releases"><img src="https://img.shields.io/github/v/release/meowbutlerdev/signoff?style=flat" alt="Release" /></a>
    <a href="https://github.com/meowbutlerdev/signoff/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/meowbutlerdev/signoff/ci.yml?style=flat" alt="Build Status" /></a>
    <a href="https://github.com/meowbutlerdev/signoff/blob/main/LICENSE"><img src="https://img.shields.io/github/license/meowbutlerdev/signoff?style=flat" alt="License" /></a>
  </p>

  <p>
    <a href="https://signoff-playground.meowbutlerdev.workers.dev/"><strong>Playground ↗</strong></a> ·
    <a href="https://github.com/meowbutlerdev/signoff/blob/main/docs/i18n/README.zh-CN.md#布局与预览">布局预览</a> ·
    <a href="https://github.com/meowbutlerdev/signoff/blob/main/docs/i18n/README.zh-CN.md#快速上手新手指南">快速上手</a> ·
    <a href="https://github.com/meowbutlerdev/signoff/blob/main/docs/i18n/README.zh-CN.md#自定义指南">自定义指南</a> ·
    <a href="https://github.com/meowbutlerdev/signoff/blob/main/docs/i18n/README.zh-CN.md#指标统计规则">指标统计规则</a> ·
    <a href="https://github.com/meowbutlerdev/signoff/blob/main/docs/i18n/README.zh-CN.md#常见问题faq">常见问题</a>
  </p>

  <p>
    <a href="https://github.com/meowbutlerdev/signoff/blob/main/README.md">English</a> ·
    <a href="https://github.com/meowbutlerdev/signoff/blob/main/docs/i18n/README.ko.md">한국어</a> ·
    <a href="https://github.com/meowbutlerdev/signoff/blob/main/docs/i18n/README.ja.md">日本語</a> ·
    <strong>简体中文</strong>
  </p>

</div>

---

## 核心特性

过去的 GitHub 主页卡片大多围绕贡献绿格和技术栈徽章设计。但在 AI 编程 Agent 与 Vibe Coding 普及的今天，仅靠提交数量或技术栈罗列，已经很难体现真实的工程能力。**Signoff** 通过 GitHub GraphQL API 读取真实开发活动，把你亲自评审、测试、通过 CI 验证并发布上线（sign-off）的工作整理成简洁的 SVG 卡片，并提供 **5 种可选布局**（4 种紧凑单卡预设 + 1 套四卡完整仪表盘）。

- **Zero-Config 接入：** 只需在 `<username>/<username>` 仓库添加极简工作流即可运行，无需 Fork、无需外部服务器，也无需额外配置文件。
- **聚焦真实工程信号：** 聚合 PR 评审、已合并 PR、CI 通过率、已发布版本、仓库质量规范（CI、自动化测试、AI 编程规范）、代码加固（Hardening）提交占比以及本地 GPG/SSH 签名状态。
- **默认隐私保护：** 即使配置 `GH_PAT` 并开启 `include_private_stats: true` 统计私有仓库数值，私有仓库的 PR、提交与发布标题及标签也绝不会出现在任何 SVG 中。
- **深色／浅色自适应：** 每张卡片均通过 `<picture>` 同时输出深色与浅色 SVG，并支持 `prefers-reduced-motion` 无障碍设置。

---

## 布局与预览

5 种布局共享同一套数据采集管线及通用配置项（`colors`、`lookback_months`、`include_private_stats`、`title`、`bio`、`status`、`period_display`）。

| 布局 | 尺寸 | 输出文件 | 适用场景 |
| --- | --- | --- | --- |
| **`telemetry`** *(默认)* | `800×246` | `telemetry-{dark,light}.svg` | 单卡紧凑仪表盘，包含质量规范覆盖条、核心 4 项指标与代码健康度（Code Hygiene）条 |
| **`bento`** | `840×290` | `bento-{dark,light}.svg` | 模块化网格，包含环形图与已验证信号卡片 |
| **`passport`** | `760×264` | `passport-{dark,light}.svg` | 结构化条目（`GUARDRAILS`, `GOVERNANCE`, `DELIVERY`, `HYGIENE`, `IDENTITY`）+ 圆形验证印章 |
| **`terminal`** | `720×动态` | `terminal-{dark,light}.svg` | 极简 CLI 输出风格，自动隐藏为 0 的条目并按内容动态调整高度 |
| **`full`** | `880px` × 4 | `{hero,ledger,audit-log,signoff}-{dark,light}.svg` | 四卡完整仪表盘，支持通过 `modules` 按需组合 |

> **预览说明：** 下方 4 种紧凑布局均同时展示了 **Hybrid** 主页（存在本地签名提交 → 显示 `[✓ GPG/SSH]` 徽章）与 **Solo** 主页（无签名提交 → 自动隐藏 `[✓ GPG/SSH]` 徽章）。

### 1. `telemetry`（默认 · 800×246）

<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/telemetry-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/telemetry-light.svg" />
  <img alt="Telemetry 布局 (Hybrid)" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/telemetry-dark.svg" width="800" />
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/telemetry-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/telemetry-light.svg" />
  <img alt="Telemetry 布局 (Solo · 未签名)" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/telemetry-dark.svg" width="800" />
</picture>

</div>

<details>
<summary>可选 <code>include_audit_log: true</code> 预览（Telemetry · 800px）</summary>
<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/telemetry-audit-log-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/telemetry-audit-log-light.svg" />
  <img alt="Telemetry Audit Log" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/telemetry-audit-log-dark.svg" width="800" />
</picture>

</div>

> 上图为 README 静态预览。在个人主页实际启用时，默认（`clickable_audit_log: true`）会将每一行拆分为独立可点击的 SVG 链接，点击即可直接跳转到对应的 GitHub PR、提交、发布标签或自定义 `adr_logs[].url`。

</details>

### 2. `bento`（模块化网格 · 840×290）

<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/bento-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/bento-light.svg" />
  <img alt="Bento 布局 (Hybrid)" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/bento-dark.svg" width="840" />
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/bento-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/bento-light.svg" />
  <img alt="Bento 布局 (Solo · 未签名)" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/bento-dark.svg" width="840" />
</picture>

</div>

<details>
<summary>可选 <code>include_audit_log: true</code> 预览（Bento · 840px）</summary>
<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/bento-audit-log-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/bento-audit-log-light.svg" />
  <img alt="Bento Audit Log" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/bento-audit-log-dark.svg" width="840" />
</picture>

</div>

> 仅作静态预览。实际使用时默认开启 `clickable_audit_log: true`，点击任意行均可直接跳转到对应的 GitHub PR、提交、发布或 `adr_logs[].url`。

</details>

### 3. `passport`（护照风格 · 760×264）

<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/passport-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/passport-light.svg" />
  <img alt="Passport 布局 (Hybrid)" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/passport-dark.svg" width="760" />
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/passport-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/passport-light.svg" />
  <img alt="Passport 布局 (Solo · 未签名)" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/passport-dark.svg" width="760" />
</picture>

</div>

<details>
<summary>可选 <code>include_audit_log: true</code> 预览（Passport · 760px）</summary>
<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/passport-audit-log-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/passport-audit-log-light.svg" />
  <img alt="Passport Audit Log" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/passport-audit-log-dark.svg" width="760" />
</picture>

</div>

> 仅作静态预览。实际使用时默认开启 `clickable_audit_log: true`，点击任意行均可直接跳转到对应的 GitHub PR、提交、发布或 `adr_logs[].url`。

</details>

### 4. `terminal`（终端输出 · 720×动态）

<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/terminal-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/terminal-light.svg" />
  <img alt="Terminal 布局 (Hybrid)" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/terminal-dark.svg" width="720" />
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/terminal-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/terminal-light.svg" />
  <img alt="Terminal 布局 (Solo · 未签名)" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/terminal-dark.svg" width="720" />
</picture>

</div>

<details>
<summary>可选 <code>include_audit_log: true</code> 预览（Terminal · 720px）</summary>
<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/terminal-audit-log-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/terminal-audit-log-light.svg" />
  <img alt="Terminal Audit Log" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/terminal-audit-log-dark.svg" width="720" />
</picture>

</div>

> 仅作静态预览。实际使用时默认开启 `clickable_audit_log: true`，点击任意行均可直接跳转到对应的 GitHub PR、提交、发布或 `adr_logs[].url`。

</details>

### 5. `full`（四卡完整仪表盘 · 880px）

<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/hero-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/hero-light.svg" />
  <img alt="Full 布局 — Hero" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/hero-dark.svg" width="880" />
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/ledger-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/ledger-light.svg" />
  <img alt="Full 布局 — Ledger" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/ledger-dark.svg" width="880" />
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/audit-log-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/audit-log-light.svg" />
  <img alt="Full 布局 — Audit Log" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/audit-log-dark.svg" width="880" />
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/signoff-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/signoff-light.svg" />
  <img alt="Full 布局 — Sign-off" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/signoff-dark.svg" width="880" />
</picture>

</div>

> 在个人主页实际生效时，`audit-log` 默认开启 `clickable_audit_log: true`，点击任意行即可直接打开对应的 GitHub PR、提交、发布标签或 `adr_logs[].url`。

---

## 快速上手（新手指南）

按以下 5 个基础步骤操作（如需统计私有／组织仓库数值，可继续可选的第 6 步），约 2 分钟即可把 Signoff 添加到你的 GitHub 个人主页。

### 第 1 步：创建 GitHub 主页仓库
如果还没有主页仓库，在 GitHub 点击 **New repository** 并按以下设置创建：
- **Repository name：** 与你的 GitHub 用户名完全一致（例如 `octocat/octocat`）
- **Visibility：** **Public**
- **Initialize：** 勾选 **Add a README file**

### 第 2 步（可选）：在 `README.md` 中插入标记
打开主页仓库中的 `README.md`，如需指定卡片位置可粘贴这两行 HTML 注释（若省略，Signoff 会自动追加到 `README.md` 底部）：

```markdown
<!-- SIGNOFF-PROFILE:START -->
<!-- SIGNOFF-PROFILE:END -->
```

### 第 3 步：创建 GitHub Actions 工作流
在主页仓库点击 **Add file → Create new file**，新建 `.github/workflows/signoff.yml` 并粘贴以下内容：

```yaml
name: Update Signoff Profile

on:
  schedule:
    # 建议避开 00:00 UTC 整点高峰（GitHub Actions 可能会延迟或丢弃整点定时任务）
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

### 第 4 步：确认 Actions 写入权限
进入主页仓库的 **Settings → Actions → General → Workflow permissions**，确认已勾选 **Read and write permissions**（工作流中也已声明 `permissions: contents: write`），如有修改请点击 **Save**。

### 第 5 步：首次手动运行
打开仓库顶部 **Actions** 标签页 → 选择 **Update Signoff Profile** → 点击 **Run workflow**。  
约 1 分钟后，Signoff 会在 `assets/signoff/` 下生成 SVG 并自动更新 `README.md`。此后每天按你配置的定时规则（如 `03:17 UTC`，北京时间 11:17）自动刷新，建议避开 `00:00 UTC` 整点并自定义任意非高峰时间。

### 第 6 步（可选）：配置 `GH_PAT` 统计私有与组织仓库数据
默认 `GITHUB_TOKEN` 无需配置 Secret 即可统计全部公开活动。仅当需要**纳入私有／组织仓库的数值统计**（`include_private_stats: "true"`），或希望获得 **5 倍免费 API 配额**（1,000 → 5,000 点/小时，适合高活跃账号使用 `lookback_months: "all"`）时，按以下方式配置：

根据统计范围选择对应令牌类型：

- **仅包含个人私有仓库（推荐 · 最小权限）：**  
  进入 GitHub **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**。将 **Resource owner** 设为本人账号，选择 **All repositories**，并在 Repository permissions 中为 **Contents**、**Metadata**、**Pull requests**、**Commit statuses**、**Checks** 授予 **Read-only** 权限。
- **同时包含多个组织（Organization）的私有仓库：**  
  由于 Fine-grained PAT 每次仅能绑定单一所有者、无法跨多个组织查询，如需汇总多个组织的私有仓库，请使用 **Tokens (classic) → Generate new token (classic)** 并勾选 **`repo`** 与 **`read:org`**。

随后在主页仓库进入 **Settings → Secrets and variables → Actions → New repository secret**，将 Name 设为 `GH_PAT` 保存令牌，并更新 `.github/workflows/signoff.yml`：

```yaml
      - uses: meowbutlerdev/signoff@v1
        with:
          github_token: ${{ secrets.GH_PAT }}
          has_pat: "true"
          include_private_stats: "true"
          auto_commit: "true"
```

> 无论使用哪种令牌，私有仓库的 PR、提交与发布标题及标签都会被**严格排除**在所有 SVG 之外。

---

## 自定义指南

你可以直接在工作流的 `with:` 参数中调整常用选项，或在主页仓库根目录创建可选的 `profile.config.yml` 进行精细定制（完整示例见 [`profile.config.example.yml`](https://github.com/meowbutlerdev/signoff/blob/main/profile.config.example.yml) 与 [`docs/workflows/signoff.example.yml`](https://github.com/meowbutlerdev/signoff/blob/main/docs/workflows/signoff.example.yml)）。也可以直接打开 **[在线预览](https://signoff-playground.meowbutlerdev.workers.dev/)** 查看深色／浅色效果并复制生成的工作流与配置片段，或在本地运行 `npm run dev` 使用自己的 GitHub 数据实时预览。

### 切换布局并附加 `audit-log`
```yaml
- uses: meowbutlerdev/signoff@v1
  with:
    layout: "bento"             # telemetry (默认) | bento | passport | terminal | full
    include_audit_log: "true"   # 在紧凑布局下方附加 audit-log
    clickable_audit_log: "true" # 默认；设为 "false" 生成单张静态 audit-log.svg
    auto_commit: "true"
```

### 控制统计周期显示位置（`period_display`）
可选值：`card`、`hero`、`ledger`、`signoff`、`readme`（紧凑布局默认为 `["card"]`，`full` 布局默认为 `["ledger", "readme"]`）。

```yaml
# 工作流输入:
period_display: "card,readme"  # 全部隐藏请设为 "none"

# 或在 profile.config.yml 中:
period_display: [card, readme] # 全部隐藏请设为 []
```

### 在 `full` 布局中按需选择卡片（`modules`）
```yaml
layout: "full"
modules: [hero, ledger, audit-log] # 从 hero, ledger, audit-log, signoff 中任意组合
```

### 自定义主题强调色（`colors`）
可使用任意 6 位 HEX 色值覆盖 4 个语义强调色（同时作用于深色与浅色主题）：
```yaml
colors:
  emerald: "#3FB950" # 验证印章、勾选标记、APPROVED / CI PASSED / SIGNED
  cyan: "#58A6FF"    # @用户名、MERGED、ADR、Releases
  amber: "#D29922"   # REFACTOR、HARDEN
  crimson: "#F85149" # FIX、SECURITY
```

### 筛选 `audit-log` 来源与重命名状态标签（`audit_log_sources`, `status_labels`）
```yaml
audit_log_limit: 5 # 1–10
audit_log_sources: [adr, review, pr, release, commit]
show_verification_statuses: [APPROVED, MERGED, CI PASSED, SIGNED] # 也支持 RELEASED
status_labels:
  CI PASSED: "CI OK"
  SIGNED: "GPG SIGNED"
```

### 添加自定义徽章与团队关键词（`custom_badges`, `hardening_keywords`）
自定义徽章（`2–9` 位大写字母）会优先于内置提交分类规则匹配：
```yaml
custom_badges:
  - name: "PERF"
    color: "cyan" # emerald | cyan | amber | crimson
    keywords: ["perf:", "⚡", "性能", "优化", "benchmark"]
  - name: "INFRA"
    color: "amber"
    keywords: ["infra:", "docker", "k8s", "terraform"]

hardening_keywords: ["[故障修复]", "[QA]"]
exclude_keywords: ["[WIP]"]
```

### 置顶手动 ADR 记录（`adr_logs`）
手动 ADR 条目始终显示在 `audit-log` 顶部。填写 `url`（`http(s)` 链接）后，在 `clickable_audit_log: true` 下点击该行即可直接跳转：
```yaml
adr_logs:
  - hash: "a4f9c12"
    badge: "ADR" # 内置徽章或 custom_badges 名称
    title: "ADR-014: Isolate WAL compaction onto dedicated worker pool"
    date: "2026-12"
    repo: "architecture"
    # url: 可选 — 点击该行时打开的 http(s) 链接
```

> **IDE 自动补全与悬停提示：** 在 `profile.config.yml` 第 1 行添加 `# yaml-language-server: $schema=https://raw.githubusercontent.com/meowbutlerdev/signoff/main/profile.config.schema.json`，即可在 VS Code、Cursor 和 JetBrains IDE 中启用实时 Schema 校验与补全。

---

## Action 输入参数

| 参数（`with:`） | 默认值 | 说明 |
| --- | --- | --- |
| `github_token` | `${{ github.token }}` | 用于 GitHub GraphQL API 请求的令牌 |
| `username` | `profile.config.yml` 或 `${{ github.repository_owner }}` | 目标 GitHub 用户名 |
| `config_path` | `profile.config.yml` | 可选配置文件路径 |
| `output_dir` | `assets/signoff` | 生成 SVG 的输出目录 |
| `readme_path` | `README.md` | 包含标记的 README 文件路径 |
| `layout` | `telemetry` | 布局预设：`telemetry`、`bento`、`passport`、`terminal`、`full` |
| `include_audit_log` | `"false"` | 在紧凑单卡布局下方附加 `audit-log`（`full` 布局忽略） |
| `clickable_audit_log` | `"true"` | 将 `audit-log` 拆分为逐行可点击链接（`"false"` 生成单张静态 SVG） |
| `period_display` | *(布局默认)* | 统计周期显示位置（`card,hero,ledger,signoff,readme`）或 `none` |
| `modules` | `hero,ledger,audit-log,signoff` | 要渲染的模块列表（仅 `full` 布局生效） |
| `audit_log_limit` | `5` | `audit-log` 显示行数（`1–10`） |
| `lookback_months` | `12` | 统计时间窗口（月数 `1+`）或全历史（`"all"`） |
| `has_pat` | `"false"` | 传入 PAT 时设为 `"true"`（`ghp_`、`github_pat_`、`gho_` 自动识别） |
| `include_private_stats` | `"false"` | 将私有仓库纳入数值统计（标题与标签绝不公开） |
| `preserve_on_error` | `"true"` | GitHub API 临时异常时保留现有 SVG，不覆盖为回退数据 |
| `auto_commit` | `"false"` | 自动提交并推送更新后的 SVG 和 `README.md` |
| `commit_message` | `chore(signoff): update verified engineering profile` | `auto_commit` 开启时使用的提交信息 |
| `ai_classifier` | `"false"` | 可选开启 OpenAI 兼容 AI 分类器处理语义模糊的公开提交（需同时配置 `ai_base_url`、`ai_api_key`、`ai_model`） |
| `ai_base_url` | *(无)* | 开启 `ai_classifier` 时的 OpenAI 兼容 Chat Completions API 基础地址（如 Gemini AI Studio、Groq、OpenRouter、OpenAI） |
| `ai_api_key` | *(无)* | 开启 `ai_classifier` 时的服务商 API 密钥（通过 `${{ secrets.AI_API_KEY }}` 传入，禁止写入 `profile.config.yml`） |
| `ai_model` | *(无)* | 开启 `ai_classifier` 时使用的模型 ID（如 `gemini-2.5-flash`、`openai/gpt-oss-20b`、`openrouter/free`、`gpt-4o-mini`） |
| `dry_run` | `"false"` | 仅生成 SVG，不修改 `README.md` 也不提交 |

<details>
<summary>可选：OpenAI 兼容 AI 分类器配置示例（<code>ai_classifier: "true"</code>）</summary>

Signoff 不预设默认服务商。请将服务商 API 密钥保存为仓库 Secret（例如 `AI_API_KEY`），并同时指定 `ai_base_url`、`ai_model` 与 `ai_api_key`：

```yaml
      - uses: meowbutlerdev/signoff@v1
        with:
          auto_commit: "true"
          ai_classifier: "true"
          ai_base_url: "https://generativelanguage.googleapis.com/v1beta/openai"
          ai_model: "gemini-2.5-flash"
          ai_api_key: ${{ secrets.AI_API_KEY }}
```

| 服务商 | `ai_base_url` | `ai_model` 示例 |
| --- | --- | --- |
| **Google Gemini (AI Studio)** | `https://generativelanguage.googleapis.com/v1beta/openai` | `gemini-2.5-flash` |
| **Groq** | `https://api.groq.com/openai/v1` | `openai/gpt-oss-20b` |
| **OpenRouter** | `https://openrouter.ai/api/v1` | `openrouter/free` |
| **OpenAI** | `https://api.openai.com/v1` | `gpt-4o-mini` |

> 若 `ai_base_url`、`ai_api_key` 或 `ai_model` 任一项缺失，或服务商请求失败，Signoff 会输出警告并平滑回退到内置规则分类器，不影响主页卡片生成。

</details>

---

## 指标统计规则

### 圆形验证印章 3 种状态（`hero` · `passport`）
不使用主观字母评级，而是直接反映 GitHub GraphQL 实时验证状态：

<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/stamps-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/stamps-light.svg" />
  <img alt="圆形验证印章状态 (VERIFIED, PENDING, OFFLINE)" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/stamps-dark.svg" width="760" />
</picture>
</div>

- **`VERIFIED`** *(Emerald)* — 实时 GraphQL 查询成功，且统计周期内确认到至少 1 项验证信号
- **`PENDING`** *(Amber)* — 实时 GraphQL 查询成功，但统计周期内验证信号为 0（如新注册或暂未活跃的账号）
- **`OFFLINE`** *(Muted)* — 未提供令牌或 API 临时异常，当前使用离线回退数据渲染

### 动态前 4 项 KPI 与判定规则
在 7 项带固定语义配色的候选指标中，Signoff 按优先级自动展示最多 4 项非零指标：

1. **`PR REVIEWS`** *(Emerald)* — 周期内完成的 PR 评审次数（包含 `CHANGES_REQUESTED`/`COMMENTED` 时附带实质评审占比）
2. **`MERGED PRs`** *(Cyan)* — 由你发起并已合并的 PR 数量（附带团队／开源与个人仓库细分）
3. **`GUARDRAILED REPOS`** *(Amber)* — 周期内活跃非 Fork 仓库中，至少包含以下任一项的比例：
   - **CI 配置：** `.github/workflows`, `.circleci`, `.travis.yml`, `Jenkinsfile`, `.gitlab-ci.yml`, `azure-pipelines.yml`, `bitbucket-pipelines.yml`, `.buildkite`, `.drone.yml`, `.cirrus.yml`, `.woodpecker*`, `ci_scripts`
   - **自动化测试：** `tests`, `test`, `__tests__`, `Tests`, `*Tests`, `*UITests`, `*.Tests`, `*_tests`, `spec`（Ruby/RSpec）、`src/{test,tests,__tests__,androidTest}` 与 `src/*_test.go`/`src/*.test.*`，或根目录测试运行器配置（`vitest.config.*`, `jest.config.*`, `playwright.config.*`, `cypress.config.*`, `pytest.ini`, `phpunit.xml`, `.rspec` 等）
   - **AI 编程规范：** `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.cursorrules`, `.cursor`, `.claude`, `.windsurfrules`, `.clinerules`, `.github/copilot-instructions.md`, `.github/instructions`
4. **`SHIPPED RELEASES`** *(Indigo)* — 周期内已发布的正式版本数（不含草稿；外部／组织仓库仅统计本人发布，个人仓库包含本人及自动化发布）
5. **`CI CHECKS PASSED`** *(Teal)* — CI 状态为 `SUCCESS` 的提交数与通过率。仅基于集成分支（默认分支 + 存在时的 `dev`/`develop`）计算，避免功能分支调试失败拉低通过率
6. **`HARDENING RATIO`** *(Crimson)* — 经多语言三阶段分类器（英／韩／日／中关键词 + Conventional Commits + Gitmoji + 可选 OpenAI 兼容 AI 分类器）识别为 `fix`、`security`、`refactor`、`test`/`harden` 的提交占比
7. **`SIGNED COMMITS`** *(Violet)* — 带有有效本地 GPG/SSH 签名（`signature.isValid && !wasSignedByGitHub`）的提交数。紧凑布局中 ≥1 条时显示 `[✓ GPG/SSH]` 徽章，为 0 时自动省略

### 分支与仓库发现范围
- 同时结合 `commitContributionsByRepository` 与 `repositories(orderBy: PUSHED_AT DESC)` 发现周期内全部活跃非 Fork 仓库。
- 提交检查覆盖包含 `dev`/`develop` 和功能分支在内的**活跃分支**（`refs/heads/*`，每个仓库最多检查 20 个非默认分支），严格按本人 GitHub 作者 ID 过滤并按提交 SHA（`oid`）去重。
- 当 `dev`/`develop` 集成分支比默认分支更活跃且更新时，质量规范文件检测会自动合并两者的文件树，确保位于集成分支的质量规范也能被准确识别。

### `audit-log` 右侧验证标签
右侧状态标签仅在存在真实 GitHub 验证信号时显示（可通过 `show_verification_statuses` 与 `status_labels` 自定义）：
- **`APPROVED`** — 你提交了 `APPROVED` 评审意见的公开 PR
- **`MERGED`** — 由你发起并已合并的公开 PR
- **`CI PASSED`** — `statusCheckRollup` 状态为 `SUCCESS` 的提交
- **`SIGNED`** — 带有有效本地 GPG/SSH 签名的提交（在未显示 `CI PASSED` 时展示），或带有已验证签名标签（annotated / lightweight）的发布版本
- **`RELEASED`** *(可选 · 默认隐藏)* — 已发布的版本（为避免与左侧 `RELEASE` 徽章重复，默认不显示；可在 `show_verification_statuses` 中手动开启）

---

## 常见问题（FAQ）

- **私有仓库的标题或发布标签会泄露到公开主页吗？**  
  不会。即使配合 `GH_PAT` 开启 `include_private_stats: "true"`，`repository.isPrivate` 过滤也会在生成任何 SVG 之前彻底排除私有仓库的 PR、提交和发布标题及标签。
- **使用 `lookback_months: "all"` 会产生费用或因速率限制失败吗？**  
  不会。Signoff 完全免费运行，使用 GitHub 提供的每小时免费 GraphQL 配额（`GITHUB_TOKEN` 为 1,000 点/小时，`GH_PAT` 为 5,000 点/小时）。若剩余配额接近安全阈值，会发出 Actions 警告并平滑停止分页，不会导致任务失败。
- **为什么 `audit-log` 中有些行的右侧是空白的？**  
  右侧标签（`APPROVED`、`MERGED`、`CI PASSED`、`SIGNED`）仅在检测到真实验证信号时显示；未配置 CI 且未签名的直接推送会留白，以便为提交标题留出更多展示空间。
- **如果 GitHub API 临时故障，主页卡片会坏掉吗？**  
  默认开启 `preserve_on_error: "true"`，接口异常时会完整保留 `assets/signoff/` 中的现有 SVG，不会用回退数据覆盖。
- **为什么定时工作流偶尔会延迟或未触发？**  
  GitHub Actions 在整点（尤其是 `00:00 UTC`）负载极高，定时任务可能会被延迟甚至丢弃。建议将 `cron` 改为任意非整点时间（例如 `17 3 * * *`）。此外，公开仓库若连续 60 天无提交活动，GitHub 会自动停用定时工作流，届时在 **Actions** 标签页重新启用即可。如果修改 `cron` 后定时任务仍完全未触发，可在 **Actions → `...` → Disable workflow → Enable workflow** 中关闭再启用以强制重新注册。若需要准时执行且不丢弃，除手动点击 **Run workflow** 外，也可通过 Cloudflare Workers Cron Triggers 或 cron-job.org 等外部定时服务，使用仅限主页仓库最小权限的 Fine-grained PAT（`Actions: Read and write`）调用 GitHub `workflow_dispatch` API。

---

## 本地开发

```bash
npm install
export GITHUB_TOKEN="$(gh auth token)"
npm run dev          # 在 http://localhost:4173 实时预览深色／浅色效果
npm test             # 运行 Vitest 单元测试与 SVG 快照测试
npm run typecheck    # 运行 TypeScript 严格类型检查
npm run examples     # 重新生成 docs/examples 示例 SVG
npm run verify:svgs  # 校验 SVG XML、viewBox 与 reduced-motion 规则
npm run build            # 打包 GitHub Actions 运行产物 dist/index.cjs
npm run build:playground # 构建静态 Playground 配置生成器 (playground/dist)
```

## 许可证

基于 [MIT 许可证](https://github.com/meowbutlerdev/signoff/blob/main/LICENSE) 开源。

贡献指南、行为准则与安全策略请参阅 [CONTRIBUTING.md](https://github.com/meowbutlerdev/signoff/blob/main/CONTRIBUTING.md)、[CODE_OF_CONDUCT.md](https://github.com/meowbutlerdev/signoff/blob/main/CODE_OF_CONDUCT.md) 和 [SECURITY.md](https://github.com/meowbutlerdev/signoff/blob/main/SECURITY.md)。
