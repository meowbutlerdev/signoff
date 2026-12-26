import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  classifyUnmatchedWithAi,
  resolveChatCompletionsUrl,
  stripJsonCodeFence,
} from "../src/classifier/ai-models.js";
import { autoCommitChanges } from "../src/git/committer.js";
import { isRetryableError, withRetry } from "../src/github/retry.js";

const OPENAI_BASE = "https://api.openai.com/v1";
const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta/openai";
const GROQ_BASE = "https://api.groq.com/openai/v1";
const OPENROUTER_BASE = "https://openrouter.ai/api/v1";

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

describe("OpenAI-Compatible AI Classifier (src/classifier/ai-models.ts)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("normalizes OpenAI-compatible base URLs and rejects insecure non-local HTTP URLs", () => {
    expect(resolveChatCompletionsUrl(OPENAI_BASE)).toBe(
      `${OPENAI_BASE}/chat/completions`
    );
    expect(resolveChatCompletionsUrl(`${GEMINI_BASE}/`)).toBe(
      `${GEMINI_BASE}/chat/completions`
    );
    expect(
      resolveChatCompletionsUrl(`${OPENROUTER_BASE}/chat/completions`)
    ).toBe(`${OPENROUTER_BASE}/chat/completions`);

    const localOllama = ["http:", "", "localhost:11434", "v1"].join("/");
    expect(resolveChatCompletionsUrl(localOllama)).toBe(
      `${localOllama}/chat/completions`
    );

    const loopback = ["http:", "", "127.0.0.1:8080", "v1"].join("/");
    expect(resolveChatCompletionsUrl(loopback)).toBe(
      `${loopback}/chat/completions`
    );

    const insecureHttpUrl = ["http:", "", "remote.invalid", "v1"].join("/");
    expect(resolveChatCompletionsUrl(insecureHttpUrl)).toBeNull();
    expect(resolveChatCompletionsUrl("not-a-url")).toBeNull();
    expect(resolveChatCompletionsUrl("")).toBeNull();
  });

  it("strips Markdown JSON code fences cleanly", () => {
    expect(stripJsonCodeFence('```json\n{"items":[]}\n```')).toBe(
      '{"items":[]}'
    );
    expect(stripJsonCodeFence('{"items":[]}')).toBe('{"items":[]}');
  });

  it("returns empty map without network calls when candidates or required settings are missing", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const rEmptyCandidates = await classifyUnmatchedWithAi({
      candidates: [],
      baseUrl: OPENAI_BASE,
      apiKey: "sk-test",
      model: "gpt-4o-mini",
    });
    expect(rEmptyCandidates.size).toBe(0);
    expect(warnSpy).not.toHaveBeenCalled();

    const rMissing = await classifyUnmatchedWithAi({
      candidates: [{ id: "1", headline: "tweak lock" }],
      baseUrl: "",
      apiKey: "",
      model: "",
    });
    expect(rMissing.size).toBe(0);
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining("ai_base_url, ai_api_key, ai_model")
    );

    const insecureHttpUrl = ["http:", "", "remote.invalid", "v1"].join("/");
    const rBadUrl = await classifyUnmatchedWithAi({
      candidates: [{ id: "1", headline: "tweak lock" }],
      baseUrl: insecureHttpUrl,
      apiKey: "sk-test",
      model: "gpt-4o-mini",
    });
    expect(rBadUrl.size).toBe(0);
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining("Invalid ai_base_url")
    );

    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("parses valid JSON responses (including fenced JSON) and normalizes unknown badges to HARDEN", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: [
                  "```json",
                  JSON.stringify({
                    items: [
                      { id: "c1", isHardening: true, badge: "SECURITY" },
                      { id: "c2", isHardening: true, badge: "UNKNOWN_TAG" },
                      { id: "c3", isHardening: false, badge: "FIX" },
                    ],
                  }),
                  "```",
                ].join("\n"),
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const out = await classifyUnmatchedWithAi({
      candidates: [
        { id: "c1", headline: "rotate signing key" },
        { id: "c2", headline: "stabilize worker queue" },
        { id: "c3", headline: "add dark banner" },
      ],
      baseUrl: GEMINI_BASE,
      apiKey: "AIza-test",
      model: "gemini-2.5-flash",
    });

    expect(fetchSpy).toHaveBeenCalledWith(
      `${GEMINI_BASE}/chat/completions`,
      expect.objectContaining({
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer AIza-test",
        },
      })
    );
    expect(out.get("c1")).toEqual({ isHardening: true, badge: "SECURITY" });
    expect(out.get("c2")).toEqual({ isHardening: true, badge: "HARDEN" });
    expect(out.get("c3")).toEqual({ isHardening: false, badge: "FIX" });
  });

  it("falls back gracefully on HTTP 401/403/404/429 or network error without throwing", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response("Unauthorized", { status: 401 })
    );

    const out401 = await classifyUnmatchedWithAi({
      candidates: [{ id: "c1", headline: "tighten timeout" }],
      baseUrl: GROQ_BASE,
      apiKey: "gsk_bad",
      model: "openai/gpt-oss-20b",
    });
    expect(out401.size).toBe(0);
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining("Verify your ai_api_key secret")
    );

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response("Not Found", { status: 404 })
    );
    const out404 = await classifyUnmatchedWithAi({
      candidates: [{ id: "c1", headline: "tighten timeout" }],
      baseUrl: GROQ_BASE,
      apiKey: "gsk_ok",
      model: "missing-model",
    });
    expect(out404.size).toBe(0);
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining("Verify your ai_base_url and ai_model ID")
    );

    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(
      new Error("network down")
    );
    const outErr = await classifyUnmatchedWithAi({
      candidates: [{ id: "c1", headline: "tighten timeout" }],
      baseUrl: GROQ_BASE,
      apiKey: "gsk_ok",
      model: "openai/gpt-oss-20b",
    });
    expect(outErr.size).toBe(0);
  });
});

describe("Retry Helper (src/github/retry.ts)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("identifies retryable transient errors vs non-retryable errors", () => {
    expect(isRetryableError(new Error("HTTP 503 Service Unavailable"))).toBe(
      true
    );
    expect(isRetryableError(new Error("HTTP 429 Too Many Requests"))).toBe(
      true
    );
    expect(isRetryableError(new Error("ECONNRESET"))).toBe(true);
    expect(
      isRetryableError(new Error("You have exceeded a secondary rate limit"))
    ).toBe(true);
    expect(isRetryableError(new Error("GraphQL rate limit exceeded"))).toBe(
      false
    );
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
