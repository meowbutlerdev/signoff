import { formatNumber, formatReleaseRepoTag } from "../svg/primitives.js";
import type {
  AccentColorKey,
  AnalyzedProfile,
  AuditLogItem,
  GuardrailSummary,
  HeroChecklistItem,
  KpiAccentKey,
  KpiCardData,
  KpiKey,
  LookbackMonths,
  ProfileBadge,
  ProfileConfig,
  RawGitHubData,
  StampState,
  VerificationStatusKey,
  VerificationSummary,
} from "../types.js";
import { shortHash } from "./utils.js";

function formatPeriodLabel(
  periodStart: string,
  periodEnd: string,
  lookbackMonths: LookbackMonths
): string {
  const startYm = periodStart.slice(0, 7).replace("-", ".");
  const endYm = periodEnd.slice(0, 7).replace("-", ".");
  if (lookbackMonths === "all") {
    return `ALL TIME · ${startYm}–${endYm}`;
  }
  return `${startYm}–${endYm} (${lookbackMonths}M)`;
}

function inferProfileBadge(raw: RawGitHubData): ProfileBadge {
  // Keep REVIEWER/OSS classification grounded in actual peer reviews or external contributions
  // so solo builders who merge PRs in their own personal repos remain SOLO BUILDER.
  const hasCollab =
    raw.collaborator.prReviews >= 3 || raw.collaborator.externalMergedPrs >= 3;
  const hasBuilder =
    raw.solo.shippedReleases > 0 ||
    raw.solo.hardeningCommits > 0 ||
    raw.solo.ciChecksPassed > 0 ||
    raw.solo.guardrailedReposCount > 0 ||
    raw.solo.signedCommits > 0;

  if (hasCollab && hasBuilder) return "HYBRID · REVIEWER & BUILDER";
  if (hasCollab) return "PEER REVIEWER · OSS";
  if (hasBuilder) return "SOLO BUILDER · HARDENING";
  return "VERIFIED ENGINEERING";
}

function inferStampState(raw: RawGitHubData): StampState {
  if (raw.isFallbackData) return "offline";
  const hasAnySignal =
    raw.collaborator.prReviews > 0 ||
    raw.collaborator.mergedPrs > 0 ||
    raw.solo.ciChecksPassed > 0 ||
    raw.solo.shippedReleases > 0 ||
    raw.solo.guardrailedReposCount > 0 ||
    raw.solo.signedCommits > 0 ||
    raw.solo.hardeningCommits > 0;
  return hasAnySignal ? "verified" : "pending";
}

interface CandidateKpi {
  key: KpiKey;
  active: boolean;
  priority: number;
  card: KpiCardData;
}

/**
 * Dynamic Top-4 KPI selector:
 * Evaluates 7 focused engineering verification signals in priority order,
 * honoring any user-pinned KPIs first and automatically promoting non-zero
 * metrics for remaining slots. Each KPI owns a distinct fixed identity color.
 */
