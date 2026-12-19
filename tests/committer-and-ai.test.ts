import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { classifyUnmatchedWithGitHubModels } from "../src/classifier/ai-models.js";
import { autoCommitChanges } from "../src/git/committer.js";
import { isRetryableError, withRetry } from "../src/github/retry.js";

describe("Auto Committer (src/git/committer.ts)", () => {
  it("skips immediately when dryRun is true", () => {
    const res = autoCommitChanges({
      cwd: os.tmpdir(),
      outputDir: "assets/signoff",
      readmePath: "README.md",
      commitMessage: "chore: test",
      dryRun: true,
    });
    expect(res).toEqual({ committed: false, reason: "dry-run enabled" });
  });

  it("returns gracefully when cwd is not a git repository", () => {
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

describe("GitHub Models AI Classifier (src/classifier/ai-models.ts)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns empty map without network calls when token or candidates are empty", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const r1 = await classifyUnmatchedWithGitHubModels({
      candidates: [{ id: "1", headline: "tweak lock" }],
      token: "",
      model: "openai/gpt-4o-mini",
    });
    const r2 = await classifyUnmatchedWithGitHubModels({
      candidates: [],
      token: "ghs_test",
      model: "openai/gpt-4o-mini",
    });
    expect(r1.size).toBe(0);
    expect(r2.size).toBe(0);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("parses valid JSON responses and normalizes unknown badges to HARDEN", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  items: [
                    { id: "c1", isHardening: true, badge: "SECURITY" },
                    { id: "c2", isHardening: true, badge: "UNKNOWN_TAG" },
                    { id: "c3", isHardening: false, badge: "FIX" },
                  ],
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const out = await classifyUnmatchedWithGitHubModels({
      candidates: [
        { id: "c1", headline: "rotate signing key" },
        { id: "c2", headline: "stabilize worker queue" },
        { id: "c3", headline: "add dark banner" },
      ],
      token: "ghs_test",
      model: "openai/gpt-4o-mini",
    });

    expect(out.get("c1")).toEqual({ isHardening: true, badge: "SECURITY" });
    expect(out.get("c2")).toEqual({ isHardening: true, badge: "HARDEN" });
    expect(out.get("c3")).toEqual({ isHardening: false, badge: "FIX" });
  });

  it("falls back gracefully on HTTP 403 or network error without throwing", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response("Forbidden", { status: 403 })
    );

    const out403 = await classifyUnmatchedWithGitHubModels({
      candidates: [{ id: "c1", headline: "tighten timeout" }],
      token: "ghs_test",
      model: "openai/gpt-4o-mini",
    });
    expect(out403.size).toBe(0);
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining("permissions: models: read")
    );

    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new Error("network down"));
    const outErr = await classifyUnmatchedWithGitHubModels({
      candidates: [{ id: "c1", headline: "tighten timeout" }],
      token: "ghs_test",
      model: "openai/gpt-4o-mini",
    });
    expect(outErr.size).toBe(0);
  });
});

describe("Retry Helper (src/github/retry.ts)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("identifies retryable transient errors vs non-retryable errors", () => {
    expect(isRetryableError(new Error("HTTP 503 Service Unavailable"))).toBe(true);
    expect(isRetryableError(new Error("HTTP 429 Too Many Requests"))).toBe(true);
    expect(isRetryableError(new Error("ECONNRESET"))).toBe(true);
    expect(
      isRetryableError(new Error("You have exceeded a secondary rate limit"))
    ).toBe(true);
    expect(isRetryableError(new Error("GraphQL rate limit exceeded"))).toBe(false);
    expect(isRetryableError(new Error("HTTP 404 Not Found"))).toBe(false);
  });

  it("retries transient errors and succeeds on subsequent attempt", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    let attempts = 0;
    const result = await withRetry(
      async () => {
        attempts += 1;
        if (attempts < 2) throw new Error("502 Bad Gateway");
        return "ok";
      },
      2,
      1
    );
    expect(result).toBe("ok");
    expect(attempts).toBe(2);
  });

  it("rethrows non-retryable errors immediately without retrying", async () => {
    let attempts = 0;
    await expect(
      withRetry(
        async () => {
          attempts += 1;
          throw new Error("401 Unauthorized");
        },
        2,
        1
      )
    ).rejects.toThrow("401 Unauthorized");
    expect(attempts).toBe(1);
  });
});
