import fs from "node:fs";
import path from "node:path";
import yaml from "js-yaml";
import { z } from "zod";
import {
  ALL_AUDIT_LOG_STRATEGIES,
  ALL_AUDIT_SOURCES,
  ALL_KPI_KEYS,
  ALL_LAYOUTS,
  ALL_MODULES,
  ALL_PERIOD_DISPLAY_TARGETS,
  type AuditLogStrategy,
  type AuditSourceType,
  DEFAULT_PERIOD_DISPLAY_COMPACT,
  DEFAULT_PERIOD_DISPLAY_FULL,
  DEFAULT_VERIFICATION_STATUSES,
  type KpiKey,
  type LayoutKey,
  type LookbackMonths,
  type ModuleKey,
  type PeriodDisplayTarget,
  type ProfileConfig,
  type VerificationStatusKey,
} from "../types.js";

const layoutKeySchema = z.enum([
  "telemetry",
  "bento",
  "passport",
  "terminal",
  "full",
]);
const periodDisplaySchema = z.enum([
  "card",
  "hero",
  "ledger",
  "signoff",
  "readme",
]);
const moduleKeySchema = z.enum(["hero", "ledger", "audit-log", "signoff"]);
const accentColorSchema = z.enum(["emerald", "cyan", "amber", "crimson"]);
const auditSourceSchema = z.enum(["adr", "review", "pr", "release", "commit"]);
const auditLogStrategySchema = z.enum(["chronological", "balanced"]);
const kpiKeySchema = z.enum([
  "pr_reviews",
  "merged_prs",
  "guardrailed_repos",
  "shipped_releases",
  "ci_checks",
  "hardening_ratio",
  "signed_commits",
]);
const verificationStatusSchema = z.enum([
  "APPROVED",
  "MERGED",
  "CI PASSED",
  "SIGNED",
  "RELEASED",
]);
const lookbackMonthsSchema = z.union([
  z.literal("all"),
  z.number().int().min(1),
]);
const hexColorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, "Color must be a 6-digit hex code like #3FB950");

const badgeNameSchema = z
  .string()
  .regex(
    /^[A-Z0-9_-]{2,9}$/,
    "Badge name must be 2–9 uppercase characters (A-Z, 0-9, _, -)"
  );

const customBadgeSchema = z.object({
  name: badgeNameSchema,
  color: accentColorSchema.default("cyan"),
  keywords: z.array(z.string().min(1).max(40)).min(1).max(20),
});

const adrLogSchema = z.object({
  hash: z
    .string()
    .regex(/^[a-fA-F0-9]{6,12}$/)
    .optional(),
  badge: badgeNameSchema.default("ADR"),
  title: z.string().min(1).max(120),
  date: z.string().regex(/^\d{4}-\d{2}$/, "Date must follow YYYY-MM format"),
  repo: z.string().max(80).optional(),
  url: z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
    z
      .string()
      .url("URL must be a valid http(s) URL")
      .max(300)
      .refine(
        (v) => v.startsWith("https://") || v.startsWith("http://"),
        "URL must start with http:// or https://"
      )
      .optional()
  ),
  branchColor: accentColorSchema.optional(),
});

const yamlConfigSchema = z
  .object({
    username: z.string().min(1).optional(),
    title: z.string().max(80).optional(),
    bio: z.string().max(160).optional(),
    status: z.string().max(60).optional(),
    layout: layoutKeySchema.optional(),
    include_audit_log: z.boolean().optional(),
    clickable_audit_log: z.boolean().optional(),
    period_display: z.array(periodDisplaySchema).max(5).optional(),
    // Kept as optional no-op for backward compatibility with older configs
    mode: z.enum(["auto", "collaborator", "solo", "unified"]).optional(),
    output_dir: z.string().min(1).optional(),
    readme_path: z.string().min(1).optional(),
    include_private_stats: z.boolean().optional(),
    lookback_months: lookbackMonthsSchema.optional(),
    preserve_on_error: z.boolean().optional(),
    auto_commit: z.boolean().optional(),
    commit_message: z.string().min(1).max(120).optional(),
    ai_classifier: z.boolean().optional(),
    ai_base_url: z.string().min(1).max(300).optional(),
    ai_model: z.string().min(1).max(120).optional(),
    modules: z.array(moduleKeySchema).min(1).max(4).optional(),
    pin_kpis: z.array(kpiKeySchema).max(4).optional(),
    audit_log_limit: z.number().int().min(1).max(10).optional(),
    audit_log_sources: z.array(auditSourceSchema).min(1).max(5).optional(),
    audit_log_strategy: auditLogStrategySchema.optional(),
    show_verification_statuses: z
      .array(verificationStatusSchema)
      .max(5)
      .optional(),
    status_labels: z
      .object({
        APPROVED: z.string().min(1).max(16).optional(),
        MERGED: z.string().min(1).max(16).optional(),
        "CI PASSED": z.string().min(1).max(16).optional(),
        SIGNED: z.string().min(1).max(16).optional(),
        RELEASED: z.string().min(1).max(16).optional(),
      })
      .strict()
      .optional(),
    custom_badges: z.array(customBadgeSchema).max(10).optional(),
    colors: z
      .object({
        emerald: hexColorSchema.optional(),
        cyan: hexColorSchema.optional(),
        amber: hexColorSchema.optional(),
        crimson: hexColorSchema.optional(),
      })
      .strict()
      .optional(),
    hardening_keywords: z.array(z.string().min(1).max(40)).max(30).optional(),
    exclude_keywords: z.array(z.string().min(1).max(40)).max(30).optional(),
    adr_logs: z.array(adrLogSchema).max(10).optional(),
  })
  .strict();

