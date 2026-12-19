/**
 * Returns true only for valid local GPG/SSH signatures, excluding commits
 * auto-signed by GitHub's Web UI (e.g. merge/revert buttons).
 */
export function isLocalVerifiedSignature(
  signature?: { isValid?: boolean; wasSignedByGitHub?: boolean } | null
): boolean {
  return Boolean(signature?.isValid && !signature?.wasSignedByGitHub);
}

/**
 * Formats repository label for audit-log entries:
 * - User's own repository -> `repo`
 * - External / organization repository -> `owner/repo`
 */
export function formatAuditRepoLabel(
  repoName: string | null | undefined,
  nameWithOwner: string | null | undefined,
  ownerLogin: string | null | undefined,
  username: string
): string {
  const inferredOwner =
    ownerLogin ||
    (nameWithOwner && nameWithOwner.includes("/")
      ? nameWithOwner.split("/")[0]
      : "");
  if (
    inferredOwner &&
    inferredOwner.toLowerCase() !== username.toLowerCase() &&
    nameWithOwner
  ) {
    return nameWithOwner;
  }
  return (
    repoName ||
    (nameWithOwner && nameWithOwner.includes("/")
      ? nameWithOwner.split("/")[1]
      : nameWithOwner) ||
    username
  );
}

export function subtractMonthsUtc(date: Date, months: number): Date {
  const result = new Date(date.getTime());
  const originalDay = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() - months);
  const lastDayOfTargetMonth = new Date(
    Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)
  ).getUTCDate();
  result.setUTCDate(Math.min(originalDay, lastDayOfTargetMonth));
  return result;
}

/**
 * Splits [from, to] into <= 364-day windows (newest first) to satisfy
 * GitHub GraphQL contributionsCollection's 1-year maximum span per query.
 */
export function buildYearlyWindows(
  from: Date,
  to: Date
): Array<{ fromIso: string; toIso: string }> {
  const windows: Array<{ fromIso: string; toIso: string }> = [];
  const maxSpanMs = 364 * 24 * 60 * 60 * 1000;
  let cursorEnd = to.getTime();
  const startMs = from.getTime();

  while (cursorEnd > startMs) {
    const cursorStart = Math.max(startMs, cursorEnd - maxSpanMs);
    windows.push({
      fromIso: new Date(cursorStart).toISOString(),
      toIso: new Date(cursorEnd).toISOString(),
    });
    cursorEnd = cursorStart - 1000;
  }

  return windows;
}

export function toYearMonth(isoDate: string | null | undefined): string {
  if (!isoDate || isoDate.length < 7) {
    return new Date().toISOString().slice(0, 7);
  }
  return isoDate.slice(0, 7);
}

export function toYearMonthDay(
  isoDate: string | null | undefined
): string | null {
  if (!isoDate || isoDate.length < 10) return null;
  return isoDate.slice(0, 10);
}

/**
 * Returns a 7-char lowercase commit hash, or a deterministic FNV-1a 32-bit
 * synthetic hash when no commit SHA is available.
 */
export function shortHash(
  value: string | null | undefined,
  fallbackSeed: string
): string {
  if (value && value.length >= 7) return value.slice(0, 7).toLowerCase();
  let h = 2166136261;
  for (let i = 0; i < fallbackSeed.length; i++) {
    h ^= fallbackSeed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(7, "0").slice(0, 7);
}

export function mergeTreeEntries<T extends { name: string }>(
  baseEntries: T[],
  overrideEntries: T[]
): T[] {
  const byName = new Map<string, T>();
  for (const entry of baseEntries) {
    byName.set(entry.name, entry);
  }
  for (const entry of overrideEntries) {
    byName.set(entry.name, entry);
  }
  return Array.from(byName.values());
}
