import { fetchGitHubAuditData } from "../../src/github/fetcher.js";
import type { LookbackMonths, RawGitHubData } from "../../src/types.js";

export interface AssetsFetcher {
  fetch(input: Request | URL | string, init?: RequestInit): Promise<Response>;
}

export interface WorkerEnv {
  ASSETS: AssetsFetcher;
  GITHUB_TOKEN?: string;
}

export interface WorkerExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
}

interface WorkerCache {
  match(request: Request | URL | string): Promise<Response | undefined>;
  put(request: Request | URL | string, response: Response): Promise<void>;
}

const GITHUB_USERNAME_RE = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;
const PUBLIC_CACHE_TTL_SECONDS = 600;

function jsonResponse(
  payload: unknown,
  status = 200,
  cacheControl = "no-store"
): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": cacheControl,
    },
  });
}

function parseMonthsParam(raw: string | null): LookbackMonths {
  if (!raw) return 12;
  if (raw === "all") return "all";
  const parsed = Number.parseInt(raw, 10);
  if (parsed === 6 || parsed === 12 || parsed === 24) return parsed;
  return 12;
}

function getDefaultEdgeCache(): WorkerCache | null {
  const globalCaches = (globalThis as { caches?: { default?: WorkerCache } })
    .caches;
  return globalCaches?.default ?? null;
}

export type LiveAuditFetcher = typeof fetchGitHubAuditData;

export async function handleWorkerRequest(
  request: Request,
  env: WorkerEnv,
  ctx?: WorkerExecutionContext,
  fetcher: LiveAuditFetcher = fetchGitHubAuditData,
  edgeCache: WorkerCache | null = getDefaultEdgeCache()
): Promise<Response> {
  const url = new URL(request.url);

  if (url.pathname === "/api/capabilities") {
    if (request.method !== "GET") {
      return jsonResponse({ error: "Method not allowed." }, 405);
    }
    const serverTokenConfigured = Boolean(env.GITHUB_TOKEN?.trim());
    return jsonResponse({
      liveAvailable: true,
      serverTokenConfigured,
      requiresUserToken: !serverTokenConfigured,
      defaultUser: "",
      hasPat: false,
    });
  }

  if (url.pathname === "/api/live") {
    if (request.method !== "GET") {
      return jsonResponse({ error: "Method not allowed." }, 405);
    }

    const username = url.searchParams.get("user")?.trim() ?? "";
    if (!username || !GITHUB_USERNAME_RE.test(username)) {
      return jsonResponse(
        { error: "Please enter a valid GitHub username." },
        400
      );
    }

    const userToken = request.headers.get("X-GitHub-Token")?.trim() ?? "";
    const serverToken = env.GITHUB_TOKEN?.trim() ?? "";
    const usingUserToken = userToken.length > 0;
    const token = usingUserToken ? userToken : serverToken;

    if (!token) {
      return jsonResponse(
        {
          error:
            "No server GitHub token is configured. Provide a read-only GitHub PAT in the token field to preview live data.",
        },
        400
      );
    }

    const lookbackMonths = parseMonthsParam(url.searchParams.get("months"));
    const requestedPrivate = url.searchParams.get("private") === "1";
    const includePrivateStats = usingUserToken && requestedPrivate;

    // Only cache public server-token responses on the Cloudflare edge.
    // Ignore `refresh=1` for shared server-token requests so anonymous callers cannot bypass cache.
    const cacheKeyUrl = new URL(url.origin);
    cacheKeyUrl.pathname = "/api/live";
    cacheKeyUrl.searchParams.set("user", username.toLowerCase());
    cacheKeyUrl.searchParams.set("months", String(lookbackMonths));
    const cacheRequest = new Request(cacheKeyUrl.toString(), { method: "GET" });

    if (!usingUserToken && edgeCache) {
      const cached = await edgeCache.match(cacheRequest);
      if (cached) {
        return cached;
      }
    }

    try {
      const raw: RawGitHubData = await fetcher({
        username,
        token,
        hasPat: usingUserToken,
        includePrivateStats,
        lookbackMonths,
      });

      const cacheHeader =
        usingUserToken || raw.isFallbackData
          ? "no-store"
          : `public, max-age=${PUBLIC_CACHE_TTL_SECONDS}`;

      const response = jsonResponse(
        {
          raw,
          warnings: raw.diagnostics.warnings,
        },
        200,
        cacheHeader
      );

      if (!usingUserToken && !raw.isFallbackData && edgeCache) {
        const putPromise = edgeCache.put(cacheRequest, response.clone());
        if (ctx) {
          ctx.waitUntil(putPromise);
        } else {
          await putPromise;
        }
      }

      return response;
    } catch {
      return jsonResponse(
        { error: "Failed to fetch live GitHub telemetry. Please try again." },
        502
      );
    }
  }

  return env.ASSETS.fetch(request);
}

export default {
  async fetch(
    request: Request,
    env: WorkerEnv,
    ctx: WorkerExecutionContext
  ): Promise<Response> {
    return handleWorkerRequest(request, env, ctx);
  },
};
