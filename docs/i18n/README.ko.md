<div align="center">

  <h1>Signoff</h1>

  <p>GitHub 프로필에 다크/라이트 자동 대응 엔지니어링 검증·활동 SVG 카드를 생성해 주는 Zero-Config GitHub Action입니다.</p>

  <p>
    <a href="https://github.com/meowbutlerdev/signoff/releases"><img src="https://img.shields.io/github/v/release/meowbutlerdev/signoff?style=flat" alt="Release" /></a>
    <a href="https://github.com/meowbutlerdev/signoff/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/meowbutlerdev/signoff/ci.yml?style=flat" alt="Build Status" /></a>
    <a href="https://github.com/meowbutlerdev/signoff/blob/main/LICENSE"><img src="https://img.shields.io/github/license/meowbutlerdev/signoff?style=flat" alt="License" /></a>
  </p>

  <p>
    <a href="https://signoff-playground.meowbutlerdev.workers.dev/"><strong>Playground ↗</strong></a> ·
    <a href="https://github.com/meowbutlerdev/signoff/blob/main/docs/i18n/README.ko.md#레이아웃-및-미리보기">미리보기</a> ·
    <a href="https://github.com/meowbutlerdev/signoff/blob/main/docs/i18n/README.ko.md#빠른-시작-초보자-가이드">빠른 시작</a> ·
    <a href="https://github.com/meowbutlerdev/signoff/blob/main/docs/i18n/README.ko.md#커스터마이징-가이드">사용법</a> ·
    <a href="https://github.com/meowbutlerdev/signoff/blob/main/docs/i18n/README.ko.md#지표-집계-방식">지표 집계 방식</a> ·
    <a href="https://github.com/meowbutlerdev/signoff/blob/main/docs/i18n/README.ko.md#자주-묻는-질문-faq">FAQ</a>
  </p>

  <p>
    <a href="https://github.com/meowbutlerdev/signoff/blob/main/README.md">English</a> ·
    <strong>한국어</strong> ·
    <a href="https://github.com/meowbutlerdev/signoff/blob/main/docs/i18n/README.ja.md">日本語</a> ·
    <a href="https://github.com/meowbutlerdev/signoff/blob/main/docs/i18n/README.zh-CN.md">简体中文</a>
  </p>

</div>

---

## 주요 기능

기존 GitHub 프로필 카드들은 잔디(기여 그래프)나 기술 스택 배지를 꾸미는 용도에 초점이 맞춰져 있었습니다. 하지만 AI 에이전트와 바이브 코딩이 일상화된 지금, 단순 커밋 수나 기술 스택 나열만으로는 개발자의 실제 역량을 보여주기 어렵습니다. **Signoff**는 GitHub GraphQL API에서 실제 활동 데이터를 읽어, 직접 리뷰·테스트·CI 검증·릴리즈를 거쳐 마무리(sign-off)한 엔지니어링 활동을 **5가지 레이아웃**(컴팩트 1카드 4종 + 4카드 전체 대시보드)의 깔끔한 SVG 카드로 정리해 줍니다.

- **Zero-Config 적용:** `<username>/<username>` 저장소에 간단한 워크플로우만 추가하면 끝납니다. 포크, 외부 서버, 별도 설정 파일 없이 바로 동작합니다.
- **검증 중심 지표:** PR 리뷰, 머지된 PR, CI 통과율, 배포한 릴리즈, 저장소 품질 가드레일(CI·테스트·AI 코딩 규칙), 코드 안정화(Hardening) 커밋 비율, 로컬 GPG/SSH 서명 여부를 한눈에 보여줍니다.
- **비공개 저장소 보호:** `GH_PAT`와 `include_private_stats: true`로 비공개 저장소 수치를 포함하더라도, 비공개 저장소의 PR·커밋·릴리즈 제목과 태그는 어떤 SVG에도 절대 노출되지 않습니다.
- **다크/라이트 모드 자동 대응:** 모든 카드를 `<picture>` 태그로 다크/라이트 함께 생성하며, `prefers-reduced-motion` 접근성 설정을 지원합니다.

---

## 레이아웃 및 미리보기

5가지 레이아웃 모두 동일한 데이터 파이프라인과 공통 옵션(`colors`, `lookback_months`, `include_private_stats`, `title`, `bio`, `status`, `period_display`)을 공유합니다.