export interface LoadConfigOptions {
  cwd?: string;
  env?: NodeJS.ProcessEnv;
}

function readActionInput(
  env: NodeJS.ProcessEnv,
  name: string
): string | undefined {
  const key = `INPUT_${name.toUpperCase()}`;
  const value = env[key]?.trim();
  return value && value.length > 0 ? value : undefined;
}

function parseBool(value: string | undefined, fallback: boolean): boolean {
  if (!value) return fallback;
  const lower = value.toLowerCase();
  if (["1", "true", "yes", "on"].includes(lower)) return true;
  if (["0", "false", "no", "off"].includes(lower)) return false;
  return fallback;
}

function parseIntClamped(
  value: string | undefined,
  min: number,
  max: number,
  fallback: number
): number {
  if (!value) return fallback;
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed)) return fallback;
  return Math.max(min, Math.min(max, parsed));
}

export function parseLookbackMonths(
  value: string | undefined,
  fallback: LookbackMonths
): LookbackMonths {
  if (!value) return fallback;
  const trimmed = value.trim().toLowerCase();
  if (trimmed === "all") return "all";
  const parsed = Number.parseInt(trimmed, 10);
  if (Number.isNaN(parsed) || parsed < 1) return fallback;
  return parsed;
}

export function parseLayout(
  value: string | undefined,
  fallback: LayoutKey
): LayoutKey {
  if (!value) return fallback;
  const lower = value.trim().toLowerCase();
  if ((ALL_LAYOUTS as readonly string[]).includes(lower)) {
    return lower as LayoutKey;
  }
  return fallback;
}

export function parsePeriodDisplayInput(
  raw: string | undefined
): PeriodDisplayTarget[] | undefined {
  if (raw === undefined) return undefined;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return undefined;
  if (["none", "off", "false", "[]"].includes(trimmed)) {
    return [];
  }
  const parts = trimmed
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const valid = parts.filter((p): p is PeriodDisplayTarget =>
    (ALL_PERIOD_DISPLAY_TARGETS as readonly string[]).includes(p)
  );
  if (valid.length === 0) return undefined;
  return Array.from(new Set(valid));
}

export function getDefaultPeriodDisplay(
  layout: LayoutKey
): PeriodDisplayTarget[] {
  return layout === "full"
    ? [...DEFAULT_PERIOD_DISPLAY_FULL]
    : [...DEFAULT_PERIOD_DISPLAY_COMPACT];
}

function parseModulesInput(raw: string | undefined): ModuleKey[] | undefined {
  if (!raw) return undefined;
  const parts = raw
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const valid = parts.filter((p): p is ModuleKey =>
    (ALL_MODULES as readonly string[]).includes(p)
  );
  if (valid.length === 0) return undefined;
  return Array.from(new Set(valid));
}

export function parseAuditLogStrategy(
  value: string | undefined,
  fallback: AuditLogStrategy
): AuditLogStrategy {
  if (!value) return fallback;
  const lower = value.trim().toLowerCase();
  if ((ALL_AUDIT_LOG_STRATEGIES as readonly string[]).includes(lower)) {
    return lower as AuditLogStrategy;
  }
  return fallback;
}

export function parsePinKpisInput(
  raw: string | undefined
): KpiKey[] | undefined {
  if (raw === undefined) return undefined;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return undefined;
  if (["none", "off", "[]"].includes(trimmed)) {
    return [];
  }
  const parts = trimmed
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const valid = parts.filter((p): p is KpiKey =>
    (ALL_KPI_KEYS as readonly string[]).includes(p)
  );
  if (valid.length === 0) return undefined;
  return Array.from(new Set(valid)).slice(0, 4);
}

