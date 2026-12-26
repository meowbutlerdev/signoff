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
  type AccentColorKey,
  ALL_AUDIT_SOURCES,
  ALL_MODULES,
  type AnalyzedProfile,
  type AuditLogItem,
  type AuditLogStrategy,
  type AuditSourceType,
  type CustomBadgeRule,
  DEFAULT_VERIFICATION_STATUSES,
  type KpiKey,
  LAYOUT_WIDTHS,
  type LayoutKey,
  type ModuleKey,
  type ProfileConfig,
  type RawGitHubData,
  type RenderTargetKey,
  type ThemeMode,
  type VerificationStatusKey,
} from "../../src/types.js";
import {
  ACCENT_COLOR_KEYS,
  AI_PROVIDER_PRESETS,
  buildProfileConfigYaml,
  buildWorkflowYaml,
  COLOR_PRESETS,
  type ColorPalette,
  DEFAULT_COLORS,
  deserializeQueryToPatch,
  getCleanStatusLabels,
  getCustomColors,
  getDownloadFilename,
  isAuditLogVisible,
  isValidBadgeName,
  needsProfileConfigFile,
  type PlaygroundShareState,
  resolvePeriodDisplay,
  sanitizeBadgeName,
  serializeStateToQuery,
} from "./config-share.js";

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

const BADGE_PRESETS: Record<string, CustomBadgeRule> = {
  perf: {
    name: "PERF",
    color: "cyan",
    keywords: ["perf:", "latency", "benchmark"],
  },
  infra: {
    name: "INFRA",
    color: "amber",
    keywords: ["infra:", "docker", "terraform"],
  },
};

interface PlaygroundState extends PlaygroundShareState {
  codeTab: "workflow" | "config" | "readme";
  liveAvailable: boolean;
  liveRequiresUserToken: boolean;
  liveUserToken: string;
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
  statusLabels: {},
  customBadges: [],
  aiClassifier: false,
  aiBaseUrl: AI_PROVIDER_PRESETS.gemini.baseUrl,
  aiModel: AI_PROVIDER_PRESETS.gemini.model,
  themeView: "split",
  codeTab: "workflow",
  liveAvailable: false,
  liveRequiresUserToken: false,
  liveUserToken: "",
  liveUsername: "",
  liveRaw: null,
  liveLoading: false,
  notice: "",
};

let toastTimer: number | undefined;