| 레이아웃 | 크기 | 생성 파일 | 특징 |
| --- | --- | --- | --- |
| **`telemetry`** *(기본값)* | `800×246` | `telemetry-{dark,light}.svg` | 품질 가드레일 커버리지 바, 핵심 4개 지표, Code Hygiene(코드 건전성) 바를 한 장에 압축한 대시보드 |
| **`bento`** | `840×290` | `bento-{dark,light}.svg` | 도넛 차트와 검증 지표 타일로 구성된 모듈형 벤토 그리드 |
| **`passport`** | `760×264` | `passport-{dark,light}.svg` | 항목별 요약(`GUARDRAILS`, `GOVERNANCE`, `DELIVERY`, `HYGIENE`, `IDENTITY`)과 원형 검증 스탬프 |
| **`terminal`** | `720×가변` | `terminal-{dark,light}.svg` | CLI 출력 스타일; 0건 항목을 자동으로 숨기고 표시 줄 수에 맞춰 높이 조절 |
| **`full`** | `880px` × 4 | `{hero,ledger,audit-log,signoff}-{dark,light}.svg` | `modules`로 원하는 카드만 골라 조합할 수 있는 4카드 전체 대시보드 |

> **미리보기 참고:** 아래 컴팩트 레이아웃 4종은 **Hybrid** 프로필(로컬 서명 커밋 있음 → `[✓ GPG/SSH]` 배지 표시)과 **Solo** 프로필(서명 커밋 없음 → `[✓ GPG/SSH]` 배지 자동 생략)을 함께 보여줍니다.

### 1. `telemetry` (기본값 · 800×246)

<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/telemetry-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/telemetry-light.svg" />
  <img alt="Telemetry 레이아웃 (Hybrid)" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/telemetry-dark.svg" width="800" />
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/telemetry-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/telemetry-light.svg" />
  <img alt="Telemetry 레이아웃 (Solo, 미서명)" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/telemetry-dark.svg" width="800" />
</picture>

</div>

<details>
<summary>선택 옵션 <code>include_audit_log: true</code> 미리보기 (Telemetry · 800px)</summary>
<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/telemetry-audit-log-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/telemetry-audit-log-light.svg" />
  <img alt="Telemetry Audit Log" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/telemetry-audit-log-dark.svg" width="800" />
</picture>

</div>

> 위 이미지는 README용 정적 미리보기입니다. 실제 프로필에 적용하면 기본값(`clickable_audit_log: true`)으로 각 행이 개별 링크로 분할되어, 행을 클릭할 때 해당 GitHub PR·커밋·릴리즈 태그 또는 `adr_logs[].url`로 바로 이동합니다.

</details>

### 2. `bento` (모듈형 그리드 · 840×290)

<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/bento-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/bento-light.svg" />
  <img alt="Bento 레이아웃 (Hybrid)" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/bento-dark.svg" width="840" />
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/bento-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/bento-light.svg" />
  <img alt="Bento 레이아웃 (Solo, 미서명)" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/bento-dark.svg" width="840" />
</picture>

</div>

<details>
<summary>선택 옵션 <code>include_audit_log: true</code> 미리보기 (Bento · 840px)</summary>
<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/bento-audit-log-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/bento-audit-log-light.svg" />
  <img alt="Bento Audit Log" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/bento-audit-log-dark.svg" width="840" />
</picture>

</div>

> 정적 미리보기입니다. 실제 프로필에서는 `clickable_audit_log: true`(기본값)로 동작해 각 행을 클릭하면 해당 GitHub PR·커밋·릴리즈 또는 `adr_logs[].url`로 이동합니다.

</details>

### 3. `passport` (패스포트 스타일 · 760×264)

<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/passport-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/passport-light.svg" />
  <img alt="Passport 레이아웃 (Hybrid)" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/passport-dark.svg" width="760" />
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/passport-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/passport-light.svg" />
  <img alt="Passport 레이아웃 (Solo, 미서명)" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/passport-dark.svg" width="760" />
</picture>

</div>

<details>
<summary>선택 옵션 <code>include_audit_log: true</code> 미리보기 (Passport · 760px)</summary>
<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/passport-audit-log-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/passport-audit-log-light.svg" />
  <img alt="Passport Audit Log" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/passport-audit-log-dark.svg" width="760" />
</picture>

</div>

> 정적 미리보기입니다. 실제 프로필에서는 `clickable_audit_log: true`(기본값)로 동작해 각 행을 클릭하면 해당 GitHub PR·커밋·릴리즈 또는 `adr_logs[].url`로 이동합니다.

</details>

### 4. `terminal` (CLI 출력 · 720×가변)

