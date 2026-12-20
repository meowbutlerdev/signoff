import type { AuditBadgeType } from "../types.js";

export interface AiCommitCandidate {
  id: string;
  headline: string;
}

export interface AiClassificationOutcome {
  badge: AuditBadgeType;
  isHardening: boolean;
}

const VALID_BADGES = new Set<AuditBadgeType>([
  "FIX",
  "REFACTOR",
  "HARDEN",
  "SECURITY",
]);

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

/**
 * Validates and normalizes an OpenAI-compatible base URL into a
 * `/chat/completions` endpoint URL.
 * Allows `https://` for any host and `http://` only for loopback addresses.
 */
export function resolveChatCompletionsUrl(baseUrl: string): string | null {
  const trimmed = baseUrl.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  const isHttps = parsed.protocol === "https:";
  const isLocalHttp =
    parsed.protocol === "http:" &&
    LOCAL_HOSTS.has(parsed.hostname.toLowerCase());
  if (!isHttps && !isLocalHttp) return null;

  const cleanPath = parsed.pathname.replace(/\/+$/, "");
  parsed.pathname = cleanPath.endsWith("/chat/completions")
    ? cleanPath
    : `${cleanPath}/chat/completions`;
  return parsed.toString();
}

/**
 * Strips optional Markdown code fences (e.g. ```json ... ```) returned by some
 * OpenAI-compatible providers before JSON parsing.
 */
export function stripJsonCodeFence(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/^```(?:json)?\s*\n?([\s\S]*?)\n?\s*```$/i);
  return match ? match[1].trim() : trimmed;
}

/**
 * Opt-in OpenAI-compatible Chat Completions batch classifier for ambiguous
 * public commits. Requires explicit `baseUrl`, `apiKey`, and `model` (no
 * hardcoded default provider). Never throws; gracefully returns an empty map
 * on missing config, invalid URL, or any network/provider error.
 */
export async function classifyUnmatchedWithAi(options: {
  candidates: AiCommitCandidate[];
  baseUrl: string;
  apiKey: string;
  model: string;
  timeoutMs?: number;
}): Promise<Map<string, AiClassificationOutcome>> {
  const results = new Map<string, AiClassificationOutcome>();
  const { candidates, timeoutMs = 8000 } = options;
  const baseUrl = options.baseUrl.trim();
  const apiKey = options.apiKey.trim();
  const model = options.model.trim();

  if (candidates.length === 0) return results;

  const missing: string[] = [];
  if (!baseUrl) missing.push("ai_base_url");
  if (!apiKey) missing.push("ai_api_key");
  if (!model) missing.push("ai_model");

  if (missing.length > 0) {
    console.warn(
      `[signoff] AI classifier is enabled, but required setting(s) are missing: ${missing.join(", ")}. Continuing without AI classification.`
    );
    return results;
  }

  const endpoint = resolveChatCompletionsUrl(baseUrl);
  if (!endpoint) {
    console.warn(
      `[signoff] Invalid ai_base_url ("${baseUrl}"). Must be a valid https:// URL (or http://localhost for local testing). Continuing without AI classification.`
    );
    return results;
  }

  const batch = candidates.slice(0, 20);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const prompt = [
      "Classify each git commit headline in any language.",
      "Determine whether it represents engineering hardening (bug fix, security fix, refactor, test, performance/reliability) vs regular feature/docs/chore.",
      'Return ONLY a JSON object with shape: {"items":[{"id":"...","isHardening":true|false,"badge":"FIX"|"REFACTOR"|"HARDEN"|"SECURITY"}]}',
      "Commits:",
      JSON.stringify(batch),
    ].join("\n");

    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "You are a strict software engineering commit classifier. Output valid JSON only.",
          },
          { role: "user", content: prompt },
        ],
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      let hint = "";
      if (response.status === 401 || response.status === 403) {
        hint = " Verify your ai_api_key secret and provider permissions.";
      } else if (response.status === 404) {
        hint = " Verify your ai_base_url and ai_model ID.";
      } else if (response.status === 429) {
        hint = " Provider rate limit or quota exceeded.";
      }
      console.warn(
        `[signoff] AI classifier returned HTTP ${response.status} from ${endpoint} for model "${model}".${hint} Continuing without AI classification.`
      );
      return results;
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawText = payload.choices?.[0]?.message?.content;
    if (!rawText) return results;

    const parsed = JSON.parse(stripJsonCodeFence(rawText)) as {
      items?: Array<{ id?: string; isHardening?: boolean; badge?: string }>;
    };

    for (const item of parsed.items ?? []) {
      if (!item.id || typeof item.isHardening !== "boolean") continue;
      const badge = VALID_BADGES.has(item.badge as AuditBadgeType)
        ? (item.badge as AuditBadgeType)
        : "HARDEN";
      results.set(item.id, { isHardening: item.isHardening, badge });
    }
  } catch (err) {
    // Graceful fallback: never break profile generation because of optional AI
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(`[signoff] AI classifier skipped due to error: ${msg}`);
  } finally {
    clearTimeout(timer);
  }

  return results;
}
