import { analyzeProfile } from "../../src/github/analyzer.js";
import { getPreviewRawData } from "../../src/preview/mock-data.js";
import {
  renderAuditLogSvg,
  renderSplitAuditLogSvgs,
} from "../../src/svg/audit-log.js";
import { renderBentoSvg } from "../../src/svg/bento.js";
import { renderHeroSvg } from "../../src/svg/hero.js";
import { renderLedgerSvg } from "../../src/svg/ledger.js";
import { renderPassportSvg } from "../../src/svg/passport.js";
import { renderSignoffSvg } from "../../src/svg/signoff.js";
import { renderTelemetrySvg } from "../../src/svg/telemetry.js";
import { renderTerminalSvg } from "../../src/svg/terminal.js";
import {
  ALL_AUDIT_SOURCES,
  ALL_MODULES,
  type AnalyzedProfile,
  type AuditLogItem,
  type AuditLogStrategy,
  type AuditSourceType,
  DEFAULT_PERIOD_DISPLAY_COMPACT,
  DEFAULT_PERIOD_DISPLAY_FULL,
  DEFAULT_VERIFICATION_STATUSES,
  type KpiKey,
  LAYOUT_WIDTHS,
  type LayoutKey,
  type LookbackMonths,
  type ModuleKey,
  type PeriodDisplayTarget,
  type ProfileConfig,
  type RawGitHubData,
  type RenderTargetKey,
  type ThemeMode,
} from "../../src/types.js";

type ColorPalette = {
  emerald: string;
  cyan: string;
  amber: string;
  crimson: string;
};

const COLOR_PRESETS: Record<string, ColorPalette> = {
  github: {
    emerald: "#3FB950",
    cyan: "#58A6FF",
    amber: "#D29922",
    crimson: "#F85149",
  },
  nord: {
    emerald: "#A3BE8C",
    cyan: "#88C0D0",
    amber: "#EBCB8B",
    crimson: "#BF616A",
  },
  tokyo: {
    emerald: "#9ECE6A",
    cyan: "#7AA2F7",
    amber: "#E0AF68",
    crimson: "#F7768E",
  },
  catppuccin: {
    emerald: "#A6E3A1",
    cyan: "#89B4FA",
    amber: "#F9E2AF",
    crimson: "#F38BA8",
  },
  mono: {
    emerald: "#D0D7DE",
    cyan: "#8B949E",
    amber: "#A8B1BC",
    crimson: "#6E7681",
  },
};

const DEFAULT_COLORS = COLOR_PRESETS.github;

function pickOffPeakCron(): string {
  const offPeakMinutes = Array.from({ length: 58 }, (_, i) => i + 1).filter(
    (m) => m !== 30
  );
  const minute =
    offPeakMinutes[Math.floor(Math.random() * offPeakMinutes.length)] ?? 17;
  const hour = Math.floor(Math.random() * 24);
  return `${minute} ${hour} * * *`;
}

const DEFAULT_OFFPEAK_CRON = pickOffPeakCron();

interface PlaygroundState {
  scenario: "collaborator" | "solo" | "live";
  layout: LayoutKey;
  includeAuditLog: boolean;
  clickableAuditLog: boolean;
  modules: ModuleKey[];
  auditLogSources: AuditSourceType[];
  auditLogStrategy: AuditLogStrategy;
  pinKpis: KpiKey[];
  lookbackMonths: LookbackMonths;
  periodChoice: string;
  auditLogLimit: number;
  includePrivateStats: boolean;
  title: string;
  bio: string;
  statusText: string;
  colors: ColorPalette;
  themeView: "split" | "dark" | "light";
  codeTab: "workflow" | "config" | "readme";
  liveAvailable: boolean;
  liveUsername: string;
  liveRaw: RawGitHubData | null;
  liveLoading: boolean;
  notice: string;
}

const state: PlaygroundState = {
  scenario: "collaborator",
  layout: "telemetry",
  includeAuditLog: false,
  clickableAuditLog: true,
  modules: [...ALL_MODULES],
  auditLogSources: [...ALL_AUDIT_SOURCES],
  auditLogStrategy: "chronological",
  pinKpis: [],
  lookbackMonths: 12,
  periodChoice: "default",
  auditLogLimit: 5,
  includePrivateStats: false,
  title: "",
  bio: "",
  statusText: "AUDITING PRODUCTION",
  colors: { ...DEFAULT_COLORS },
  themeView: "split",
  codeTab: "workflow",
  liveAvailable: false,
  liveUsername: "",
  liveRaw: null,
  liveLoading: false,
  notice: "",
};

