import { describe, expect, it, vi } from "vitest";
import {
  handleWorkerRequest,
  type WorkerEnv,
} from "../playground/src/worker.js";
import { getPreviewRawData } from "../src/preview/mock-data.js";

function createMockEnv(githubToken?: string): WorkerEnv {
  return {
    GITHUB_TOKEN: githubToken,
    ASSETS: {
      fetch: vi.fn(
        async () => new Response("<html>ok</html>", { status: 200 })
      ),
    },
  };
}

describe("Playground Cloudflare Worker — live preview proxy", () => {
  it("reports live availability and serverTokenConfigured on /api/capabilities", async () => {
    const resNoToken = await handleWorkerRequest(
      new Request("https://signoff.example/api/capabilities"),
      createMockEnv(undefined),
      undefined,
      vi.fn(),
      null
    );
    expect(resNoToken.status).toBe(200);
    expect(await resNoToken.json()).toEqual({
      liveAvailable: true,
      serverTokenConfigured: false,
      requiresUserToken: true,
      defaultUser: "",
      hasPat: false,
    });

    const resWithToken = await handleWorkerRequest(
      new Request("https://signoff.example/api/capabilities"),
      createMockEnv("ghp_server_token"),
      undefined,
      vi.fn(),
      null
    );
    expect(resWithToken.status).toBe(200);
    expect(await resWithToken.json()).toEqual({
      liveAvailable: true,
      serverTokenConfigured: true,
      requiresUserToken: false,
      defaultUser: "",
      hasPat: false,
    });
  });

  it("rejects invalid GitHub usernames with 400", async () => {
    const res = await handleWorkerRequest(
      new Request("https://signoff.example/api/live?user=../bad_user"),
      createMockEnv("ghp_server_token"),
      undefined,
      vi.fn(),
      null
    );
    expect(res.status).toBe(400);
  });

  it("requires a token when neither server secret nor X-GitHub-Token header is provided", async () => {
    const res = await handleWorkerRequest(
      new Request("https://signoff.example/api/live?user=octocat"),
      createMockEnv(undefined),
      undefined,
      vi.fn(),
      null
    );
    expect(res.status).toBe(400);
  });

  it("enforces public-only mode and caches responses when using server GITHUB_TOKEN", async () => {
    const mockRaw = getPreviewRawData("collaborator");
    const mockFetcher = vi.fn(async () => mockRaw);
    const cacheStore = new Map<string, Response>();
    const mockCache = {
      match: vi.fn(async (req: Request | URL | string) => {
        const key =
          typeof req === "string"
            ? req
            : req instanceof URL
              ? req.toString()
              : req.url;
        return cacheStore.get(key)?.clone();
      }),
      put: vi.fn(async (req: Request | URL | string, res: Response) => {
        const key =
          typeof req === "string"
            ? req
            : req instanceof URL
              ? req.toString()
              : req.url;
        cacheStore.set(key, res);
      }),
    };

    const res1 = await handleWorkerRequest(
      new Request(
        "https://signoff.example/api/live?user=OctoCat&months=24&private=1"
      ),
      createMockEnv("ghp_server_token"),
      undefined,
      mockFetcher,
      mockCache
    );
    expect(res1.status).toBe(200);
    expect(res1.headers.get("Cache-Control")).toBe("public, max-age=600");
    expect(mockFetcher).toHaveBeenCalledWith({
      username: "OctoCat",
      token: "ghp_server_token",
      hasPat: false,
      includePrivateStats: false,
      lookbackMonths: 24,
    });

    // Second request should hit edge cache without invoking fetcher again
    const res2 = await handleWorkerRequest(
      new Request("https://signoff.example/api/live?user=octocat&months=24"),
      createMockEnv("ghp_server_token"),
      undefined,
      mockFetcher,
      mockCache
    );
    expect(res2.status).toBe(200);
    expect(mockFetcher).toHaveBeenCalledTimes(1);

    // refresh=1 must not bypass edge cache when using the shared server token
    const res3 = await handleWorkerRequest(
      new Request(
        "https://signoff.example/api/live?user=octocat&months=24&refresh=1"
      ),
      createMockEnv("ghp_server_token"),
      undefined,
      mockFetcher,
      mockCache
    );
    expect(res3.status).toBe(200);
    expect(mockFetcher).toHaveBeenCalledTimes(1);
  });

  it("uses X-GitHub-Token with no-store caching and allows private stats when requested", async () => {
    const mockRaw = getPreviewRawData("solo");
    const mockFetcher = vi.fn(async () => mockRaw);
    const mockCache = {
      match: vi.fn(async () => undefined),
      put: vi.fn(async () => {}),
    };

    const res = await handleWorkerRequest(
      new Request(
        "https://signoff.example/api/live?user=octocat&months=6&private=1",
        {
          headers: { "X-GitHub-Token": "ghp_user_pat" },
        }
      ),
      createMockEnv("ghp_server_token"),
      undefined,
      mockFetcher,
      mockCache
    );

    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(mockCache.match).not.toHaveBeenCalled();
    expect(mockCache.put).not.toHaveBeenCalled();
    expect(mockFetcher).toHaveBeenCalledWith({
      username: "octocat",
      token: "ghp_user_pat",
      hasPat: true,
      includePrivateStats: true,
      lookbackMonths: 6,
    });
  });

  it("falls through to ASSETS for non-API routes", async () => {
    const env = createMockEnv();
    const res = await handleWorkerRequest(
      new Request("https://signoff.example/"),
      env,
      undefined,
      vi.fn(),
      null
    );
    expect(res.status).toBe(200);
    expect(env.ASSETS.fetch).toHaveBeenCalledTimes(1);
  });
});
