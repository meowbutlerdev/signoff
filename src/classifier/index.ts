import type { AuditBadgeType, CustomBadgeRule } from "../types.js";
import {
  DEFAULT_EXCLUDE_PATTERNS,
  GITMOJI_TO_BADGE,
  LABEL_TO_BADGE,
  MULTILINGUAL_LEXICON,
} from "./lexicon.js";

export interface ClassifyInput {
  title: string;
  labels?: string[];
  fallbackBadge?: AuditBadgeType;
  customBadges?: CustomBadgeRule[];
  customHardeningKeywords?: string[];
  customExcludeKeywords?: string[];
}

export interface ClassificationResult {
  isHardening: boolean;
  badge: AuditBadgeType;
  matchedBy:
    | "excluded"
    | "custom-badge"
    | "label"
    | "gitmoji"
    | "issue-link"
    | "custom-keyword"
    | "lexicon"
    | "none";
}

const ISSUE_CLOSING_REGEX = /\b(close[sd]?|fix(e[sd])?|resolve[sd]?)\s+#\d+\b/i;

function containsAnyKeyword(textLower: string, keywords: string[]): boolean {
  for (const raw of keywords) {
    const kw = raw.trim().toLowerCase();
    if (kw.length === 0) continue;
    if (textLower.includes(kw)) {
      return true;
    }
    // Support scoped conventional prefixes: keyword "perf:" also matches "perf(db):"
    if (kw.endsWith(":") && kw.length > 1) {
      const stem = kw.slice(0, -1).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      if (new RegExp(`\\b${stem}\\([^)]+\\):`).test(textLower)) {
        return true;
      }
    }
  }
  return false;
}

/**
 * 3-Stage Deterministic Commit/PR Classifier:
 *  Stage 0: Exclusion filter (typos, docs, comments, user exclude_keywords)
 *  Stage 1: Custom badge rules + Language-agnostic signals (PR/Issue labels, Gitmoji)
 *  Stage 2: User custom hardening_keywords (from profile.config.yml)
 *  Stage 3: Multilingual lexicon (EN / KO / JA / ZH) + Issue-closing links
 */
export function classifyEngineeringWork(
  input: ClassifyInput
): ClassificationResult {
  const title = input.title.trim();
  const titleLower = title.toLowerCase();
  const fallback = input.fallbackBadge ?? "FIX";
  const labels = (input.labels ?? []).map((l) => l.trim().toLowerCase());
  const customBadges = input.customBadges ?? [];
  const customHardening = input.customHardeningKeywords ?? [];
  const customExclude = input.customExcludeKeywords ?? [];

  // 0) User-defined explicit exclude keywords always take top priority
  if (containsAnyKeyword(titleLower, customExclude)) {
    return { isHardening: false, badge: fallback, matchedBy: "excluded" };
  }

  // 1) User-defined custom badge rules (checked against title and PR labels)
  for (const rule of customBadges) {
    const matchedTitle = containsAnyKeyword(titleLower, rule.keywords);
    const matchedLabel = labels.some((l) =>
      containsAnyKeyword(l, rule.keywords)
    );
    if (matchedTitle || matchedLabel) {
      return {
        isHardening: true,
        badge: rule.name.toUpperCase(),
        matchedBy: "custom-badge",
      };
    }
  }

  // 2) Check language-agnostic security labels/emojis before default exclusion (security always counts)
  for (const label of labels) {
    if (LABEL_TO_BADGE[label] === "SECURITY") {
      return { isHardening: true, badge: "SECURITY", matchedBy: "label" };
    }
  }
  for (const entry of GITMOJI_TO_BADGE) {
    if (
      entry.badge === "SECURITY" &&
      entry.emojis.some((e) => title.includes(e))
    ) {
      return { isHardening: true, badge: "SECURITY", matchedBy: "gitmoji" };
    }
  }

  // 3) User custom hardening keywords take priority over default exclusions
  if (containsAnyKeyword(titleLower, customHardening)) {
    return { isHardening: true, badge: "HARDEN", matchedBy: "custom-keyword" };
  }

  // 4) Stage 0: Default exclusion patterns (typos, docs, README, comments)
  for (const pattern of DEFAULT_EXCLUDE_PATTERNS) {
    if (pattern.test(title)) {
      return { isHardening: false, badge: fallback, matchedBy: "excluded" };
    }
  }

  // 4) Stage 1: Language-agnostic signals (PR/Issue labels, Gitmoji)
  for (const label of labels) {
    const mapped = LABEL_TO_BADGE[label];
    if (mapped) {
      return { isHardening: true, badge: mapped, matchedBy: "label" };
    }
  }

  for (const entry of GITMOJI_TO_BADGE) {
    if (entry.emojis.some((e) => title.includes(e))) {
      return { isHardening: true, badge: entry.badge, matchedBy: "gitmoji" };
    }
  }

  // 5) Stage 3: Multilingual lexicon (EN / KO / JA / ZH)
  for (const bucket of MULTILINGUAL_LEXICON) {
    for (const regex of bucket.en) {
      if (regex.test(title)) {
        return { isHardening: true, badge: bucket.badge, matchedBy: "lexicon" };
      }
    }
    for (const root of bucket.cjk) {
      if (titleLower.includes(root.toLowerCase())) {
        return { isHardening: true, badge: bucket.badge, matchedBy: "lexicon" };
      }
    }
  }

  // 6) Issue-closing link fallback (e.g., "Closes #42")
  if (ISSUE_CLOSING_REGEX.test(title)) {
    return { isHardening: true, badge: "FIX", matchedBy: "issue-link" };
  }

  return { isHardening: false, badge: fallback, matchedBy: "none" };
}