export function selectDynamicTop4Kpis(
  raw: RawGitHubData,
  pinKpis: readonly KpiKey[] = []
): [KpiCardData, KpiCardData, KpiCardData, KpiCardData] {
  const { collaborator: c, solo: s } = raw;

  const prReviewsSublabel =
    c.substantiveReviewRatio !== undefined &&
    c.substantiveReviewRatio !== null &&
    (c.sampledReviewCount ?? 0) > 0 &&
    c.substantiveReviewRatio > 0
      ? `${c.substantiveReviewRatio}% changes/comments`
      : "peer & team reviews";

  const mergedPrsSublabel =
    c.externalMergedPrs > 0 && c.externalMergedPrs < c.mergedPrs
      ? `${formatNumber(c.externalMergedPrs)} in team/OSS repos`
      : c.externalMergedPrs > 0 && c.externalMergedPrs === c.mergedPrs
        ? "all in team/OSS repos"
        : c.mergedPrs > 0
          ? "in personal repos"
          : "pull requests merged";

  const ciSublabel =
    c.ciPassRate !== null && s.ciChecksTotal > 0
      ? `${c.ciPassRate.toFixed(1)}% pass · of ${formatNumber(s.ciChecksTotal)}`
      : s.ciChecksTotal > 0
        ? `of ${formatNumber(s.ciChecksTotal)} rollup checks`
        : "verified green builds";

  const latestRelease = resolveLatestPublicRelease(raw);
  const releaseSublabel =
    s.releaseReposCount === 1 && latestRelease.tag && latestRelease.repo
      ? formatReleaseRepoTag(latestRelease.repo, latestRelease.tag, 24, " ")
      : s.releaseReposCount > 0
        ? `across ${formatNumber(s.releaseReposCount)} ${s.releaseReposCount === 1 ? "repo" : "repos"}`
        : "published releases";

  const candidates: CandidateKpi[] = [
    {
      key: "pr_reviews",
      active: c.prReviews > 0,
      priority: 100,
      card: {
        label: "PR REVIEWS",
        value: formatNumber(c.prReviews),
        sublabel: prReviewsSublabel,
        accent: "emerald",
      },
    },
    {
      key: "merged_prs",
      active: c.mergedPrs > 0,
      priority: 95,
      card: {
        label: "MERGED PRs",
        value: formatNumber(c.mergedPrs),
        sublabel: mergedPrsSublabel,
        accent: "cyan",
      },
    },
    {
      key: "guardrailed_repos",
      active: s.inspectedReposCount > 0 && s.guardrailedReposCount > 0,
      priority: 90,
      card: {
        label: "GUARDRAILED REPOS",
        value: `${s.guardrailedReposRatio}%`,
        sublabel: `${formatNumber(s.guardrailedReposCount)}/${formatNumber(s.inspectedReposCount)} CI/tests/AI rules`,
        accent: "amber",
      },
    },
    {
      key: "shipped_releases",
      active: s.shippedReleases > 0,
      priority: 88,
      card: {
        label: "SHIPPED RELEASES",
        value: formatNumber(s.shippedReleases),
        sublabel: releaseSublabel,
        accent: "indigo",
      },
    },
    {
      key: "ci_checks",
      active: s.ciChecksPassed > 0,
      priority: 85,
      card: {
        label: "CI CHECKS PASSED",
        value: formatNumber(s.ciChecksPassed),
        sublabel: ciSublabel,
        accent: "teal",
      },
    },
    {
      key: "hardening_ratio",
      active: s.inspectedCommits > 0 && s.hardeningCommits > 0,
      priority: 80,
      card: {
        label: "HARDENING RATIO",
        value: `${s.hardeningRatio}%`,
        sublabel: `${formatNumber(s.hardeningCommits)}/${formatNumber(s.inspectedCommits)} fix/test/sec`,
        accent: "crimson",
      },
    },
    {
      key: "signed_commits",
      active: s.signedCommits > 0,
      priority: 70,
      card: {
        label: "SIGNED COMMITS",
        value: formatNumber(s.signedCommits),
        sublabel: `${s.signedCommitsRatio}% GPG/SSH verified`,
        accent: "violet",
      },
    },
  ];

  const activeOnes = candidates
    .filter((item) => item.active)
    .sort((a, b) => b.priority - a.priority);

  const fallbackOrder: KpiKey[] = [
    "guardrailed_repos",
    "shipped_releases",
    "ci_checks",
    "hardening_ratio",
  ];
  const selected: CandidateKpi[] = [];
  const selectedKeys = new Set<KpiKey>();

  // 1) User-pinned KPIs first (in exact requested order)
  for (const pinnedKey of pinKpis) {
    if (selected.length >= 4) break;
    if (selectedKeys.has(pinnedKey)) continue;
    const found = candidates.find((cItem) => cItem.key === pinnedKey);
    if (found) {
      selected.push(found);
      selectedKeys.add(found.key);
    }
  }

  // 2) Remaining active KPIs by priority
  for (const item of activeOnes) {
    if (selected.length >= 4) break;
    if (selectedKeys.has(item.key)) continue;
    selected.push(item);
    selectedKeys.add(item.key);
  }

  // 3) Fallback defaults if fewer than 4 active signals exist
  for (const key of fallbackOrder) {
    if (selected.length >= 4) break;
    if (selectedKeys.has(key)) continue;
    const found = candidates.find((cItem) => cItem.key === key);
    if (found) {
      selected.push(found);
      selectedKeys.add(key);
    }
  }

  return selected.slice(0, 4).map((item) => item.card) as [
    KpiCardData,
    KpiCardData,
    KpiCardData,
    KpiCardData,
  ];
}