<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/terminal-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/terminal-light.svg" />
  <img alt="Terminal 레이아웃 (Hybrid)" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/terminal-dark.svg" width="720" />
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/terminal-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/terminal-light.svg" />
  <img alt="Terminal 레이아웃 (Solo, 미서명)" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/solo/terminal-dark.svg" width="720" />
</picture>

</div>

<details>
<summary>선택 옵션 <code>include_audit_log: true</code> 미리보기 (Terminal · 720px)</summary>
<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/terminal-audit-log-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/terminal-audit-log-light.svg" />
  <img alt="Terminal Audit Log" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/terminal-audit-log-dark.svg" width="720" />
</picture>

</div>

> 정적 미리보기입니다. 실제 프로필에서는 `clickable_audit_log: true`(기본값)로 동작해 각 행을 클릭하면 해당 GitHub PR·커밋·릴리즈 또는 `adr_logs[].url`로 이동합니다.

</details>

### 5. `full` (4카드 전체 대시보드 · 880px)

<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/hero-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/hero-light.svg" />
  <img alt="Full 레이아웃 — Hero" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/hero-dark.svg" width="880" />
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/ledger-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/ledger-light.svg" />
  <img alt="Full 레이아웃 — Ledger" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/ledger-dark.svg" width="880" />
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/audit-log-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/audit-log-light.svg" />
  <img alt="Full 레이아웃 — Audit Log" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/audit-log-dark.svg" width="880" />
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/signoff-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/signoff-light.svg" />
  <img alt="Full 레이아웃 — Sign-off" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/collaborator/signoff-dark.svg" width="880" />
</picture>

</div>

> 실제 프로필에서는 `audit-log`가 기본값(`clickable_audit_log: true`)으로 적용되어, 각 행을 클릭하면 해당 GitHub PR·커밋·릴리즈 태그 또는 `adr_logs[].url`로 바로 이동합니다.

---

## 빠른 시작 (초보자 가이드)

아래 필수 5단계(비공개·조직 저장소 통계가 필요하면 선택 6단계 추가)를 따라 하면 약 2분 안에 내 GitHub 프로필에 Signoff를 적용할 수 있습니다.

### 1단계. GitHub 프로필 저장소 만들기
아직 프로필 저장소가 없다면 GitHub에서 **New repository**를 눌러 아래처럼 생성합니다.
- **Repository name:** 본인 GitHub 아이디와 완전히 같은 이름 (예: `octocat/octocat`)
- **Visibility:** **Public**
- **Initialize:** **Add a README file** 체크

### 2단계 (선택). `README.md`에 마커 추가하기
프로필 저장소의 `README.md`에서 카드를 원하는 위치에 배치하고 싶다면 아래 HTML 주석 두 줄을 붙여 넣습니다(생략하면 `README.md` 하단에 자동 추가됩니다).

```markdown
<!-- SIGNOFF-PROFILE:START -->
<!-- SIGNOFF-PROFILE:END -->
```

### 3단계. GitHub Actions 워크플로우 만들기
프로필 저장소에서 **Add file → Create new file**을 눌러 `.github/workflows/signoff.yml` 파일을 만들고 아래 내용을 그대로 붙여 넣습니다.

