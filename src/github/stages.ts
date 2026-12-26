import { classifyEngineeringWork } from "../classifier/index.js";
import type {
  AuditLogItem,
  CustomBadgeRule,
  VerificationStatusKey,
} from "../types.js";
import type {
  ActiveReposPageResponse,
  CandidateRepo,
  ContributionsChunkResponse,
  GraphQLBranchRefNode,
  GraphQLCommitNode,
  GraphQLPullRequestNode,
  GraphQLRateLimit,
  GraphQLReleaseNode,
  GraphQLTreeEntry,
  MergedPrsPageResponse,
  RepoBranchCommitsPageResponse,
  RepoBranchesPageResponse,
  RepoBranchGuardrailTreeResponse,
  RepoEnrichmentResponse,
  RepoReleasesPageResponse,
  ViewerOrgReposResponse,
} from "./graphql-types.js";
import {
  buildActiveReposPageQuery,
  buildViewerOrgReposQuery,
  CONTRIBUTIONS_CHUNK_QUERY,
  MERGED_PRS_PAGE_QUERY,
  REPO_BRANCH_COMMITS_PAGE_QUERY,
  REPO_BRANCH_GUARDRAIL_TREE_QUERY,
  REPO_BRANCHES_PAGE_QUERY,
  REPO_ENRICHMENT_QUERY,
  REPO_RELEASES_PAGE_QUERY,
} from "./queries.js";
import { withRetry } from "./retry.js";
import {
  formatAuditRepoLabel,
  mergeTreeEntries,
  shortHash,
  toYearMonth,
} from "./utils.js";

/**
 * Cap non-default branches inspected per repository (with dev/develop always
 * prioritized first) so repos with dozens of automated/feature branches cannot
 * exhaust the hourly GraphQL quota.
 */
const MAX_OTHER_BRANCHES_PER_REPO = 20;

export type GraphQLClient = <T>(
  query: string,
  variables?: Record<string, unknown>
) => Promise<T>;

export interface FetchContext {
  client: GraphQLClient;
  username: string;
  userId: string;
  isSelfViewer: boolean;
  effectivePrivateStats: boolean;
  fromIso: string;
  toIso: string;
  customBadges: CustomBadgeRule[];
  hardeningKeywords: string[];
  excludeKeywords: string[];
  warnings: string[];
  isRateLimitTruncated: () => boolean;
  checkRateLimit: (rl?: GraphQLRateLimit) => boolean;
  registerCandidateRepo: (
    repo:
      | {
          name: string;
          nameWithOwner: string;
          isPrivate?: boolean;
          isFork?: boolean;
          owner?: { login: string } | null;
        }
      | null
      | undefined
  ) => void;
}

export interface ContributionsStageResult {
  failedOnFirstWindow?: string;
  totalCommits: number;
  prReviews: number;
  sampledReviewCount: number;
  substantiveReviewCount: number;
  collabLogCandidates: Array<AuditLogItem & { sortKey: string }>;
  seenKeys: Set<string>;
}

export interface EnrichedRepositoryData {
  repo: NonNullable<RepoEnrichmentResponse["repository"]>;
  commits: GraphQLCommitNode[];
  defaultBranchCommitOids: Set<string>;
  devBranchCommitOids: Set<string>;
  effectiveRootEntries: GraphQLTreeEntry[];
  effectiveGithubEntries: GraphQLTreeEntry[];
  effectiveSrcEntries: GraphQLTreeEntry[];
  releases: GraphQLReleaseNode[];
}