function showRowPreviewToast(dest: string): void {
  const el = document.getElementById("link-toast");
  if (!el) return;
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
  const periodEl = document.getElementById(
    "opt-period"
  ) as HTMLSelectElement | null;
  if (!periodEl) return;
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
    return "adr_logs[].url (custom link)";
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

function buildReadmeSnippet(): string {
  return [
    "<!-- Optional: place these markers anywhere in your profile README.md -->",
    "<!-- SIGNOFF-PROFILE:START -->",
    "<!-- SIGNOFF-PROFILE:END -->",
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

let liveRequestSeq = 0;
let liveAbortController: AbortController | null = null;

async function fetchLiveData(refresh = false): Promise<void> {
  if (!state.liveAvailable) return;
  const user = state.liveUsername.trim();
  if (!user) {
    state.notice = "Enter a GitHub username to fetch live telemetry.";
    render();
    return;
  }

  liveAbortController?.abort();
  const controller = new AbortController();
  liveAbortController = controller;
  const requestId = ++liveRequestSeq;

  state.liveLoading = true;
  const statusEl = document.getElementById("live-status-text");
  if (statusEl) statusEl.textContent = `Fetching @${user}...`;

  try {
    const params = new URLSearchParams({
      user,
      private: state.includePrivateStats ? "1" : "0",
      months: String(state.lookbackMonths),
      refresh: refresh ? "1" : "0",
    });
    const headers: Record<string, string> = {};
    const userToken = state.liveUserToken.trim();
    if (userToken) {
      headers["X-GitHub-Token"] = userToken;
    }
    const res = await fetch(`/api/live?${params.toString()}`, {
      headers,
      signal: controller.signal,
    });
    const payload = (await res.json()) as {
      raw?: RawGitHubData;
      warnings?: string[];
      error?: string;
    };

    if (requestId !== liveRequestSeq) return;

    if (!res.ok || !payload.raw) {
      state.notice = payload.error ?? "Failed to fetch live GitHub data.";
      if (statusEl) statusEl.textContent = "Live fetch failed.";
    } else {
      state.liveRaw = payload.raw;
      state.notice =
        payload.warnings && payload.warnings.length > 0
          ? payload.warnings.join(" | ")
          : "";
      if (statusEl) {
        statusEl.textContent = `Loaded @${payload.raw.username} (${payload.raw.solo.inspectedReposCount} repos, ${payload.raw.solo.inspectedCommits} commits)`;
      }
    }
  } catch (err) {
    if (
      requestId !== liveRequestSeq ||
      (err instanceof DOMException && err.name === "AbortError")
    ) {
      return;
    }
    state.notice =
      err instanceof Error ? err.message : "Network error fetching live data.";
    if (statusEl) statusEl.textContent = "Live fetch failed.";
  } finally {
    if (requestId === liveRequestSeq) {
      liveAbortController = null;
      state.liveLoading = false;
      render();
    }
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

function renderCustomBadgesList(): void {
  const container = document.getElementById("custom-badges-list");
  if (!container) return;
  container.replaceChildren();

  for (const [idx, badge] of state.customBadges.entries()) {
    const chip = document.createElement("div");
    chip.className = "badge-chip";

    const meta = document.createElement("div");
    meta.className = "badge-chip-meta";

    const title = document.createElement("span");
    title.className = "badge-chip-title";
    title.textContent = `${badge.name} (${badge.color})`;
    title.style.color = state.colors[badge.color];

    const keywords = document.createElement("span");
    keywords.className = "badge-chip-keywords";
    keywords.textContent = badge.keywords.join(", ");

    meta.append(title, keywords);

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "badge-remove-btn";
    removeBtn.setAttribute("aria-label", `Remove ${badge.name} badge`);
    removeBtn.textContent = "×";
    removeBtn.addEventListener("click", () => {
      state.customBadges = state.customBadges.filter((_, i) => i !== idx);
      render();
    });

    chip.append(meta, removeBtn);
    container.append(chip);
  }
}

function addOrReplaceCustomBadge(rule: CustomBadgeRule): void {
  const existingIdx = state.customBadges.findIndex((b) => b.name === rule.name);
  if (existingIdx >= 0) {
    const next = [...state.customBadges];
    next[existingIdx] = rule;
    state.customBadges = next;
  } else if (state.customBadges.length < 8) {
    state.customBadges = [...state.customBadges, rule];
  }
  render();
}

function getActiveCodeOutput(): string {
  if (state.codeTab === "workflow") {
    return buildWorkflowYaml(state, DEFAULT_OFFPEAK_CRON);
  }
  if (state.codeTab === "config") {
    return buildProfileConfigYaml(state);
  }
  return buildReadmeSnippet();
}

function render(): void {
  const raw = getActiveRawData();
  const isLive = state.scenario === "live" && Boolean(state.liveRaw);

  const badgeEl = document.getElementById("mode-badge");
  if (badgeEl) {
    badgeEl.textContent = isLive ? `LIVE · @${raw.username}` : "MOCK";
    badgeEl.className = `mode-badge ${isLive ? "badge-live" : "badge-mock"}`;
  }

  const noticeEl = document.getElementById("notice-banner");
  if (noticeEl) {
    if (state.notice) {
      noticeEl.textContent = state.notice;
      noticeEl.classList.remove("hidden");
    } else {
      noticeEl.classList.add("hidden");
    }
  }

  const cleanLabels = getCleanStatusLabels(state.statusLabels);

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
    periodDisplay: resolvePeriodDisplay(state),
    outputDir: "assets/signoff",
    readmePath: "README.md",
    hasPat: state.includePrivateStats,
    includePrivateStats: state.includePrivateStats,
    lookbackMonths: state.lookbackMonths,
    dryRun: true,
    preserveOnError: true,
    autoCommit: false,
    commitMessage: "chore(signoff): update verified engineering profile",
    aiClassifier: state.aiClassifier,
    aiBaseUrl: state.aiClassifier ? state.aiBaseUrl.trim() : "",
    aiModel: state.aiClassifier ? state.aiModel.trim() : "",
    modules: state.modules.length > 0 ? [...state.modules] : [...ALL_MODULES],
    auditLogLimit: state.auditLogLimit,
    auditLogStrategy: state.auditLogStrategy,
    auditLogSources:
      state.auditLogSources.length > 0
        ? [...state.auditLogSources]
        : [...ALL_AUDIT_SOURCES],
    pinKpis: [...state.pinKpis],
    showVerificationStatuses: [...DEFAULT_VERIFICATION_STATUSES],
    statusLabels: cleanLabels,
    customBadges: [...state.customBadges],
    colors: getCustomColors(state.colors),
    hardeningKeywords: [],
    excludeKeywords: [],
    adrLogs: [],
  };

  const profile = analyzeProfile(raw, config);
  const targets = resolveTargets();

  const darkEl = document.getElementById("svg-dark");
  const lightEl = document.getElementById("svg-light");

  if (darkEl) {
    darkEl.innerHTML = targets
      .map((t) => renderTargetHtml(profile, t, "dark"))
      .join("");
  }
  if (lightEl) {
    lightEl.innerHTML = targets
      .map((t) => renderTargetHtml(profile, t, "light"))
      .join("");
  }
  bindPreviewRowClicks();

  // README period caption preview
  const showReadmeCaption = profile.periodDisplay.includes("readme");
  const captionText = showReadmeCaption
    ? formatReadmePeriodCaption(profile)
    : "";
  for (const id of ["caption-dark", "caption-light"]) {
    const capEl = document.getElementById(id);
    if (!capEl) continue;
    capEl.textContent = captionText;
    capEl.classList.toggle("hidden", !showReadmeCaption);
  }

  // Conditional controls visibility
  document
    .getElementById("live-controls")
    ?.classList.toggle("hidden", state.scenario !== "live");
  document
    .getElementById("live-token-row")
    ?.classList.toggle(
      "hidden",
      !(state.liveRequiresUserToken || state.includePrivateStats)
    );
  document
    .getElementById("full-modules-options")
    ?.classList.toggle("hidden", state.layout !== "full");
  document
    .getElementById("compact-audit-toggle")
    ?.classList.toggle("hidden", state.layout === "full");
  document
    .getElementById("audit-log-details")
    ?.classList.toggle("hidden", !isAuditLogVisible(state));
  document
    .getElementById("pin-kpis-section")
    ?.classList.toggle(
      "hidden",
      state.layout !== "telemetry" &&
        state.layout !== "bento" &&
        state.layout !== "full"
    );
  document
    .getElementById("bio-field-row")
    ?.classList.toggle("hidden", state.layout !== "full");
  document
    .getElementById("private-stats-note")
    ?.classList.toggle(
      "hidden",
      !state.includePrivateStats || state.scenario === "live"
    );
  document
    .getElementById("ai-classifier-fields")
    ?.classList.toggle("hidden", !state.aiClassifier);
  document
    .getElementById("config-req-dot")
    ?.classList.toggle("hidden", !needsProfileConfigFile(state));

  renderCustomBadgesList();

  // Preview theme layout
  const grid = document.getElementById("preview-grid");
  if (grid) {
    grid.classList.remove("view-split", "view-dark", "view-light");
    grid.classList.add(`view-${state.themeView}`);
  }

  // Generated snippets
  const codeEl = document.getElementById("code-output");
  if (codeEl) {
    codeEl.textContent = getActiveCodeOutput();
  }
}

function applyColorPalette(palette: ColorPalette, presetKey?: string): void {
  state.colors = { ...palette };
  for (const key of ACCENT_COLOR_KEYS) {
    const el = document.getElementById(
      `color-${key}`
    ) as HTMLInputElement | null;
    if (el) el.value = palette[key];
  }
  document
    .querySelectorAll<HTMLButtonElement>("[data-preset]")
    .forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.preset === presetKey);
    });
  render();
}

function syncControlsFromState(): void {
  document
    .querySelectorAll<HTMLButtonElement>("[data-scenario]")
    .forEach((b) => {
      b.classList.toggle("active", b.dataset.scenario === state.scenario);
    });
  document.querySelectorAll<HTMLButtonElement>("[data-layout]").forEach((b) => {
    b.classList.toggle("active", b.dataset.layout === state.layout);
  });
  document
    .querySelectorAll<HTMLButtonElement>("[data-theme-view]")
    .forEach((b) => {
      b.classList.toggle("active", b.dataset.themeView === state.themeView);
    });

  const setChecked = (id: string, value: boolean) => {
    const el = document.getElementById(id) as HTMLInputElement | null;
    if (el) el.checked = value;
  };
  setChecked("opt-include-audit", state.includeAuditLog);
  setChecked("opt-clickable-audit", state.clickableAuditLog);
  setChecked("opt-private-stats", state.includePrivateStats);
  setChecked("opt-ai-classifier", state.aiClassifier);

  document.querySelectorAll<HTMLInputElement>("[data-module]").forEach((cb) => {
    cb.checked = state.modules.includes(cb.dataset.module as ModuleKey);
  });
  document.querySelectorAll<HTMLInputElement>("[data-source]").forEach((cb) => {
    cb.checked = state.auditLogSources.includes(
      cb.dataset.source as AuditSourceType
    );
  });
  document
    .querySelectorAll<HTMLInputElement>("[data-pin-kpi]")
    .forEach((cb) => {
      cb.checked = state.pinKpis.includes(cb.dataset.pinKpi as KpiKey);
    });

  const lookbackEl = document.getElementById(
    "opt-lookback"
  ) as HTMLSelectElement | null;
  if (lookbackEl) lookbackEl.value = String(state.lookbackMonths);

  const limitEl = document.getElementById(
    "opt-audit-limit"
  ) as HTMLInputElement | null;
  if (limitEl) limitEl.value = String(state.auditLogLimit);
  const limitVal = document.getElementById("audit-limit-val");
  if (limitVal) limitVal.textContent = String(state.auditLogLimit);

  const strategyEl = document.getElementById(
    "opt-audit-strategy"
  ) as HTMLSelectElement | null;
  if (strategyEl) strategyEl.value = state.auditLogStrategy;

  const setInput = (id: string, value: string) => {
    const el = document.getElementById(id) as
      | HTMLInputElement
      | HTMLTextAreaElement
      | null;
    if (el) el.value = value;
  };
  setInput("opt-title", state.title);
  setInput("opt-bio", state.bio);
  setInput("opt-status", state.statusText);
  setInput("opt-ai-base-url", state.aiBaseUrl);
  setInput("opt-ai-model", state.aiModel);

  for (const key of ACCENT_COLOR_KEYS) {
    setInput(`color-${key}`, state.colors[key]);
  }
  const matchedPreset = Object.entries(COLOR_PRESETS).find(([, palette]) =>
    ACCENT_COLOR_KEYS.every(
      (k) => palette[k].toUpperCase() === state.colors[k].toUpperCase()
    )
  )?.[0];
  document
    .querySelectorAll<HTMLButtonElement>("[data-preset]")
    .forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.preset === matchedPreset);
    });

  document
    .querySelectorAll<HTMLInputElement>("[data-status-label]")
    .forEach((input) => {
      const key = input.dataset.statusLabel as VerificationStatusKey;
      input.value = state.statusLabels[key] ?? "";
    });

  if (Object.keys(getCleanStatusLabels(state.statusLabels)).length > 0) {
    const details = document.getElementById(
      "details-status-labels"
    ) as HTMLDetailsElement | null;
    if (details) details.open = true;
  }
  if (state.customBadges.length > 0) {
    const details = document.getElementById(
      "details-custom-badges"
    ) as HTMLDetailsElement | null;
    if (details) details.open = true;
  }
  if (state.aiClassifier) {
    const details = document.getElementById(
      "details-ai-classifier"
    ) as HTMLDetailsElement | null;
    if (details) details.open = true;
  }
}