```yaml
name: Update Signoff Profile

on:
  schedule:
    # 00:00 UTC 정각은 GitHub Actions 트래픽 집중으로 지연·누락될 수 있어 비혼잡 시각 권장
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

### 4단계. Actions 쓰기 권한 확인하기
프로필 저장소의 **Settings → Actions → General → Workflow permissions**에서 **Read and write permissions**가 선택되어 있는지 확인하고, 변경했다면 **Save**를 누릅니다(워크플로우에도 `permissions: contents: write`가 포함되어 있습니다).

### 5단계. 첫 수동 실행하기
상단 **Actions** 탭 → **Update Signoff Profile** 선택 → **Run workflow** 버튼을 누릅니다.  
1분 내외로 `assets/signoff/` 디렉터리에 SVG가 생성되고 `README.md`가 자동으로 업데이트됩니다. 이후에는 설정한 스케줄(예: 매일 `03:17 UTC` · 한국시간 오후 12시 17분)에 자동 갱신되며, 정각(`00:00 UTC`)을 피해 원하는 분/시각으로 바꾸는 것을 권장합니다.

### 6단계 (선택). `GH_PAT`로 비공개·조직 저장소 수치 포함하기
기본 `GITHUB_TOKEN`만으로도 시크릿 설정 없이 공개 활동을 모두 집계합니다. **비공개·조직 저장소의 숫자 통계**(`include_private_stats: "true"`)를 포함하거나, **무료 API 할당량을 5배**(시간당 1,000 → 5,000 포인트, 활동량이 많은 계정에서 `lookback_months: "all"` 사용 시 유용)로 늘리고 싶을 때만 아래 단계를 진행하세요.

사용 범위에 맞는 토큰 방식을 선택하면 됩니다.

- **개인 비공개 저장소만 포함 (권장 · 최소 권한):**  
  GitHub **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**으로 이동합니다. **Resource owner**를 본인 계정으로 두고 **All repositories**를 선택한 뒤, Repository permissions에서 **Contents**, **Metadata**, **Pull requests**, **Commit statuses**, **Checks**를 **Read-only**로 부여합니다.
- **소속된 여러 조직(Organization)의 비공개 저장소까지 함께 포함:**  
  Fine-grained PAT는 토큰 1개당 단일 소유자만 지정할 수 있어 여러 조직을 한 번에 조회할 수 없습니다. 여러 조직의 비공개 저장소까지 포함하려면 **Tokens (classic) → Generate new token (classic)**에서 **`repo`**와 **`read:org`**를 체크해 발급합니다.

발급한 토큰은 프로필 저장소의 **Settings → Secrets and variables → Actions → New repository secret**에서 Name을 `GH_PAT`로 저장한 뒤, `.github/workflows/signoff.yml`을 아래와 같이 수정합니다.

```yaml
      - uses: meowbutlerdev/signoff@v1
        with:
          github_token: ${{ secrets.GH_PAT }}
          has_pat: "true"
          include_private_stats: "true"
          auto_commit: "true"
```

> 어떤 토큰을 사용하더라도 비공개 저장소의 PR·커밋·릴리즈 제목과 태그는 모든 SVG에서 **엄격히 제외**됩니다.

---

## 커스터마이징 가이드

워크플로우의 `with:` 입력으로 간단히 조정하거나, 프로필 저장소 루트에 `profile.config.yml`을 추가해 세부 옵션을 설정할 수 있습니다(전체 예제는 [`profile.config.example.yml`](https://github.com/meowbutlerdev/signoff/blob/main/profile.config.example.yml) 및 [`docs/workflows/signoff.example.yml`](https://github.com/meowbutlerdev/signoff/blob/main/docs/workflows/signoff.example.yml) 참고). **[실시간 미리보기](https://signoff-playground.meowbutlerdev.workers.dev/)**에서 바로 다크/라이트 레이아웃을 확인하고 워크플로우·설정 스니펫을 복사하거나, 로컬에서 `npm run dev`를 실행해 본인 GitHub 데이터로 미리볼 수 있습니다.

### 레이아웃 변경 및 `audit-log` 추가
```yaml
- uses: meowbutlerdev/signoff@v1
  with:
    layout: "bento"             # telemetry (기본값) | bento | passport | terminal | full
    include_audit_log: "true"   # 컴팩트 레이아웃 하단에 audit-log 추가
    clickable_audit_log: "true" # 기본값; "false"로 두면 단일 정적 audit-log.svg 생성
    auto_commit: "true"
```

### 집계 기간 표시 위치 지정 (`period_display`)
허용 값: `card`, `hero`, `ledger`, `signoff`, `readme` (기본값: 컴팩트 레이아웃 `["card"]`, `full` 레이아웃 `["ledger", "readme"]`).

```yaml
# 워크플로우 입력:
period_display: "card,readme"  # 모든 곳에서 숨기려면 "none"

# 또는 profile.config.yml:
period_display: [card, readme] # 모두 숨기려면 []
```

### `full` 레이아웃 카드 선택 (`modules`)
```yaml
layout: "full"
modules: [hero, ledger, audit-log] # hero, ledger, audit-log, signoff 중 원하는 카드만 선택
```

### 포인트 색상 변경 (`colors`)
4가지 시맨틱 포인트 색상을 원하는 6자리 HEX 코드로 덮어쓸 수 있습니다(다크/라이트 공통 적용).
```yaml
colors:
  emerald: "#3FB950" # 검증 스탬프, 체크마크, APPROVED / CI PASSED / SIGNED
  cyan: "#58A6FF"    # @아이디, MERGED, ADR, Releases
  amber: "#D29922"   # REFACTOR, HARDEN
  crimson: "#F85149" # FIX, SECURITY