let toastTimer: number | undefined;

function showRowPreviewToast(dest: string): void {
  const el = document.getElementById("link-toast")!;
  const titleEl = document.createElement("strong");
  titleEl.textContent = "Clickable row preview";
  const br = document.createElement("br");
  const prefix = document.createTextNode(
    "In your live profile, this row opens: "
  );
  const codeEl = document.createElement("code");
  codeEl.textContent = dest;
  el.replaceChildren(titleEl, br, prefix, codeEl);
  el.classList.remove("hidden");
  if (toastTimer !== undefined) {
    window.clearTimeout(toastTimer);
  }
  toastTimer = window.setTimeout(() => {
    el.classList.add("hidden");
  }, 3600);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const PERIOD_OPTIONS_COMPACT: Array<{ value: string; label: string }> = [
  { value: "default", label: "Layout default (card)" },
  { value: "card", label: "card" },
  { value: "card,readme", label: "card + readme" },
  { value: "readme", label: "readme" },
  { value: "none", label: "none (hide)" },
];

const PERIOD_OPTIONS_FULL: Array<{ value: string; label: string }> = [
  { value: "default", label: "Layout default (ledger + readme)" },
  { value: "ledger,readme", label: "ledger + readme" },
  { value: "hero,ledger", label: "hero + ledger" },
  { value: "hero,ledger,signoff", label: "hero + ledger + signoff" },
  { value: "signoff", label: "signoff" },
  { value: "readme", label: "readme" },
  { value: "none", label: "none (hide)" },
];

function syncPeriodOptions(): void {
  const periodEl = document.getElementById("opt-period") as HTMLSelectElement;
  const options =
    state.layout === "full" ? PERIOD_OPTIONS_FULL : PERIOD_OPTIONS_COMPACT;
  periodEl.innerHTML = options
    .map(
      (o) =>
        `<option value="${escapeHtml(o.value)}">${escapeHtml(o.label)}</option>`
    )
    .join("");
  const valid = options.some((o) => o.value === state.periodChoice);
  if (!valid) {
    state.periodChoice = "default";
  }
  periodEl.value = state.periodChoice;
}

function resolvePeriodDisplay(): PeriodDisplayTarget[] {
  if (state.periodChoice === "default") {
    return state.layout === "full"
      ? [...DEFAULT_PERIOD_DISPLAY_FULL]
      : [...DEFAULT_PERIOD_DISPLAY_COMPACT];
  }
  if (state.periodChoice === "none") return [];
  return state.periodChoice.split(",") as PeriodDisplayTarget[];
}

function getCustomColors(): ProfileConfig["colors"] | undefined {
  const overrides: NonNullable<ProfileConfig["colors"]> = {};
  let hasAny = false;
  (Object.keys(DEFAULT_COLORS) as Array<keyof ColorPalette>).forEach((k) => {
    if (state.colors[k].toUpperCase() !== DEFAULT_COLORS[k].toUpperCase()) {
      overrides[k] = state.colors[k].toUpperCase();
      hasAny = true;
    }
  });
  return hasAny ? overrides : undefined;
}

function isAuditLogVisible(): boolean {
  if (state.layout === "full") {
    return state.modules.includes("audit-log");
  }
  return state.includeAuditLog;
}

function needsProfileConfigFile(): boolean {
  return Boolean(
    getCustomColors() ||
      state.title.trim() ||
      (state.layout === "full" && state.bio.trim()) ||
      (state.statusText.trim() &&
        state.statusText.trim() !== "AUDITING PRODUCTION") ||
      state.auditLogSources.length < ALL_AUDIT_SOURCES.length
  );
}

function buildMockPreviewDestination(
  item: AuditLogItem,
  username: string
): string {
  if (item.url) return item.url;
  const repoPath = item.repo.includes("/")
    ? item.repo
    : `${username}/${item.repo}`;
  if (item.badge === "RELEASE") {
    const tag = item.title.split(/\s+[—–-]\s+/)[0]?.trim() || "v1.0.0";
    return `github.com/${repoPath}/releases/tag/${tag}`;
  }
  if (item.badge === "REVIEW" || item.verificationTag === "MERGED") {
    return `github.com/${repoPath}/pull/${item.hash.slice(0, 4)}`;
  }
  if (item.badge === "ADR") {
    return `adr_logs[].url (custom link)`;
  }
  return `github.com/${repoPath}/commit/${item.hash}`;
}

function applyMockPrivateDelta(raw: RawGitHubData): RawGitHubData {
  const cloned: RawGitHubData = structuredClone(raw);
  cloned.includePrivateStats = true;

  if (state.scenario === "collaborator") {
    cloned.collaborator.prReviews += 34;
    cloned.collaborator.mergedPrs += 18;
    cloned.collaborator.externalMergedPrs += 14;
    cloned.solo.shippedReleases += 4;
    cloned.solo.releaseReposCount += 2;
    cloned.solo.ciChecksPassed += 42;
    cloned.solo.ciChecksTotal += 44;
    cloned.solo.hardeningCommits += 19;
    cloned.solo.inspectedCommits += 48;
    cloned.solo.hardeningRatio = Math.round(
      (cloned.solo.hardeningCommits / cloned.solo.inspectedCommits) * 100
    );
    cloned.solo.guardrailedReposCount += 2;
    cloned.solo.inspectedReposCount += 2;
    cloned.solo.reposWithCi += 2;
    cloned.solo.reposWithTests += 2;
    cloned.solo.reposWithAiGuardrails += 1;
    cloned.solo.guardrailedReposRatio = Math.round(
      (cloned.solo.guardrailedReposCount / cloned.solo.inspectedReposCount) *
        100
    );
  } else {
    cloned.solo.shippedReleases += 5;
    cloned.solo.releaseReposCount += 2;
    cloned.solo.ciChecksPassed += 56;
    cloned.solo.ciChecksTotal += 58;
    cloned.solo.hardeningCommits += 26;
    cloned.solo.inspectedCommits += 60;
    cloned.solo.hardeningRatio = Math.round(
      (cloned.solo.hardeningCommits / cloned.solo.inspectedCommits) * 100
    );
    cloned.solo.guardrailedReposCount += 3;
    cloned.solo.inspectedReposCount += 3;
    cloned.solo.reposWithCi += 3;
    cloned.solo.reposWithTests += 2;
    cloned.solo.reposWithAiGuardrails += 2;
    cloned.solo.guardrailedReposRatio = Math.round(
      (cloned.solo.guardrailedReposCount / cloned.solo.inspectedReposCount) *
        100
    );
  }

  cloned.collaborator.ciPassRate =
    cloned.solo.ciChecksTotal > 0
      ? Math.round(
          (cloned.solo.ciChecksPassed / cloned.solo.ciChecksTotal) * 1000
        ) / 10
      : null;

  return cloned;
}

function renderTargetHtml(
  profile: AnalyzedProfile,
  target: RenderTargetKey,
  mode: ThemeMode
): string {
  const width = LAYOUT_WIDTHS[profile.layout];

  if (
    target === "audit-log" &&
    profile.clickableAuditLog &&
    profile.auditLogs.length > 0
  ) {
    const parts = renderSplitAuditLogSvgs(profile, mode, width);
    const slicesHtml = parts
      .map((part, idx) => {
        const isRow = part.key.startsWith("audit-log-row-");
        if (!isRow) {
          return `<div class="audit-slice">${part.svg}</div>`;
        }
        const rowItem = profile.auditLogs[idx - 1];
        const dest = rowItem
          ? buildMockPreviewDestination(rowItem, profile.username)
          : (part.url ?? "");
        const isRealUrl = Boolean(part.url);
        return `<div class="audit-slice audit-slice-clickable" data-row-dest="${escapeHtml(dest)}" data-row-live="${isRealUrl ? "1" : "0"}" title="Click to preview row link: ${escapeHtml(dest)}">${part.svg}</div>`;
      })
      .join("");
    return `<div class="svg-card" style="max-width:${width}px">${slicesHtml}</div>`;
  }

  let svg = "";
  switch (target) {
    case "telemetry":
      svg = renderTelemetrySvg(profile, mode);
      break;
    case "bento":
      svg = renderBentoSvg(profile, mode);
      break;
    case "passport":
      svg = renderPassportSvg(profile, mode);
      break;
    case "terminal":
      svg = renderTerminalSvg(profile, mode);
      break;
    case "hero":
      svg = renderHeroSvg(profile, mode);
      break;
    case "ledger":
      svg = renderLedgerSvg(profile, mode);
      break;
    case "audit-log":
      svg = renderAuditLogSvg(profile, mode, width);
      break;
    case "signoff":
      svg = renderSignoffSvg(profile, mode);
      break;
  }
  return `<div class="svg-card" style="max-width:${width}px">${svg}</div>`;
}

function resolveTargets(): RenderTargetKey[] {
  if (state.layout === "full") {
    return state.modules.length > 0 ? [...state.modules] : [...ALL_MODULES];
  }
  return state.includeAuditLog ? [state.layout, "audit-log"] : [state.layout];
}

function buildWorkflowYaml(): string {
  const withLines: string[] = [];
  if (state.includePrivateStats) {
    withLines.push(`          github_token: \${{ secrets.GH_PAT }}`);
    withLines.push(`          has_pat: "true"`);
    withLines.push(`          include_private_stats: "true"`);
  }
  if (state.layout !== "telemetry") {
    withLines.push(`          layout: "${state.layout}"`);
  }
  if (state.layout !== "full" && state.includeAuditLog) {
    withLines.push(`          include_audit_log: "true"`);
  }
  if (isAuditLogVisible() && !state.clickableAuditLog) {
    withLines.push(`          clickable_audit_log: "false"`);
  }
  if (
    state.layout === "full" &&
    state.modules.length > 0 &&
    state.modules.length < ALL_MODULES.length
  ) {
    withLines.push(`          modules: "${state.modules.join(",")}"`);
  }
  if (state.periodChoice !== "default") {
    withLines.push(`          period_display: "${state.periodChoice}"`);
  }
  if (isAuditLogVisible() && state.auditLogLimit !== 5) {
    withLines.push(`          audit_log_limit: "${state.auditLogLimit}"`);
  }
  if (isAuditLogVisible() && state.auditLogStrategy !== "chronological") {
    withLines.push(`          audit_log_strategy: "${state.auditLogStrategy}"`);
  }
  if (
    (state.layout === "telemetry" ||
      state.layout === "bento" ||
      state.layout === "full") &&
    state.pinKpis.length > 0
  ) {
    withLines.push(`          pin_kpis: "${state.pinKpis.join(",")}"`);
  }
  if (state.lookbackMonths !== 12) {
    withLines.push(`          lookback_months: "${state.lookbackMonths}"`);
  }
  withLines.push(`          auto_commit: "true"`);

  return [
    `name: Update Signoff Profile`,
    ``,
    `on:`,
    `  schedule:`,
    `    # Off-peak UTC schedule (avoid 00:00 UTC, which GitHub Actions may delay or drop)`,
    `    - cron: "${DEFAULT_OFFPEAK_CRON}"`,
    `  workflow_dispatch:`,
    ``,
    `permissions:`,
    `  contents: write`,
    ``,
    `jobs:`,
    `  signoff:`,
    `    runs-on: ubuntu-latest`,
    `    steps:`,
    `      - uses: actions/checkout@v5`,
    `      - uses: meowbutlerdev/signoff@v1`,
    `        with:`,
    ...withLines,
  ].join("\n");
}

function buildProfileConfigYaml(): string {
  const lines: string[] = [
    `# Save as profile.config.yml at the root of <username>/<username>`,
  ];

  const title = state.title.trim();
  const bio = state.bio.trim();
  const status = state.statusText.trim();
  const customColors = getCustomColors();

  if (title) {
    lines.push(`title: ${JSON.stringify(title)}`);
  }
  if (state.layout === "full" && bio) {
    lines.push(`bio: ${JSON.stringify(bio)}`);
  }
  if (status && status !== "AUDITING PRODUCTION") {
    lines.push(`status: ${JSON.stringify(status)}`);
  }
  lines.push(`layout: "${state.layout}"`);

  if (state.layout !== "full" && state.includeAuditLog) {
    lines.push(`include_audit_log: true`);
  }
  if (isAuditLogVisible() && !state.clickableAuditLog) {
    lines.push(`clickable_audit_log: false`);
  }
  if (state.layout === "full" && state.modules.length < ALL_MODULES.length) {
    lines.push(`modules: [${state.modules.join(", ")}]`);
  }
  if (state.periodChoice !== "default") {
    const targets = resolvePeriodDisplay();
    lines.push(`period_display: [${targets.join(", ")}]`);
  }
  if (state.lookbackMonths !== 12) {
    lines.push(
      `lookback_months: ${state.lookbackMonths === "all" ? '"all"' : state.lookbackMonths}`
    );
  }
  if (state.includePrivateStats) {
    lines.push(`include_private_stats: true`);
  }
  if (isAuditLogVisible() && state.auditLogLimit !== 5) {
    lines.push(`audit_log_limit: ${state.auditLogLimit}`);
  }
  if (isAuditLogVisible() && state.auditLogStrategy !== "chronological") {
    lines.push(`audit_log_strategy: "${state.auditLogStrategy}"`);
  }
  if (
    isAuditLogVisible() &&
    state.auditLogSources.length < ALL_AUDIT_SOURCES.length
  ) {
    lines.push(`audit_log_sources: [${state.auditLogSources.join(", ")}]`);
  }
  if (
    (state.layout === "telemetry" ||
      state.layout === "bento" ||
      state.layout === "full") &&
    state.pinKpis.length > 0
  ) {
    lines.push(`pin_kpis: [${state.pinKpis.join(", ")}]`);
  }
  if (customColors) {
    lines.push(`colors:`);
    for (const [key, val] of Object.entries(customColors)) {
      if (val) lines.push(`  ${key}: "${val}"`);
    }
  }

  return lines.join("\n");
}

function buildReadmeSnippet(): string {
  return [
    `<!-- Optional: place these markers anywhere in your profile README.md -->`,
    `<!-- SIGNOFF-PROFILE:START -->`,
    `<!-- SIGNOFF-PROFILE:END -->`,
  ].join("\n");
}

function formatReadmePeriodCaption(profile: AnalyzedProfile): string {
  const windowLabel =
    profile.lookbackMonths === "all"
      ? "All time"
      : `${profile.lookbackMonths} ${profile.lookbackMonths === 1 ? "month" : "months"}`;
  const scope = profile.includePrivateStats
    ? "Public + Private stats"
    : "Public";
  return `Audited period: ${profile.periodStart} – ${profile.periodEnd} (${windowLabel}) · Scope: ${scope}`;
}

async function fetchLiveData(refresh = false): Promise<void> {
  if (!state.liveAvailable) return;
  const user = state.liveUsername.trim();
  if (!user) {
    state.notice = "Enter a GitHub username to fetch live telemetry.";
    render();
    return;
  }

  state.liveLoading = true;
  const statusEl = document.getElementById("live-status-text")!;
  statusEl.textContent = `Fetching @${user}...`;

  try {
    const params = new URLSearchParams({
      user,
      private: state.includePrivateStats ? "1" : "0",
      months: String(state.lookbackMonths),
      refresh: refresh ? "1" : "0",
    });
    const res = await fetch(`/api/live?${params.toString()}`);
    const payload = (await res.json()) as {
      raw?: RawGitHubData;
      warnings?: string[];
      error?: string;
    };

    if (!res.ok || !payload.raw) {
      state.notice = payload.error ?? "Failed to fetch live GitHub data.";
      statusEl.textContent = "Live fetch failed.";
    } else {
      state.liveRaw = payload.raw;
      state.notice =
        payload.warnings && payload.warnings.length > 0
          ? payload.warnings.join(" | ")
          : "";
      statusEl.textContent = `Loaded @${payload.raw.username} (${payload.raw.solo.inspectedReposCount} repos, ${payload.raw.solo.inspectedCommits} commits)`;
    }
  } catch (err) {
    state.notice =
      err instanceof Error ? err.message : "Network error fetching live data.";
    statusEl.textContent = "Live fetch failed.";
  } finally {
    state.liveLoading = false;
    render();
  }
}

function getActiveRawData(): RawGitHubData {
  if (state.scenario === "live" && state.liveRaw) {
    return state.liveRaw;
  }

  const base = getPreviewRawData(
    state.scenario === "solo" ? "solo" : "collaborator"
  );
  const raw = state.includePrivateStats ? applyMockPrivateDelta(base) : base;
  raw.lookbackMonths = state.lookbackMonths;
  if (state.lookbackMonths === "all") {
    raw.periodStart = "2022-03-01";
  } else if (state.lookbackMonths === 6) {
    raw.periodStart = "2026-06-17";
  } else if (state.lookbackMonths === 24) {
    raw.periodStart = "2024-12-17";
  }
  return raw;
}

function bindPreviewRowClicks(): void {
  document
    .querySelectorAll<HTMLElement>(".audit-slice-clickable")
    .forEach((el) => {
      el.addEventListener("click", () => {
        const dest = el.dataset.rowDest ?? "";
        const isLive = el.dataset.rowLive === "1";
        if (isLive && /^https?:\/\//i.test(dest)) {
          window.open(dest, "_blank", "noopener,noreferrer");
          return;
        }
        showRowPreviewToast(dest);
      });
    });
}

function render(): void {
  const raw = getActiveRawData();
  const isLive = state.scenario === "live" && Boolean(state.liveRaw);

  const badgeEl = document.getElementById("mode-badge")!;
  badgeEl.textContent = isLive ? `LIVE · @${raw.username}` : "MOCK";
  badgeEl.className = `mode-badge ${isLive ? "badge-live" : "badge-mock"}`;

  const noticeEl = document.getElementById("notice-banner")!;
  if (state.notice) {
    noticeEl.textContent = state.notice;
    noticeEl.classList.remove("hidden");
  } else {
    noticeEl.classList.add("hidden");
  }

  const config: ProfileConfig = {
    username: raw.username,
    title: state.title.trim() || undefined,
    bio:
      state.layout === "full" && state.bio.trim()
        ? state.bio.trim()
        : undefined,
    statusText: state.statusText.trim() || "AUDITING PRODUCTION",
    layout: state.layout,
    includeAuditLog: state.includeAuditLog,
    clickableAuditLog: state.clickableAuditLog,
    periodDisplay: resolvePeriodDisplay(),
    outputDir: "assets/signoff",
    readmePath: "README.md",
    hasPat: state.includePrivateStats,
    includePrivateStats: state.includePrivateStats,
    lookbackMonths: state.lookbackMonths,
    dryRun: true,
    preserveOnError: true,
    autoCommit: false,
    commitMessage: "chore(signoff): update verified engineering profile",
    aiClassifier: false,
    aiBaseUrl: "",
    aiModel: "",
    modules: state.modules.length > 0 ? [...state.modules] : [...ALL_MODULES],
    auditLogLimit: state.auditLogLimit,
    auditLogStrategy: state.auditLogStrategy,
    auditLogSources:
      state.auditLogSources.length > 0
        ? [...state.auditLogSources]
        : [...ALL_AUDIT_SOURCES],
    pinKpis: [...state.pinKpis],
    showVerificationStatuses: [...DEFAULT_VERIFICATION_STATUSES],
    statusLabels: {},
    customBadges: [],
    colors: getCustomColors(),
    hardeningKeywords: [],
    excludeKeywords: [],
    adrLogs: [],
  };

  const profile = analyzeProfile(raw, config);
  const targets = resolveTargets();

  const darkEl = document.getElementById("svg-dark")!;
  const lightEl = document.getElementById("svg-light")!;

  darkEl.innerHTML = targets
    .map((t) => renderTargetHtml(profile, t, "dark"))
    .join("");
  lightEl.innerHTML = targets
    .map((t) => renderTargetHtml(profile, t, "light"))
    .join("");
  bindPreviewRowClicks();

  // README period caption preview
  const showReadmeCaption = profile.periodDisplay.includes("readme");
  const captionText = showReadmeCaption
    ? formatReadmePeriodCaption(profile)
    : "";
  for (const id of ["caption-dark", "caption-light"]) {
    const capEl = document.getElementById(id)!;
    capEl.textContent = captionText;
    capEl.classList.toggle("hidden", !showReadmeCaption);
  }

  // Conditional controls visibility
  document
    .getElementById("live-controls")!
    .classList.toggle("hidden", state.scenario !== "live");
  document
    .getElementById("full-modules-options")!
    .classList.toggle("hidden", state.layout !== "full");
  document
    .getElementById("compact-audit-toggle")!
    .classList.toggle("hidden", state.layout === "full");
  document
    .getElementById("audit-log-details")!
    .classList.toggle("hidden", !isAuditLogVisible());
  document
    .getElementById("pin-kpis-section")!
    .classList.toggle(
      "hidden",
      state.layout !== "telemetry" &&
        state.layout !== "bento" &&
        state.layout !== "full"
    );
  document
    .getElementById("bio-field-row")!
    .classList.toggle("hidden", state.layout !== "full");
  document
    .getElementById("private-stats-note")!
    .classList.toggle(
      "hidden",
      !state.includePrivateStats || state.scenario === "live"
    );
  document
    .getElementById("config-req-dot")!
    .classList.toggle("hidden", !needsProfileConfigFile());

  // Preview theme layout
  const grid = document.getElementById("preview-grid")!;
  grid.classList.remove("view-split", "view-dark", "view-light");
  grid.classList.add(`view-${state.themeView}`);

  // Generated snippets
  const codeEl = document.getElementById("code-output")!;
  if (state.codeTab === "workflow") {
    codeEl.textContent = buildWorkflowYaml();
  } else if (state.codeTab === "config") {
    codeEl.textContent = buildProfileConfigYaml();
  } else {
    codeEl.textContent = buildReadmeSnippet();
  }
}

function applyColorPalette(palette: ColorPalette, presetKey?: string): void {
  state.colors = { ...palette };
  (Object.keys(DEFAULT_COLORS) as Array<keyof ColorPalette>).forEach((key) => {
    const el = document.getElementById(`color-${key}`) as HTMLInputElement;
    el.value = palette[key];
  });
  document
    .querySelectorAll<HTMLButtonElement>("[data-preset]")
    .forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.preset === presetKey);
    });
  render();
}