function isUserScopedToken(token: string): boolean {
  return (
    token.startsWith("ghp_") ||
    token.startsWith("github_pat_") ||
    token.startsWith("gho_")
  );
}

export function resolveGitHubToken(env: NodeJS.ProcessEnv = process.env): {
  token: string;
  hasPat: boolean;
} {
  const inputToken = readActionInput(env, "github_token");
  const pat = env.GH_PAT?.trim();
  const ghToken = env.GITHUB_TOKEN?.trim();
  const explicitHasPat = parseBool(readActionInput(env, "has_pat"), false);

  if (inputToken) {
    return {
      token: inputToken,
      hasPat: explicitHasPat || isUserScopedToken(inputToken),
    };
  }

  if (pat) {
    return { token: pat, hasPat: true };
  }

  if (ghToken) {
    return {
      token: ghToken,
      hasPat: explicitHasPat || isUserScopedToken(ghToken),
    };
  }

  return { token: "", hasPat: false };
}

export function resolveAiApiKey(env: NodeJS.ProcessEnv = process.env): string {
  return (
    readActionInput(env, "ai_api_key") ??
    env.SIGNOFF_AI_API_KEY?.trim() ??
    env.AI_API_KEY?.trim() ??
    ""
  );
}

function assertSafeWorkspacePath(
  cwd: string,
  targetPath: string,
  fieldName: string
): string {
  const resolvedCwd = path.resolve(cwd);
  const resolvedTarget = path.resolve(resolvedCwd, targetPath);
  const rel = path.relative(resolvedCwd, resolvedTarget);
  if (rel.startsWith("..") || path.isAbsolute(rel)) {
    throw new Error(
      `Invalid ${fieldName} ("${targetPath}"): path must stay within the repository workspace.`
    );
  }
  return targetPath;
}