```

### 원하는 KPI 고정 (`pin_kpis`)
`telemetry`, `bento`, `full`(`ledger`) 레이아웃에서 최대 4개 KPI를 지정한 우선순위로 상단에 고정할 수 있습니다.
```yaml
# 사용 가능한 키: pr_reviews, merged_prs, guardrailed_repos, shipped_releases, ci_checks, hardening_ratio, signed_commits
pin_kpis: [hardening_ratio, signed_commits]
```

### `audit-log` 다양성 선별, 소스 필터 및 우측 상태 라벨 변경 (`audit_log_strategy`, `audit_log_sources`, `status_labels`)
```yaml
audit_log_limit: 5 # 1~10
audit_log_strategy: "balanced" # chronological (기본값) | balanced (소스·저장소 다양성 보장)
audit_log_sources: [adr, review, pr, release, commit]
show_verification_statuses: [APPROVED, MERGED, CI PASSED, SIGNED] # RELEASED 추가 가능
status_labels:
  CI PASSED: "CI OK"
  SIGNED: "GPG SIGNED"
```

### 커스텀 배지 및 팀 키워드 추가 (`custom_badges`, `hardening_keywords`)
커스텀 배지(영문 대문자 `2~9`자)는 기본 커밋 분류 규칙보다 먼저 평가됩니다.
```yaml
custom_badges:
  - name: "PERF"
    color: "cyan" # emerald | cyan | amber | crimson
    keywords: ["perf:", "⚡", "성능", "최적화", "benchmark"]
  - name: "INFRA"
    color: "amber"
    keywords: ["infra:", "docker", "k8s", "terraform", "배포"]

hardening_keywords: ["[장애대응]", "[QA]"]
exclude_keywords: ["[WIP]"]
```

### 수동 ADR 항목 고정 (`adr_logs`)
수동 ADR 항목은 항상 `audit-log` 최상단에 우선 표시됩니다. `url`에 `http(s)` 주소를 넣으면 `clickable_audit_log: true`일 때 행 클릭 시 해당 링크로 이동합니다.
```yaml
adr_logs:
  - hash: "a4f9c12"
    badge: "ADR" # 기본 배지 또는 custom_badges 이름
    title: "ADR-014: Isolate WAL compaction onto dedicated worker pool"
    date: "2026-12"
    repo: "architecture"
    # url: 선택 — 행 클릭 시 열릴 http(s) 링크
```

> **IDE 자동완성 및 호버 설명:** `profile.config.yml` 첫 줄에 `# yaml-language-server: $schema=https://raw.githubusercontent.com/meowbutlerdev/signoff/main/profile.config.schema.json`을 넣으면 VS Code, Cursor, JetBrains IDE에서 스키마 검증과 자동완성이 동작합니다.

---

## Action 입력 옵션

| 입력 (`with:`) | 기본값 | 설명 |
| --- | --- | --- |
| `github_token` | `${{ github.token }}` | GitHub GraphQL API 요청용 토큰 |
| `username` | `profile.config.yml` 또는 `${{ github.repository_owner }}` | 대상 GitHub 사용자명 |
| `config_path` | `profile.config.yml` | 선택적 설정 파일 경로 |
| `output_dir` | `assets/signoff` | 생성된 SVG 저장 디렉터리 |
| `readme_path` | `README.md` | 마커가 포함된 README 파일 경로 |
| `layout` | `telemetry` | 레이아웃 프리셋: `telemetry`, `bento`, `passport`, `terminal`, `full` |
| `include_audit_log` | `"false"` | 컴팩트 1카드 레이아웃 하단에 `audit-log` 추가 (`full`에서는 무시) |
| `clickable_audit_log` | `"true"` | `audit-log`를 행별 클릭 링크 SVG로 분할 (`"false"` 시 단일 정적 SVG) |
| `period_display` | *(레이아웃 기본값)* | 기간 표시 위치 (`card,hero,ledger,signoff,readme`) 또는 `none` |
| `modules` | `hero,ledger,audit-log,signoff` | 렌더링할 모듈 목록 (`full` 레이아웃 전용) |
| `pin_kpis` | *(없음)* | 상단에 우선 고정할 KPI 키 목록 (최대 4개: `pr_reviews,merged_prs,guardrailed_repos,shipped_releases,ci_checks,hardening_ratio,signed_commits`) |
| `audit_log_limit` | `5` | `audit-log` 표시 행 수 (`1~10`) |
| `audit_log_strategy` | `chronological` | `audit-log` 선별 전략: `chronological`(최신순) 또는 `balanced`(소스·저장소 다양성 우선 후 최신순 보충) |
| `lookback_months` | `12` | 집계 기간(개월, `1+`) 또는 전체 기간(`"all"`) |
| `has_pat` | `"false"` | PAT 전달 시 `"true"` (`ghp_`, `github_pat_`, `gho_` 접두사는 자동 감지) |
| `include_private_stats` | `"false"` | 비공개 저장소 수치 통계 포함 (제목·태그는 절대 비노출) |
| `preserve_on_error` | `"true"` | GitHub API 일시 장애 시 기존 SVG를 덮어쓰지 않고 보존 |
| `auto_commit` | `"false"` | 생성된 SVG와 `README.md`를 자동 커밋·푸시 |
| `commit_message` | `chore(signoff): update verified engineering profile` | `auto_commit` 활성화 시 사용할 커밋 메시지 |
| `ai_classifier` | `"false"` | 모호한 공개 커밋에 OpenAI 호환 AI 분류기 선택 적용 (`ai_base_url`, `ai_api_key`, `ai_model` 지정 필요) |
| `ai_base_url` | *(없음)* | `ai_classifier` 활성화 시 사용할 OpenAI 호환 Chat Completions API 기본 URL (예: Gemini AI Studio, Groq, OpenRouter, OpenAI) |
| `ai_api_key` | *(없음)* | `ai_classifier` 활성화 시 사용할 프로바이더 API 키 (`${{ secrets.AI_API_KEY }}`로 전달; `profile.config.yml` 저장 불가) |
| `ai_model` | *(없음)* | `ai_classifier` 활성화 시 사용할 모델 ID (예: `gemini-2.5-flash`, `openai/gpt-oss-20b`, `openrouter/free`, `gpt-4o-mini`) |
| `dry_run` | `"false"` | `README.md` 수정 및 커밋 없이 SVG만 생성 |

