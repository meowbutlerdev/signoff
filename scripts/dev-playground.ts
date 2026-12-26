import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import {
  loadConfig,
  parseLookbackMonths,
  resolveGitHubToken,
} from "../src/config/loader.js";
import {
  fetchGitHubAuditData,
  resolveViewerLogin,
} from "../src/github/fetcher.js";
import type {
  LookbackMonths,
  ProfileConfig,
  RawGitHubData,
} from "../src/types.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const playgroundDir = path.join(rootDir, "playground");
const distDir = path.join(playgroundDir, "dist");

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8",
};

interface CacheEntry {
  fetchedAt: number;
  data: RawGitHubData;
}

const liveCache = new Map<string, CacheEntry>();
const LIVE_CACHE_TTL_MS = 2 * 60 * 1000;

async function buildPlaygroundBundle(): Promise<void> {
  fs.mkdirSync(distDir, { recursive: true });
  await build({
    entryPoints: [path.join(playgroundDir, "src/main.ts")],
    outfile: path.join(distDir, "app.js"),
    bundle: true,
    minify: false,
    sourcemap: true,
    format: "esm",
    platform: "browser",
    target: ["es2022"],
  });

  for (const asset of ["index.html", "styles.css"]) {
    fs.copyFileSync(path.join(playgroundDir, asset), path.join(distDir, asset));
  }
}

async function getLiveGitHubData(options: {
  username: string;
  token: string;
  hasPat: boolean;
  includePrivateStats: boolean;
  lookbackMonths: LookbackMonths;
  localConfig?: ProfileConfig;
  refresh: boolean;
}): Promise<RawGitHubData> {
  const {
    username,
    token,
    hasPat,
    includePrivateStats,
    lookbackMonths,
    localConfig,
    refresh,
  } = options;
  const cacheKey = `${username.toLowerCase()}:${includePrivateStats ? "priv" : "pub"}:${lookbackMonths}`;
  const cached = liveCache.get(cacheKey);
  if (!refresh && cached && Date.now() - cached.fetchedAt < LIVE_CACHE_TTL_MS) {
    return cached.data;
  }

  const data = await fetchGitHubAuditData({
    username,
    token,
    hasPat,
    includePrivateStats,
    lookbackMonths,
    customBadges: localConfig?.customBadges ?? [],
    hardeningKeywords: localConfig?.hardeningKeywords ?? [],
    excludeKeywords: localConfig?.excludeKeywords ?? [],
  });
  liveCache.set(cacheKey, { fetchedAt: Date.now(), data });
  return data;
}

function sendJson(
  res: http.ServerResponse,
  status: number,
  payload: unknown
): void {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

async function start(): Promise<void> {
  await buildPlaygroundBundle();

  const PORT = Number(process.env.PORT ?? 4173);
  const { token, hasPat } = resolveGitHubToken(process.env);
  let defaultUser =
    process.env.SIGNOFF_USERNAME?.trim() ||
    process.env.GITHUB_REPOSITORY_OWNER?.trim() ||
    "";

  if (token && !defaultUser) {
    const detected = await resolveViewerLogin(token);
    if (detected) {
      defaultUser = detected;
      console.log(
        `[signoff] Auto-detected GitHub viewer from token: @${detected}`
      );
    }
  }

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", `http://localhost:${PORT}`);

      if (url.pathname === "/api/capabilities") {
        sendJson(res, 200, {
          liveAvailable: Boolean(token),
          defaultUser,
          hasPat,
        });
        return;
      }

      if (url.pathname === "/api/live") {
        if (!token) {
          sendJson(res, 400, {
            error:
              'GITHUB_TOKEN is not set. Run `export GITHUB_TOKEN="$(gh auth token)" && npm run dev` to test live GitHub data.',
          });
          return;
        }

        const requestedUser =
          url.searchParams.get("user")?.trim() || defaultUser;
        if (!requestedUser) {
          sendJson(res, 400, { error: "Please enter a GitHub username." });
          return;
        }

        let localConfig: ProfileConfig | undefined;
        try {
          localConfig = loadConfig();
        } catch {
          localConfig = undefined;
        }

        const includePrivateStats = url.searchParams.get("private") === "1";
        const lookbackMonths = parseLookbackMonths(
          url.searchParams.get("months") ?? undefined,
          12
        );
        const refresh = url.searchParams.get("refresh") === "1";

        const raw = await getLiveGitHubData({
          username: requestedUser,
          token,
          hasPat,
          includePrivateStats,
          lookbackMonths,
          localConfig,
          refresh,
        });

        console.log(
          `[signoff dev] LIVE @${raw.username} (private=${includePrivateStats}, months=${lookbackMonths}, repos=${raw.solo.inspectedReposCount}, commits=${raw.solo.inspectedCommits})`
        );

        sendJson(res, 200, {
          raw,
          warnings: raw.diagnostics.warnings,
        });
        return;
      }

      // Serve static playground assets (rebuild HTML/CSS on root request for quick local iteration)
      if (url.pathname === "/" || url.pathname === "/index.html") {
        await buildPlaygroundBundle();
      }

      const relPath =
        url.pathname === "/" ? "index.html" : url.pathname.replace(/^\/+/, "");
      const safePath = path.resolve(distDir, relPath);
      if (
        (safePath !== distDir && !safePath.startsWith(distDir + path.sep)) ||
        !fs.existsSync(safePath)
      ) {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Not found");
        return;
      }

      const ext = path.extname(safePath).toLowerCase();
      res.writeHead(200, {
        "Content-Type": MIME_TYPES[ext] ?? "application/octet-stream",
      });
      res.end(fs.readFileSync(safePath));
    } catch (err) {
      console.error("[signoff dev] Request error:", err);
      sendJson(res, 500, {
        error:
          "Internal server error. Check the local dev server console for details.",
      });
    }
  });

  const HOST = process.env.HOST?.trim() || "127.0.0.1";
  server.listen(PORT, HOST, () => {
    console.log(
      `[signoff] Playground dev server running at http://${HOST}:${PORT}`
    );
    if (token) {
      console.log(
        `[signoff] Live GitHub API mode ENABLED${defaultUser ? ` (default: @${defaultUser})` : ""}`
      );
    } else {
      console.log(
        `[signoff] Mock mode active. Pass GITHUB_TOKEN to enable Live GitHub testing: export GITHUB_TOKEN="$(gh auth token)" && npm run dev`
      );
    }
  });
}

start().catch((err) => {
  console.error("[signoff] Failed to start playground dev server:", err);
  process.exitCode = 1;
});
