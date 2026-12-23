<div align="center">

  <h1>Signoff</h1>

  <p>GitHub プロフィール向けにダーク／ライト自動対応のエンジニアリング検証・監査 SVG カードを生成する Zero-Config GitHub Action です。</p>

  <p>
    <a href="https://github.com/meowbutlerdev/signoff/releases"><img src="https://img.shields.io/github/v/release/meowbutlerdev/signoff?style=flat" alt="Release" /></a>
    <a href="https://github.com/meowbutlerdev/signoff/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/meowbutlerdev/signoff/ci.yml?style=flat" alt="Build Status" /></a>
    <a href="https://github.com/meowbutlerdev/signoff/blob/main/LICENSE"><img src="https://img.shields.io/github/license/meowbutlerdev/signoff?style=flat" alt="License" /></a>
  </p>

  <p>
    <a href="https://signoff-playground.meowbutlerdev.workers.dev/"><strong>Playground ↗</strong></a> ·
    <a href="https://github.com/meowbutlerdev/signoff/blob/main/docs/i18n/README.ja.md#レイアウトとプレビュー">プレビュー</a> ·
    <a href="https://github.com/meowbutlerdev/signoff/blob/main/docs/i18n/README.ja.md#クイックスタート初心者向けガイド">クイックスタート</a> ·
    <a href="https://github.com/meowbutlerdev/signoff/blob/main/docs/i18n/README.ja.md#カスタマイズガイド">カスタマイズ</a> ·
    <a href="https://github.com/meowbutlerdev/signoff/blob/main/docs/i18n/README.ja.md#指標の集計ルール">指標の集計ルール</a> ·
    <a href="https://github.com/meowbutlerdev/signoff/blob/main/docs/i18n/README.ja.md#よくある質問faq">FAQ</a>
  </p>

  <p>
    <a href="https://github.com/meowbutlerdev/signoff/blob/main/README.md">English</a> ·
    <a href="https://github.com/meowbutlerdev/signoff/blob/main/docs/i18n/README.ko.md">한국어</a> ·
    <strong>日本語</strong> ·
    <a href="https://github.com/meowbutlerdev/signoff/blob/main/docs/i18n/README.zh-CN.md">简体中文</a>
  </p>

</div>

---

## 主な機能

これまでの GitHub プロフィールカードは、草グラフや技術スタックのバッジを並べる用途が主流でした。しかし AI エージェントやバイブコーディングが当たり前になった今、コミット数や技術スタックだけでは実際の開発力を伝えにくくなっています。**Signoff** は GitHub GraphQL API から実際のアクティビティを取得し、自分でレビュー・テスト・CI 検証・リリースまで責任を持って完了（sign-off）した活動を **5 種類のレイアウト**（コンパクト 1 カード 4 種＋4 カードフルダッシュボード）で分かりやすく可視化します。

- **Zero-Config で導入:** `<username>/<username>` リポジトリに最小限のワークフローを置くだけ。フォーク、外部サーバー、設定ファイルなしで動作します。
- **検証シグナルを一元表示:** PR レビュー、マージ済み PR、CI 成功率、公開リリース、品質ガードレール（CI・自動テスト・AI コーディング規約）、コード強化（Hardening）コミット比率、ローカル GPG/SSH 署名をまとめて表示します。
- **プライバシー重視:** `GH_PAT` と `include_private_stats: true` でプライベートリポジトリの数値を含めても、プライベートリポジトリの PR・コミット・リリースのタイトルやタグは SVG に一切出力されません。
- **ダーク／ライト自動対応:** すべてのカードを `<picture>` でダーク／ライト両対応として生成し、`prefers-reduced-motion` にも対応しています。

---

## レイアウトとプレビュー

5 種類のレイアウトはすべて同じデータパイプラインと共通オプション（`colors`、`lookback_months`、`include_private_stats`、`title`、`bio`、`status`、`period_display`）を共有します。

