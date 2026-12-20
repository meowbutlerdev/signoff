export interface GraphQLRateLimit {
  remaining: number;
  cost: number;
  resetAt: string;
}

export interface GraphQLPageInfo {
  hasNextPage: boolean;
  endCursor?: string | null;
}

export interface GraphQLReviewNode {
  occurredAt: string;
  pullRequestReview?: { state?: string } | null;
  pullRequest?: {
    number: number;
    title: string;
    mergeCommit?: { abbreviatedOid?: string } | null;
    headRefOid?: string | null;
    repository?: {
      name: string;
      nameWithOwner: string;
      isPrivate: boolean;
    } | null;
  } | null;
}

export interface GraphQLCommitRepoContrib {
  repository?: {
    name: string;
    nameWithOwner: string;
    isPrivate: boolean;
    isFork: boolean;
    owner?: { login: string } | null;
  } | null;
  contributions: { totalCount: number };
}

export interface GraphQLPullRequestNode {
  number: number;
  title: string;
  mergedAt?: string | null;
  updatedAt?: string | null;
  labels?: { nodes?: Array<{ name: string }> | null } | null;
  mergeCommit?: { abbreviatedOid?: string } | null;
  repository?: {
    name: string;
    nameWithOwner: string;
    isPrivate: boolean;
    isFork?: boolean;
    owner?: { login: string } | null;
  } | null;
}

export interface GraphQLReleaseTagTarget {
  __typename?: "Tag" | "Commit" | string;
  oid?: string;
  signature?: { isValid?: boolean; wasSignedByGitHub?: boolean } | null;
}

export interface GraphQLReleaseNode {
  tagName: string;
  name?: string | null;
  isDraft?: boolean;
  publishedAt?: string | null;
  createdAt?: string | null;
  author?: { login?: string } | null;
  tagCommit?: {
    abbreviatedOid?: string | null;
  } | null;
  tag?: {
    target?: GraphQLReleaseTagTarget | null;
  } | null;
}

export interface GraphQLCommitNode {
  oid?: string;
  abbreviatedOid: string;
  messageHeadline: string;
  committedDate: string;
  signature?: { isValid?: boolean; wasSignedByGitHub?: boolean } | null;
  statusCheckRollup?: { state?: string } | null;
}

export interface GraphQLBranchRefNode {
  name: string;
  target?: {
    committedDate?: string | null;
  } | null;
}

export interface GraphQLTreeEntry {
  name: string;
  type: string;
}

export interface UserIdentityResponse {
  rateLimit?: GraphQLRateLimit;
  viewer?: {
    login?: string | null;
  } | null;
  user: {
    id: string;
    login: string;
    name?: string | null;
    bio?: string | null;
    createdAt: string;
  } | null;
}

export interface ContributionsChunkResponse {
  rateLimit?: GraphQLRateLimit;
  user: {
    contributionsCollection: {
      totalCommitContributions: number;
      totalPullRequestReviewContributions: number;
      pullRequestReviewContributions: {
        nodes: GraphQLReviewNode[];
      };
      commitContributionsByRepository: GraphQLCommitRepoContrib[];
    };
  } | null;
}

export interface MergedPrsPageResponse {
  rateLimit?: GraphQLRateLimit;
  user: {
    pullRequests: {
      pageInfo: GraphQLPageInfo;
      nodes: GraphQLPullRequestNode[];
    };
  } | null;
}

export interface ActiveReposConnection {
  pageInfo: GraphQLPageInfo;
  nodes: Array<{
    name: string;
    nameWithOwner: string;
    isPrivate: boolean;
    pushedAt?: string | null;
    owner?: { login: string } | null;
  }>;
}

export interface ActiveReposPageResponse {
  rateLimit?: GraphQLRateLimit;
  user?: {
    repositories: ActiveReposConnection;
  } | null;
  viewer?: {
    repositories: ActiveReposConnection;
  } | null;
}

export interface ViewerOrgReposResponse {
  rateLimit?: GraphQLRateLimit;
  viewer?: {
    organizations?: {
      pageInfo: GraphQLPageInfo;
      nodes?: Array<{
        login: string;
        repositories?: {
          nodes?: Array<{
            name: string;
            nameWithOwner: string;
            isPrivate: boolean;
            pushedAt?: string | null;
            owner?: { login: string } | null;
          }> | null;
        } | null;
      } | null> | null;
    } | null;
  } | null;
}

export interface RepoEnrichmentResponse {
  rateLimit?: GraphQLRateLimit;
  repository: {
    name: string;
    nameWithOwner: string;
    isPrivate: boolean;
    owner?: { login: string } | null;
    rootTree?: { entries?: GraphQLTreeEntry[] | null } | null;
    githubDir?: { entries?: GraphQLTreeEntry[] | null } | null;
    srcDir?: { entries?: GraphQLTreeEntry[] | null } | null;
    releases?: {
      pageInfo: GraphQLPageInfo;
      nodes?: GraphQLReleaseNode[] | null;
    } | null;
    defaultBranchRef?: {
      name?: string | null;
      target?: {
        history?: {
          pageInfo: GraphQLPageInfo;
          nodes?: GraphQLCommitNode[] | null;
        } | null;
      } | null;
    } | null;
    branches?: {
      pageInfo: GraphQLPageInfo;
      nodes?: GraphQLBranchRefNode[] | null;
    } | null;
  } | null;
}

export interface RepoBranchesPageResponse {
  rateLimit?: GraphQLRateLimit;
  repository: {
    branches?: {
      pageInfo: GraphQLPageInfo;
      nodes?: GraphQLBranchRefNode[] | null;
    } | null;
  } | null;
}

export interface RepoBranchCommitsPageResponse {
  rateLimit?: GraphQLRateLimit;
  repository: {
    ref?: {
      target?: {
        history?: {
          pageInfo: GraphQLPageInfo;
          nodes?: GraphQLCommitNode[] | null;
        } | null;
      } | null;
    } | null;
  } | null;
}

export interface RepoReleasesPageResponse {
  rateLimit?: GraphQLRateLimit;
  repository: {
    releases?: {
      pageInfo: GraphQLPageInfo;
      nodes?: GraphQLReleaseNode[] | null;
    } | null;
  } | null;
}

export interface RepoBranchGuardrailTreeResponse {
  rateLimit?: GraphQLRateLimit;
  repository: {
    rootTree?: { entries?: GraphQLTreeEntry[] | null } | null;
    githubDir?: { entries?: GraphQLTreeEntry[] | null } | null;
    srcDir?: { entries?: GraphQLTreeEntry[] | null } | null;
  } | null;
}

export interface CandidateRepo {
  owner: string;
  name: string;
  nameWithOwner: string;
  isPrivate: boolean;
}
