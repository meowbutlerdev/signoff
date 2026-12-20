export type ThemeMode = "dark" | "light";

export type AccentColorKey = "emerald" | "cyan" | "amber" | "crimson";

export type KpiAccentKey =
  | AccentColorKey
  | "teal"
  | "indigo"
  | "violet"
  | "orange";

export type LookbackMonths = number | "all";

export type ProfileBadge =
  | "HYBRID · REVIEWER & BUILDER"
  | "PEER REVIEWER · OSS"
  | "SOLO BUILDER · HARDENING"
  | "VERIFIED ENGINEERING";

export type StampState = "verified" | "pending" | "offline";

export type LayoutKey = "telemetry" | "bento" | "passport" | "terminal" | "full";

export const ALL_LAYOUTS: readonly LayoutKey[] = [
  "telemetry",
  "bento",
  "passport",
  "terminal",
  "full",
] as const;

export type CompactLayoutKey = Exclude<LayoutKey, "full">;

export const COMPACT_LAYOUTS: readonly CompactLayoutKey[] = [
  "telemetry",
  "bento",
  "passport",
  "terminal",
] as const;

export const LAYOUT_WIDTHS: Record<LayoutKey, number> = {
  telemetry: 800,
  bento: 840,
  passport: 760,
  terminal: 720,
  full: 880,
};

export type PeriodDisplayTarget =
  | "card"
  | "hero"
  | "ledger"
  | "signoff"
  | "readme";

export const ALL_PERIOD_DISPLAY_TARGETS: readonly PeriodDisplayTarget[] = [
  "card",
  "hero",
  "ledger",
  "signoff",
  "readme",
] as const;

export const DEFAULT_PERIOD_DISPLAY_FULL: readonly PeriodDisplayTarget[] = [
  "ledger",
  "readme",
] as const;

export const DEFAULT_PERIOD_DISPLAY_COMPACT: readonly PeriodDisplayTarget[] = [
  "card",
] as const;

export type ModuleKey = "hero" | "ledger" | "audit-log" | "signoff";

export type RenderTargetKey = ModuleKey | CompactLayoutKey;

export const ALL_MODULES: readonly ModuleKey[] = [
  "hero",
  "ledger",
  "audit-log",
  "signoff",
] as const;

export type AuditSourceType = "adr" | "review" | "pr" | "release" | "commit";

export const ALL_AUDIT_SOURCES: readonly AuditSourceType[] = [
  "adr",
  "review",
  "pr",
  "release",
  "commit",
] as const;

export type AuditLogStrategy = "chronological" | "balanced";

export const ALL_AUDIT_LOG_STRATEGIES: readonly AuditLogStrategy[] = [
  "chronological",
  "balanced",
] as const;

export type KpiKey =
  | "pr_reviews"
  | "merged_prs"
  | "guardrailed_repos"
  | "shipped_releases"
  | "ci_checks"
  | "hardening_ratio"
  | "signed_commits";

export const ALL_KPI_KEYS: readonly KpiKey[] = [
  "pr_reviews",
  "merged_prs",
  "guardrailed_repos",
  "shipped_releases",
  "ci_checks",
  "hardening_ratio",
  "signed_commits",
] as const;

export type VerificationStatusKey =
  | "APPROVED"
  | "MERGED"
  | "CI PASSED"
  | "SIGNED"
  | "RELEASED";

export const DEFAULT_VERIFICATION_STATUSES: readonly VerificationStatusKey[] = [
  "APPROVED",
  "MERGED",
  "CI PASSED",
  "SIGNED",
] as const;

export type BuiltInAuditBadgeType =
  | "REVIEW"
  | "FIX"
  | "REFACTOR"
  | "ADR"
  | "RELEASE"
  | "HARDEN"
  | "SECURITY";

/**
 * Supports the 7 built-in badges plus user-defined custom uppercase badges (2-9 chars).
 */
export type AuditBadgeType = BuiltInAuditBadgeType | (string & {});

export interface CustomBadgeRule {
  name: string;
  color: AccentColorKey;
  keywords: string[];
}

export interface ColorOverrides {
  emerald?: string;
  cyan?: string;
  amber?: string;
  crimson?: string;
}

export type StatusLabelsConfig = Partial<Record<VerificationStatusKey, string>>;

export interface AdrLogEntry {
  hash?: string;
  badge: AuditBadgeType;
  title: string;
  date: string; // YYYY-MM
  repo?: string;
  url?: string;
  branchColor?: AccentColorKey;
}

export interface ProfileConfig {
  username: string;
  title?: string;
  bio?: string;
  statusText: string;
  layout: LayoutKey;
  includeAuditLog: boolean;
  clickableAuditLog: boolean;
  periodDisplay: PeriodDisplayTarget[];
  outputDir: string;
  readmePath: string;
  hasPat: boolean;
  includePrivateStats: boolean;
  lookbackMonths: LookbackMonths;
  dryRun: boolean;
  preserveOnError: boolean;
  autoCommit: boolean;
  commitMessage: string;
  aiClassifier: boolean;
  aiBaseUrl: string;
  aiModel: string;
  modules: ModuleKey[];
  pinKpis?: KpiKey[];
  auditLogLimit: number;
  auditLogSources: AuditSourceType[];
  auditLogStrategy?: AuditLogStrategy;
  showVerificationStatuses: VerificationStatusKey[];
  statusLabels: StatusLabelsConfig;
  customBadges: CustomBadgeRule[];
  colors?: ColorOverrides;
  hardeningKeywords: string[];
  excludeKeywords: string[];
  adrLogs: AdrLogEntry[];
}