| レイアウト | サイズ | 出力ファイル | 特徴 |
| --- | --- | --- | --- |
| **`telemetry`** *(デフォルト)* | `800×246` | `telemetry-{dark,light}.svg` | 品質ガードレールバー・主要 4 指標・コード健全性（Code Hygiene）バーを 1 枚にまとめたコンパクトダッシュボード |
| **`bento`** | `840×290` | `bento-{dark,light}.svg` | ドーナツチャートと検証シグナルタイルで構成されたモジュラーグリッド |
| **`passport`** | `760×264` | `passport-{dark,light}.svg` | 項目別サマリー（`GUARDRAILS`, `GOVERNANCE`, `DELIVERY`, `HYGIENE`, `IDENTITY`）＋円形検証スタンプ |
| **`terminal`** | `720×可変` | `terminal-{dark,light}.svg` | CLI 出力風スタイル。0 件の項目を自動で非表示にし、表示行数に応じて高さを調整 |
| **`full`** | `880px` × 4 | `{hero,ledger,audit-log,signoff}-{dark,light}.svg` | `modules` でカードを取捨選択できる 4 カード構成のフルダッシュボード |

> **プレビューについて:** 下記のコンパクトレイアウト 4 種では、**Hybrid** プロフィール（ローカル署名あり → `[✓ GPG/SSH]` バッジ表示）と **Solo** プロフィール（署名なし → `[✓ GPG/SSH]` バッジ自動非表示）の両方を掲載しています。

### 1. `telemetry`（デフォルト · 800×246）

<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/telemetry-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/telemetry-light.svg" />
  <img alt="Telemetry レイアウト (Hybrid)" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/telemetry-dark.svg" width="800" />
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/telemetry-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/telemetry-light.svg" />
  <img alt="Telemetry レイアウト (Solo・未署名)" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/telemetry-dark.svg" width="800" />
</picture>

</div>

<details>
<summary>オプション <code>include_audit_log: true</code> のプレビュー（Telemetry · 800px）</summary>
<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/telemetry-audit-log-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/telemetry-audit-log-light.svg" />
  <img alt="Telemetry Audit Log" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/telemetry-audit-log-dark.svg" width="800" />
</picture>

</div>

> 上記は README 用の静的プレビューです。実際のプロフィールではデフォルト（`clickable_audit_log: true`）で行ごとにクリック可能な SVG リンクへ分割され、該当する GitHub の PR・コミット・リリースタグ・`adr_logs[].url` へ直接移動できます。

</details>

### 2. `bento`（モジュラーグリッド · 840×290）

<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/bento-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/bento-light.svg" />
  <img alt="Bento レイアウト (Hybrid)" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/bento-dark.svg" width="840" />
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/bento-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/bento-light.svg" />
  <img alt="Bento レイアウト (Solo・未署名)" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/bento-dark.svg" width="840" />
</picture>

</div>

<details>
<summary>オプション <code>include_audit_log: true</code> のプレビュー（Bento · 840px）</summary>
<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/bento-audit-log-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/bento-audit-log-light.svg" />
  <img alt="Bento Audit Log" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/bento-audit-log-dark.svg" width="840" />
</picture>

</div>

> 静的プレビューです。実際のプロフィールでは `clickable_audit_log: true`（デフォルト）により、各行から該当する GitHub の PR・コミット・リリース・`adr_logs[].url` へ直接遷移します。

</details>

### 3. `passport`（パスポートスタイル · 760×264）

<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/passport-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/passport-light.svg" />
  <img alt="Passport レイアウト (Hybrid)" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/passport-dark.svg" width="760" />
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/passport-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/passport-light.svg" />
  <img alt="Passport レイアウト (Solo・未署名)" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/passport-dark.svg" width="760" />
</picture>

</div>

<details>
<summary>オプション <code>include_audit_log: true</code> のプレビュー（Passport · 760px）</summary>
<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/passport-audit-log-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/passport-audit-log-light.svg" />
  <img alt="Passport Audit Log" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/passport-audit-log-dark.svg" width="760" />
