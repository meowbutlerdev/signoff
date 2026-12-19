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

/**
 * Opt-in GitHub Models batch classifier for ambiguous/unclassified commits.
 * Uses the user's existing GITHUB_TOKEN — zero external API keys required.
 * Never throws; gracefully returns an empty map on any network/auth error.
 */
export async function classifyUnmatchedWithGitHubModels(options: {
  candidates: AiCommitCandidate[];
  token: string;
  model: string;
  timeoutMs?: number;
}): Promise<Map<string, AiClassificationOutcome>> {
  const results = new Map<string, AiClassificationOutcome>();
  const { candidates, token, model, timeoutMs = 8000 } = options;

  if (!token || candidates.length === 0) return results;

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

    const response = await fetch(
      "https://models.github.ai/inference/chat/completions",
      {
        method: "POST",
        headers: {
          Accept: "application/vnd.github+json",
          "Content-Type": "application/json",
          "X-GitHub-Api-Version": "2022-11-28",
          Authorization: `Bearer ${token}`,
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
      }
    );

    if (!response.ok) {
      const hint =
        response.status === 401 || response.status === 403
          ? " Ensure your workflow grants `permissions: models: read`."
          : "";
      console.warn(
        `[signoff] GitHub Models AI classifier returned HTTP ${response.status} for model "${model}".${hint} Continuing without AI classification.`
      );
      return results;
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawText = payload.choices?.[0]?.message?.content;
    if (!rawText) return results;

    const parsed = JSON.parse(rawText) as {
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
    console.warn(
      `[signoff] GitHub Models AI classifier skipped due to error: ${msg}`
    );
  } finally {
    clearTimeout(timer);
  }

  return results;
}