<details>
<summary>선택 사항: OpenAI 호환 AI 분류기 설정 예시 (<code>ai_classifier: "true"</code>)</summary>

특정 프로바이더를 기본값으로 고정하지 않습니다. 사용하려는 프로바이더의 API 키를 저장소 시크릿(예: `AI_API_KEY`)에 등록한 뒤 `ai_base_url`, `ai_model`, `ai_api_key`를 함께 지정하세요.

```yaml
      - uses: meowbutlerdev/signoff@v1
        with:
          auto_commit: "true"
          ai_classifier: "true"
          ai_base_url: "https://generativelanguage.googleapis.com/v1beta/openai"
          ai_model: "gemini-2.5-flash"
          ai_api_key: ${{ secrets.AI_API_KEY }}
```

| 프로바이더 | `ai_base_url` | `ai_model` 예시 |
| --- | --- | --- |
| **Google Gemini (AI Studio)** | `https://generativelanguage.googleapis.com/v1beta/openai` | `gemini-2.5-flash` |
| **Groq** | `https://api.groq.com/openai/v1` | `openai/gpt-oss-20b` |
| **OpenRouter** | `https://openrouter.ai/api/v1` | `openrouter/free` |
| **OpenAI** | `https://api.openai.com/v1` | `gpt-4o-mini` |

> `ai_base_url`, `ai_api_key`, `ai_model` 중 하나라도 비어 있거나 프로바이더 오류가 발생하면 경고를 출력하고 기본 규칙 기반 분류로 안전하게 폴백합니다.

</details>

---

## 지표 집계 방식

### 원형 검증 스탬프 3단계 상태 (`hero` · `passport`)
임의의 알파벳 등급(A+, S 등) 대신 GitHub GraphQL 실시간 검증 상태를 그대로 표시합니다.

<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/stamps-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/stamps-light.svg" />
  <img alt="원형 검증 스탬프 상태 (VERIFIED, PENDING, OFFLINE)" src="https://raw.githubusercontent.com/meowbutlerdev/signoff/main/docs/examples/stamps-dark.svg" width="760" />
</picture>
</div>

- **`VERIFIED`** *(Emerald)* — 실시간 GraphQL 조회가 성공하고 집계 기간 내 검증 신호가 1개 이상 확인된 상태
- **`PENDING`** *(Amber)* — 실시간 GraphQL 조회는 성공했으나 기간 내 검증 신호가 0건인 상태(신규·비활성 계정 등)
- **`OFFLINE`** *(Muted)* — 토큰 미제공 또는 API 장애로 오프라인 폴백 데이터로 렌더링된 상태

