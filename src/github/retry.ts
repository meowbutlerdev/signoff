/**
 * Stop pagination gracefully before exhausting the hourly GitHub GraphQL quota
 * (1,000 points/hr for default GITHUB_TOKEN, 5,000 points/hr for PAT).
 */
export const RATE_LIMIT_FLOOR = 100;

export const GITHUB_USER_AGENT = "signoff-github-action/1.2.1";

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

export function isRetryableError(err: unknown): boolean {
  const msg =
    err instanceof Error
      ? err.message.toLowerCase()
      : String(err).toLowerCase();
  const isSecondaryRateLimit =
    msg.includes("secondary rate limit") || msg.includes("abuse detection");
  return (
    msg.includes("429") ||
    msg.includes("502") ||
    msg.includes("503") ||
    msg.includes("504") ||
    isSecondaryRateLimit ||
    msg.includes("econnreset") ||
    msg.includes("etimedout") ||
    msg.includes("fetch failed")
  );
}

export async function withRetry<T>(
  operation: () => Promise<T>,
  maxRetries = 2,
  baseDelayMs = 800
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries && isRetryableError(err)) {
        const delay = baseDelayMs * 2 ** attempt;
        console.warn(
          `[signoff] Transient GitHub API error (attempt ${attempt + 1}/${maxRetries + 1}), retrying in ${delay}ms...`
        );
        await sleep(delay);
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}