</picture>

</div>

> 静的プレビューです。実際のプロフィールでは `clickable_audit_log: true`（デフォルト）により、各行から該当する GitHub の PR・コミット・リリース・`adr_logs[].url` へ直接遷移します。

</details>

### 4. `terminal`（CLI 出力 · 720×可変）

<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/terminal-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/terminal-light.svg" />
  <img alt="Terminal レイアウト (Hybrid)" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/terminal-dark.svg" width="720" />
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/terminal-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/terminal-light.svg" />
  <img alt="Terminal レイアウト (Solo・未署名)" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/terminal-dark.svg" width="720" />
</picture>

</div>

<details>
<summary>オプション <code>include_audit_log: true</code> のプレビュー（Terminal · 720px）</summary>
<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/terminal-audit-log-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/terminal-audit-log-light.svg" />
  <img alt="Terminal Audit Log" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/terminal-audit-log-dark.svg" width="720" />
</picture>

</div>

> 静的プレビューです。実際のプロフィールでは `clickable_audit_log: true`（デフォルト）により、各行から該当する GitHub の PR・コミット・リリース・`adr_logs[].url` へ直接遷移します。

</details>

### 5. `full`（4 カードフルダッシュボード · 880px）

<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/hero-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/hero-light.svg" />
  <img alt="Full レイアウト — Hero" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/hero-dark.svg" width="880" />
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/ledger-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/ledger-light.svg" />
  <img alt="Full レイアウト — Ledger" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/ledger-dark.svg" width="880" />
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/audit-log-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/audit-log-light.svg" />
  <img alt="Full レイアウト — Audit Log" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/audit-log-dark.svg" width="880" />
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/signoff-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/signoff-light.svg" />
  <img alt="Full レイアウト — Sign-off" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/signoff-dark.svg" width="880" />
</picture>

</div>

> 実際のプロフィールでは `audit-log` がデフォルト（`clickable_audit_log: true`）で生成され、各行をクリックすると該当する GitHub の PR・コミット・リリースタグ・`adr_logs[].url` が開きます。

---

## クイックスタート（初心者向けガイド）

以下の必須 5 ステップ（プライベート／Organization の数値を含める場合は任意のステップ 6 を追加）で、約 2 分ほどで GitHub プロフィールに Signoff を導入できます。

### ステップ 1. GitHub プロフィールリポジトリを作成する
まだ作成していない場合は、GitHub の **New repository** から次の設定で作成します。
- **Repository name:** ご自身の GitHub ユーザー名と完全一致する名前（例：`octocat/octocat`）
- **Visibility:** **Public**
- **Initialize:** **Add a README file** にチェック

### ステップ 2（任意）. `README.md` にマーカーを追記する
プロフィールリポジトリの `README.md` でカードの表示位置を指定したい場合、次の 2 行の HTML コメントを貼り付けます（省略すると `README.md` 末尾に自動追加されます）。

```markdown
<!-- SIGNOFF-PROFILE:START -->
<!-- SIGNOFF-PROFILE:END -->
```

### ステップ 3. GitHub Actions ワークフローを作成する
プロフィールリポジトリで **Add file → Create new file** を選び、`.github/workflows/signoff.yml` を作成して以下を貼り付けます。

