import { graphql } from "@octokit/graphql";
import { classifyUnmatchedWithAi } from "../classifier/ai-models.js";
import { classifyEngineeringWork } from "../classifier/index.js";
import type {
  AuditLogItem,
  CustomBadgeRule,
  LookbackMonths,
  RawGitHubData,
  VerificationStatusKey,
} from "../types.js";
import { createFallbackGitHubData } from "./fallback.js";
import type {
  CandidateRepo,
  GraphQLCommitNode,
  GraphQLRateLimit,
  UserIdentityResponse,
} from "./graphql-types.js";
import {
  detectRepoGuardrailRules,
  detectRepoGuardrails,
} from "./guardrails.js";
import { USER_IDENTITY_QUERY } from "./queries.js";
import { GITHUB_USER_AGENT, RATE_LIMIT_FLOOR, withRetry } from "./retry.js";
import {
  discoverActiveReposStage,
  enrichSingleRepository,
  type FetchContext,
  fetchContributionsStage,
  fetchMergedPrsStage,
  type GraphQLClient,
} from "./stages.js";
import {
  buildYearlyWindows,
  formatAuditRepoLabel,
  isLocalVerifiedSignature,
  shortHash,
  subtractMonthsUtc,
  toYearMonth,
} from "./utils.js";

export { createFallbackGitHubData } from "./fallback.js";
export {
  detectRepoGuardrailRules,
  detectRepoGuardrails,
} from "./guardrails.js";
export type { GraphQLClient } from "./stages.js";
export {
  formatAuditRepoLabel,
  isLocalVerifiedSignature,
} from "./utils.js";

export async function resolveViewerLogin(
  token: string
): Promise<string | null> {
  if (!token) return null;
  try {
    const client = graphql.defaults({
      headers: {
        authorization: `token ${token}`,
        "user-agent": GITHUB_USER_AGENT,
      },
    });
    const res = await client<{ viewer?: { login?: string } }>(
      `query { viewer { login } }`
    );
    return res.viewer?.login?.trim() || null;
  } catch {
    return null;
  }
}

export type TagSignatureVerifier = (
  owner: string,
  repo: string,
  tagOid: string
) => Promise<boolean>;

