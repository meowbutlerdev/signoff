import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { classifyUnmatchedWithAi } from "../src/classifier/ai-models.js";
import { autoCommitChanges } from "../src/git/committer.js";
import {
  fetchGitHubAuditData,
  type GraphQLClient,
  verifyAnnotatedTagSignature,
} from "../src/github/fetcher.js";
import { cleanupStaleAuditLogFiles } from "../src/index.js";

describe("GitHub Fetcher — Privacy Guard & Integration Branch Aggregation", () => {
  it("never leaks private repo PR, commit, or release titles/tags even when includePrivateStats is true", async () => {
    const now = new Date("2026-12-18T00:00:00.000Z");

    const mockClient: GraphQLClient = async (query, variables) => {
      if (query.includes("UserIdentity")) {
        return {
          rateLimit: { remaining: 4800, resetAt: "2026-12-18T01:00:00Z" },
          viewer: { login: "alice" },
          user: {
            id: "U_alice",
            login: "alice",
            name: "Alice",
            bio: "Systems engineer",
            createdAt: "2023-01-01T00:00:00Z",
          },
        } as never;
      }

      if (query.includes("ContributionsChunk")) {
        return {
          rateLimit: { remaining: 4799, resetAt: "2026-12-18T01:00:00Z" },
          user: {
            contributionsCollection: {
              totalCommitContributions: 20,
              totalPullRequestReviewContributions: 2,
              pullRequestReviewContributions: {
                nodes: [
                  {
                    occurredAt: "2026-12-16T10:00:00Z",
                    pullRequestReview: { state: "APPROVED" },
                    pullRequest: {
                      number: 11,
                      title: "SECRET_PRIVATE_REVIEW_TITLE",
                      headRefOid: "aaaa111",
                      mergeCommit: { abbreviatedOid: "aaaa111" },
                      repository: {
                        name: "secret-repo",
                        nameWithOwner: "acme/secret-repo",
                        isPrivate: true,
                      },
                    },
                  },
                ],
              },
              commitContributionsByRepository: [
                {
                  repository: {
                    name: "secret-repo",
                    nameWithOwner: "acme/secret-repo",
                    isPrivate: true,
                    isFork: false,
                    owner: { login: "acme" },
                  },
                  contributions: { totalCount: 5 },
                },
                {
                  repository: {
                    name: "public-cli",
                    nameWithOwner: "alice/public-cli",
                    isPrivate: false,
                    isFork: false,
                    owner: { login: "alice" },
                  },
                  contributions: { totalCount: 5 },
                },
              ],
            },
          },
        } as never;
      }

      if (query.includes("MergedPrsPage")) {
        return {
          rateLimit: { remaining: 4798, resetAt: "2026-12-18T01:00:00Z" },
          user: {
            pullRequests: {
              pageInfo: { hasNextPage: false, endCursor: null },
              nodes: [
                {
                  number: 99,
                  title: "SECRET_PRIVATE_PR_TITLE",
                  mergedAt: "2026-12-15T10:00:00Z",
                  updatedAt: "2026-12-15T10:00:00Z",
                  mergeCommit: { abbreviatedOid: "bbbb222" },
                  labels: { nodes: [{ name: "bug" }] },
                  repository: {
                    name: "secret-repo",
                    nameWithOwner: "acme/secret-repo",
                    isPrivate: true,
                    isFork: false,
                    owner: { login: "acme" },
                  },
                },
              ],
            },
          },
        } as never;
      }

      if (
        query.includes("ActiveReposPage") ||
        query.includes("ViewerOrgRepos")
      ) {
        return {
          rateLimit: { remaining: 4797, resetAt: "2026-12-18T01:00:00Z" },
          viewer: {
            repositories: {
              pageInfo: { hasNextPage: false, endCursor: null },
              nodes: [],
            },
            organizations: {
              pageInfo: { hasNextPage: false, endCursor: null },
              nodes: [],
            },
          },
        } as never;
      }

      if (query.includes("RepoEnrichment")) {
        const repoName = String(variables?.name ?? "");
        const isPrivate = repoName === "secret-repo";
        return {
          rateLimit: { remaining: 4795, resetAt: "2026-12-18T01:00:00Z" },
          repository: {
            name: repoName,
            nameWithOwner: isPrivate ? "acme/secret-repo" : "alice/public-cli",
            isPrivate,
            owner: { login: isPrivate ? "acme" : "alice" },
            rootTree: { entries: [{ name: "tests", type: "tree" }] },
            githubDir: { entries: [{ name: "workflows", type: "tree" }] },
            defaultBranchRef: {
              name: "main",
              target: {
                history: {
                  pageInfo: { hasNextPage: false, endCursor: null },
                  nodes: [
                    {
                      oid: isPrivate ? "priv0001" : "pub0001",
                      abbreviatedOid: isPrivate ? "priv001" : "pub0001",
                      messageHeadline: isPrivate
                        ? "fix(auth): SECRET_PRIVATE_COMMIT"
                        : "fix(cli): handle empty config gracefully",
                      committedDate: "2026-12-14T10:00:00Z",
                      signature: { isValid: true, wasSignedByGitHub: false },
                      statusCheckRollup: { state: "SUCCESS" },
                    },
                  ],
                },
              },
            },
            branches: {
              pageInfo: { hasNextPage: false, endCursor: null },
              nodes: [],
            },
            releases: {
              pageInfo: { hasNextPage: false, endCursor: null },
              nodes: [
                {
                  tagName: isPrivate ? "v9.9.9-secret" : "v1.0.0",
                  name: isPrivate ? "SECRET_RELEASE" : "Initial Public Release",
                  publishedAt: isPrivate
                    ? "2026-12-17T10:00:00Z"
                    : "2026-12-10T10:00:00Z",
                  createdAt: "2026-12-10T10:00:00Z",
                  isDraft: false,
                  author: { login: "alice" },
                },
              ],
            },
          },
        } as never;
      }

      throw new Error(`Unexpected GraphQL query: ${query.slice(0, 60)}`);
    };

    const data = await fetchGitHubAuditData({
      username: "alice",
      token: "ghp_mock",
      hasPat: true,
      includePrivateStats: true,
      lookbackMonths: 12,
      now,
      graphqlClient: mockClient,
    });

    // Numeric stats include both private and public repos
    expect(data.collaborator.mergedPrs).toBe(1);
    expect(data.solo.shippedReleases).toBe(2);
    expect(data.solo.ciChecksPassed).toBe(2);
    expect(data.solo.hardeningCommits).toBe(2);

    // Private titles, repo names, and release tags MUST NEVER appear in logs or latestPublicReleaseTag/Repo
    expect(data.solo.latestPublicReleaseTag).toBe("v1.0.0");
    expect(data.solo.latestPublicReleaseRepo).toBe("public-cli");
    const serialized = JSON.stringify({
      collab: data.collaboratorLogs,
      solo: data.soloLogs,
      tag: data.solo.latestPublicReleaseTag,
      repo: data.solo.latestPublicReleaseRepo,
    });
    expect(serialized).not.toContain("SECRET_PRIVATE_REVIEW_TITLE");
    expect(serialized).not.toContain("SECRET_PRIVATE_PR_TITLE");
    expect(serialized).not.toContain("SECRET_PRIVATE_COMMIT");
    expect(serialized).not.toContain("SECRET_RELEASE");
    expect(serialized).not.toContain("v9.9.9-secret");
    expect(serialized).not.toContain("secret-repo");
    expect(serialized).toContain("handle empty config gracefully");
  });

  it("scopes CI metrics to integration branches (main ∪ dev) and union-merges dev guardrail tree when dev is more active", async () => {
    const now = new Date("2026-12-18T00:00:00.000Z");

    const mockClient: GraphQLClient = async (query, variables) => {
      if (query.includes("UserIdentity")) {
        return {
          rateLimit: { remaining: 4800, resetAt: "2026-12-18T01:00:00Z" },
          viewer: { login: "bob" },
          user: {
            id: "U_bob",
            login: "bob",
            name: "Bob",
            bio: "Builder",
            createdAt: "2023-01-01T00:00:00Z",
          },
        } as never;
      }
      if (query.includes("ContributionsChunk")) {
        return {
          rateLimit: { remaining: 4799, resetAt: "2026-12-18T01:00:00Z" },
          user: {
            contributionsCollection: {
              totalCommitContributions: 5,
              totalPullRequestReviewContributions: 0,
              pullRequestReviewContributions: { nodes: [] },
              commitContributionsByRepository: [
                {
                  repository: {
                    name: "dev-first-app",
                    nameWithOwner: "bob/dev-first-app",
                    isPrivate: false,
                    isFork: false,
                    owner: { login: "bob" },
                  },
                  contributions: { totalCount: 5 },
                },
              ],
            },
          },
        } as never;
      }
      if (query.includes("MergedPrsPage")) {
        return {
          rateLimit: { remaining: 4798, resetAt: "2026-12-18T01:00:00Z" },
          user: {
            pullRequests: {
              pageInfo: { hasNextPage: false, endCursor: null },
              nodes: [],
            },
          },
        } as never;
      }
      if (
        query.includes("ActiveReposPage") ||
        query.includes("ViewerOrgRepos")
      ) {
        return {
          rateLimit: { remaining: 4797, resetAt: "2026-12-18T01:00:00Z" },
          viewer: {
            repositories: {
              pageInfo: { hasNextPage: false, endCursor: null },
              nodes: [],
            },
            organizations: {
              pageInfo: { hasNextPage: false, endCursor: null },
              nodes: [],
            },
          },
        } as never;
      }
      if (query.includes("RepoEnrichment")) {
        return {
          rateLimit: { remaining: 4795, resetAt: "2026-12-18T01:00:00Z" },
          repository: {
            name: "dev-first-app",
            nameWithOwner: "bob/dev-first-app",
            isPrivate: false,
            owner: { login: "bob" },
            // main only has README.md (no CI/tests yet)
            rootTree: { entries: [{ name: "README.md", type: "blob" }] },
            githubDir: null,
            defaultBranchRef: {
              name: "main",
              target: {
                history: {
                  pageInfo: { hasNextPage: false, endCursor: null },
                  nodes: [
                    {
                      oid: "main0001",
                      abbreviatedOid: "main001",
                      messageHeadline: "chore: init repo",
                      committedDate: "2026-06-01T10:00:00Z",
                      signature: null,
                      statusCheckRollup: null,
                    },
                  ],
                },
              },
            },
            branches: {
              pageInfo: { hasNextPage: false, endCursor: null },
              nodes: [
                {
                  name: "dev",
                  target: { committedDate: "2026-12-15T10:00:00Z" },
                },
                {
                  name: "feat/experiment",
                  target: { committedDate: "2026-12-16T10:00:00Z" },
                },
              ],
            },
            releases: {
              pageInfo: { hasNextPage: false, endCursor: null },
              nodes: [],
            },
          },
        } as never;
      }
      if (query.includes("RepoBranchCommitsPage")) {
        const ref = String(variables?.qualifiedName ?? "");
        if (ref === "refs/heads/dev") {
          return {
            rateLimit: { remaining: 4794, resetAt: "2026-12-18T01:00:00Z" },
            repository: {
              ref: {
                target: {
                  history: {
                    pageInfo: { hasNextPage: false, endCursor: null },
                    nodes: [
                      {
                        oid: "dev0001",
                        abbreviatedOid: "dev0001",
                        messageHeadline: "fix(api): guard timeout",
                        committedDate: "2026-12-14T10:00:00Z",
                        signature: null,
                        statusCheckRollup: { state: "SUCCESS" },
                      },
                      {
                        oid: "dev0002",
                        abbreviatedOid: "dev0002",
                        messageHeadline: "test(api): add timeout specs",
                        committedDate: "2026-12-15T10:00:00Z",
                        signature: null,
                        statusCheckRollup: { state: "SUCCESS" },
                      },
                    ],
                  },
                },
              },
            },
          } as never;
        }
        // Feature branch has a failing CI check that should NOT penalize integration pass rate
        return {
          rateLimit: { remaining: 4793, resetAt: "2026-12-18T01:00:00Z" },
          repository: {
            ref: {
              target: {
                history: {
                  pageInfo: { hasNextPage: false, endCursor: null },
                  nodes: [
                    {
                      oid: "feat0001",
                      abbreviatedOid: "feat001",
                      messageHeadline: "wip: trying parser idea",
                      committedDate: "2026-12-16T10:00:00Z",
                      signature: null,
                      statusCheckRollup: { state: "FAILURE" },
                    },
                  ],
                },
              },
            },
          },
        } as never;
      }
      if (query.includes("RepoBranchGuardrailTree")) {
        return {
          rateLimit: { remaining: 4792, resetAt: "2026-12-18T01:00:00Z" },
          repository: {
            rootTree: {
              entries: [
                { name: "tests", type: "tree" },
                { name: "CLAUDE.md", type: "blob" },
              ],
            },
            githubDir: {
              entries: [{ name: "workflows", type: "tree" }],
            },
          },
        } as never;
      }

      throw new Error(`Unexpected GraphQL query: ${query.slice(0, 60)}`);
    };

    const data = await fetchGitHubAuditData({
      username: "bob",
      token: "ghp_mock",
      hasPat: false,
      includePrivateStats: false,
      lookbackMonths: 12,
      now,
      graphqlClient: mockClient,
    });

    // CI pass rate uses integration branches (dev: 2/2 SUCCESS), ignoring feature branch FAILURE
    expect(data.solo.ciChecksPassed).toBe(2);
    expect(data.solo.ciChecksTotal).toBe(2);
    expect(data.collaborator.ciPassRate).toBe(100);

    // Guardrails detected from dev branch union-merge
    expect(data.solo.reposWithCi).toBe(1);
    expect(data.solo.reposWithTests).toBe(1);
    expect(data.solo.reposWithAiGuardrails).toBe(1);
    expect(data.solo.guardrailedReposRatio).toBe(100);
  });

  it("deduplicates identical commit OIDs across main and integration branches", async () => {
    const now = new Date("2026-12-18T00:00:00.000Z");

    const mockClient: GraphQLClient = async (query) => {
      if (query.includes("UserIdentity")) {
        return {
          rateLimit: { remaining: 4800, resetAt: "2026-12-18T01:00:00Z" },
          viewer: { login: "carol" },
          user: {
            id: "U_carol",
            login: "carol",
            name: "Carol",
            bio: "Engineer",
            createdAt: "2023-01-01T00:00:00Z",
          },
        } as never;
      }
      if (query.includes("ContributionsChunk")) {
        return {
          rateLimit: { remaining: 4799, resetAt: "2026-12-18T01:00:00Z" },
          user: {
            contributionsCollection: {
              totalCommitContributions: 2,
              totalPullRequestReviewContributions: 0,
              pullRequestReviewContributions: { nodes: [] },
              commitContributionsByRepository: [
                {
                  repository: {
                    name: "shared-history",
                    nameWithOwner: "carol/shared-history",
                    isPrivate: false,
                    isFork: false,
                    owner: { login: "carol" },
                  },
                  contributions: { totalCount: 2 },
                },
              ],
            },
          },
        } as never;
      }
      if (query.includes("MergedPrsPage")) {
        return {
          rateLimit: { remaining: 4798, resetAt: "2026-12-18T01:00:00Z" },
          user: {
            pullRequests: {
              pageInfo: { hasNextPage: false, endCursor: null },
              nodes: [],
            },
          },
        } as never;
      }
      if (
        query.includes("ActiveReposPage") ||
        query.includes("ViewerOrgRepos")
      ) {
        return {
          rateLimit: { remaining: 4797, resetAt: "2026-12-18T01:00:00Z" },
          viewer: {
            repositories: {
              pageInfo: { hasNextPage: false, endCursor: null },
              nodes: [],
            },
            organizations: {
              pageInfo: { hasNextPage: false, endCursor: null },
              nodes: [],
            },
          },
        } as never;
      }
      if (query.includes("RepoEnrichment")) {
        return {
          rateLimit: { remaining: 4795, resetAt: "2026-12-18T01:00:00Z" },
          repository: {
            name: "shared-history",
            nameWithOwner: "carol/shared-history",
            isPrivate: false,
            owner: { login: "carol" },
            rootTree: { entries: [{ name: "tests", type: "tree" }] },
            githubDir: { entries: [{ name: "workflows", type: "tree" }] },
            defaultBranchRef: {
              name: "main",
              target: {
                history: {
                  pageInfo: { hasNextPage: false, endCursor: null },
                  nodes: [
                    {
                      oid: "shared-oid-1",
                      abbreviatedOid: "shared1",
                      messageHeadline: "fix(core): prevent duplicate counting",
                      committedDate: "2026-12-14T10:00:00Z",
                      signature: null,
                      statusCheckRollup: { state: "SUCCESS" },
                    },
                  ],
                },
              },
            },
            branches: {
              pageInfo: { hasNextPage: false, endCursor: null },
              nodes: [
                {
                  name: "dev",
                  target: { committedDate: "2026-12-15T10:00:00Z" },
                },
              ],
            },
            releases: {
              pageInfo: { hasNextPage: false, endCursor: null },
              nodes: [],
            },
          },
        } as never;
      }
      if (query.includes("RepoBranchCommitsPage")) {
        return {
          rateLimit: { remaining: 4794, resetAt: "2026-12-18T01:00:00Z" },
          repository: {
            ref: {
              target: {
                history: {
                  pageInfo: { hasNextPage: false, endCursor: null },
                  nodes: [
                    {
                      oid: "shared-oid-1",
                      abbreviatedOid: "shared1",
                      messageHeadline: "fix(core): prevent duplicate counting",
                      committedDate: "2026-12-14T10:00:00Z",
                      signature: null,
                      statusCheckRollup: { state: "SUCCESS" },
                    },
                    {
                      oid: "dev-only-oid-2",
                      abbreviatedOid: "devonly",
                      messageHeadline: "test(core): verify dedup",
                      committedDate: "2026-12-15T10:00:00Z",
                      signature: null,
                      statusCheckRollup: { state: "SUCCESS" },
                    },
                  ],
                },
              },
            },
          },
        } as never;
      }
      if (query.includes("RepoBranchGuardrailTree")) {
        return {
          rateLimit: { remaining: 4793, resetAt: "2026-12-18T01:00:00Z" },
          repository: { rootTree: null, githubDir: null },
        } as never;
      }
      throw new Error(`Unexpected GraphQL query: ${query.slice(0, 60)}`);
    };

    const data = await fetchGitHubAuditData({
      username: "carol",
      token: "ghp_mock",
      hasPat: false,
      includePrivateStats: false,
      lookbackMonths: 12,
      now,
      graphqlClient: mockClient,
    });

    // shared-oid-1 appears on both main and dev, so total unique inspected commits = 2 (not 3)
    expect(data.solo.inspectedCommits).toBe(2);
    expect(data.solo.hardeningCommits).toBe(2);
    expect(data.solo.ciChecksTotal).toBe(2);
    expect(data.solo.ciChecksPassed).toBe(2);
  });

  it("stops cleanly and records rateLimitTruncated when GraphQL rate limit drops below threshold", async () => {
    const now = new Date("2026-12-18T00:00:00.000Z");
    let enrichmentCalls = 0;

    const mockClient: GraphQLClient = async (query) => {
      if (query.includes("UserIdentity")) {
        return {
          rateLimit: { remaining: 50, resetAt: "2026-12-18T01:00:00Z" },
          viewer: { login: "dave" },
          user: {
            id: "U_dave",
            login: "dave",
            name: "Dave",
            bio: "Engineer",
            createdAt: "2023-01-01T00:00:00Z",
          },
        } as never;
      }
      if (query.includes("RepoEnrichment")) {
        enrichmentCalls += 1;
      }
      throw new Error(
        `Should not execute further queries once rate limit is low: ${query.slice(0, 60)}`
      );
    };

    const data = await fetchGitHubAuditData({
      username: "dave",
      token: "ghp_mock",
      hasPat: false,
      includePrivateStats: false,
      lookbackMonths: 12,
      now,
      graphqlClient: mockClient,
    });

    expect(data.diagnostics.rateLimitTruncated).toBe(true);
    expect(enrichmentCalls).toBe(0);
    expect(
      data.diagnostics.warnings.some((w) =>
        w.includes("rate limit nearly reached")
      )
    ).toBe(true);
  });

  it("marks releases with signed annotated or lightweight tags as SIGNED and keeps unsigned releases as RELEASED", async () => {
    const now = new Date("2026-12-18T00:00:00.000Z");
    const verifiedCalls: Array<{
      owner: string;
      repo: string;
      tagOid: string;
    }> = [];

    const mockClient: GraphQLClient = async (query, variables) => {
      if (query.includes("UserIdentity")) {
        return {
          rateLimit: { remaining: 4800, resetAt: "2026-12-18T01:00:00Z" },
          viewer: { login: "eve" },
          user: {
            id: "U_eve",
            login: "eve",
            name: "Eve",
            bio: "Release engineer",
            createdAt: "2023-01-01T00:00:00Z",
          },
        } as never;
      }
      if (query.includes("ContributionsChunk")) {
        return {
          rateLimit: { remaining: 4799, resetAt: "2026-12-18T01:00:00Z" },
          user: {
            contributionsCollection: {
              totalCommitContributions: 4,
              totalPullRequestReviewContributions: 0,
              pullRequestReviewContributions: { nodes: [] },
              commitContributionsByRepository: [
                {
                  repository: {
                    name: "signed-cli",
                    nameWithOwner: "eve/signed-cli",
                    isPrivate: false,
                    isFork: false,
                    owner: { login: "eve" },
                  },
                  contributions: { totalCount: 2 },
                },
                {
                  repository: {
                    name: "private-cli",
                    nameWithOwner: "eve/private-cli",
                    isPrivate: true,
                    isFork: false,
                    owner: { login: "eve" },
                  },
                  contributions: { totalCount: 2 },
                },
              ],
            },
          },
        } as never;
      }
      if (query.includes("MergedPrsPage")) {
        return {
          rateLimit: { remaining: 4798, resetAt: "2026-12-18T01:00:00Z" },
          user: {
            pullRequests: {
              pageInfo: { hasNextPage: false, endCursor: null },
              nodes: [],
            },
          },
        } as never;
      }
      if (
        query.includes("ActiveReposPage") ||
        query.includes("ViewerOrgRepos")
      ) {
        return {
          rateLimit: { remaining: 4797, resetAt: "2026-12-18T01:00:00Z" },
          viewer: {
            repositories: {
              pageInfo: { hasNextPage: false, endCursor: null },
              nodes: [],
            },
            organizations: {
              pageInfo: { hasNextPage: false, endCursor: null },
              nodes: [],
            },
          },
        } as never;
      }
      if (query.includes("RepoEnrichment")) {
        const repoName = String(variables?.name ?? "");
        const isPrivate = repoName === "private-cli";
        return {
          rateLimit: { remaining: 4795, resetAt: "2026-12-18T01:00:00Z" },
          repository: {
            name: repoName,
            nameWithOwner: `eve/${repoName}`,
            isPrivate,
            owner: { login: "eve" },
            rootTree: { entries: [{ name: "tests", type: "tree" }] },
            githubDir: null,
            defaultBranchRef: {
              name: "main",
              target: {
                history: {
                  pageInfo: { hasNextPage: false, endCursor: null },
                  nodes: [],
                },
              },
            },
            branches: {
              pageInfo: { hasNextPage: false, endCursor: null },
              nodes: [],
            },
            releases: {
              pageInfo: { hasNextPage: false, endCursor: null },
              nodes: isPrivate
                ? [
                    {
                      tagName: "v9.0.0-priv",
                      name: "Private Release",
                      publishedAt: "2026-12-17T10:00:00Z",
                      createdAt: "2026-12-17T10:00:00Z",
                      isDraft: false,
                      author: { login: "eve" },
                      tag: {
                        target: { __typename: "Tag", oid: "priv-tag-oid" },
                      },
                    },
                  ]
                : [
                    {
                      tagName: "v2.0.0",
                      name: "Annotated Signed Release",
                      publishedAt: "2026-12-16T10:00:00Z",
                      createdAt: "2026-12-16T10:00:00Z",
                      isDraft: false,
                      author: { login: "eve" },
                      tagCommit: { abbreviatedOid: "abc1234" },
                      tag: {
                        target: { __typename: "Tag", oid: "tag-signed-oid" },
                      },
                    },
                    {
                      tagName: "v1.9.0",
                      name: "Annotated Unsigned Release",
                      publishedAt: "2026-12-15T10:00:00Z",
                      createdAt: "2026-12-15T10:00:00Z",
                      isDraft: false,
                      author: { login: "eve" },
                      tag: {
                        target: { __typename: "Tag", oid: "tag-unsigned-oid" },
                      },
                    },
                    {
                      tagName: "v1.8.0",
                      name: "Lightweight Local Signed Release",
                      publishedAt: "2026-12-14T10:00:00Z",
                      createdAt: "2026-12-14T10:00:00Z",
                      isDraft: false,
                      author: { login: "eve" },
                      tag: {
                        target: {
                          __typename: "Commit",
                          signature: {
                            isValid: true,
                            wasSignedByGitHub: false,
                          },
                        },
                      },
                    },
                    {
                      tagName: "v1.7.0",
                      name: "Lightweight Web Signed Release",
                      publishedAt: "2026-12-13T10:00:00Z",
                      createdAt: "2026-12-13T10:00:00Z",
                      isDraft: false,
                      author: { login: "eve" },
                      tag: {
                        target: {
                          __typename: "Commit",
                          signature: {
                            isValid: true,
                            wasSignedByGitHub: true,
                          },
                        },
                      },
                    },
                  ],
            },
          },
        } as never;
      }
      throw new Error(`Unexpected GraphQL query: ${query.slice(0, 60)}`);
    };

    const data = await fetchGitHubAuditData({
      username: "eve",
      token: "ghp_mock",
      hasPat: true,
      includePrivateStats: true,
      lookbackMonths: 12,
      now,
      graphqlClient: mockClient,
      verifyTagSignature: async (owner, repo, tagOid) => {
        verifiedCalls.push({ owner, repo, tagOid });
        return tagOid === "tag-signed-oid";
      },
    });

    const byTag = (prefix: string) =>
      data.soloLogs.find((l) => l.title.startsWith(prefix));

    expect(byTag("v2.0.0")?.hash).toBe("abc1234");
    expect(byTag("v2.0.0")?.verificationStatus).toBe("SIGNED");
    expect(byTag("v2.0.0")?.verificationTag).toBe("SIGNED");
    expect(byTag("v1.9.0")?.verificationStatus).toBe("RELEASED");
    expect(byTag("v1.9.0")?.verificationTag).toBe("RELEASED");
    expect(byTag("v1.8.0")?.verificationStatus).toBe("SIGNED");
    expect(byTag("v1.8.0")?.verificationTag).toBe("SIGNED");
    expect(byTag("v1.7.0")?.verificationStatus).toBe("RELEASED");
    expect(byTag("v1.7.0")?.verificationTag).toBe("RELEASED");

    // Private repo annotated tag must never be verified via REST
    expect(verifiedCalls.some((c) => c.repo === "private-cli")).toBe(false);
    expect(verifiedCalls.map((c) => c.tagOid).sort()).toEqual([
      "tag-signed-oid",
      "tag-unsigned-oid",
    ]);
  });

  it("retries transient REST errors in verifyAnnotatedTagSignature and reports low rate limits", async () => {
    let lowRemaining: number | null = null;
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response("Service Unavailable", { status: 503 })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ verification: { verified: true } }), {
          status: 200,
          headers: {
            "Content-Type": "application/json",
            "x-ratelimit-remaining": "42",
          },
        })
      );

    const verified = await verifyAnnotatedTagSignature(
      "eve",
      "signed-cli",
      "tag-oid-1",
      "ghp_mock",
      {
        retryDelayMs: 1,
        onRateLimitLow: (remaining) => {
          lowRemaining = remaining;
        },
      }
    );

    expect(verified).toBe(true);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(lowRemaining).toBe(42);
    warnSpy.mockRestore();
    fetchSpy.mockRestore();
  });
});