### 동적 상위 4개 KPI 및 산정 규칙
고유 색상을 가진 7개 후보 지표 중 0보다 큰 지표를 우선순위에 따라 최대 4개까지 자동 승격해 표시합니다.

1. **`PR REVIEWS`** *(Emerald)* — 기간 내 완료한 PR 리뷰 수 (`CHANGES_REQUESTED`/`COMMENTED` 리뷰가 있으면 실질 리뷰 비율을 부가 표시)
2. **`MERGED PRs`** *(Cyan)* — 본인이 작성해 머지된 PR 수 (팀·오픈소스 vs 개인 저장소 비율 표시)
3. **`GUARDRAILED REPOS`** *(Amber)* — 기간 내 활성 비포크(non-fork) 저장소 중 아래 항목을 하나 이상 갖춘 비율
   - **CI 설정:** `.github/workflows`, `.circleci`, `.travis.yml`, `Jenkinsfile`, `.gitlab-ci.yml`, `azure-pipelines.yml`, `bitbucket-pipelines.yml`, `.buildkite`, `.drone.yml`, `.cirrus.yml`, `.woodpecker*`, `ci_scripts`
   - **테스트:** `tests`, `test`, `__tests__`, `Tests`, `*Tests`, `*UITests`, `*.Tests`, `*_tests`, `spec`(Ruby/RSpec), `src/{test,tests,__tests__,androidTest}` 및 `src/*_test.go`·`src/*.test.*`, 또는 루트 테스트 러너 설정(`vitest.config.*`, `jest.config.*`, `playwright.config.*`, `cypress.config.*`, `pytest.ini`, `phpunit.xml`, `.rspec` 등)
   - **AI 코딩 규칙 문서:** `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.cursorrules`, `.cursor`, `.claude`, `.windsurfrules`, `.clinerules`, `.github/copilot-instructions.md`, `.github/instructions`
4. **`SHIPPED RELEASES`** *(Indigo)* — 기간 내 게시된 정식(non-draft) 릴리즈 수 (외부·조직 저장소는 본인 작성 릴리즈만, 개인 저장소는 본인 또는 자동화 배포 릴리즈 포함)
5. **`CI CHECKS PASSED`** *(Teal)* — `SUCCESS` CI 상태를 가진 커밋 수와 통과율. 피처 브랜치 디버깅 과정의 실패가 불리하게 작용하지 않도록 통합 브랜치(기본 브랜치 + 존재하는 경우 `dev`/`develop`) 기준으로 집계
6. **`HARDENING RATIO`** *(Crimson)* — 검사된 커밋 중 다국어 3단계 분류기(한·영·일·중 키워드 + Conventional Commits + Gitmoji + 선택적 OpenAI 호환 AI 분류기)로 `fix`, `security`, `refactor`, `test`/`harden`으로 판정된 비율
7. **`SIGNED COMMITS`** *(Violet)* — 유효한 로컬 GPG/SSH 서명(`signature.isValid && !wasSignedByGitHub`)이 포함된 커밋 수. 컴팩트 레이아웃에서는 1건 이상일 때 `[✓ GPG/SSH]` 배지로 표시하며, 0건이면 자연스럽게 생략

### 브랜치 및 저장소 탐색 범위
- `commitContributionsByRepository`와 `repositories(orderBy: PUSHED_AT DESC)`를 함께 조회해 기간 내 활성 비포크 저장소를 누락 없이 수집합니다.
- 커밋 검사는 `dev`/`develop` 및 피처 브랜치를 포함한 **활성 브랜치**(`refs/heads/*`, 저장소당 비기본 브랜치 최대 20개)를 대상으로 하며, 본인 GitHub 작성자 ID로 필터링한 뒤 커밋 SHA(`oid`) 기준으로 중복을 제거합니다.
- 저장소 품질 가드레일(CI·테스트·AI 규칙) 탐지는 `dev`/`develop` 통합 브랜치가 기본 브랜치보다 더 활발하고 최신일 때 두 브랜치의 트리를 합집합으로 병합해 확인합니다.

### `audit-log` 우측 검증 태그
우측 상태 태그는 실제 GitHub 검증 신호가 확인된 행에만 표시됩니다(`show_verification_statuses`, `status_labels`로 조정 가능).
- **`APPROVED`** — 본인이 `APPROVED` 리뷰를 남긴 공개 PR
- **`MERGED`** — 본인이 작성해 머지된 공개 PR
- **`CI PASSED`** — `statusCheckRollup`이 `SUCCESS`인 커밋
- **`SIGNED`** — 유효한 로컬 GPG/SSH 서명이 포함된 커밋(`CI PASSED`가 없을 때 표시) 또는 서명이 검증된 태그(annotated/lightweight)가 달린 릴리즈
- **`RELEASED`** *(선택 옵션 · 기본 비표시)* — 게시된 릴리즈(좌측 `RELEASE` 배지와의 중복을 피하기 위해 기본 숨김이며, `show_verification_statuses`에 추가해 켤 수 있음)

