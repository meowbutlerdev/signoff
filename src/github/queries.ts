export const USER_IDENTITY_QUERY = `
query SignoffUserIdentity($login: String!) {
  rateLimit {
    remaining
    cost
    resetAt
  }
  viewer {
    login
  }
  user(login: $login) {
    id
    login
    name
    bio
    createdAt
  }
}
`;

export const CONTRIBUTIONS_CHUNK_QUERY = `
query SignoffContributionsChunk($login: String!, $from: DateTime!, $to: DateTime!) {
  rateLimit {
    remaining
    cost
    resetAt
  }
  user(login: $login) {
    contributionsCollection(from: $from, to: $to) {
      totalCommitContributions
      totalPullRequestReviewContributions
      pullRequestReviewContributions(first: 50, orderBy: { direction: DESC }) {
        nodes {
          occurredAt
          pullRequestReview {
            state
          }
          pullRequest {
            number
            title
            mergeCommit {
              abbreviatedOid
            }
            headRefOid
            repository {
              name
              nameWithOwner
              isPrivate
            }
          }
        }
      }
      commitContributionsByRepository(maxRepositories: 100) {
        repository {
          name
          nameWithOwner
          isPrivate
          isFork
          owner {
            login
          }
        }
        contributions {
          totalCount
        }
      }
    }
  }
}
`;

export const MERGED_PRS_PAGE_QUERY = `
query SignoffMergedPrsPage($login: String!, $cursor: String) {
  rateLimit {
    remaining
    cost
    resetAt
  }
  user(login: $login) {
    pullRequests(
      first: 100
      after: $cursor
      states: [MERGED]
      orderBy: { field: UPDATED_AT, direction: DESC }
    ) {
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        number
        title
        mergedAt
        updatedAt
        labels(first: 6) {
          nodes {
            name
          }
        }
        mergeCommit {
          abbreviatedOid
        }
        repository {
          name
          nameWithOwner
          isPrivate
          isFork
          owner {
            login
          }
        }
      }
    }
  }
}
`;

export function buildActiveReposPageQuery(
  includePrivateStats: boolean,
  useViewer: boolean
): string {
  const privacyArg = includePrivateStats ? "" : "      privacy: PUBLIC\n";
  if (useViewer) {
    return `
query SignoffViewerActiveReposPage($cursor: String) {
  rateLimit {
    remaining
    cost
    resetAt
  }
  viewer {
    repositories(
      first: 100
      after: $cursor
      affiliations: [OWNER, COLLABORATOR, ORGANIZATION_MEMBER]
${privacyArg}      isFork: false
      orderBy: { field: PUSHED_AT, direction: DESC }
    ) {
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        name
        nameWithOwner
        isPrivate
        pushedAt
        owner {
          login
        }
      }
    }
  }
}
`;
  }

  return `
query SignoffActiveReposPage($login: String!, $cursor: String) {
  rateLimit {
    remaining
    cost
    resetAt
  }
  user(login: $login) {
    repositories(
      first: 100
      after: $cursor
      ownerAffiliations: [OWNER, COLLABORATOR, ORGANIZATION_MEMBER]
${privacyArg}      isFork: false
      orderBy: { field: PUSHED_AT, direction: DESC }
    ) {
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        name
        nameWithOwner
        isPrivate
        pushedAt
        owner {
          login
        }
      }
    }
  }
}
`;
}

export function buildViewerOrgReposQuery(includePrivateStats: boolean): string {
  const privacyArg = includePrivateStats ? "" : "          privacy: PUBLIC\n";
  return `
query SignoffViewerOrgRepos($cursor: String) {
  rateLimit {
    remaining
    cost
    resetAt
  }
  viewer {
    organizations(first: 100, after: $cursor) {
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        login
        repositories(
          first: 100
${privacyArg}          isFork: false
          orderBy: { field: PUSHED_AT, direction: DESC }
        ) {
          nodes {
            name
            nameWithOwner
            isPrivate
            pushedAt
            owner {
              login
            }
          }
        }
      }
    }
  }
}
`;
}