export function loadConfig(options: LoadConfigOptions = {}): ProfileConfig {
  const cwd = options.cwd ?? process.cwd();
  const env = options.env ?? process.env;

  const configRelPath =
    readActionInput(env, "config_path") ??
    env.SIGNOFF_CONFIG ??
    "profile.config.yml";
  const configFullPath = path.resolve(cwd, configRelPath);

  let parsedYaml: z.infer<typeof yamlConfigSchema> = {};

  if (fs.existsSync(configFullPath)) {
    const rawContent = fs.readFileSync(configFullPath, "utf8");
    const loaded = yaml.load(rawContent);
    if (loaded !== null && loaded !== undefined) {
      const result = yamlConfigSchema.safeParse(loaded);
      if (!result.success) {
        const issues = result.error.issues
          .map((i) => `${i.path.join(".") || "root"}: ${i.message}`)
          .join("; ");
        throw new Error(
          `Invalid profile.config.yml (${configRelPath}): ${issues}`
        );
      }
      parsedYaml = result.data;
    }
  }

  const repoOwnerFromRepo = env.GITHUB_REPOSITORY?.split("/")[0]?.trim();
  const username =
    readActionInput(env, "username") ??
    env.SIGNOFF_USERNAME?.trim() ??
    parsedYaml.username ??
    env.GITHUB_REPOSITORY_OWNER?.trim() ??
    repoOwnerFromRepo ??
    env.GITHUB_ACTOR?.trim() ??
    "developer";

  const { hasPat } = resolveGitHubToken(env);

  const outputDir = assertSafeWorkspacePath(
    cwd,
    readActionInput(env, "output_dir") ??
      env.SIGNOFF_OUTPUT_DIR?.trim() ??
      parsedYaml.output_dir ??
      "assets/signoff",
    "output_dir"
  );

  const readmePath = assertSafeWorkspacePath(
    cwd,
    readActionInput(env, "readme_path") ??
      env.SIGNOFF_README_PATH?.trim() ??
      parsedYaml.readme_path ??
      "README.md",
    "readme_path"
  );

  const includePrivateStats = parseBool(
    readActionInput(env, "include_private_stats") ??
      env.SIGNOFF_INCLUDE_PRIVATE_STATS,
    parsedYaml.include_private_stats ?? false
  );

  const lookbackMonths = parseLookbackMonths(
    readActionInput(env, "lookback_months") ?? env.SIGNOFF_LOOKBACK_MONTHS,
    parsedYaml.lookback_months ?? 12
  );

  const dryRun = parseBool(
    readActionInput(env, "dry_run") ?? env.SIGNOFF_DRY_RUN,
    false
  );

  const preserveOnError = parseBool(
    readActionInput(env, "preserve_on_error") ?? env.SIGNOFF_PRESERVE_ON_ERROR,
    parsedYaml.preserve_on_error ?? true
  );

  const autoCommit = parseBool(
    readActionInput(env, "auto_commit") ?? env.SIGNOFF_AUTO_COMMIT,
    parsedYaml.auto_commit ?? false
  );

  const commitMessage =
    readActionInput(env, "commit_message") ??
    env.SIGNOFF_COMMIT_MESSAGE?.trim() ??
    parsedYaml.commit_message ??
    "chore(signoff): update verified engineering profile";

  const aiClassifier = parseBool(
    readActionInput(env, "ai_classifier") ?? env.SIGNOFF_AI_CLASSIFIER,
    parsedYaml.ai_classifier ?? false
  );

  const aiBaseUrl =
    readActionInput(env, "ai_base_url") ??
    env.SIGNOFF_AI_BASE_URL?.trim() ??
    parsedYaml.ai_base_url?.trim() ??
    "";

  const aiModel =
    readActionInput(env, "ai_model") ??
    env.SIGNOFF_AI_MODEL?.trim() ??
    parsedYaml.ai_model?.trim() ??
    "";

  const layout = parseLayout(
    readActionInput(env, "layout") ?? env.SIGNOFF_LAYOUT,
    parsedYaml.layout ?? "telemetry"
  );

  const includeAuditLog = parseBool(
    readActionInput(env, "include_audit_log") ?? env.SIGNOFF_INCLUDE_AUDIT_LOG,
    parsedYaml.include_audit_log ?? false
  );

  const clickableAuditLog = parseBool(
    readActionInput(env, "clickable_audit_log") ??
      env.SIGNOFF_CLICKABLE_AUDIT_LOG,
    parsedYaml.clickable_audit_log ?? true
  );

  const envPeriodDisplay = parsePeriodDisplayInput(
    readActionInput(env, "period_display") ?? env.SIGNOFF_PERIOD_DISPLAY
  );
  const periodDisplay: PeriodDisplayTarget[] =
    envPeriodDisplay !== undefined
      ? envPeriodDisplay
      : parsedYaml.period_display !== undefined
        ? Array.from(new Set(parsedYaml.period_display))
        : getDefaultPeriodDisplay(layout);

  const modules = parseModulesInput(
    readActionInput(env, "modules") ?? env.SIGNOFF_MODULES
  ) ??
    parsedYaml.modules ?? [...ALL_MODULES];

  const envPinKpis = parsePinKpisInput(
    readActionInput(env, "pin_kpis") ?? env.SIGNOFF_PIN_KPIS
  );
  const pinKpis: KpiKey[] =
    envPinKpis !== undefined
      ? envPinKpis
      : parsedYaml.pin_kpis !== undefined
        ? Array.from(new Set(parsedYaml.pin_kpis)).slice(0, 4)
        : [];

  const auditLogLimit = parseIntClamped(
    readActionInput(env, "audit_log_limit") ?? env.SIGNOFF_AUDIT_LOG_LIMIT,
    1,
    10,
    parsedYaml.audit_log_limit ?? 5
  );

  const auditLogSources: AuditSourceType[] = parsedYaml.audit_log_sources
    ? Array.from(new Set(parsedYaml.audit_log_sources))
    : [...ALL_AUDIT_SOURCES];

  const auditLogStrategy = parseAuditLogStrategy(
    readActionInput(env, "audit_log_strategy") ??
      env.SIGNOFF_AUDIT_LOG_STRATEGY,
    parsedYaml.audit_log_strategy ?? "chronological"
  );

  const showVerificationStatuses: VerificationStatusKey[] =
    parsedYaml.show_verification_statuses !== undefined
      ? Array.from(new Set(parsedYaml.show_verification_statuses))
      : [...DEFAULT_VERIFICATION_STATUSES];

  return {
    username,
    title: parsedYaml.title,
    bio: parsedYaml.bio,
    statusText: parsedYaml.status ?? "AUDITING PRODUCTION",
    layout,
    includeAuditLog,
    clickableAuditLog,
    periodDisplay,
    outputDir,
    readmePath,
    hasPat,
    includePrivateStats,
    lookbackMonths,
    dryRun,
    preserveOnError,
    autoCommit,
    commitMessage,
    aiClassifier,
    aiBaseUrl,
    aiModel,
    modules,
    pinKpis,
    auditLogLimit,
    auditLogSources,
    auditLogStrategy,
    showVerificationStatuses,
    statusLabels: parsedYaml.status_labels ?? {},
    customBadges: parsedYaml.custom_badges ?? [],
    colors: parsedYaml.colors,
    hardeningKeywords: parsedYaml.hardening_keywords ?? [],
    excludeKeywords: parsedYaml.exclude_keywords ?? [],
    adrLogs: parsedYaml.adr_logs ?? [],
  };
}