```yaml
name: Update Signoff Profile

on:
  schedule:
    # 00:00 UTC 正時は GitHub Actions の負荷集中で遅延・欠落しやすいため、任意のオフピーク時刻を推奨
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

### ステップ 4. Actions の書き込み権限を確認する
プロフィールリポジトリの **Settings → Actions → General → Workflow permissions** を開き、**Read and write permissions** が有効であることを確認します（ワークフロー側にも `permissions: contents: write` を記載しています）。変更した場合は **Save** をクリックします。

### ステップ 5. 初回を手動実行する
**Actions** タブ → **Update Signoff Profile** → **Run workflow** をクリックします。  
1 分ほどで `assets/signoff/` に SVG が生成され、`README.md` が自動更新されます。以降は設定したスケジュール（例：毎日 `03:17 UTC`・日本時間 12:17）で自動更新されます。正時（`00:00 UTC`）を避けた任意の分・時刻に変更することをおすすめします。

### ステップ 6（任意）. `GH_PAT` でプライベート／Organization の数値を含める
デフォルトの `GITHUB_TOKEN` だけでシークレット設定なしに公開アクティビティを取得できます。**プライベート／Organization リポジトリの数値統計**（`include_private_stats: "true"`）を含めたい場合や、**無料 API クォータを 5 倍**（1,000 → 5,000 ポイント/時、`lookback_months: "all"` の高頻度アカウント向け）にしたい場合のみ設定してください。

対象範囲に応じてトークンの種類を選択します。

- **個人のプライベートリポジトリのみ含める（推奨・最小権限）：**  
  GitHub の **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token** を開きます。**Resource owner** にご自身のアカウント、対象に **All repositories** を選び、Repository permissions で **Contents**・**Metadata**・**Pull requests**・**Commit statuses**・**Checks** を **Read-only** に設定します。
- **複数 Organization のプライベートリポジトリもまとめて含める：**  
  Fine-grained PAT はトークン 1 つにつき単一の所有者しか対象にできないため、複数 Organization を横断して集計する場合は **Tokens (classic) → Generate new token (classic)** で **`repo`** と **`read:org`** をチェックして発行します。

発行したトークンをプロフィールリポジトリの **Settings → Secrets and variables → Actions → New repository secret** に `GH_PAT` として保存し、`.github/workflows/signoff.yml` を次のように更新します。

```yaml
      - uses: meowbutlerdev/signoff@v1
        with:
          github_token: ${{ secrets.GH_PAT }}
          has_pat: "true"
          include_private_stats: "true"
          auto_commit: "true"
```

> どちらのトークンを使用しても、プライベートリポジトリの PR・コミット・リリースのタイトルやタグはすべての SVG から**厳格に除外**されます。

---

## カスタマイズガイド

ワークフローの `with:` 入力で手軽に切り替えることも、プロフィールリポジトリのルートに `profile.config.yml` を置いて細かく設定することもできます（全体例は [`profile.config.example.yml`](https://github.com/meowbutlerdev/signoff/blob/main/profile.config.example.yml) および [`docs/workflows/signoff.example.yml`](https://github.com/meowbutlerdev/signoff/blob/main/docs/workflows/signoff.example.yml) を参照）。**[ライブプレビュー](https://signoff-playground.meowbutlerdev.workers.dev/)**でダーク／ライトのレイアウトを確認しながらワークフローや設定スニペットをコピーできるほか、ローカルで `npm run dev` を実行すれば自身の GitHub データでプレビューできます。

### レイアウト切替と `audit-log` の追加
```yaml
- uses: meowbutlerdev/signoff@v1
  with:
    layout: "bento"             # telemetry (デフォルト) | bento | passport | terminal | full
    include_audit_log: "true"   # コンパクトレイアウトの下に audit-log を追加
    clickable_audit_log: "true" # デフォルト。"false" にすると単一の静的 audit-log.svg を出力
    auto_commit: "true"
```

### 集計期間の表示場所を指定（`period_display`）
指定可能な値：`card`、`hero`、`ledger`、`signoff`、`readme`（デフォルトはコンパクトレイアウト `["card"]`、`full` レイアウト `["ledger", "readme"]`）。

```yaml
# ワークフロー入力:
period_display: "card,readme"  # すべて非表示にする場合は "none"

