import {
  type AccentColorKey,
  ALL_AUDIT_LOG_STRATEGIES,
  ALL_AUDIT_SOURCES,
  ALL_KPI_KEYS,
  ALL_LAYOUTS,
  ALL_MODULES,
  type AuditLogStrategy,
  type AuditSourceType,
  type CustomBadgeRule,
  DEFAULT_PERIOD_DISPLAY_COMPACT,
  DEFAULT_PERIOD_DISPLAY_FULL,
  type KpiKey,
  type LayoutKey,
  type LookbackMonths,
  type ModuleKey,
  type PeriodDisplayTarget,
  type ProfileConfig,
  type StatusLabelsConfig,
  type VerificationStatusKey,
} from "../../src/types.js";

export type ColorPalette = {
  emerald: string;
  cyan: string;
  amber: string;
  crimson: string;
};

export const COLOR_PRESETS: Record<string, ColorPalette> = {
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

export const DEFAULT_COLORS: ColorPalette = COLOR_PRESETS.github;

export const ALL_VERIFICATION_STATUSES: readonly VerificationStatusKey[] = [
  "APPROVED",
  "MERGED",
  "CI PASSED",
  "SIGNED",
  "RELEASED",
] as const;

export const ACCENT_COLOR_KEYS: readonly AccentColorKey[] = [
  "emerald",
  "cyan",
  "amber",
  "crimson",
] as const;

export const AI_PROVIDER_PRESETS: Record<
  string,
  { baseUrl: string; model: string }
> = {
  gemini: {
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    model: "gemini-2.5-flash",
  },
  groq: {
    baseUrl: "https://api.groq.com/openai/v1",
    model: "openai/gpt-oss-20b",
  },
  openrouter: {
    baseUrl: "https://openrouter.ai/api/v1",
    model: "openrouter/free",
  },
  openai: {
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-4o-mini",
  },
};

export interface PlaygroundShareState {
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
  statusLabels: StatusLabelsConfig;
  customBadges: CustomBadgeRule[];
  aiClassifier: boolean;
  aiBaseUrl: string;
  aiModel: string;
  themeView: "split" | "dark" | "light";
}

const HEX_COLOR_RE = /^#[0-9A-F]{6}$/i;
const BADGE_NAME_RE = /^[A-Z0-9][A-Z0-9_-]{1,8}$/;
const VALID_PERIOD_CHOICES = new Set([
  "default",
  "card",
  "card,readme",
  "ledger,readme",
  "hero,ledger",
  "hero,ledger,signoff",
  "signoff",
  "readme",
  "none",
]);

export function sanitizeBadgeName(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "")
    .slice(0, 9);
}

export function isValidBadgeName(name: string): boolean {
  return BADGE_NAME_RE.test(name);
}

export function getCustomColors(
  colors: ColorPalette
): ProfileConfig["colors"] | undefined {
  const overrides: NonNullable<ProfileConfig["colors"]> = {};
  let hasAny = false;
  for (const key of ACCENT_COLOR_KEYS) {
    if (colors[key].toUpperCase() !== DEFAULT_COLORS[key].toUpperCase()) {
      overrides[key] = colors[key].toUpperCase();
      hasAny = true;
    }
  }
  return hasAny ? overrides : undefined;
}

export function getCleanStatusLabels(
  statusLabels: StatusLabelsConfig
): StatusLabelsConfig {
  const cleaned: StatusLabelsConfig = {};
  for (const key of ALL_VERIFICATION_STATUSES) {
    const val = statusLabels[key]?.trim();
    if (val && val !== key) {
      cleaned[key] = val.slice(0, 16);
    }
  }
  return cleaned;
}

export function isAuditLogVisible(
  state: Pick<PlaygroundShareState, "layout" | "modules" | "includeAuditLog">
): boolean {
  if (state.layout === "full") {
    return state.modules.includes("audit-log");
  }
  return state.includeAuditLog;
}

export function resolvePeriodDisplay(
  state: Pick<PlaygroundShareState, "layout" | "periodChoice">
): PeriodDisplayTarget[] {
  if (state.periodChoice === "default") {
    return state.layout === "full"
      ? [...DEFAULT_PERIOD_DISPLAY_FULL]
      : [...DEFAULT_PERIOD_DISPLAY_COMPACT];
  }
  if (state.periodChoice === "none") return [];
  return state.periodChoice.split(",") as PeriodDisplayTarget[];
}