describe("Stale Audit Log Cleanup & Optional AI Classifier", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("removes stale split/static audit-log SVGs while keeping newly generated and unrelated files", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "signoff-cleanup-"));
    try {
      fs.writeFileSync(path.join(tmpDir, "audit-log-dark.svg"), "old");
      fs.writeFileSync(path.join(tmpDir, "audit-log-row-5-dark.svg"), "old");
      fs.writeFileSync(path.join(tmpDir, "audit-log-row-1-dark.svg"), "keep");
      fs.writeFileSync(path.join(tmpDir, "telemetry-dark.svg"), "keep");

      cleanupStaleAuditLogFiles(tmpDir, {
        "audit-log-row-1-dark.svg": "new",
        "telemetry-dark.svg": "new",
      });

      expect(fs.existsSync(path.join(tmpDir, "audit-log-dark.svg"))).toBe(
        false
      );
      expect(fs.existsSync(path.join(tmpDir, "audit-log-row-5-dark.svg"))).toBe(
        false
      );
      expect(fs.existsSync(path.join(tmpDir, "audit-log-row-1-dark.svg"))).toBe(
        true
      );
      expect(fs.existsSync(path.join(tmpDir, "telemetry-dark.svg"))).toBe(true);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("parses valid OpenAI-compatible AI responses and falls back cleanly on network errors", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  items: [
                    { id: "r:1", isHardening: true, badge: "SECURITY" },
                    { id: "r:2", isHardening: false, badge: "FIX" },
                  ],
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const okRes = await classifyUnmatchedWithAi({
      candidates: [
        { id: "r:1", headline: "rotate signing keys" },
        { id: "r:2", headline: "add dark theme toggle" },
      ],
      baseUrl: "https://api.openai.com/v1",
      apiKey: "sk-test",
      model: "gpt-4o-mini",
    });

    expect(okRes.get("r:1")).toEqual({ isHardening: true, badge: "SECURITY" });
    expect(okRes.get("r:2")).toEqual({ isHardening: false, badge: "FIX" });

    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(
      new Error("ECONNRESET")
    );
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const errRes = await classifyUnmatchedWithAi({
      candidates: [{ id: "r:3", headline: "tighten retry bounds" }],
      baseUrl: "https://api.openai.com/v1",
      apiKey: "sk-test",
      model: "gpt-4o-mini",
    });
    expect(errRes.size).toBe(0);
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining("ECONNRESET"));

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response("Forbidden", { status: 403 })
    );
    const forbiddenRes = await classifyUnmatchedWithAi({
      candidates: [{ id: "r:4", headline: "tighten retry bounds" }],
      baseUrl: "https://api.openai.com/v1",
      apiKey: "sk-test",
      model: "gpt-4o-mini",
    });
    expect(forbiddenRes.size).toBe(0);
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining("Verify your ai_api_key secret")
    );
  });
});

describe("Git Auto-Committer", () => {
  it("skips git execution when dryRun is enabled", () => {
    const res = autoCommitChanges({
      cwd: os.tmpdir(),
      outputDir: "assets/signoff",
      readmePath: "README.md",
      commitMessage: "chore: test",
      dryRun: true,
    });
    expect(res).toEqual({ committed: false, reason: "dry-run enabled" });
  });

  it("returns cleanly when cwd is not a git repository", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "signoff-nogit-"));
    try {
      const res = autoCommitChanges({
        cwd: tmpDir,
        outputDir: "assets/signoff",
        readmePath: "README.md",
        commitMessage: "chore: test",
        dryRun: false,
      });
      expect(res).toEqual({
        committed: false,
        reason: "not inside a git repository",
      });
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