# または profile.config.yml:
period_display: [card, readme] # すべて非表示にする場合は []
```

### `full` レイアウトのカード選択（`modules`）
```yaml
layout: "full"
modules: [hero, ledger, audit-log] # hero, ledger, audit-log, signoff から任意の組み合わせを選択
```

### アクセントカラーの変更（`colors`）
4 つのセマンティックカラーを 6 桁の HEX コードで上書きできます（ダーク／ライト共通）。
```yaml
colors:
  emerald: "#3FB950" # 検証スタンプ、チェックマーク、APPROVED / CI PASSED / SIGNED
  cyan: "#58A6FF"    # @ユーザー名、MERGED、ADR、Releases
  amber: "#D29922"   # REFACTOR、HARDEN
  crimson: "#F85149" # FIX、SECURITY
```

### `audit-log` のソース絞り込み・ステータスラベル変更（`audit_log_sources`, `status_labels`）
```yaml
audit_log_limit: 5 # 1〜10
audit_log_sources: [adr, review, pr, release, commit]
show_verification_statuses: [APPROVED, MERGED, CI PASSED, SIGNED] # RELEASED も選択可能
status_labels:
  CI PASSED: "CI OK"
  SIGNED: "GPG SIGNED"
```

### カスタムバッジとチーム固有キーワード（`custom_badges`, `hardening_keywords`）
カスタムバッジ（英大文字 `2〜9` 文字）は標準のコミット分類より先に評価されます。
```yaml
custom_badges:
  - name: "PERF"
    color: "cyan" # emerald | cyan | amber | crimson
    keywords: ["perf:", "⚡", "最適化", "パフォーマンス", "benchmark"]
  - name: "INFRA"
    color: "amber"
    keywords: ["infra:", "docker", "k8s", "terraform"]

hardening_keywords: ["[障害対応]", "[QA]"]
exclude_keywords: ["[WIP]"]
```

### 手動 ADR エントリの固定表示（`adr_logs`）
手動 ADR は常に `audit-log` の先頭に表示されます。`url` に `http(s)` リンクを指定すると、`clickable_audit_log: true` のときにクリックで開けます。
```yaml
adr_logs:
  - hash: "a4f9c12"
    badge: "ADR" # 標準バッジまたは custom_badges の名前
    title: "ADR-014: Isolate WAL compaction onto dedicated worker pool"
    date: "2026-12"
    repo: "architecture"
    # url: 任意 — 行クリック時に開く http(s) リンク
```

> **IDE での補完とホバー解説:** `profile.config.yml` の 1 行目に `# yaml-language-server: $schema=https://raw.githubusercontent.com/meowbutlerdev/signoff/main/profile.config.schema.json` を記述すると、VS Code / Cursor / JetBrains IDE でスキーマ検証と補完が有効になります。

---

## Action 入力オプション

| 入力（`with:`） | デフォルト | 説明 |
| --- | --- | --- |
| `github_token` | `${{ github.token }}` | GitHub GraphQL API 用のトークン |
| `username` | `profile.config.yml` または `${{ github.repository_owner }}` | 対象の GitHub ユーザー名 |
| `config_path` | `profile.config.yml` | 任意の設定ファイルパス |
| `output_dir` | `assets/signoff` | 生成した SVG の出力ディレクトリ |
| `readme_path` | `README.md` | マーカーを含む README のパス |
| `layout` | `telemetry` | レイアウトプリセット：`telemetry`、`bento`、`passport`、`terminal`、`full` |
| `include_audit_log` | `"false"` | コンパクト 1 カードレイアウトの下に `audit-log` を追加（`full` では無視） |
| `clickable_audit_log` | `"true"` | `audit-log` を行別クリックリンク SVG に分割（`"false"` で単一の静的 SVG） |
| `period_display` | *(レイアウト既定)* | 集計期間の表示箇所（`card,hero,ledger,signoff,readme`）または `none` |
| `modules` | `hero,ledger,audit-log,signoff` | 描画するモジュール一覧（`full` レイアウト専用） |
| `audit_log_limit` | `5` | `audit-log` の表示行数（`1〜10`） |
| `lookback_months` | `12` | 集計期間（月数 `1+`）または全期間（`"all"`） |
| `has_pat` | `"false"` | PAT を渡す場合に `"true"`（`ghp_` / `github_pat_` / `gho_` は自動判別） |
| `include_private_stats` | `"false"` | プライベートリポジトリの数値統計を含める（タイトル・タグは非公開維持） |
| `preserve_on_error` | `"true"` | GitHub API の一時障害時に既存 SVG を上書きせず保持 |
| `auto_commit` | `"false"` | 生成した SVG と `README.md` を自動でコミット＆プッシュ |
| `commit_message` | `chore(signoff): update verified engineering profile` | `auto_commit` 有効時のコミットメッセージ |
| `ai_classifier` | `"false"` | 判別しづらい公開コミットに OpenAI 互換 AI 分類器を任意適用（`ai_base_url`・`ai_api_key`・`ai_model` の指定が必要） |
| `ai_base_url` | *(なし)* | `ai_classifier` 有効時に使用する OpenAI 互換 Chat Completions API のベース URL（例：Gemini AI Studio / Groq / OpenRouter / OpenAI） |
| `ai_api_key` | *(なし)* | `ai_classifier` 有効時に使用するプロバイダー API キー（`${{ secrets.AI_API_KEY }}` で指定。`profile.config.yml` には記述不可） |
| `ai_model` | *(なし)* | `ai_classifier` 有効時に使用するモデル ID（例：`gemini-2.5-flash`、`openai/gpt-oss-20b`、`openrouter/free`、`gpt-4o-mini`） |
| `dry_run` | `"false"` | `README.md` の更新やコミットを行わず SVG のみ生成 |