export function needsProfileConfigFile(state: PlaygroundShareState): boolean {
  const cleanLabels = getCleanStatusLabels(state.statusLabels);
  return Boolean(
    getCustomColors(state.colors) ||
      state.title.trim() ||
      (state.layout === "full" && state.bio.trim()) ||
      (state.statusText.trim() &&
        state.statusText.trim() !== "AUDITING PRODUCTION") ||
      state.auditLogSources.length < ALL_AUDIT_SOURCES.length ||
      Object.keys(cleanLabels).length > 0 ||
      state.customBadges.length > 0
  );
}

export function buildWorkflowYaml(
  state: PlaygroundShareState,
  cron: string
): string {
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
  if (isAuditLogVisible(state) && !state.clickableAuditLog) {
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
  if (isAuditLogVisible(state) && state.auditLogLimit !== 5) {
    withLines.push(`          audit_log_limit: "${state.auditLogLimit}"`);
  }
  if (isAuditLogVisible(state) && state.auditLogStrategy !== "chronological") {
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
  if (state.aiClassifier) {
    withLines.push(`          ai_classifier: "true"`);
    const baseUrl =
      state.aiBaseUrl.trim() || AI_PROVIDER_PRESETS.gemini.baseUrl;
    const model = state.aiModel.trim() || AI_PROVIDER_PRESETS.gemini.model;
    withLines.push(`          ai_base_url: ${JSON.stringify(baseUrl)}`);
    withLines.push(`          ai_model: ${JSON.stringify(model)}`);
    withLines.push(`          ai_api_key: \${{ secrets.AI_API_KEY }}`);
  }
  withLines.push(`          auto_commit: "true"`);

  return [
    `name: Update Signoff Profile`,
    ``,
    `on:`,
    `  schedule:`,
    `    # Off-peak UTC schedule (avoid 00:00 UTC, which GitHub Actions may delay or drop)`,
    `    - cron: "${cron}"`,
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

export function buildProfileConfigYaml(state: PlaygroundShareState): string {
  const lines: string[] = [
    `# Save as profile.config.yml at the root of <username>/<username>`,
  ];

  const title = state.title.trim();
  const bio = state.bio.trim();
  const status = state.statusText.trim();
  const customColors = getCustomColors(state.colors);
  const cleanLabels = getCleanStatusLabels(state.statusLabels);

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
  if (isAuditLogVisible(state) && !state.clickableAuditLog) {
    lines.push(`clickable_audit_log: false`);
  }
  if (state.layout === "full" && state.modules.length < ALL_MODULES.length) {
    lines.push(`modules: [${state.modules.join(", ")}]`);
  }
  if (state.periodChoice !== "default") {
    const targets = resolvePeriodDisplay(state);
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
  if (isAuditLogVisible(state) && state.auditLogLimit !== 5) {
    lines.push(`audit_log_limit: ${state.auditLogLimit}`);
  }
  if (isAuditLogVisible(state) && state.auditLogStrategy !== "chronological") {
    lines.push(`audit_log_strategy: "${state.auditLogStrategy}"`);
  }
  if (
    isAuditLogVisible(state) &&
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
  if (Object.keys(cleanLabels).length > 0) {
    lines.push(`status_labels:`);
    for (const key of ALL_VERIFICATION_STATUSES) {
      const label = cleanLabels[key];
      if (label) {
        const yamlKey = key.includes(" ") ? `"${key}"` : key;
        lines.push(`  ${yamlKey}: ${JSON.stringify(label)}`);
      }
    }
  }
  if (state.customBadges.length > 0) {
    lines.push(`custom_badges:`);
    for (const badge of state.customBadges) {
      lines.push(`  - name: ${JSON.stringify(badge.name)}`);
      lines.push(`    color: ${badge.color}`);
      const kwList = badge.keywords.map((kw) => JSON.stringify(kw)).join(", ");
      lines.push(`    keywords: [${kwList}]`);
    }
  }
  if (customColors) {
    lines.push(`colors:`);
    for (const [key, val] of Object.entries(customColors)) {
      if (val) lines.push(`  ${key}: "${val}"`);
    }
  }
  if (state.aiClassifier) {
    const baseUrl =
      state.aiBaseUrl.trim() || AI_PROVIDER_PRESETS.gemini.baseUrl;
    const model = state.aiModel.trim() || AI_PROVIDER_PRESETS.gemini.model;
    lines.push(
      `# Pass ai_api_key ONLY via GitHub Actions secret (secrets.AI_API_KEY)`
    );
    lines.push(`ai_classifier: true`);
    lines.push(`ai_base_url: ${JSON.stringify(baseUrl)}`);
    lines.push(`ai_model: ${JSON.stringify(model)}`);
  }

  return lines.join("\n");
}

export function getDownloadFilename(
  codeTab: "workflow" | "config" | "readme"
): string {
  if (codeTab === "workflow") return "signoff.yml";
  if (codeTab === "config") return "profile.config.yml";
  return "README-snippet.md";
}

export function serializeStateToQuery(state: PlaygroundShareState): string {
  const params = new URLSearchParams();

  if (state.scenario === "solo") {
    params.set("scenario", "solo");
  }
  if (state.layout !== "telemetry") {
    params.set("layout", state.layout);
  }
  if (state.includeAuditLog) {
    params.set("audit", "1");
  }
  if (!state.clickableAuditLog) {
    params.set("clickable", "0");
  }
  if (state.modules.length > 0 && state.modules.length < ALL_MODULES.length) {
    params.set("modules", state.modules.join(","));
  }
  if (
    state.auditLogSources.length > 0 &&
    state.auditLogSources.length < ALL_AUDIT_SOURCES.length
  ) {
    params.set("sources", state.auditLogSources.join(","));
  }
  if (state.auditLogStrategy !== "chronological") {
    params.set("strategy", state.auditLogStrategy);
  }
  if (state.pinKpis.length > 0) {
    params.set("kpis", state.pinKpis.join(","));
  }
  if (state.lookbackMonths !== 12) {
    params.set("months", String(state.lookbackMonths));
  }
  if (state.periodChoice !== "default") {
    params.set("period", state.periodChoice);
  }
  if (state.auditLogLimit !== 5) {
    params.set("limit", String(state.auditLogLimit));
  }
  if (state.includePrivateStats) {
    params.set("private", "1");
  }
  if (state.title.trim()) {
    params.set("title", state.title.trim());
  }
  if (state.bio.trim()) {
    params.set("bio", state.bio.trim());
  }
  if (
    state.statusText.trim() &&
    state.statusText.trim() !== "AUDITING PRODUCTION"
  ) {
    params.set("status", state.statusText.trim());
  }
  const customColors = getCustomColors(state.colors);
  if (customColors) {
    for (const [key, val] of Object.entries(customColors)) {
      if (val) params.set(`c_${key}`, val.replace(/^#/, ""));
    }
  }
  const cleanLabels = getCleanStatusLabels(state.statusLabels);
  if (Object.keys(cleanLabels).length > 0) {
    params.set("labels", JSON.stringify(cleanLabels));
  }
  if (state.customBadges.length > 0) {
    params.set("badges", JSON.stringify(state.customBadges));
  }
  if (state.aiClassifier) {
    params.set("ai", "1");
    if (state.aiBaseUrl.trim()) {
      params.set("ai_url", state.aiBaseUrl.trim());
    }
    if (state.aiModel.trim()) {
      params.set("ai_model", state.aiModel.trim());
    }
  }
  if (state.themeView !== "split") {
    params.set("view", state.themeView);
  }

  return params.toString();
}

export function deserializeQueryToPatch(
  search: string
): Partial<PlaygroundShareState> {
  const params = new URLSearchParams(
    search.startsWith("?") ? search.slice(1) : search
  );
  const patch: Partial<PlaygroundShareState> = {};

  const scenario = params.get("scenario");
  if (scenario === "collaborator" || scenario === "solo") {
    patch.scenario = scenario;
  }

  const layout = params.get("layout");
  if (layout && (ALL_LAYOUTS as readonly string[]).includes(layout)) {
    patch.layout = layout as LayoutKey;
  }

  if (params.get("audit") === "1") {
    patch.includeAuditLog = true;
  } else if (params.get("audit") === "0") {
    patch.includeAuditLog = false;
  }

  if (params.get("clickable") === "0") {
    patch.clickableAuditLog = false;
  } else if (params.get("clickable") === "1") {
    patch.clickableAuditLog = true;
  }

  const modulesRaw = params.get("modules");
  if (modulesRaw) {
    const validModules = modulesRaw
      .split(",")
      .filter((m): m is ModuleKey =>
        (ALL_MODULES as readonly string[]).includes(m)
      );
    if (validModules.length > 0) {
      patch.modules = Array.from(new Set(validModules));
    }
  }

  const sourcesRaw = params.get("sources");
  if (sourcesRaw) {
    const validSources = sourcesRaw
      .split(",")
      .filter((s): s is AuditSourceType =>
        (ALL_AUDIT_SOURCES as readonly string[]).includes(s)
      );
    if (validSources.length > 0) {
      patch.auditLogSources = Array.from(new Set(validSources));
    }
  }

  const strategy = params.get("strategy");
  if (
    strategy &&
    (ALL_AUDIT_LOG_STRATEGIES as readonly string[]).includes(strategy)
  ) {
    patch.auditLogStrategy = strategy as AuditLogStrategy;
  }

  const kpisRaw = params.get("kpis");
  if (kpisRaw) {
    const validKpis = Array.from(
      new Set(
        kpisRaw
          .split(",")
          .filter((k): k is KpiKey =>
            (ALL_KPI_KEYS as readonly string[]).includes(k)
          )
      )
    ).slice(0, 4);
    if (validKpis.length > 0) {
      patch.pinKpis = validKpis;
    }
  }

  const months = params.get("months");
  if (months === "all") {
    patch.lookbackMonths = "all";
  } else if (months) {
    const parsed = Number.parseInt(months, 10);
    if (parsed === 6 || parsed === 12 || parsed === 24) {
      patch.lookbackMonths = parsed;
    }
  }

  const period = params.get("period");
  if (period && VALID_PERIOD_CHOICES.has(period)) {
    patch.periodChoice = period;
  }

  const limit = params.get("limit");
  if (limit) {
    const parsed = Number.parseInt(limit, 10);
    if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 10) {
      patch.auditLogLimit = parsed;
    }
  }

  if (params.get("private") === "1") {
    patch.includePrivateStats = true;
  }

  const title = params.get("title");
  if (title) {
    patch.title = title.slice(0, 80);
  }

  const bio = params.get("bio");
  if (bio) {
    patch.bio = bio.slice(0, 160);
  }

  const status = params.get("status");
  if (status) {
    patch.statusText = status.slice(0, 60);
  }

  const nextColors: ColorPalette = { ...DEFAULT_COLORS };
  let hasColorOverride = false;
  for (const key of ACCENT_COLOR_KEYS) {
    const raw = params.get(`c_${key}`);
    if (raw) {
      const normalized = raw.startsWith("#")
        ? raw.toUpperCase()
        : `#${raw.toUpperCase()}`;
      if (HEX_COLOR_RE.test(normalized)) {
        nextColors[key] = normalized;
        hasColorOverride = true;
      }
    }
  }
  if (hasColorOverride) {
    patch.colors = nextColors;
  }

  const labelsRaw = params.get("labels");
  if (labelsRaw) {
    try {
      const parsed = JSON.parse(labelsRaw) as Record<string, unknown>;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        const labels: StatusLabelsConfig = {};
        for (const key of ALL_VERIFICATION_STATUSES) {
          const val = parsed[key];
          if (typeof val === "string" && val.trim()) {
            labels[key] = val.trim().slice(0, 16);
          }
        }
        if (Object.keys(labels).length > 0) {
          patch.statusLabels = labels;
        }
      }
    } catch {
      // Ignore malformed JSON query parameter
    }
  }

  const badgesRaw = params.get("badges");
  if (badgesRaw) {
    try {
      const parsed = JSON.parse(badgesRaw) as unknown;
      if (Array.isArray(parsed)) {
        const badges: CustomBadgeRule[] = [];
        for (const entry of parsed.slice(0, 8)) {
          if (!entry || typeof entry !== "object") continue;
          const record = entry as Record<string, unknown>;
          const name =
            typeof record.name === "string"
              ? sanitizeBadgeName(record.name)
              : "";
          const color = record.color;
          const keywords = Array.isArray(record.keywords)
            ? record.keywords
                .filter(
                  (k): k is string =>
                    typeof k === "string" && k.trim().length > 0
                )
                .map((k) => k.trim())
                .slice(0, 10)
            : [];
          if (
            isValidBadgeName(name) &&
            typeof color === "string" &&
            (ACCENT_COLOR_KEYS as readonly string[]).includes(color) &&
            keywords.length > 0
          ) {
            badges.push({
              name,
              color: color as AccentColorKey,
              keywords,
            });
          }
        }
        if (badges.length > 0) {
          patch.customBadges = badges;
        }
      }
    } catch {
      // Ignore malformed JSON query parameter
    }
  }

  if (params.get("ai") === "1") {
    patch.aiClassifier = true;
    const aiUrl = params.get("ai_url");
    if (aiUrl) {
      patch.aiBaseUrl = aiUrl.trim().slice(0, 200);
    }
    const aiModel = params.get("ai_model");
    if (aiModel) {
      patch.aiModel = aiModel.trim().slice(0, 100);
    }
  }

  const view = params.get("view");
  if (view === "split" || view === "dark" || view === "light") {
    patch.themeView = view;
  }

  return patch;
}