export interface AuditLogItem {
  hash: string;
  badge: AuditBadgeType;
  title: string;
  date: string; // YYYY-MM
  /** Repository label: `repo` for own repos, `owner/repo` for external/org repos */
  repo: string;
  /** Optional GitHub URL (commit, PR, release, or manual ADR link) */
  url?: string;
  branchIndex: number; // 0..3
  source?: AuditSourceType;
  /** Semantic verification key (e.g. "CI PASSED", "APPROVED", "MERGED", "SIGNED", "RELEASED") */
  verificationStatus?: VerificationStatusKey;
  /** Rendered display label for the right-side verification tag */
  verificationTag?: string;
  /** Internal ISO timestamp for accurate intra-month ordering (not rendered) */
  sortKey?: string;
}

export interface CollaboratorMetrics {
  prReviews: number;
  mergedPrs: number;
  externalMergedPrs: number;
  totalCommits: number;
  ciPassRate: number | null; // percentage if CI checks available
  substantiveReviewCount?: number; // CHANGES_REQUESTED or COMMENTED in sampled reviews
  sampledReviewCount?: number; // total sampled reviews with known state
  substantiveReviewRatio?: number | null; // percentage 0..100 when sampledReviewCount > 0
}

export interface SoloBuilderMetrics {
  ciChecksPassed: number;
  ciChecksTotal: number;
  shippedReleases: number;
  releaseReposCount: number;
  signedCommits: number;
  signedCommitsRatio: number; // percentage 0..100
  hardeningRatio: number; // percentage 0..100
  hardeningCommits: number;
  inspectedCommits: number;
  guardrailedReposRatio: number; // percentage 0..100
  guardrailedReposCount: number;
  inspectedReposCount: number;
  reposWithCi: number;
  reposWithTests: number;
  reposWithAiGuardrails: number;
  /** Canonical detected guardrail rule labels across inspected repos (ordered by frequency) */
  detectedGuardrailRules?: string[];
  /** Most recent PUBLIC release tag only (never populated from private repositories) */
  latestPublicReleaseTag?: string;
  /** Repository label for latestPublicReleaseTag (strictly public; never populated from private repos) */
  latestPublicReleaseRepo?: string;
}

export interface FetchDiagnostics {
  hasPat: boolean;
  coreOk: boolean;
  soloEnrichmentExecuted: boolean;
  soloEnrichmentOk: boolean;
  aiClassifiedCount: number;
  rateLimitTruncated?: boolean;
  warnings: string[];
}

export interface WorkBreakdownCounts {
  fixAndSecurity: number;
  refactorAndHarden: number;
}

export interface RawGitHubData {
  username: string;
  displayName: string;
  bio: string;
  fetchedAt: string; // ISO string
  periodStart: string; // YYYY-MM-DD
  periodEnd: string; // YYYY-MM-DD
  lookbackMonths: LookbackMonths;
  includePrivateStats: boolean;
  collaborator: CollaboratorMetrics;
  solo: SoloBuilderMetrics;
  workBreakdown?: WorkBreakdownCounts;
  collaboratorLogs: AuditLogItem[];
  soloLogs: AuditLogItem[];
  isFallbackData: boolean;
  diagnostics: FetchDiagnostics;
}

export interface KpiCardData {
  label: string;
  value: string;
  sublabel: string;
  accent: KpiAccentKey;
}

export interface HeroChecklistItem {
  label: string;
  detail: string;
  verified: boolean;
}

export interface WorkMixSegment {
  label: string;
  count: number;
  percent: number;
  accent: KpiAccentKey;
}

export interface GuardrailSummary {
  coverageRatio: number;
  guardrailedRepos: number;
  inspectedRepos: number;
  reposWithCi: number;
  reposWithTests: number;
  reposWithAiGuardrails: number;
  detectedRules: string[];
}

export interface VerificationSummary {
  prReviews: number;
  substantiveReviewRatio: number | null;
  mergedPrs: number;
  externalMergedPrs: number;
  shippedReleases: number;
  releaseReposCount: number;
  /** Strictly public release tag; undefined when releases are private-only or none */
  latestPublicReleaseTag?: string;
  /** Strictly public repository label for latestPublicReleaseTag */
  latestPublicReleaseRepo?: string;
  ciChecksPassed: number;
  ciChecksTotal: number;
  ciPassRate: number | null;
  hardeningRatio: number;
  hardeningCommits: number;
  inspectedCommits: number;
  fixAndSecurityCommits: number;
  refactorAndHardenCommits: number;
  signedCommits: number;
  signedCommitsRatio: number;
  /** True iff at least one local GPG/SSH verified commit exists (excludes GitHub Web UI auto-signing) */
  hasLocalVerifiedSignature: boolean;
}

export interface AnalyzedProfile {
  username: string;
  displayName: string;
  bio: string;
  statusText: string;
  layout: LayoutKey;
  includeAuditLog: boolean;
  clickableAuditLog: boolean;
  periodDisplay: PeriodDisplayTarget[];
  profileBadge: ProfileBadge;
  stampState: StampState;
  fetchedAt: string;
  periodStart: string;
  periodEnd: string;
  periodLabel: string;
  scopeLabel: string;
  lookbackMonths: LookbackMonths;
  includePrivateStats: boolean;
  guardrails: GuardrailSummary;
  verification: VerificationSummary;
  pinKpis: KpiKey[];
  kpis: [KpiCardData, KpiCardData, KpiCardData, KpiCardData];
  checklistTitle: string;
  checklistItems: HeroChecklistItem[];
  workMixTitle: string;
  workMixSubtitle: string;
  workMixTotal: number;
  workMixSegments: WorkMixSegment[];
  auditLogs: AuditLogItem[];
  auditLogLimit: number;
  customBadgeColors: Record<string, AccentColorKey>;
  colors?: ColorOverrides;
  isFallbackData: boolean;
}