<details>
<summary>任意：OpenAI 互換 AI 分類器の設定例（<code>ai_classifier: "true"</code>）</summary>

デフォルトのプロバイダーは固定されていません。API キーをリポジトリシークレット（例：`AI_API_KEY`）に保存し、`ai_base_url`・`ai_model`・`ai_api_key` をあわせて指定してください。

```yaml
      - uses: meowbutlerdev/signoff@v1
        with:
          auto_commit: "true"
          ai_classifier: "true"
          ai_base_url: "https://generativelanguage.googleapis.com/v1beta/openai"
          ai_model: "gemini-2.5-flash"
          ai_api_key: ${{ secrets.AI_API_KEY }}
```

| プロバイダー | `ai_base_url` | `ai_model` の例 |
| --- | --- | --- |
| **Google Gemini (AI Studio)** | `https://generativelanguage.googleapis.com/v1beta/openai` | `gemini-2.5-flash` |
| **Groq** | `https://api.groq.com/openai/v1` | `openai/gpt-oss-20b` |
| **OpenRouter** | `https://openrouter.ai/api/v1` | `openrouter/free` |
| **OpenAI** | `https://api.openai.com/v1` | `gpt-4o-mini` |

> `ai_base_url`・`ai_api_key`・`ai_model` のいずれかが未設定の場合やプロバイダーエラー時は、警告を出力して標準のルールベース分類へ安全にフォールバックします。

</details>

---

## 指標の集計ルール

### 円形検証スタンプの 3 段階状態（`hero`・`passport`）
任意のアルファベット評価ではなく、GitHub GraphQL のリアルタイム検証状態をそのまま表示します。

<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/stamps-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/stamps-light.svg" />
  <img alt="円形検証スタンプの状態 (VERIFIED, PENDING, OFFLINE)" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/stamps-dark.svg" width="760" />
</picture>
</div>

- **`VERIFIED`** *(Emerald)* — ライブ GraphQL 取得が成功し、集計期間内に 1 つ以上の検証シグナルが確認された状態
- **`PENDING`** *(Amber)* — ライブ GraphQL 取得は成功したが、期間内の検証シグナルが 0 件の状態（新規・休止アカウントなど）
- **`OFFLINE`** *(Muted)* — トークン未設定や API 障害によりオフライン用フォールバックデータで描画された状態

### 動的トップ 4 KPI と判定基準
固有色を持つ 7 つの候補指標から、0 を超える指標を優先順に最大 4 件まで自動で昇格表示します。