export const REPO_ENRICHMENT_QUERY = `
query SignoffRepoEnrichment(
  $owner: String!
  $name: String!
  $userId: ID!
  $from: GitTimestamp!
  $to: GitTimestamp!
) {
  rateLimit {
    remaining
    cost
    resetAt
  }
  repository(owner: $owner, name: $name) {
    name
    nameWithOwner
    isPrivate
    owner {
      login
    }
    rootTree: object(expression: "HEAD:") {
      ... on Tree {
        entries {
          name
          type
        }
      }
    }
    githubDir: object(expression: "HEAD:.github") {
      ... on Tree {
        entries {
          name
          type
        }
      }
    }
    srcDir: object(expression: "HEAD:src") {
      ... on Tree {
        entries {
          name
          type
        }
      }
    }
    releases(first: 50, orderBy: { field: CREATED_AT, direction: DESC }) {
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        tagName
        name
        isDraft
        publishedAt
        createdAt
        author {
          login
        }
        tagCommit {
          abbreviatedOid
        }
        tag {
          target {
            __typename
            ... on Tag {
              oid
            }
            ... on Commit {
              signature {
                isValid
                wasSignedByGitHub
              }
            }
          }
        }
      }
    }
    defaultBranchRef {
      name
      target {
        ... on Commit {
          history(first: 50, since: $from, until: $to, author: { id: $userId }) {
            pageInfo {
              hasNextPage
              endCursor
            }
            nodes {
              oid
              abbreviatedOid
              messageHeadline
              committedDate
              signature {
                isValid
                wasSignedByGitHub
              }
              statusCheckRollup {
                state
              }
            }
          }
        }
      }
    }
    branches: refs(refPrefix: "refs/heads/", first: 100) {
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        name
        target {
          ... on Commit {
            committedDate
          }
        }
      }
    }
  }
}
`;

export const REPO_BRANCHES_PAGE_QUERY = `
query SignoffRepoBranchesPage($owner: String!, $name: String!, $cursor: String!) {
  rateLimit {
    remaining
    cost
    resetAt
  }
  repository(owner: $owner, name: $name) {
    branches: refs(refPrefix: "refs/heads/", first: 100, after: $cursor) {
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        name
        target {
          ... on Commit {
            committedDate
          }
        }
      }
    }
  }
}
`;

export const REPO_BRANCH_COMMITS_PAGE_QUERY = `
query SignoffRepoBranchCommitsPage(
  $owner: String!
  $name: String!
  $qualifiedName: String!
  $userId: ID!
  $from: GitTimestamp!
  $to: GitTimestamp!
  $cursor: String
) {
  rateLimit {
    remaining
    cost
    resetAt
  }
  repository(owner: $owner, name: $name) {
    ref(qualifiedName: $qualifiedName) {
      target {
        ... on Commit {
          history(
            first: 50
            after: $cursor
            since: $from
            until: $to
            author: { id: $userId }
          ) {
            pageInfo {
              hasNextPage
              endCursor
            }
            nodes {
              oid
              abbreviatedOid
              messageHeadline
              committedDate
              signature {
                isValid
                wasSignedByGitHub
              }
              statusCheckRollup {
                state
              }
            }
          }
        }
      }
    }
  }
}
`;

export const REPO_RELEASES_PAGE_QUERY = `
query SignoffRepoReleasesPage($owner: String!, $name: String!, $cursor: String!) {
  rateLimit {
    remaining
    cost
    resetAt
  }
  repository(owner: $owner, name: $name) {
    releases(first: 50, after: $cursor, orderBy: { field: CREATED_AT, direction: DESC }) {
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        tagName
        name
        isDraft
        publishedAt
        createdAt
        author {
          login
        }
        tagCommit {
          abbreviatedOid
        }
        tag {
          target {
            __typename
            ... on Tag {
              oid
            }
            ... on Commit {
              signature {
                isValid
                wasSignedByGitHub
              }
            }
          }
        }
      }
    }
  }
}
`;

export const REPO_BRANCH_GUARDRAIL_TREE_QUERY = `
query SignoffRepoBranchGuardrailTree(
  $owner: String!
  $name: String!
  $rootExpr: String!
  $githubExpr: String!
  $srcExpr: String!
) {
  rateLimit {
    remaining
    cost
    resetAt
  }
  repository(owner: $owner, name: $name) {
    rootTree: object(expression: $rootExpr) {
      ... on Tree {
        entries {
          name
          type
        }
      }
    }
    githubDir: object(expression: $githubExpr) {
      ... on Tree {
        entries {
          name
          type
        }
      }
    }
    srcDir: object(expression: $srcExpr) {
      ... on Tree {
        entries {
          name
          type
        }
      }
    }
  }
}
`;