function buildUnifiedChecklist(raw: RawGitHubData): HeroChecklistItem[] {
  const { collaborator: c, solo: s } = raw;
  const totalRepos = s.inspectedReposCount;

  const allItems: Array<HeroChecklistItem & { priority: number }> = [
    {
      label: "PR Reviews",
      detail: `${formatNumber(c.prReviews)} reviews`,
      verified: c.prReviews > 0,
      priority: 100,
    },
    {
      label: "Merged PRs",
      detail: `${formatNumber(c.mergedPrs)} merged`,
      verified: c.mergedPrs > 0,
      priority: 95,
    },
    {
      label: "CI Workflows",
      detail: `${s.reposWithCi}/${totalRepos} repos`,
      verified: s.reposWithCi > 0,
      priority: 90,
    },
    {
      label: "Automated Tests",
      detail: `${s.reposWithTests}/${totalRepos} repos`,
      verified: s.reposWithTests > 0,
      priority: 85,
    },
    {
      label: "AI Guardrail Docs",
      detail: `${s.reposWithAiGuardrails}/${totalRepos} repos`,
      verified: s.reposWithAiGuardrails > 0,
      priority: 80,
    },
    {
      label: "Hardening Commits",
      detail: `${s.hardeningRatio}% (${formatNumber(s.hardeningCommits)})`,
      verified: s.hardeningCommits > 0,
      priority: 75,
    },
    {
      label: "Signed Commits",
      detail: `${s.signedCommitsRatio}% (${formatNumber(s.signedCommits)})`,
      verified: s.signedCommits > 0,
      priority: 70,
    },
  ];

  const verified = allItems
    .filter((i) => i.verified)
    .sort((a, b) => b.priority - a.priority);
  const unverified = allItems
    .filter((i) => !i.verified)
    .sort((a, b) => b.priority - a.priority);

  return [...verified, ...unverified]
    .slice(0, 4)
    .map(({ priority: _p, ...item }) => item);
}

function colorToBranchIndex(color?: AccentColorKey, fallback = 0): number {
  switch (color) {
    case "emerald":
      return 0;
    case "cyan":
      return 1;
    case "amber":
      return 2;
    case "crimson":
      return 3;
    default:
      return fallback % 4;
  }
}

function inferSource(
  item: AuditLogItem
): "adr" | "review" | "pr" | "release" | "commit" {
  if (item.source) return item.source;
  if (item.badge === "ADR") return "adr";
  if (item.badge === "REVIEW") return "review";
  if (item.badge === "RELEASE") return "release";
  if (
    item.verificationTag === "MERGED" ||
    item.verificationStatus === "MERGED"
  ) {
    return "pr";
  }
  return "commit";
}

function resolveVerificationStatusKey(
  item: AuditLogItem
): VerificationStatusKey | undefined {
  if (item.verificationStatus) return item.verificationStatus;
  if (
    item.verificationTag === "APPROVED" ||
    item.verificationTag === "MERGED" ||
    item.verificationTag === "CI PASSED" ||
    item.verificationTag === "SIGNED" ||
    item.verificationTag === "RELEASED"
  ) {
    return item.verificationTag;
  }
  return undefined;
}

function applyVerificationTag(
  item: AuditLogItem,
  allowedStatuses: ReadonlySet<VerificationStatusKey>,
  statusLabels: ProfileConfig["statusLabels"]
): AuditLogItem {
  const statusKey = resolveVerificationStatusKey(item);
  const shouldShow = statusKey !== undefined && allowedStatuses.has(statusKey);
  const customLabel =
    shouldShow && statusKey ? statusLabels[statusKey] : undefined;
  return {
    ...item,
    verificationStatus: shouldShow ? statusKey : undefined,
    verificationTag: shouldShow ? (customLabel ?? statusKey) : undefined,
  };
}