function hydrateStateFromUrl(): void {
  const patch = deserializeQueryToPatch(window.location.search);
  Object.assign(state, patch);
}

async function detectLocalCapabilities(): Promise<void> {
  try {
    const res = await fetch("/api/capabilities");
    if (!res.ok) return;
    const data = (await res.json()) as {
      liveAvailable?: boolean;
      requiresUserToken?: boolean;
      defaultUser?: string;
    };
    if (data.liveAvailable) {
      state.liveAvailable = true;
      state.liveRequiresUserToken = Boolean(data.requiresUserToken);
      state.liveUsername = data.defaultUser ?? "";
      document.getElementById("btn-live-mode")?.classList.remove("hidden");
      const input = document.getElementById(
        "live-username"
      ) as HTMLInputElement | null;
      if (input) input.value = state.liveUsername;
      const statusEl = document.getElementById("live-status-text");
      if (statusEl && state.liveRequiresUserToken) {
        statusEl.textContent =
          "Enter a GitHub username and a read-only PAT (kept in memory only, never stored or cached).";
      }
      render();
    }
  } catch {
    // Static-only hosting without Worker API: stay in Mock mode silently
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

  const liveUsernameEl = document.getElementById(
    "live-username"
  ) as HTMLInputElement | null;
  liveUsernameEl?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      state.liveUsername = liveUsernameEl.value.trim();
      void fetchLiveData(false);
    }
  });

  const liveTokenEl = document.getElementById(
    "live-token"
  ) as HTMLInputElement | null;
  liveTokenEl?.addEventListener("input", () => {
    state.liveUserToken = liveTokenEl.value;
  });

  document.getElementById("btn-live-load")?.addEventListener("click", () => {
    state.liveUsername = liveUsernameEl?.value.trim() ?? "";
    void fetchLiveData(false);
  });

  document.getElementById("btn-live-refresh")?.addEventListener("click", () => {
    state.liveUsername = liveUsernameEl?.value.trim() ?? "";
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
    const el = document.getElementById(id) as HTMLInputElement | null;
    if (!el) return;
    el.addEventListener("change", () => {
      onChange(el.checked);
      render();
    });
  };

  bindCheckbox("opt-include-audit", (v) => {
    state.includeAuditLog = v;
  });
  bindCheckbox("opt-clickable-audit", (v) => {
    state.clickableAuditLog = v;
  });
  bindCheckbox("opt-private-stats", (v) => {
    state.includePrivateStats = v;
    if (state.scenario === "live" && state.liveUsername) {
      void fetchLiveData(false);
    }
  });
  bindCheckbox("opt-ai-classifier", (v) => {
    state.aiClassifier = v;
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
  ) as HTMLSelectElement | null;
  lookbackEl?.addEventListener("change", () => {
    state.lookbackMonths =
      lookbackEl.value === "all"
        ? "all"
        : Number.parseInt(lookbackEl.value, 10);
    render();
    if (state.scenario === "live" && state.liveUsername) {
      void fetchLiveData(false);
    }
  });

  const periodEl = document.getElementById(
    "opt-period"
  ) as HTMLSelectElement | null;
  periodEl?.addEventListener("change", () => {
    state.periodChoice = periodEl.value;
    render();
  });

  const limitEl = document.getElementById(
    "opt-audit-limit"
  ) as HTMLInputElement | null;
  const limitVal = document.getElementById("audit-limit-val");
  limitEl?.addEventListener("input", () => {
    state.auditLogLimit = Number.parseInt(limitEl.value, 10);
    if (limitVal) limitVal.textContent = String(state.auditLogLimit);
    render();
  });

  const strategyEl = document.getElementById(
    "opt-audit-strategy"
  ) as HTMLSelectElement | null;
  strategyEl?.addEventListener("change", () => {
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

  const titleEl = document.getElementById(
    "opt-title"
  ) as HTMLInputElement | null;
  titleEl?.addEventListener("input", () => {
    state.title = titleEl.value;
    render();
  });

  const bioEl = document.getElementById(
    "opt-bio"
  ) as HTMLTextAreaElement | null;
  bioEl?.addEventListener("input", () => {
    state.bio = bioEl.value;
    render();
  });

  const statusEl = document.getElementById(
    "opt-status"
  ) as HTMLInputElement | null;
  statusEl?.addEventListener("input", () => {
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

  for (const key of ACCENT_COLOR_KEYS) {
    const el = document.getElementById(
      `color-${key}`
    ) as HTMLInputElement | null;
    el?.addEventListener("input", () => {
      state.colors[key] = el.value.toUpperCase();
      document.querySelectorAll("[data-preset]").forEach((b) => {
        b.classList.remove("active");
      });
      render();
    });
  }

  document.getElementById("reset-colors")?.addEventListener("click", () => {
    applyColorPalette(DEFAULT_COLORS, "github");
  });

  // Status labels
  document
    .querySelectorAll<HTMLInputElement>("[data-status-label]")
    .forEach((input) => {
      input.addEventListener("input", () => {
        const key = input.dataset.statusLabel as VerificationStatusKey;
        const val = input.value.trim();
        if (val) {
          state.statusLabels = { ...state.statusLabels, [key]: val };
        } else {
          const next = { ...state.statusLabels };
          delete next[key];
          state.statusLabels = next;
        }
        render();
      });
    });

  // Custom badges presets & form
  document
    .querySelectorAll<HTMLButtonElement>("[data-badge-preset]")
    .forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.badgePreset ?? "";
        const preset = BADGE_PRESETS[key];
        if (preset) {
          addOrReplaceCustomBadge({
            name: preset.name,
            color: preset.color,
            keywords: [...preset.keywords],
          });
        }
      });
    });

  document.getElementById("btn-add-badge")?.addEventListener("click", () => {
    const nameEl = document.getElementById(
      "badge-name"
    ) as HTMLInputElement | null;
    const colorEl = document.getElementById(
      "badge-color"
    ) as HTMLSelectElement | null;
    const kwEl = document.getElementById(
      "badge-keywords"
    ) as HTMLInputElement | null;
    if (!nameEl || !colorEl || !kwEl) return;

    const name = sanitizeBadgeName(nameEl.value);
    const keywords = kwEl.value
      .split(",")
      .map((k) => k.trim())
      .filter((k) => k.length > 0)
      .slice(0, 10);

    if (!isValidBadgeName(name) || keywords.length === 0) {
      state.notice =
        "Custom badge requires a 2–9 char uppercase name (e.g. PERF) and at least one keyword.";
      render();
      return;
    }

    state.notice = "";
    addOrReplaceCustomBadge({
      name,
      color: colorEl.value as AccentColorKey,
      keywords,
    });
    nameEl.value = "";
    kwEl.value = "";
  });

  // AI classifier presets & inputs
  document
    .querySelectorAll<HTMLButtonElement>("[data-ai-preset]")
    .forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.aiPreset ?? "";
        const preset = AI_PROVIDER_PRESETS[key];
        if (!preset) return;
        state.aiBaseUrl = preset.baseUrl;
        state.aiModel = preset.model;
        const urlEl = document.getElementById(
          "opt-ai-base-url"
        ) as HTMLInputElement | null;
        const modelEl = document.getElementById(
          "opt-ai-model"
        ) as HTMLInputElement | null;
        if (urlEl) urlEl.value = preset.baseUrl;
        if (modelEl) modelEl.value = preset.model;
        render();
      });
    });

  const aiUrlEl = document.getElementById(
    "opt-ai-base-url"
  ) as HTMLInputElement | null;
  aiUrlEl?.addEventListener("input", () => {
    state.aiBaseUrl = aiUrlEl.value;
    render();
  });

  const aiModelEl = document.getElementById(
    "opt-ai-model"
  ) as HTMLInputElement | null;
  aiModelEl?.addEventListener("input", () => {
    state.aiModel = aiModelEl.value;
    render();
  });

  // Shareable URL
  const shareBtn = document.getElementById("share-btn");
  shareBtn?.addEventListener("click", async () => {
    const query = serializeStateToQuery(state);
    const url = new URL(window.location.href);
    url.search = query ? `?${query}` : "";
    window.history.replaceState(null, "", url.toString());
    try {
      await navigator.clipboard.writeText(url.toString());
      shareBtn.textContent = "Link Copied!";
      setTimeout(() => {
        shareBtn.textContent = "Share Link";
      }, 1600);
    } catch {
      shareBtn.textContent = "URL Updated";
      setTimeout(() => {
        shareBtn.textContent = "Share Link";
      }, 1600);
    }
  });

  // Download YAML / Markdown snippet
  const downloadBtn = document.getElementById("download-btn");
  downloadBtn?.addEventListener("click", () => {
    const content = `${getActiveCodeOutput()}\n`;
    const filename = getDownloadFilename(state.codeTab);
    const mimeType = filename.endsWith(".md")
      ? "text/markdown;charset=utf-8"
      : "text/yaml;charset=utf-8";
    const blob = new Blob([content], { type: mimeType });
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = filename;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(objectUrl);
  });

  // Copy snippet
  const copyBtn = document.getElementById("copy-btn");
  copyBtn?.addEventListener("click", async () => {
    const text = document.getElementById("code-output")?.textContent ?? "";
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

hydrateStateFromUrl();
bindEvents();
syncPeriodOptions();
syncControlsFromState();
render();
void detectLocalCapabilities();
