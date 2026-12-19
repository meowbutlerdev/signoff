import type { LookbackMonths, RawGitHubData } from "../types.js";
import { shortHash, subtractMonthsUtc } from "./utils.js";

export function createFallbackGitHubData(
  username: string,
  warning?: string,
  lookbackMonths: LookbackMonths = 12,
  includePrivateStats = false
): RawGitHubData {
  const now = new Date();
  const from =
    lookbackMonths === "all"
      ? subtractMonthsUtc(now, 12)
      : subtractMonthsUtc(now, lookbackMonths);
  const ym = now.toISOString().slice(0, 7);

  return {
    username,
    displayName: username,
    bio: "Engineering accountability & production verification ledger.",
    fetchedAt: now.toISOString(),
    periodStart: from.toISOString().slice(0, 10),
    periodEnd: now.toISOString().slice(0, 10),
    lookbackMonths,
    includePrivateStats,
    collaborator: {
      prReviews: 0,
      mergedPrs: 0,
      externalMergedPrs: 0,
      totalCommits: 0,
      ciPassRate: null,
    },
    solo: {
      ciChecksPassed: 0,
      ciChecksTotal: 0,
      shippedReleases: 0,
      releaseReposCount: 0,
      signedCommits: 0,
      signedCommitsRatio: 0,
      hardeningRatio: 0,
      hardeningCommits: 0,
      inspectedCommits: 0,
      guardrailedReposRatio: 0,
      guardrailedReposCount: 0,
      inspectedReposCount: 0,
      reposWithCi: 0,
      reposWithTests: 0,
      reposWithAiGuardrails: 0,
    },
    collaboratorLogs: [],
    soloLogs: [
      {
        hash: shortHash(undefined, `${username}-fallback-1`),
        badge: "HARDEN",
        title: "Awaiting live GitHub API token for real-time audit stream",
        date: ym,
        repo: username,
        branchIndex: 0,
        sortKey: now.toISOString(),
      },
    ],
    isFallbackData: true,
    diagnostics: {
      hasPat: false,
      coreOk: false,
      soloEnrichmentExecuted: false,
      soloEnrichmentOk: false,
      aiClassifiedCount: 0,
      warnings: warning ? [warning] : [],
    },
  };
}