1. **`PR REVIEWS`** *(Emerald)* — 期間内に完了した PR レビュー件数（`CHANGES_REQUESTED`/`COMMENTED` がある場合は実質レビュー比率を表示）
2. **`MERGED PRs`** *(Cyan)* — 自身が作成しマージされた PR 件数（チーム／OSS と個人リポジトリの内訳を表示）
3. **`GUARDRAILED REPOS`** *(Amber)* — 期間内のアクティブな非フォークリポジトリのうち、以下のいずれかを含む割合
   - **CI 設定:** `.github/workflows`, `.circleci`, `.travis.yml`, `Jenkinsfile`, `.gitlab-ci.yml`, `azure-pipelines.yml`, `bitbucket-pipelines.yml`, `.buildkite`, `.drone.yml`, `.cirrus.yml`, `.woodpecker*`, `ci_scripts`
   - **テスト:** `tests`, `test`, `__tests__`, `Tests`, `*Tests`, `*UITests`, `*.Tests`, `*_tests`, `spec`（Ruby/RSpec）、`src/{test,tests,__tests__,androidTest}`・`src/*_test.go`・`src/*.test.*`、またはルートのテストランナー設定（`vitest.config.*`, `jest.config.*`, `playwright.config.*`, `cypress.config.*`, `pytest.ini`, `phpunit.xml`, `.rspec` など）
   - **AI コーディング規約:** `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.cursorrules`, `.cursor`, `.claude`, `.windsurfrules`, `.clinerules`, `.github/copilot-instructions.md`, `.github/instructions`
4. **`SHIPPED RELEASES`** *(Indigo)* — 期間内の公開リリース件数（下書き除く。外部／Organization リポジトリは自身が作成したリリースのみ、個人リポジトリは自身または自動化によるリリースを含む）
5. **`CI CHECKS PASSED`** *(Teal)* — `SUCCESS` の CI ステータスを持つコミット数と成功率。フィーチャーブランチ上の試行錯誤で不利にならないよう、統合ブランチ（デフォルトブランチ＋存在する場合は `dev`/`develop`）を対象に集計
6. **`HARDENING RATIO`** *(Crimson)* — 多言語 3 段階分類器（英語・韓国語・日本語・中国語＋Conventional Commits＋Gitmoji＋任意の OpenAI 互換 AI 分類器）で `fix` / `security` / `refactor` / `test`・`harden` に分類されたコミット比率
7. **`SIGNED COMMITS`** *(Violet)* — 有効なローカル GPG/SSH 署名（`signature.isValid && !wasSignedByGitHub`）を持つコミット件数。コンパクトレイアウトでは 1 件以上で `[✓ GPG/SSH]` を表示し、0 件では自動で非表示

### ブランチおよびリポジトリ探索範囲
- `commitContributionsByRepository` と `repositories(orderBy: PUSHED_AT DESC)` の双方から、期間内のアクティブな非フォークリポジトリを漏れなく抽出します。
- コミット検査は `dev`/`develop` やフィーチャーブランチを含む**アクティブブランチ**（`refs/heads/*`、リポジトリあたり非デフォルトブランチ最大 20 本）を対象とし、本人の GitHub 作成者 ID で絞り込んだうえでコミット SHA（`oid`）単位で重複排除します。
- 品質ガードレール（CI・テスト・AI 規約）の検出は、`dev`/`develop` 統合ブランチがデフォルトブランチより活発かつ新しい場合に両ブランチのツリーを統合して評価します。

### `audit-log` の右側検証タグ
右側のステータスタグは、実際の GitHub 検証シグナルが存在する行にのみ表示されます（`show_verification_statuses`、`status_labels` で変更可能）。
- **`APPROVED`** — 自身が `APPROVED` レビューを送信した公開 PR
- **`MERGED`** — 自身が作成しマージされた公開 PR
- **`CI PASSED`** — `statusCheckRollup` が `SUCCESS` のコミット
- **`SIGNED`** — 有効なローカル GPG/SSH 署名があるコミット（`CI PASSED` が付いていない場合に表示）、または検証済みの署名タグ（annotated / lightweight）が付いたリリース
- **`RELEASED`** *(任意・デフォルト非表示)* — 公開済みリリース（左側の `RELEASE` バッジとの重複を避けるため既定では非表示。`show_verification_statuses` に追加して有効化可能）