---

## 자주 묻는 질문 (FAQ)

- **비공개 저장소의 제목이나 릴리즈 태그가 공개 프로필에 노출될 수 있나요?**  
  아니요. `GH_PAT`와 `include_private_stats: "true"`를 켜더라도 `repository.isPrivate` 필터가 모든 비공개 저장소의 PR·커밋·릴리즈 제목 및 태그를 SVG 생성 전에 완전히 차단합니다.
- **`lookback_months: "all"`을 쓰면 과금되거나 API 제한으로 실패하나요?**  
  아니요. Signoff는 무료로 실행되며 GitHub 기본 무료 GraphQL 할당량(`GITHUB_TOKEN` 시간당 1,000 포인트, `GH_PAT` 시간당 5,000 포인트) 내에서 동작합니다. 잔여 할당량이 안전 기준에 가까워지면 실패 대신 Actions 경고와 함께 페이지네이션을 안전하게 중단합니다.
- **`audit-log`의 일부 행 오른쪽이 비어 있는 이유는 무엇인가요?**  
  우측 태그(`APPROVED`, `MERGED`, `CI PASSED`, `SIGNED`)는 검증 신호가 확인된 항목에만 표시됩니다. CI 워크플로우가 없는 일반 미서명 푸시는 커밋 제목 공간을 넓게 쓰기 위해 우측을 비워 둡니다.
- **GitHub API가 일시적으로 장애가 나면 프로필 SVG가 깨지나요?**  
  기본값인 `preserve_on_error: "true"` 덕분에 장애 시 폴백 데이터로 덮어쓰지 않고 기존 `assets/signoff/` 파일을 그대로 유지합니다.
- **매일 예약된 워크플로우가 가끔 실행되지 않거나 지연되는 이유는 무엇인가요?**  
  GitHub Actions는 매시 정각(특히 `00:00 UTC`)에 전 세계 스케줄 작업이 몰려 실행이 지연되거나 드롭될 수 있습니다. `17 3 * * *`처럼 정각을 피한 임의의 분/시각을 사용하세요. 또한 공개 저장소에 60일 연속 커밋 활동이 없으면 GitHub이 스케줄 워크플로우를 자동 비활성화하므로, 이 경우 **Actions** 탭에서 다시 활성화하면 됩니다. `cron` 수정 후에도 스케줄이 전혀 실행되지 않는다면 **Actions → `...` → Disable workflow → Enable workflow**로 스케줄러를 강제 재등록해 보세요. 드롭 없이 정시 실행이 꼭 필요하다면 **Run workflow**로 수동 실행하거나, Cloudflare Workers Cron Triggers·cron-job.org 같은 외부 스케줄러에서 프로필 저장소 전용 최소 권한 Fine-grained PAT(`Actions: Read and write`)로 GitHub `workflow_dispatch` API를 호출할 수 있습니다.

---

## 로컬 개발

```bash
npm install
export GITHUB_TOKEN="$(gh auth token)"
npm run dev          # http://localhost:4173 에서 다크/라이트 실시간 미리보기
npm test             # Vitest 단위 및 SVG 스냅샷 테스트
npm run typecheck    # TypeScript 엄격 타입 체크
npm run examples     # docs/examples 예제 SVG 재생성
npm run verify:svgs  # SVG XML, viewBox, reduced-motion 규칙 검증
npm run build            # GitHub Actions용 dist/index.cjs 번들링
npm run build:playground # 정적 플레이그라운드 설정 생성기 빌드 (playground/dist)
```

## 라이선스

[MIT 라이선스](https://github.com/meowbutlerdev/signoff/blob/main/LICENSE)로 배포됩니다.

기여 가이드, 행동 강령, 보안 정책은 [CONTRIBUTING.md](https://github.com/meowbutlerdev/signoff/blob/main/CONTRIBUTING.md), [CODE_OF_CONDUCT.md](https://github.com/meowbutlerdev/signoff/blob/main/CODE_OF_CONDUCT.md), [SECURITY.md](https://github.com/meowbutlerdev/signoff/blob/main/SECURITY.md)를 참고해 주세요.