function normalizeAuditTitle(title: string): string {
  return title
    .replace(/\s+\(#\d+\)\s*$/, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function extractPrNumberFromUrl(url?: string): string | null {
  if (!url) return null;
  const match = /\/pull\/(\d+)(?:[/?#]|$)/.exec(url);
  return match ? match[1] : null;
}

function extractPrNumberFromCommitTitle(title: string): string | null {
  const suffixMatch = /\(#(\d+)\)\s*$/.exec(title);
  if (suffixMatch) return suffixMatch[1];
  const mergeMatch = /^Merge pull request #(\d+)\b/i.exec(title.trim());
  if (mergeMatch) return mergeMatch[1];
  return null;
}

const TITLE_MATCH_LOOKBACK_MS = 14 * 24 * 60 * 60 * 1000;
const TITLE_MATCH_FORWARD_SKEW_MS = 5 * 60 * 1000;

const AUTOMATED_RELEASE_PR_PATTERNS: readonly RegExp[] = [
  /^chore\(release\)!?:\s*(?:release\s+)?(?:v?\d+\.\d+\.\d+|@?[\w./-]+\s+v?\d+\.\d+\.\d+)/i,
  /^chore(?:\([^)]+\))?!?:\s*release\s+(?:v?\d+\.\d+\.\d+|@?[\w./-]+\s+v?\d+\.\d+\.\d+)/i,
  /^version\s+packages(?:\s*\([^)]*\))?$/i,
];

const MANUAL_RELEASE_PR_PATTERNS: readonly RegExp[] = [
  /^release(\([^)]+\))?!?:/i,
  /^release\s+\(?v?\d+\.\d+\.\d+/i,
  /^bump\s+version\b/i,
  /^v?\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/i,
];

const VERSION_TOKEN_REGEX =
  /(?:^|[\s/:@_([-])v?(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)(?:\+[0-9A-Za-z.-]+)?(?=$|[\s/,:;)\]}—–-])/g;

function isAutomatedReleasePrTitle(normalizedTitle: string): boolean {
  return AUTOMATED_RELEASE_PR_PATTERNS.some((re) => re.test(normalizedTitle));
}

function isManualReleasePrTitle(normalizedTitle: string): boolean {
  return MANUAL_RELEASE_PR_PATTERNS.some((re) => re.test(normalizedTitle));
}

function extractNormalizedVersions(title: string): string[] {
  const versions = new Set<string>();
  for (const match of title.matchAll(VERSION_TOKEN_REGEX)) {
    if (match[1]) {
      versions.add(match[1].toLowerCase());
    }
  }
  return Array.from(versions);
}

function parseSortTimestampMs(sortKey?: string): number | null {
  if (!sortKey || !sortKey.includes("T")) return null;
  const ms = Date.parse(sortKey);
  return Number.isNaN(ms) ? null : ms;
}

function isWithinMatchWindow(itemTs: number, refTs: number): boolean {
  return (
    itemTs <= refTs + TITLE_MATCH_FORWARD_SKEW_MS &&
    refTs - itemTs <= TITLE_MATCH_LOOKBACK_MS
  );
}

interface ReleaseIndex {
  hashesByRepo: Set<string>;
  versionsByRepo: Set<string>;
  publishedAtByRepoVersion: Map<string, number[]>;
}

function buildReleaseIndex(items: readonly AuditLogItem[]): ReleaseIndex {
  const hashesByRepo = new Set<string>();
  const versionsByRepo = new Set<string>();
  const publishedAtByRepoVersion = new Map<string, number[]>();

  for (const item of items) {
    if (inferSource(item) !== "release") continue;
    const repoKey = item.repo.toLowerCase();
    if (item.hash) {
      hashesByRepo.add(`${repoKey}::${item.hash.toLowerCase()}`);
    }
    const relTs = parseSortTimestampMs(item.sortKey);
    const tagPart = item.title.split(" — ")[0] ?? item.title;
    for (const ver of extractNormalizedVersions(tagPart)) {
      const verKey = `${repoKey}::${ver}`;
      versionsByRepo.add(verKey);
      if (relTs !== null) {
        const existing = publishedAtByRepoVersion.get(verKey);
        if (existing) {
          existing.push(relTs);
        } else {
          publishedAtByRepoVersion.set(verKey, [relTs]);
        }
      }
    }
  }

  return { hashesByRepo, versionsByRepo, publishedAtByRepoVersion };
}

function isRedundantReleaseItem(
  item: AuditLogItem,
  repoKey: string,
  normTitle: string,
  releaseIndex: ReleaseIndex
): boolean {
  if (isAutomatedReleasePrTitle(normTitle)) return true;
  if (!isManualReleasePrTitle(normTitle)) return false;

  if (
    item.hash &&
    releaseIndex.hashesByRepo.has(`${repoKey}::${item.hash.toLowerCase()}`)
  ) {
    return true;
  }

  const itemTs = parseSortTimestampMs(item.sortKey);
  return extractNormalizedVersions(normTitle).some((ver) => {
    const verKey = `${repoKey}::${ver}`;
    if (!releaseIndex.versionsByRepo.has(verKey)) return false;
    const relTimestamps = releaseIndex.publishedAtByRepoVersion.get(verKey);
    if (!relTimestamps || itemTs === null) return true;
    return relTimestamps.some((relTs) => isWithinMatchWindow(itemTs, relTs));
  });
}

function buildUnifiedAuditLogs(
  raw: RawGitHubData,
  config: ProfileConfig
): AuditLogItem[] {
  const allowedSources = new Set(config.auditLogSources);
  const allowedStatuses = new Set(config.showVerificationStatuses);
  const limit = Math.max(1, Math.min(10, config.auditLogLimit));
  const strategy = config.auditLogStrategy ?? "chronological";

  const manualLogs: AuditLogItem[] = allowedSources.has("adr")
    ? config.adrLogs.map((entry, idx) => ({
        hash: shortHash(entry.hash, `${entry.date}-${entry.title}-${idx}`),
        badge: entry.badge,
        title: entry.title,
        date: entry.date,
        repo: entry.repo ?? "adr",
        url: entry.url,
        branchIndex: colorToBranchIndex(entry.branchColor, idx),
        source: "adr",
        verificationStatus: undefined,
        verificationTag: undefined,
        sortKey: `${entry.date}-99`,
      }))
    : [];

  const autoMerged = [...raw.collaboratorLogs, ...raw.soloLogs]
    .filter((item) => allowedSources.has(inferSource(item)))
    .sort((a, b) => (b.sortKey ?? b.date).localeCompare(a.sortKey ?? a.date));

  // Pre-index release entries per repo so redundant release PRs/commits are
  // deduplicated in favor of the actual RELEASE entry when `release` is enabled.
  const releaseIndex = allowedSources.has("release")
    ? buildReleaseIndex(autoMerged)
    : null;

  // Pre-index merged PR entries per repo so corresponding squash/merge/rebase
  // commits are deduplicated in favor of the PR entry without affecting releases or reviews.
  const prHashesByRepo = new Set<string>();
  const prNumbersByRepo = new Set<string>();
  const prMergedAtByRepoTitle = new Map<string, number[]>();
  for (const item of autoMerged) {
    if (inferSource(item) !== "pr") continue;
    const repoKey = item.repo.toLowerCase();
    if (item.hash) {
      prHashesByRepo.add(`${repoKey}::${item.hash.toLowerCase()}`);
    }
    const prNum = extractPrNumberFromUrl(item.url);
    if (prNum) {
      prNumbersByRepo.add(`${repoKey}::#${prNum}`);
    }
    const normTitle = normalizeAuditTitle(item.title);
    const prTs = parseSortTimestampMs(item.sortKey);
    if (normTitle && prTs !== null) {
      const titleKey = `${repoKey}::${normTitle}`;
      const existing = prMergedAtByRepoTitle.get(titleKey);
      if (existing) {
        existing.push(prTs);
      } else {
        prMergedAtByRepoTitle.set(titleKey, [prTs]);
      }
    }
  }

  const combined: AuditLogItem[] = [...manualLogs];
  const seen = new Set(combined.map((l) => `${l.hash}-${l.title}`));
  const remainingSlots = Math.max(0, limit - combined.length);

  if (remainingSlots === 0) {
    return combined.slice(0, limit);
  }

  const uniqueAuto: AuditLogItem[] = [];
  for (const item of autoMerged) {
    const key = `${item.hash}-${item.title}`;
    if (seen.has(key)) continue;

    const source = inferSource(item);
    const repoKey = item.repo.toLowerCase();
    const normTitle = normalizeAuditTitle(item.title);

    if (
      releaseIndex &&
      (source === "pr" || source === "commit") &&
      isRedundantReleaseItem(item, repoKey, normTitle, releaseIndex)
    ) {
      continue;
    }

    if (source === "commit") {
      const matchesPrHash =
        Boolean(item.hash) &&
        prHashesByRepo.has(`${repoKey}::${item.hash.toLowerCase()}`);
      const commitPrNum = extractPrNumberFromCommitTitle(item.title);
      const matchesPrNumber =
        commitPrNum !== null &&
        prNumbersByRepo.has(`${repoKey}::#${commitPrNum}`);
      const commitTs = parseSortTimestampMs(item.sortKey);
      const matchingPrTimestamps =
        normTitle && commitTs !== null
          ? prMergedAtByRepoTitle.get(`${repoKey}::${normTitle}`)
          : undefined;
      const matchesPrTitle = Boolean(
        matchingPrTimestamps &&
          commitTs !== null &&
          matchingPrTimestamps.some((prTs) =>
            isWithinMatchWindow(commitTs, prTs)
          )
      );

      if (matchesPrHash || matchesPrNumber || matchesPrTitle) {
        continue;
      }
    }

    seen.add(key);
    uniqueAuto.push(item);
  }

  if (strategy !== "balanced") {
    for (const item of uniqueAuto.slice(0, remainingSlots)) {
      combined.push(
        applyVerificationTag(item, allowedStatuses, config.statusLabels)
      );
    }
    return combined.slice(0, limit);
  }

  // Balanced strategy: guarantee high-signal source diversity (release, review, pr, commit)
  // and cap single-repo dominance before filling remaining slots chronologically.
  const picked: AuditLogItem[] = [];
  const pickedKeys = new Set<string>();
  const repoCounts = new Map<string, number>();
  const maxPerRepo = Math.max(2, Math.ceil(remainingSlots / 2));

  const pickItem = (item: AuditLogItem) => {
    const key = `${item.hash}-${item.title}`;
    picked.push(item);
    pickedKeys.add(key);
    const repoKey = item.repo.toLowerCase();
    repoCounts.set(repoKey, (repoCounts.get(repoKey) ?? 0) + 1);
  };

  // Pass 1: 1 newest item per high-signal source type, preferring unseen repos
  const sourcePriority: Array<"release" | "review" | "pr" | "commit"> = [
    "release",
    "review",
    "pr",
    "commit",
  ];
  for (const src of sourcePriority) {
    if (picked.length >= remainingSlots) break;
    const candidatesForSource = uniqueAuto.filter(
      (item) =>
        !pickedKeys.has(`${item.hash}-${item.title}`) &&
        inferSource(item) === src
    );
    if (candidatesForSource.length === 0) continue;
    const unseenRepoCandidate = candidatesForSource.find(
      (item) => (repoCounts.get(item.repo.toLowerCase()) ?? 0) === 0
    );
    pickItem(unseenRepoCandidate ?? candidatesForSource[0]);
  }

  // Pass 2: Fill remaining slots chronologically while respecting per-repo cap
  for (const item of uniqueAuto) {
    if (picked.length >= remainingSlots) break;
    const key = `${item.hash}-${item.title}`;
    if (pickedKeys.has(key)) continue;
    const repoKey = item.repo.toLowerCase();
    if ((repoCounts.get(repoKey) ?? 0) >= maxPerRepo) continue;
    pickItem(item);
  }

  // Pass 3: Relax repo cap if slots still remain
  for (const item of uniqueAuto) {
    if (picked.length >= remainingSlots) break;
    const key = `${item.hash}-${item.title}`;
    if (pickedKeys.has(key)) continue;
    pickItem(item);
  }

  // Sort picked auto items newest-first so the rendered timeline reads chronologically
  picked.sort((a, b) =>
    (b.sortKey ?? b.date).localeCompare(a.sortKey ?? a.date)
  );
  for (const item of picked) {
    combined.push(
      applyVerificationTag(item, allowedStatuses, config.statusLabels)
    );
  }

  return combined.slice(0, limit);
}

function buildWorkMixSegments(raw: RawGitHubData): {
  total: number;
  segments: AnalyzedProfile["workMixSegments"];
  fixAndSecurity: number;
  refactorAndHarden: number;
} {
  // Code Reviews are strictly PR reviews (avoiding double-count with PR work classified into Fix/Refactor)
  const codeReviews = raw.collaborator.prReviews;
  const releases = raw.solo.shippedReleases;

  let fixAndSecurity = raw.workBreakdown?.fixAndSecurity ?? 0;
  let refactorAndHarden = raw.workBreakdown?.refactorAndHarden ?? 0;

  if (!raw.workBreakdown && raw.solo.hardeningCommits > 0) {
    const fixLogs = raw.soloLogs.filter(
      (l) => l.badge === "FIX" || l.badge === "SECURITY"
    ).length;
    const refLogs = raw.soloLogs.filter(
      (l) => l.badge === "REFACTOR" || l.badge === "HARDEN"
    ).length;
    const logTotal = fixLogs + refLogs;
    const fixShare = logTotal > 0 ? fixLogs / logTotal : 0.55;
    fixAndSecurity = Math.round(raw.solo.hardeningCommits * fixShare);
    refactorAndHarden = Math.max(0, raw.solo.hardeningCommits - fixAndSecurity);
  }

  const rawBuckets: Array<{
    label: string;
    count: number;
    accent: KpiAccentKey;
  }> = [
    { label: "Code Reviews", count: codeReviews, accent: "emerald" },
    { label: "Fix & Security", count: fixAndSecurity, accent: "crimson" },
    { label: "Refactor & Harden", count: refactorAndHarden, accent: "amber" },
    { label: "Releases", count: releases, accent: "indigo" },
  ];

  const active = rawBuckets.filter((b) => b.count > 0);
  const total = active.reduce((sum, b) => sum + b.count, 0);

  if (total === 0) {
    return { total: 0, segments: [], fixAndSecurity, refactorAndHarden };
  }

  const exactPcts = active.map((b) => (b.count / total) * 100);
  const floored = exactPcts.map((p) => Math.floor(p));
  const remainder = 100 - floored.reduce((s, v) => s + v, 0);
  const order = exactPcts
    .map((p, idx) => ({ idx, frac: p - floored[idx] }))
    .sort((a, b) => b.frac - a.frac);
  for (let i = 0; i < remainder && i < order.length; i++) {
    floored[order[i].idx] += 1;
  }

  const segments = active
    .map((b, idx) => ({
      label: b.label,
      count: b.count,
      percent: floored[idx],
      accent: b.accent,
    }))
    .sort((a, b) => b.count - a.count);

  return { total, segments, fixAndSecurity, refactorAndHarden };
}

const GENERIC_GUARDRAIL_CHIPS = new Set([
  "CI Workflows",
  "Tests",
  "AI Guardrails",
]);

function resolveDetectedGuardrailRules(raw: RawGitHubData): string[] {
  const explicit = raw.solo.detectedGuardrailRules;
  if (explicit && explicit.length > 0) {
    const unique = Array.from(new Set(explicit));
    const specific = unique.filter(
      (rule) => !GENERIC_GUARDRAIL_CHIPS.has(rule)
    );
    // When specific AI guardrail files exist, avoid duplicating generic CI/Tests
    // chips that are already shown in the breakdown summary directly above.
    return specific.length > 0 ? specific : unique;
  }
  const fallback: string[] = [];
  if (raw.solo.reposWithCi > 0) fallback.push("CI Workflows");
  if (raw.solo.reposWithTests > 0) fallback.push("Tests");
  if (raw.solo.reposWithAiGuardrails > 0) fallback.push("AI Guardrails");
  return fallback;
}

function resolveLatestPublicRelease(raw: RawGitHubData): {
  tag?: string;
  repo?: string;
} {
  const publicReleaseLog = raw.soloLogs.find(
    (log) => log.badge === "RELEASE" || log.source === "release"
  );
  const explicitTag = raw.solo.latestPublicReleaseTag?.trim();
  if (explicitTag) {
    const explicitRepo = raw.solo.latestPublicReleaseRepo?.trim();
    return {
      tag: explicitTag,
      repo: explicitRepo || publicReleaseLog?.repo?.trim() || undefined,
    };
  }
  if (!publicReleaseLog) return {};
  const tagCandidate = publicReleaseLog.title.split(/\s+[—–-]\s+/)[0]?.trim();
  if (!tagCandidate || tagCandidate.length > 24) return {};
  return {
    tag: tagCandidate,
    repo: publicReleaseLog.repo?.trim() || undefined,
  };
}

export function analyzeProfile(
  raw: RawGitHubData,
  config: ProfileConfig
): AnalyzedProfile {
  const pinKpis = config.pinKpis
    ? Array.from(new Set(config.pinKpis)).slice(0, 4)
    : [];
  const profileBadge = inferProfileBadge(raw);
  const stampState = inferStampState(raw);
  const kpis = selectDynamicTop4Kpis(raw, pinKpis);
  const checklistItems = buildUnifiedChecklist(raw);
  const workMix = buildWorkMixSegments(raw);
  const auditLogs = buildUnifiedAuditLogs(raw, config);

  const customBadgeColors: Record<string, AccentColorKey> = {};
  for (const rule of config.customBadges) {
    customBadgeColors[rule.name.toUpperCase()] = rule.color;
  }

  const displayName = config.title?.trim() || raw.displayName;
  const bio = config.bio?.trim() || raw.bio;
  const periodLabel = formatPeriodLabel(
    raw.periodStart,
    raw.periodEnd,
    raw.lookbackMonths
  );
  const scopeLabel = raw.includePrivateStats
    ? "PUBLIC + PRIVATE STATS"
    : "PUBLIC";

  const guardrails: GuardrailSummary = {
    coverageRatio: raw.solo.guardrailedReposRatio,
    guardrailedRepos: raw.solo.guardrailedReposCount,
    inspectedRepos: raw.solo.inspectedReposCount,
    reposWithCi: raw.solo.reposWithCi,
    reposWithTests: raw.solo.reposWithTests,
    reposWithAiGuardrails: raw.solo.reposWithAiGuardrails,
    detectedRules: resolveDetectedGuardrailRules(raw),
  };

  const latestRelease = resolveLatestPublicRelease(raw);
  const verification: VerificationSummary = {
    prReviews: raw.collaborator.prReviews,
    substantiveReviewRatio: raw.collaborator.substantiveReviewRatio ?? null,
    mergedPrs: raw.collaborator.mergedPrs,
    externalMergedPrs: raw.collaborator.externalMergedPrs,
    shippedReleases: raw.solo.shippedReleases,
    releaseReposCount: raw.solo.releaseReposCount,
    latestPublicReleaseTag: latestRelease.tag,
    latestPublicReleaseRepo: latestRelease.repo,
    ciChecksPassed: raw.solo.ciChecksPassed,
    ciChecksTotal: raw.solo.ciChecksTotal,
    ciPassRate: raw.collaborator.ciPassRate,
    hardeningRatio: raw.solo.hardeningRatio,
    hardeningCommits: raw.solo.hardeningCommits,
    inspectedCommits: raw.solo.inspectedCommits,
    fixAndSecurityCommits: workMix.fixAndSecurity,
    refactorAndHardenCommits: workMix.refactorAndHarden,
    signedCommits: raw.solo.signedCommits,
    signedCommitsRatio: raw.solo.signedCommitsRatio,
    hasLocalVerifiedSignature: raw.solo.signedCommits > 0,
  };

  return {
    username: raw.username,
    displayName,
    bio,
    statusText: config.statusText,
    layout: config.layout,
    includeAuditLog: config.includeAuditLog,
    clickableAuditLog: config.clickableAuditLog,
    periodDisplay: config.periodDisplay,
    profileBadge,
    stampState,
    fetchedAt: raw.fetchedAt,
    periodStart: raw.periodStart,
    periodEnd: raw.periodEnd,
    periodLabel,
    scopeLabel,
    lookbackMonths: raw.lookbackMonths,
    includePrivateStats: raw.includePrivateStats,
    guardrails,
    verification,
    pinKpis,
    kpis,
    checklistTitle: "ENGINEERING CHECKLIST",
    checklistItems,
    workMixTitle: "ENGINEERING WORK & VERIFICATION MIX",
    workMixSubtitle:
      "Proportional breakdown of audited reviews, hardening commits & shipped releases",
    workMixTotal: workMix.total,
    workMixSegments: workMix.segments,
    auditLogs,
    auditLogLimit: config.auditLogLimit,
    customBadgeColors,
    colors: config.colors,
    isFallbackData: raw.isFallbackData,
  };
}