---

## よくある質問（FAQ）

- **プライベートリポジトリのタイトルやリリースタグが公開プロフィールに漏れることはありますか？**  
  ありません。`GH_PAT` と `include_private_stats: "true"` を有効にしても、`repository.isPrivate` フィルタによりプライベートリポジトリの PR・コミット・リリースのタイトルおよびタグはすべての SVG から完全に除外されます。
- **`lookback_months: "all"` を使うと料金がかかったりレート制限で失敗したりしますか？**  
  いいえ。Signoff は無料で動作し、GitHub の無料 GraphQL クォータ（`GITHUB_TOKEN` は 1,000 ポイント/時、`GH_PAT` は 5,000 ポイント/時）内で実行されます。残量が安全ラインに近づくと、エラー終了せず Actions の警告を出してページネーションを安全に停止します。
- **`audit-log` で右側が空欄になっている行があるのはなぜですか？**  
  右側のタグ（`APPROVED`, `MERGED`, `CI PASSED`, `SIGNED`）は検証シグナルが確認された行にのみ表示されます。CI のない未署名コミットではタイトルを広く見せるため意図的に空欄にしています。
- **GitHub API に一時的な障害が発生したらどうなりますか？**  
  デフォルトの `preserve_on_error: "true"` により、フォールバックデータで上書きせず既存の `assets/signoff/` ファイルをそのまま保持します。
- **スケジュール実行のワークフローがときどき遅延・スキップされるのはなぜですか？**  
  GitHub Actions は毎時 0 分（特に `00:00 UTC`）に世界中のジョブが集中するため、遅延やドロップが発生することがあります。`17 3 * * *` のように正時を避けた任意の時刻を設定してください。また、公開リポジトリで 60 日間アクティビティがないと GitHub が自動でスケジュール実行を停止するため、必要に応じて **Actions** タブから再有効化してください。`cron` を変更してもスケジュールが一切発火しない場合は、**Actions → `...` → Disable workflow → Enable workflow** で再登録を試してください。ドロップなしで定時実行したい場合は、手動の **Run workflow** か、Cloudflare Workers Cron Triggers・cron-job.org などの外部スケジューラーからプロフィールリポジトリ限定の最小権限 Fine-grained PAT（`Actions: Read and write`）で GitHub の `workflow_dispatch` API を呼び出す方法もあります。

---

## ローカル開発

```bash
npm install
export GITHUB_TOKEN="$(gh auth token)"
npm run dev          # http://localhost:4173 でダーク／ライトをライブプレビュー
npm test             # Vitest ユニット＆SVG スナップショットテスト
npm run typecheck    # TypeScript 厳格型チェック
npm run examples     # docs/examples のサンプル SVG を再生成
npm run verify:svgs  # SVG XML・viewBox・reduced-motion の検証
npm run build            # GitHub Actions 用 dist/index.cjs のバンドル
npm run build:playground # 静的プレイグラウンド設定ジェネレーターをビルド (playground/dist)
```

## ライセンス

[MIT ライセンス](https://github.com/meowbutlerdev/signoff/blob/main/LICENSE)の下で公開されています。

コントリビューションガイド、行動規範、セキュリティポリシーは [CONTRIBUTING.md](https://github.com/meowbutlerdev/signoff/blob/main/CONTRIBUTING.md)、[CODE_OF_CONDUCT.md](https://github.com/meowbutlerdev/signoff/blob/main/CODE_OF_CONDUCT.md)、[SECURITY.md](https://github.com/meowbutlerdev/signoff/blob/main/SECURITY.md) をご覧ください。