async function detectLocalCapabilities(): Promise<void> {
  try {
    const res = await fetch("/api/capabilities");
    if (!res.ok) return;
    const data = (await res.json()) as {
      liveAvailable?: boolean;
      defaultUser?: string;
    };
    if (data.liveAvailable) {
      state.liveAvailable = true;
      state.liveUsername = data.defaultUser ?? "";
      const liveBtn = document.getElementById("btn-live-mode")!;
      liveBtn.classList.remove("hidden");
      const input = document.getElementById(
        "live-username"
      ) as HTMLInputElement;
      input.value = state.liveUsername;
    }
  } catch {
    // Static deployment (e.g. Cloudflare Workers): stay in Mock mode silently
  }
}

function bindEvents(): void {
  document
    .querySelectorAll<HTMLButtonElement>("[data-scenario]")
    .forEach((btn) => {
      btn.addEventListener("click", () => {
        state.scenario = btn.dataset.scenario as
          | "collaborator"
          | "solo"
          | "live";
        state.notice = "";
        document.querySelectorAll("[data-scenario]").forEach((b) => {
          b.classList.toggle("active", b === btn);
        });
        render();
        if (state.scenario === "live" && !state.liveRaw && state.liveUsername) {
          void fetchLiveData(false);
        }
      });
    });

  document.getElementById("btn-live-load")!.addEventListener("click", () => {
    const input = document.getElementById("live-username") as HTMLInputElement;
    state.liveUsername = input.value.trim();
    void fetchLiveData(false);
  });

  document.getElementById("btn-live-refresh")!.addEventListener("click", () => {
    const input = document.getElementById("live-username") as HTMLInputElement;
    state.liveUsername = input.value.trim();
    void fetchLiveData(true);
  });

  document
    .querySelectorAll<HTMLButtonElement>("[data-layout]")
    .forEach((btn) => {
      btn.addEventListener("click", () => {
        state.layout = btn.dataset.layout as LayoutKey;
        document.querySelectorAll("[data-layout]").forEach((b) => {
          b.classList.toggle("active", b === btn);
        });
        syncPeriodOptions();
        render();
      });
    });

  document
    .querySelectorAll<HTMLButtonElement>("[data-theme-view]")
    .forEach((btn) => {
      btn.addEventListener("click", () => {
        state.themeView = btn.dataset.themeView as "split" | "dark" | "light";
        document.querySelectorAll("[data-theme-view]").forEach((b) => {
          b.classList.toggle("active", b === btn);
        });
        render();
      });
    });

  document
    .querySelectorAll<HTMLButtonElement>("[data-code-tab]")
    .forEach((btn) => {
      btn.addEventListener("click", () => {
        state.codeTab = btn.dataset.codeTab as "workflow" | "config" | "readme";
        document.querySelectorAll("[data-code-tab]").forEach((b) => {
          b.classList.toggle("active", b === btn);
        });
        render();
      });
    });

  const bindCheckbox = (id: string, onChange: (checked: boolean) => void) => {
    const el = document.getElementById(id) as HTMLInputElement;
    el.addEventListener("change", () => {
      onChange(el.checked);
      render();
    });
  };

  bindCheckbox("opt-include-audit", (v) => (state.includeAuditLog = v));
  bindCheckbox("opt-clickable-audit", (v) => (state.clickableAuditLog = v));
  bindCheckbox("opt-private-stats", (v) => {
    state.includePrivateStats = v;
    if (state.scenario === "live" && state.liveUsername) {
      void fetchLiveData(false);
    }
  });

  document.querySelectorAll<HTMLInputElement>("[data-module]").forEach((el) => {
    el.addEventListener("change", () => {
      const active: ModuleKey[] = [];
      document
        .querySelectorAll<HTMLInputElement>("[data-module]")
        .forEach((cb) => {
          if (cb.checked) active.push(cb.dataset.module as ModuleKey);
        });
      if (active.length === 0) {
        el.checked = true;
        return;
      }
      state.modules = active;
      render();
    });
  });

  document.querySelectorAll<HTMLInputElement>("[data-source]").forEach((el) => {
    el.addEventListener("change", () => {
      const active: AuditSourceType[] = [];
      document
        .querySelectorAll<HTMLInputElement>("[data-source]")
        .forEach((cb) => {
          if (cb.checked) active.push(cb.dataset.source as AuditSourceType);
        });
      if (active.length === 0) {
        el.checked = true;
        return;
      }
      state.auditLogSources = active;
      render();
    });
  });

  const lookbackEl = document.getElementById(
    "opt-lookback"
  ) as HTMLSelectElement;
  lookbackEl.addEventListener("change", () => {
    state.lookbackMonths =
      lookbackEl.value === "all"
        ? "all"
        : Number.parseInt(lookbackEl.value, 10);
    render();
    if (state.scenario === "live" && state.liveUsername) {
      void fetchLiveData(false);
    }
  });

  const periodEl = document.getElementById("opt-period") as HTMLSelectElement;
  periodEl.addEventListener("change", () => {
    state.periodChoice = periodEl.value;
    render();
  });

  const limitEl = document.getElementById(
    "opt-audit-limit"
  ) as HTMLInputElement;
  const limitVal = document.getElementById("audit-limit-val")!;
  limitEl.addEventListener("input", () => {
    state.auditLogLimit = Number.parseInt(limitEl.value, 10);
    limitVal.textContent = String(state.auditLogLimit);
    render();
  });

  const strategyEl = document.getElementById(
    "opt-audit-strategy"
  ) as HTMLSelectElement;
  strategyEl.addEventListener("change", () => {
    state.auditLogStrategy = strategyEl.value as AuditLogStrategy;
    render();
  });

  document
    .querySelectorAll<HTMLInputElement>("[data-pin-kpi]")
    .forEach((el) => {
      el.addEventListener("change", () => {
        const key = el.dataset.pinKpi as KpiKey;
        if (el.checked) {
          if (state.pinKpis.length >= 4) {
            el.checked = false;
            return;
          }
          if (!state.pinKpis.includes(key)) {
            state.pinKpis = [...state.pinKpis, key];
          }
        } else {
          state.pinKpis = state.pinKpis.filter((k) => k !== key);
        }
        render();
      });
    });

  const titleEl = document.getElementById("opt-title") as HTMLInputElement;
  titleEl.addEventListener("input", () => {
    state.title = titleEl.value;
    render();
  });

  const bioEl = document.getElementById("opt-bio") as HTMLTextAreaElement;
  bioEl.addEventListener("input", () => {
    state.bio = bioEl.value;
    render();
  });

  const statusEl = document.getElementById("opt-status") as HTMLInputElement;
  statusEl.addEventListener("input", () => {
    state.statusText = statusEl.value;
    render();
  });

  document
    .querySelectorAll<HTMLButtonElement>("[data-preset]")
    .forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.preset ?? "github";
        const palette = COLOR_PRESETS[key];
        if (palette) {
          applyColorPalette(palette, key);
        }
      });
    });

  (Object.keys(DEFAULT_COLORS) as Array<keyof ColorPalette>).forEach((key) => {
    const el = document.getElementById(`color-${key}`) as HTMLInputElement;
    el.addEventListener("input", () => {
      state.colors[key] = el.value.toUpperCase();
      document.querySelectorAll("[data-preset]").forEach((b) => {
        b.classList.remove("active");
      });
      render();
    });
  });

  document.getElementById("reset-colors")!.addEventListener("click", () => {
    applyColorPalette(DEFAULT_COLORS, "github");
  });

  const copyBtn = document.getElementById("copy-btn")!;
  copyBtn.addEventListener("click", async () => {
    const text = document.getElementById("code-output")!.textContent ?? "";
    try {
      await navigator.clipboard.writeText(text);
      copyBtn.textContent = "Copied!";
      setTimeout(() => {
        copyBtn.textContent = "Copy";
      }, 1600);
    } catch {
      copyBtn.textContent = "Select & Copy";
      setTimeout(() => {
        copyBtn.textContent = "Copy";
      }, 1600);
    }
  });
}

bindEvents();
syncPeriodOptions();
render();
void detectLocalCapabilities();