export async function verifyAnnotatedTagSignature(
  owner: string,
  repo: string,
  tagOid: string,
  token: string,
  options?: {
    onRateLimitLow?: (remaining: number) => void;
    retryDelayMs?: number;
  }
): Promise<boolean> {
  if (!token || !owner || !repo || !tagOid) return false;
  const url = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/tags/${encodeURIComponent(tagOid)}`;
  try {
    return await withRetry(
      async () => {
        const response = await fetch(url, {
          headers: {
            authorization: `token ${token}`,
            accept: "application/vnd.github+json",
            "user-agent": GITHUB_USER_AGENT,
            "X-GitHub-Api-Version": "2022-11-28",
          },
          signal: AbortSignal.timeout(8000),
        });
        const remainingRaw = response.headers.get("x-ratelimit-remaining");
        if (remainingRaw !== null) {
          const remaining = Number.parseInt(remainingRaw, 10);
          if (!Number.isNaN(remaining) && remaining < RATE_LIMIT_FLOOR) {
            options?.onRateLimitLow?.(remaining);
          }
        }
        if (
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504
        ) {
          throw new Error(
            `GitHub REST tag verification returned HTTP ${response.status}`
          );
        }
        if (!response.ok) return false;
        const data = (await response.json()) as {
          verification?: { verified?: boolean } | null;
        };
        return Boolean(data?.verification?.verified);
      },
      2,
      options?.retryDelayMs ?? 800
    );
  } catch {
    return false;
  }
}

export interface FetchGitHubOptions {
  username: string;
  token: string;
  hasPat?: boolean;
  includePrivateStats?: boolean;
  lookbackMonths?: LookbackMonths;
  customBadges?: CustomBadgeRule[];
  hardeningKeywords?: string[];
  excludeKeywords?: string[];
  aiClassifier?: boolean;
  aiBaseUrl?: string;
  aiApiKey?: string;
  aiModel?: string;
  now?: Date;
  graphqlClient?: GraphQLClient;
  verifyTagSignature?: TagSignatureVerifier;
}

export async function fetchGitHubAuditData(
  options: FetchGitHubOptions
): Promise<RawGitHubData> {
  const {
    username,
    token,
    hasPat = false,
    includePrivateStats = false,
    lookbackMonths = 12,
    customBadges = [],
    hardeningKeywords = [],
    excludeKeywords = [],
    aiClassifier = false,
    aiBaseUrl = "",
    aiApiKey = "",
    aiModel = "",
  } = options;
  const now = options.now ?? new Date();
  const warnings: string[] = [];
  const effectivePrivateStats = includePrivateStats && hasPat;

  if (!token && !options.graphqlClient) {
    const warn =
      "No GITHUB_TOKEN/GH_PAT provided; using offline fallback dataset.";
    console.warn(`[signoff] ${warn}`);
    return createFallbackGitHubData(
      username,
      warn,
      lookbackMonths,
      effectivePrivateStats
    );
  }

  const client: GraphQLClient =
    options.graphqlClient ??
    (graphql.defaults({
      headers: {
        authorization: `token ${token}`,
        "user-agent": GITHUB_USER_AGENT,
      },
    }) as GraphQLClient);

  let rateLimitTruncated = false;
  const checkRateLimit = (rl?: GraphQLRateLimit): boolean => {
    if (!rl) return false;
    if (rl.remaining < RATE_LIMIT_FLOOR) {
      if (!rateLimitTruncated) {
        rateLimitTruncated = true;
        const msg = `GitHub GraphQL rate limit nearly reached (${rl.remaining} points left, resets at ${rl.resetAt}). Stopping further pagination gracefully; pass GH_PAT for 5x higher free hourly quota (5,000 pts/hr).`;
        warnings.push(msg);
        console.warn(`[signoff] ${msg}`);
        if (process.env.GITHUB_ACTIONS === "true") {
          console.log(`::warning title=Signoff Rate Limit::${msg}`);
        }
      }
      return true;
    }
    return false;
  };

  // ── Stage 0: User Identity & CreatedAt ──
  let identityData: UserIdentityResponse;
  try {
    identityData = await withRetry(() =>
      client<UserIdentityResponse>(USER_IDENTITY_QUERY, { login: username })
    );
    checkRateLimit(identityData.rateLimit);
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    const warn = `Stage 1 Identity GraphQL query failed: ${msg}`;
    console.warn(`[signoff] ${warn}`);
    return createFallbackGitHubData(
      username,
      warn,
      lookbackMonths,
      effectivePrivateStats
    );
  }

  if (!identityData.user) {
    const warn = `GitHub user "${username}" was not found.`;
    console.warn(`[signoff] ${warn}`);
    return createFallbackGitHubData(
      username,
      warn,
      lookbackMonths,
      effectivePrivateStats
    );
  }

  const user = identityData.user;
  const isSelfViewer = Boolean(
    identityData.viewer?.login &&
      identityData.viewer.login.toLowerCase() === user.login.toLowerCase()
  );
  const fromDate =
    lookbackMonths === "all"
      ? new Date(user.createdAt)
      : subtractMonthsUtc(now, lookbackMonths);
  const fromIso = fromDate.toISOString();
  const toIso = now.toISOString();
  const yearlyWindows = buildYearlyWindows(fromDate, now);

  const candidateReposMap = new Map<string, CandidateRepo>();
  const registerCandidateRepo: FetchContext["registerCandidateRepo"] = (
    repo
  ) => {
    if (!repo || repo.isFork) return;
    if (repo.isPrivate && !effectivePrivateStats) return;
    const owner = repo.owner?.login || repo.nameWithOwner.split("/")[0];
    if (!owner) return;
    const key = repo.nameWithOwner.toLowerCase();
    if (!candidateReposMap.has(key)) {
      candidateReposMap.set(key, {
        owner,
        name: repo.name,
        nameWithOwner: repo.nameWithOwner,
        isPrivate: Boolean(repo.isPrivate),
      });
    }
  };

  const ctx: FetchContext = {
    client,
    username,
    userId: user.id,
    isSelfViewer,
    effectivePrivateStats,
    fromIso,
    toIso,
    customBadges,
    hardeningKeywords,
    excludeKeywords,
    warnings,
    isRateLimitTruncated: () => rateLimitTruncated,
    checkRateLimit,
    registerCandidateRepo,
  };

  // ── Stage 1A: Contributions Collection across 1-year windows ──
  const contribStage = await fetchContributionsStage(ctx, yearlyWindows);
  if (contribStage.failedOnFirstWindow) {
    return createFallbackGitHubData(
      username,
      contribStage.failedOnFirstWindow,
      lookbackMonths,
      effectivePrivateStats
    );
  }

  // ── Stage 1B: Paginated Merged PRs within [fromIso, toIso] ──
  const { mergedPrNodes, mergedPrReposSet } = await fetchMergedPrsStage(
    ctx,
    contribStage.seenKeys,
    contribStage.collabLogCandidates
  );

  const mergedPrs = mergedPrNodes.length;
  const externalMergedPrs = mergedPrNodes.filter(
    (pr) =>
      pr.repository?.owner?.login &&
      pr.repository.owner.login.toLowerCase() !== username.toLowerCase()
  ).length;

  if (
    process.env.GITHUB_ACTIONS === "true" &&
    !hasPat &&
    contribStage.prReviews + mergedPrs === 0
  ) {
    warnings.push(
      "Default GITHUB_TOKEN covers public activity only. Optionally pass GH_PAT if private org contribution counts should be included."
    );
  }

  contribStage.collabLogCandidates.sort((a, b) =>
    b.sortKey.localeCompare(a.sortKey)
  );
  const collaboratorLogs: AuditLogItem[] = contribStage.collabLogCandidates
    .slice(0, 20)
    .map((item, idx) => ({
      ...item,
      branchIndex: idx % 4,
    }));

  // ── Stage 2A: Discover additional non-fork repos pushed within [fromIso, toIso] ──
  let soloEnrichmentOk = await discoverActiveReposStage(ctx);

  // ── Stage 2B: Enrich each candidate repo (batched concurrency + cursor pagination) ──
  let ciChecksPassed = 0;
  let ciChecksTotal = 0;
  let shippedReleases = 0;
  const releaseReposSet = new Set<string>();
  let signedCommits = 0;
  let hardeningCommits = 0;
  let fixAndSecurityCount = 0;
  let refactorAndHardenCount = 0;
  let inspectedCommits = 0;
  let inspectedReposCount = 0;
  let guardrailedReposCount = 0;
  let reposWithCi = 0;
  let reposWithTests = 0;
  let reposWithAiGuardrails = 0;
  const guardrailRuleCounts = new Map<string, number>();
  let latestPublicReleaseTag: string | undefined;
  let latestPublicReleaseRepo: string | undefined;
  let latestPublicReleasePublishedAt = "";
  let aiClassifiedCount = 0;

  const inspectedRepoNames = new Set<string>();
  type SoloLogCandidate = AuditLogItem & {
    sortKey: string;
    pendingAnnotatedTag?: { owner: string; repoName: string; tagOid: string };
  };
  const soloLogCandidates: SoloLogCandidate[] = [];
  const unmatchedCommits: Array<{
    id: string;
    repoLabel: string;
    repoNameWithOwner: string;
    commit: GraphQLCommitNode;
  }> = [];

  const candidateRepos = Array.from(candidateReposMap.values());
  const BATCH_SIZE = 4;

  for (let i = 0; i < candidateRepos.length; i += BATCH_SIZE) {
    if (rateLimitTruncated) break;
    const batch = candidateRepos.slice(i, i + BATCH_SIZE);

    const results = await Promise.allSettled(
      batch.map((cand) => enrichSingleRepository(ctx, cand))
    );

    for (let rIdx = 0; rIdx < results.length; rIdx++) {
      const res = results[rIdx];
      if (res.status === "rejected") {
        const repoLabel = batch[rIdx]?.nameWithOwner ?? "unknown";
        const msg =
          res.reason instanceof Error ? res.reason.message : String(res.reason);
        const warn = `Repository enrichment skipped for ${repoLabel}: ${msg}`;
        warnings.push(warn);
        console.warn(`[signoff] ${warn}`);
        continue;
      }
      if (!res.value) continue;
      soloEnrichmentOk = true;
      const {
        repo,
        commits,
        defaultBranchCommitOids,
        devBranchCommitOids,
        effectiveRootEntries,
        effectiveGithubEntries,
        effectiveSrcEntries,
        releases,
      } = res.value;
      const repoKey = repo.nameWithOwner.toLowerCase();
      const isOwnedRepo =
        (repo.owner?.login ?? "").toLowerCase() === username.toLowerCase();

      const qualifyingReleases = releases.filter((rel) => {
        if (rel.isDraft) return false;
        const published = rel.publishedAt ?? rel.createdAt ?? "";
        if (!published || published < fromIso || published > toIso)
          return false;
        const isAuthoredByUser =
          (rel.author?.login ?? "").toLowerCase() === username.toLowerCase();
        return isAuthoredByUser || isOwnedRepo;
      });

      const hasUserActivityInRepo =
        commits.length > 0 ||
        qualifyingReleases.length > 0 ||
        mergedPrReposSet.has(repoKey);

      if (!hasUserActivityInRepo) continue;

      inspectedReposCount += 1;
      inspectedRepoNames.add(repoKey);

      const rootNames = new Set(effectiveRootEntries.map((e) => e.name));
      const rootTypes = new Map(
        effectiveRootEntries.map((e) => [e.name, e.type])
      );
      const githubEntries = new Set(effectiveGithubEntries.map((e) => e.name));
      const srcEntries = new Set(effectiveSrcEntries.map((e) => e.name));
      const srcTypes = new Map(
        effectiveSrcEntries.map((e) => [e.name, e.type])
      );

      const { hasCi, hasTests, hasAiGuardrail } = detectRepoGuardrails(
        rootNames,
        githubEntries,
        rootTypes,
        srcEntries,
        srcTypes
      );
      for (const rule of detectRepoGuardrailRules(
        rootNames,
        githubEntries,
        rootTypes,
        srcEntries,
        srcTypes
      )) {
        guardrailRuleCounts.set(rule, (guardrailRuleCounts.get(rule) ?? 0) + 1);
      }

      if (hasCi) reposWithCi += 1;
      if (hasTests) reposWithTests += 1;
      if (hasAiGuardrail) reposWithAiGuardrails += 1;
      if (hasCi || hasTests || hasAiGuardrail) {
        guardrailedReposCount += 1;
      }

      if (qualifyingReleases.length > 0) {
        shippedReleases += qualifyingReleases.length;
        releaseReposSet.add(repoKey);
      }

      for (const rel of qualifyingReleases) {
        const published = rel.publishedAt ?? rel.createdAt ?? "";

        // NEVER expose private repository release tags/names/titles in any SVG
        if (repo.isPrivate) continue;

        if (rel.tagName && published > latestPublicReleasePublishedAt) {
          latestPublicReleasePublishedAt = published;
          latestPublicReleaseTag = rel.tagName;
          latestPublicReleaseRepo = formatAuditRepoLabel(
            repo.name,
            repo.nameWithOwner,
            repo.owner?.login,
            username
          );
        }

        const relTitle =
          rel.name && rel.name !== rel.tagName
            ? `${rel.tagName} — ${rel.name}`
            : rel.tagName;

        const tagTarget = rel.tag?.target;
        const isLightweightSignedTag =
          tagTarget?.__typename === "Commit" &&
          isLocalVerifiedSignature(tagTarget.signature);
        const repoOwner =
          repo.owner?.login || repo.nameWithOwner.split("/")[0] || "";
        const pendingAnnotatedTag =
          tagTarget?.__typename === "Tag" && tagTarget.oid && repoOwner
            ? {
                owner: repoOwner,
                repoName: repo.name,
                tagOid: tagTarget.oid,
              }
            : undefined;
        const releaseStatus: VerificationStatusKey = isLightweightSignedTag
          ? "SIGNED"
          : "RELEASED";

        soloLogCandidates.push({
          hash: shortHash(
            rel.tagCommit?.abbreviatedOid,
            `${repo.name}-${rel.tagName}`
          ),
          badge: "RELEASE",
          title: relTitle,
          date: toYearMonth(published),
          repo: formatAuditRepoLabel(
            repo.name,
            repo.nameWithOwner,
            repo.owner?.login,
            username
          ),
          url: `https://github.com/${repo.nameWithOwner}/releases/tag/${encodeURIComponent(rel.tagName)}`,
          branchIndex: 0,
          source: "release",
          verificationStatus: releaseStatus,
          verificationTag: releaseStatus,
          sortKey: published,
          pendingAnnotatedTag,
        });
      }

      // Scope CI pass/fail metrics to integration branches (default branch ∪ dev/develop)
      let repoIntegrationCiPassed = 0;
      let repoIntegrationCiTotal = 0;
      let repoAllCiPassed = 0;
      let repoAllCiTotal = 0;

      for (const commit of commits) {
        inspectedCommits += 1;
        if (isLocalVerifiedSignature(commit.signature)) {
          signedCommits += 1;
        }

        const commitKey =
          commit.oid ?? `${commit.abbreviatedOid}:${commit.committedDate}`;
        const isIntegrationBranchCommit =
          defaultBranchCommitOids.has(commitKey) ||
          devBranchCommitOids.has(commitKey);
        const ciState = commit.statusCheckRollup?.state;
        if (ciState) {
          repoAllCiTotal += 1;
          if (isIntegrationBranchCommit) repoIntegrationCiTotal += 1;
          if (ciState === "SUCCESS") {
            repoAllCiPassed += 1;
            if (isIntegrationBranchCommit) repoIntegrationCiPassed += 1;
          }
        }

        const classified = classifyEngineeringWork({
          title: commit.messageHeadline,
          fallbackBadge: "HARDEN",
          customBadges,
          customHardeningKeywords: hardeningKeywords,
          customExcludeKeywords: excludeKeywords,
        });

        if (classified.isHardening) {
          hardeningCommits += 1;
          if (classified.badge === "FIX" || classified.badge === "SECURITY") {
            fixAndSecurityCount += 1;
          } else {
            refactorAndHardenCount += 1;
          }

          // NEVER expose private repository commit titles in audit-log.svg
          if (!repo.isPrivate) {
            const commitStatus: VerificationStatusKey | undefined =
              ciState === "SUCCESS"
                ? "CI PASSED"
                : isLocalVerifiedSignature(commit.signature)
                  ? "SIGNED"
                  : undefined;
            soloLogCandidates.push({
              hash: shortHash(commit.abbreviatedOid, commit.messageHeadline),
              badge: classified.badge,
              title: commit.messageHeadline,
              date: toYearMonth(commit.committedDate),
              repo: formatAuditRepoLabel(
                repo.name,
                repo.nameWithOwner,
                repo.owner?.login,
                username
              ),
              url: `https://github.com/${repo.nameWithOwner}/commit/${commit.oid ?? commit.abbreviatedOid}`,
              branchIndex: classified.badge === "FIX" ? 1 : 2,
              source: "commit",
              verificationStatus: commitStatus,
              verificationTag: commitStatus,
              sortKey: commit.committedDate,
            });
          }
        } else if (
          aiClassifier &&
          classified.matchedBy === "none" &&
          !repo.isPrivate
        ) {
          unmatchedCommits.push({
            id: `${repo.nameWithOwner}:${commit.oid ?? commit.abbreviatedOid}`,
            repoLabel: formatAuditRepoLabel(
              repo.name,
              repo.nameWithOwner,
              repo.owner?.login,
              username
            ),
            repoNameWithOwner: repo.nameWithOwner,
            commit,
          });
        }
      }

      if (repoIntegrationCiTotal > 0) {
        ciChecksPassed += repoIntegrationCiPassed;
        ciChecksTotal += repoIntegrationCiTotal;
      } else {
        ciChecksPassed += repoAllCiPassed;
        ciChecksTotal += repoAllCiTotal;
      }
    }
  }

  // Optional Opt-in OpenAI-compatible AI pass for ambiguous public commits
  if (aiClassifier && unmatchedCommits.length > 0) {
    unmatchedCommits.sort((a, b) =>
      b.commit.committedDate.localeCompare(a.commit.committedDate)
    );
    const aiMap = await classifyUnmatchedWithAi({
      candidates: unmatchedCommits.map((u) => ({
        id: u.id,
        headline: u.commit.messageHeadline,
      })),
      baseUrl: aiBaseUrl,
      apiKey: aiApiKey,
      model: aiModel,
    });

    for (const item of unmatchedCommits) {
      const aiRes = aiMap.get(item.id);
      if (!aiRes?.isHardening) continue;
      aiClassifiedCount += 1;
      hardeningCommits += 1;
      if (aiRes.badge === "FIX" || aiRes.badge === "SECURITY") {
        fixAndSecurityCount += 1;
      } else {
        refactorAndHardenCount += 1;
      }

      const aiStatus: VerificationStatusKey | undefined =
        item.commit.statusCheckRollup?.state === "SUCCESS"
          ? "CI PASSED"
          : isLocalVerifiedSignature(item.commit.signature)
            ? "SIGNED"
            : undefined;
      soloLogCandidates.push({
        hash: shortHash(
          item.commit.abbreviatedOid,
          item.commit.messageHeadline
        ),
        badge: aiRes.badge,
        title: item.commit.messageHeadline,
        date: toYearMonth(item.commit.committedDate),
        repo: item.repoLabel,
        url: `https://github.com/${item.repoNameWithOwner}/commit/${item.commit.oid ?? item.commit.abbreviatedOid}`,
        branchIndex: aiRes.badge === "FIX" ? 1 : 2,
        source: "commit",
        verificationStatus: aiStatus,
        verificationTag: aiStatus,
        sortKey: item.commit.committedDate,
      });
    }
  }

  // Classify merged PRs from repos NOT already inspected in Stage 2
  for (const pr of mergedPrNodes) {
    const repoFull = pr.repository?.nameWithOwner?.toLowerCase();
    if (repoFull && inspectedRepoNames.has(repoFull)) continue;
    if (pr.repository?.isPrivate && !effectivePrivateStats) continue;

    const prLabels = (pr.labels?.nodes ?? []).map((l) => l.name);
    const classified = classifyEngineeringWork({
      title: pr.title,
      labels: prLabels,
      fallbackBadge: "FIX",
      customBadges,
      customHardeningKeywords: hardeningKeywords,
      customExcludeKeywords: excludeKeywords,
    });
    if (!classified.isHardening) continue;
    if (classified.badge === "FIX" || classified.badge === "SECURITY") {
      fixAndSecurityCount += 1;
    } else {
      refactorAndHardenCount += 1;
    }
  }

  const hardeningRatio =
    inspectedCommits > 0
      ? Math.round((hardeningCommits / inspectedCommits) * 100)
      : 0;
  const signedCommitsRatio =
    inspectedCommits > 0
      ? Math.round((signedCommits / inspectedCommits) * 100)
      : 0;
  const guardrailedReposRatio =
    inspectedReposCount > 0
      ? Math.round((guardrailedReposCount / inspectedReposCount) * 100)
      : 0;
  const ciPassRate =
    ciChecksTotal > 0
      ? Math.round((ciChecksPassed / ciChecksTotal) * 1000) / 10
      : null;

  soloLogCandidates.sort((a, b) => b.sortKey.localeCompare(a.sortKey));
  const topSoloCandidates = soloLogCandidates.slice(0, 20);

  let restRateLimitLow = false;
  const verifyTag: TagSignatureVerifier =
    options.verifyTagSignature ??
    (options.graphqlClient
      ? async () => false
      : (owner, repoName, tagOid) =>
          verifyAnnotatedTagSignature(owner, repoName, tagOid, token, {
            onRateLimitLow: (remaining) => {
              if (!restRateLimitLow) {
                restRateLimitLow = true;
                const msg = `GitHub REST rate limit nearly reached (${remaining} requests left). Skipping remaining release tag signature checks.`;
                warnings.push(msg);
                console.warn(`[signoff] ${msg}`);
              }
            },
          }));

  const pendingTagChecks = new Map<
    string,
    { owner: string; repoName: string; tagOid: string }
  >();
  for (const item of topSoloCandidates) {
    if (item.pendingAnnotatedTag) {
      const { owner, repoName, tagOid } = item.pendingAnnotatedTag;
      pendingTagChecks.set(
        `${owner}/${repoName}:${tagOid}`,
        item.pendingAnnotatedTag
      );
    }
  }
  const verifiedAnnotatedTags = new Set<string>();
  const pendingTagEntries = Array.from(pendingTagChecks.entries());
  const TAG_VERIFY_BATCH_SIZE = 4;
  for (let i = 0; i < pendingTagEntries.length; i += TAG_VERIFY_BATCH_SIZE) {
    if (restRateLimitLow) break;
    const batch = pendingTagEntries.slice(i, i + TAG_VERIFY_BATCH_SIZE);
    await Promise.all(
      batch.map(async ([key, info]) => {
        const verified = await verifyTag(
          info.owner,
          info.repoName,
          info.tagOid
        );
        if (verified) verifiedAnnotatedTags.add(key);
      })
    );
  }

  const soloLogs: AuditLogItem[] = topSoloCandidates.map(
    ({ pendingAnnotatedTag, ...item }, idx) => {
      if (pendingAnnotatedTag) {
        const key = `${pendingAnnotatedTag.owner}/${pendingAnnotatedTag.repoName}:${pendingAnnotatedTag.tagOid}`;
        if (verifiedAnnotatedTags.has(key)) {
          return {
            ...item,
            verificationStatus: "SIGNED",
            verificationTag: "SIGNED",
            branchIndex: idx % 4,
          };
        }
      }
      return {
        ...item,
        branchIndex: idx % 4,
      };
    }
  );

  return {
    username: user.login,
    displayName: user.name?.trim() || user.login,
    bio:
      user.bio?.trim() ||
      "Verifying production systems through code review and engineering discipline.",
    fetchedAt: toIso,
    periodStart: fromIso.slice(0, 10),
    periodEnd: toIso.slice(0, 10),
    lookbackMonths,
    includePrivateStats: effectivePrivateStats,
    collaborator: {
      prReviews: contribStage.prReviews,
      mergedPrs,
      externalMergedPrs,
      totalCommits: contribStage.totalCommits,
      ciPassRate,
      substantiveReviewCount: contribStage.substantiveReviewCount,
      sampledReviewCount: contribStage.sampledReviewCount,
      substantiveReviewRatio:
        contribStage.sampledReviewCount > 0
          ? Math.round(
              (contribStage.substantiveReviewCount /
                contribStage.sampledReviewCount) *
                100
            )
          : null,
    },
    solo: {
      ciChecksPassed,
      ciChecksTotal,
      shippedReleases,
      releaseReposCount: releaseReposSet.size,
      signedCommits,
      signedCommitsRatio,
      hardeningRatio,
      hardeningCommits,
      inspectedCommits,
      guardrailedReposRatio,
      guardrailedReposCount,
      inspectedReposCount,
      reposWithCi,
      reposWithTests,
      reposWithAiGuardrails,
      detectedGuardrailRules: Array.from(guardrailRuleCounts.entries())
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .map(([rule]) => rule),
      latestPublicReleaseTag,
      latestPublicReleaseRepo,
    },
    workBreakdown: {
      fixAndSecurity: fixAndSecurityCount,
      refactorAndHarden: refactorAndHardenCount,
    },
    collaboratorLogs,
    soloLogs,
    isFallbackData: false,
    diagnostics: {
      hasPat,
      coreOk: true,
      soloEnrichmentExecuted: true,
      soloEnrichmentOk,
      aiClassifiedCount,
      rateLimitTruncated,
      warnings,
    },
  };
}