export async function fetchContributionsStage(
  ctx: FetchContext,
  yearlyWindows: Array<{ fromIso: string; toIso: string }>
): Promise<ContributionsStageResult> {
  let totalCommits = 0;
  let prReviews = 0;
  let sampledReviewCount = 0;
  let substantiveReviewCount = 0;
  const collabLogCandidates: Array<AuditLogItem & { sortKey: string }> = [];
  const seenKeys = new Set<string>();

  for (let wIdx = 0; wIdx < yearlyWindows.length; wIdx++) {
    if (ctx.isRateLimitTruncated()) break;
    const win = yearlyWindows[wIdx];
    try {
      const chunkData = await withRetry(() =>
        ctx.client<ContributionsChunkResponse>(CONTRIBUTIONS_CHUNK_QUERY, {
          login: ctx.username,
          from: win.fromIso,
          to: win.toIso,
        })
      );
      ctx.checkRateLimit(chunkData.rateLimit);

      const contrib = chunkData.user?.contributionsCollection;
      if (!contrib) continue;

      totalCommits += contrib.totalCommitContributions;
      prReviews += contrib.totalPullRequestReviewContributions;

      for (const r of contrib.pullRequestReviewContributions.nodes ?? []) {
        const reviewState = r.pullRequestReview?.state;
        if (
          reviewState === "APPROVED" ||
          reviewState === "CHANGES_REQUESTED" ||
          reviewState === "COMMENTED"
        ) {
          sampledReviewCount += 1;
          if (
            reviewState === "CHANGES_REQUESTED" ||
            reviewState === "COMMENTED"
          ) {
            substantiveReviewCount += 1;
          }
        }

        const pr = r.pullRequest;
        if (!pr || pr.repository?.isPrivate) continue;
        const key = `rev-${pr.repository?.nameWithOwner ?? ""}-${pr.number}`;
        if (seenKeys.has(key)) continue;
        seenKeys.add(key);

        const reviewStatus: VerificationStatusKey | undefined =
          r.pullRequestReview?.state === "APPROVED" ? "APPROVED" : undefined;
        collabLogCandidates.push({
          hash: shortHash(
            pr.mergeCommit?.abbreviatedOid ?? pr.headRefOid,
            `${key}-${pr.title}`
          ),
          badge: "REVIEW",
          title: pr.title,
          date: toYearMonth(r.occurredAt),
          repo: formatAuditRepoLabel(
            pr.repository?.name,
            pr.repository?.nameWithOwner,
            undefined,
            ctx.username
          ),
          url: pr.repository?.nameWithOwner
            ? `https://github.com/${pr.repository.nameWithOwner}/pull/${pr.number}`
            : undefined,
          branchIndex: 0,
          source: "review",
          verificationStatus: reviewStatus,
          verificationTag: reviewStatus,
          sortKey: r.occurredAt,
        });
      }

      for (const item of contrib.commitContributionsByRepository ?? []) {
        if (item.contributions.totalCount > 0) {
          ctx.registerCandidateRepo(item.repository);
        }
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      const warn = `Contributions chunk (${win.fromIso.slice(0, 10)}..${win.toIso.slice(0, 10)}) failed: ${msg}`;
      ctx.warnings.push(warn);
      console.warn(`[signoff] ${warn}`);
      if (wIdx === 0) {
        return {
          failedOnFirstWindow: warn,
          totalCommits,
          prReviews,
          sampledReviewCount,
          substantiveReviewCount,
          collabLogCandidates,
          seenKeys,
        };
      }
      break;
    }
  }

  return {
    totalCommits,
    prReviews,
    sampledReviewCount,
    substantiveReviewCount,
    collabLogCandidates,
    seenKeys,
  };
}

export async function fetchMergedPrsStage(
  ctx: FetchContext,
  seenKeys: Set<string>,
  collabLogCandidates: Array<AuditLogItem & { sortKey: string }>
): Promise<{
  mergedPrNodes: GraphQLPullRequestNode[];
  mergedPrReposSet: Set<string>;
}> {
  const mergedPrNodes: GraphQLPullRequestNode[] = [];
  const mergedPrReposSet = new Set<string>();
  let prCursor: string | null = null;

  while (!ctx.isRateLimitTruncated()) {
    try {
      const prPage: MergedPrsPageResponse = await withRetry(() =>
        ctx.client<MergedPrsPageResponse>(MERGED_PRS_PAGE_QUERY, {
          login: ctx.username,
          cursor: prCursor,
        })
      );
      ctx.checkRateLimit(prPage.rateLimit);

      const conn = prPage.user?.pullRequests;
      if (!conn || conn.nodes.length === 0) break;

      let reachedBeforeWindow = false;
      for (const pr of conn.nodes) {
        if (pr.updatedAt && pr.updatedAt < ctx.fromIso) {
          reachedBeforeWindow = true;
          break;
        }
        if (
          !pr.mergedAt ||
          pr.mergedAt < ctx.fromIso ||
          pr.mergedAt > ctx.toIso
        ) {
          continue;
        }
        if (pr.repository?.isPrivate && !ctx.effectivePrivateStats) {
          continue;
        }

        mergedPrNodes.push(pr);
        if (pr.repository?.nameWithOwner) {
          mergedPrReposSet.add(pr.repository.nameWithOwner.toLowerCase());
        }
        ctx.registerCandidateRepo(pr.repository);

        // NEVER leak private PR titles into audit-log.svg
        if (!pr.repository?.isPrivate) {
          const key = `pr-${pr.repository?.nameWithOwner ?? ""}-${pr.number}`;
          if (!seenKeys.has(key)) {
            seenKeys.add(key);
            const prLabels = (pr.labels?.nodes ?? []).map((l) => l.name);
            const classified = classifyEngineeringWork({
              title: pr.title,
              labels: prLabels,
              fallbackBadge: "FIX",
              customBadges: ctx.customBadges,
              customHardeningKeywords: ctx.hardeningKeywords,
              customExcludeKeywords: ctx.excludeKeywords,
            });
            collabLogCandidates.push({
              hash: shortHash(
                pr.mergeCommit?.abbreviatedOid,
                `${key}-${pr.title}`
              ),
              badge: classified.badge,
              title: pr.title,
              date: toYearMonth(pr.mergedAt),
              repo: formatAuditRepoLabel(
                pr.repository?.name,
                pr.repository?.nameWithOwner,
                pr.repository?.owner?.login,
                ctx.username
              ),
              url: pr.repository?.nameWithOwner
                ? `https://github.com/${pr.repository.nameWithOwner}/pull/${pr.number}`
                : undefined,
              branchIndex: classified.badge === "REFACTOR" ? 2 : 1,
              source: "pr",
              verificationStatus: "MERGED",
              verificationTag: "MERGED",
              sortKey: pr.mergedAt,
            });
          }
        }
      }

      if (
        reachedBeforeWindow ||
        !conn.pageInfo.hasNextPage ||
        !conn.pageInfo.endCursor
      ) {
        break;
      }
      prCursor = conn.pageInfo.endCursor;
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      const warn = `Merged PR pagination failed (continuing with collected PRs): ${msg}`;
      ctx.warnings.push(warn);
      console.warn(`[signoff] ${warn}`);
      break;
    }
  }

  return { mergedPrNodes, mergedPrReposSet };
}

export async function discoverActiveReposStage(
  ctx: FetchContext
): Promise<boolean> {
  const activeReposQuery = buildActiveReposPageQuery(
    ctx.effectivePrivateStats,
    ctx.isSelfViewer
  );
  let repoCursor: string | null = null;
  let soloEnrichmentOk = false;

  while (!ctx.isRateLimitTruncated()) {
    try {
      const repoPage: ActiveReposPageResponse = await withRetry(() =>
        ctx.client<ActiveReposPageResponse>(
          activeReposQuery,
          ctx.isSelfViewer
            ? { cursor: repoCursor }
            : { login: ctx.username, cursor: repoCursor }
        )
      );
      ctx.checkRateLimit(repoPage.rateLimit);
      soloEnrichmentOk = true;

      const conn = ctx.isSelfViewer
        ? repoPage.viewer?.repositories
        : repoPage.user?.repositories;
      if (!conn || conn.nodes.length === 0) break;

      let reachedBeforeWindow = false;
      for (const r of conn.nodes) {
        if (r.pushedAt && r.pushedAt < ctx.fromIso) {
          reachedBeforeWindow = true;
          break;
        }
        ctx.registerCandidateRepo(r);
      }

      if (
        reachedBeforeWindow ||
        !conn.pageInfo.hasNextPage ||
        !conn.pageInfo.endCursor
      ) {
        break;
      }
      repoCursor = conn.pageInfo.endCursor;
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      const warn = `Stage 2 active repository discovery failed: ${msg}`;
      ctx.warnings.push(warn);
      console.warn(`[signoff] ${warn}`);
      break;
    }
  }

  if (ctx.isSelfViewer && !ctx.isRateLimitTruncated()) {
    const viewerOrgReposQuery = buildViewerOrgReposQuery(
      ctx.effectivePrivateStats
    );
    let orgCursor: string | null = null;

    while (!ctx.isRateLimitTruncated()) {
      try {
        const orgPage: ViewerOrgReposResponse = await withRetry(() =>
          ctx.client<ViewerOrgReposResponse>(viewerOrgReposQuery, {
            cursor: orgCursor,
          })
        );
        ctx.checkRateLimit(orgPage.rateLimit);
        soloEnrichmentOk = true;

        const orgConn = orgPage.viewer?.organizations;
        if (!orgConn || !orgConn.nodes || orgConn.nodes.length === 0) break;

        for (const org of orgConn.nodes) {
          for (const r of org?.repositories?.nodes ?? []) {
            if (r.pushedAt && r.pushedAt < ctx.fromIso) {
              break;
            }
            ctx.registerCandidateRepo(r);
          }
        }

        if (!orgConn.pageInfo.hasNextPage || !orgConn.pageInfo.endCursor) {
          break;
        }
        orgCursor = orgConn.pageInfo.endCursor;
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        const warn = `Stage 2 organization repository discovery skipped: ${msg}`;
        ctx.warnings.push(warn);
        console.warn(`[signoff] ${warn}`);
        break;
      }
    }
  }

  return soloEnrichmentOk;
}

export async function enrichSingleRepository(
  ctx: FetchContext,
  cand: CandidateRepo
): Promise<EnrichedRepositoryData | null> {
  const firstPage = await withRetry(() =>
    ctx.client<RepoEnrichmentResponse>(REPO_ENRICHMENT_QUERY, {
      owner: cand.owner,
      name: cand.name,
      userId: ctx.userId,
      from: ctx.fromIso,
      to: ctx.toIso,
    })
  );
  ctx.checkRateLimit(firstPage.rateLimit);

  const repo = firstPage.repository;
  if (!repo) return null;

  const commitsByOid = new Map<string, GraphQLCommitNode>();
  const defaultBranchCommitOids = new Set<string>();
  const devBranchCommitOids = new Set<string>();

  const addCommits = (
    nodes: GraphQLCommitNode[] | null | undefined,
    branchKind: "default" | "dev" | "other" = "other"
  ): number => {
    let added = 0;
    for (const c of nodes ?? []) {
      const key = c.oid ?? `${c.abbreviatedOid}:${c.committedDate}`;
      if (branchKind === "default") {
        defaultBranchCommitOids.add(key);
      } else if (branchKind === "dev") {
        devBranchCommitOids.add(key);
      }
      if (!commitsByOid.has(key)) {
        commitsByOid.set(key, c);
        added += 1;
      }
    }
    return added;
  };

  // 1) Default branch (first 50 already fetched in REPO_ENRICHMENT_QUERY)
  const defaultBranchName = repo.defaultBranchRef?.name ?? null;
  const defaultFirstNodes = repo.defaultBranchRef?.target?.history?.nodes;
  const defaultTipDate = defaultFirstNodes?.[0]?.committedDate ?? null;
  addCommits(defaultFirstNodes, "default");
  let defaultPageInfo = repo.defaultBranchRef?.target?.history?.pageInfo;

  while (
    defaultBranchName &&
    !ctx.isRateLimitTruncated() &&
    defaultPageInfo?.hasNextPage &&
    defaultPageInfo.endCursor
  ) {
    const nextCommits = await withRetry(() =>
      ctx.client<RepoBranchCommitsPageResponse>(
        REPO_BRANCH_COMMITS_PAGE_QUERY,
        {
          owner: cand.owner,
          name: cand.name,
          qualifiedName: `refs/heads/${defaultBranchName}`,
          userId: ctx.userId,
          from: ctx.fromIso,
          to: ctx.toIso,
          cursor: defaultPageInfo!.endCursor!,
        }
      )
    );
    ctx.checkRateLimit(nextCommits.rateLimit);
    const hist = nextCommits.repository?.ref?.target?.history;
    if (!hist || !hist.nodes || hist.nodes.length === 0) break;
    addCommits(hist.nodes, "default");
    defaultPageInfo = hist.pageInfo;
  }

  // 2) Discover active non-default branches (dev/develop prioritized, capped per repo)
  const allBranches: GraphQLBranchRefNode[] = [...(repo.branches?.nodes ?? [])];
  let branchPageInfo = repo.branches?.pageInfo;
  while (
    !ctx.isRateLimitTruncated() &&
    branchPageInfo?.hasNextPage &&
    branchPageInfo.endCursor
  ) {
    const nextBranches = await withRetry(() =>
      ctx.client<RepoBranchesPageResponse>(REPO_BRANCHES_PAGE_QUERY, {
        owner: cand.owner,
        name: cand.name,
        cursor: branchPageInfo!.endCursor!,
      })
    );
    ctx.checkRateLimit(nextBranches.rateLimit);
    const conn = nextBranches.repository?.branches;
    if (!conn || !conn.nodes || conn.nodes.length === 0) break;
    allBranches.push(...conn.nodes);
    branchPageInfo = conn.pageInfo;
  }

  const activeOtherBranches = allBranches
    .filter((b) => {
      if (defaultBranchName && b.name === defaultBranchName) return false;
      const tipDate = b.target?.committedDate;
      return Boolean(tipDate && tipDate >= ctx.fromIso);
    })
    .sort((a, b) => {
      const aPrimary = a.name === "dev" || a.name === "develop" ? 1 : 0;
      const bPrimary = b.name === "dev" || b.name === "develop" ? 1 : 0;
      if (aPrimary !== bPrimary) return bPrimary - aPrimary;
      return (b.target?.committedDate ?? "").localeCompare(
        a.target?.committedDate ?? ""
      );
    })
    .slice(0, MAX_OTHER_BRANCHES_PER_REPO);

  const primaryDevBranchObj =
    activeOtherBranches.find((b) => b.name === "dev" || b.name === "develop") ??
    null;
  const primaryDevBranch = primaryDevBranchObj?.name ?? null;
  const devTipDate = primaryDevBranchObj?.target?.committedDate ?? null;

  for (const branch of activeOtherBranches) {
    if (ctx.isRateLimitTruncated()) break;
    const isDevBranch = branch.name === "dev" || branch.name === "develop";
    let branchCursor: string | null = null;
    while (!ctx.isRateLimitTruncated()) {
      const pageRes: RepoBranchCommitsPageResponse = await withRetry(() =>
        ctx.client<RepoBranchCommitsPageResponse>(
          REPO_BRANCH_COMMITS_PAGE_QUERY,
          {
            owner: cand.owner,
            name: cand.name,
            qualifiedName: `refs/heads/${branch.name}`,
            userId: ctx.userId,
            from: ctx.fromIso,
            to: ctx.toIso,
            cursor: branchCursor,
          }
        )
      );
      ctx.checkRateLimit(pageRes.rateLimit);
      const hist = pageRes.repository?.ref?.target?.history;
      if (!hist || !hist.nodes || hist.nodes.length === 0) break;
      const added = addCommits(hist.nodes, isDevBranch ? "dev" : "other");
      if (
        added === 0 ||
        !hist.pageInfo.hasNextPage ||
        !hist.pageInfo.endCursor
      ) {
        break;
      }
      branchCursor = hist.pageInfo.endCursor;
    }
  }

  // Union-merge HEAD and dev/develop trees when dev/develop is more active and newer
  let effectiveRootEntries = repo.rootTree?.entries ?? [];
  let effectiveGithubEntries = repo.githubDir?.entries ?? [];
  let effectiveSrcEntries = repo.srcDir?.entries ?? [];
  const shouldInspectDevTree = Boolean(
    primaryDevBranch &&
      devBranchCommitOids.size > defaultBranchCommitOids.size &&
      (!defaultTipDate || (devTipDate && devTipDate > defaultTipDate)) &&
      !ctx.isRateLimitTruncated()
  );
  if (shouldInspectDevTree && primaryDevBranch) {
    try {
      const devTreeRes = await withRetry(() =>
        ctx.client<RepoBranchGuardrailTreeResponse>(
          REPO_BRANCH_GUARDRAIL_TREE_QUERY,
          {
            owner: cand.owner,
            name: cand.name,
            rootExpr: `${primaryDevBranch}:`,
            githubExpr: `${primaryDevBranch}:.github`,
            srcExpr: `${primaryDevBranch}:src`,
          }
        )
      );
      ctx.checkRateLimit(devTreeRes.rateLimit);
      if (devTreeRes.repository?.rootTree?.entries) {
        effectiveRootEntries = mergeTreeEntries(
          effectiveRootEntries,
          devTreeRes.repository.rootTree.entries
        );
      }
      if (devTreeRes.repository?.githubDir?.entries) {
        effectiveGithubEntries = mergeTreeEntries(
          effectiveGithubEntries,
          devTreeRes.repository.githubDir.entries
        );
      }
      if (devTreeRes.repository?.srcDir?.entries) {
        effectiveSrcEntries = mergeTreeEntries(
          effectiveSrcEntries,
          devTreeRes.repository.srcDir.entries
        );
      }
    } catch {
      // Keep default HEAD tree on partial failure
    }
  }

  // Collect all releases within [fromIso, toIso] via cursor pagination
  const allReleases: GraphQLReleaseNode[] = [...(repo.releases?.nodes ?? [])];
  let releasePageInfo = repo.releases?.pageInfo;

  const hasOlderRelease = (nodes: GraphQLReleaseNode[]): boolean =>
    nodes.some((rel) => {
      const ts = rel.publishedAt ?? rel.createdAt;
      return Boolean(ts && ts < ctx.fromIso);
    });

  while (
    !ctx.isRateLimitTruncated() &&
    releasePageInfo?.hasNextPage &&
    releasePageInfo.endCursor &&
    !hasOlderRelease(allReleases)
  ) {
    const nextRels = await withRetry(() =>
      ctx.client<RepoReleasesPageResponse>(REPO_RELEASES_PAGE_QUERY, {
        owner: cand.owner,
        name: cand.name,
        cursor: releasePageInfo!.endCursor!,
      })
    );
    ctx.checkRateLimit(nextRels.rateLimit);
    const relConn = nextRels.repository?.releases;
    if (!relConn || !relConn.nodes || relConn.nodes.length === 0) break;
    allReleases.push(...relConn.nodes);
    releasePageInfo = relConn.pageInfo;
  }

  return {
    repo,
    commits: Array.from(commitsByOid.values()),
    defaultBranchCommitOids,
    devBranchCommitOids,
    effectiveRootEntries,
    effectiveGithubEntries,
    effectiveSrcEntries,
    releases: allReleases,
  };
}
