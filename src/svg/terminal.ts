import { getAccentColor, getTheme } from "../theme/tokens.js";
import {
  LAYOUT_WIDTHS,
  type AnalyzedProfile,
  type KpiAccentKey,
  type ThemeMode,
} from "../types.js";
import { optimizeSvg } from "./optimizer.js";
import {
  escapeXml,
  formatNumber as fmt,
  formatReleaseRepoTag,
  renderGpgStampPill,
  renderSvgDocument,
  truncateMono,
} from "./primitives.js";

interface TerminalLine {
  key: string;
  summary: string;
  accent: KpiAccentKey;
}

function buildTerminalLines(profile: AnalyzedProfile): TerminalLine[] {
  const { guardrails: g, verification: v } = profile;
  const lines: TerminalLine[] = [];

  if (g.inspectedRepos > 0 && g.guardrailedRepos > 0) {
    lines.push({
      key: "guardrails",
      summary: `${g.coverageRatio}% (${g.guardrailedRepos}/${g.inspectedRepos} repos)  [ci:${g.reposWithCi} tests:${g.reposWithTests} ai:${g.reposWithAiGuardrails}]`,
      accent: "emerald",
    });
  }

  if (v.prReviews > 0) {
    const sub =
      v.substantiveReviewRatio !== null && v.substantiveReviewRatio > 0
        ? ` (${v.substantiveReviewRatio}% substantive)`
        : "";
    lines.push({
      key: "reviews",
      summary: `${fmt(v.prReviews)} PR ${v.prReviews === 1 ? "review" : "reviews"}${sub}`,
      accent: "emerald",
    });
  }

  if (v.mergedPrs > 0) {
    const sub =
      v.externalMergedPrs > 0
        ? ` (${fmt(v.externalMergedPrs)} team/OSS)`
        : " (personal repos)";
    lines.push({
      key: "merged_prs",
      summary: `${fmt(v.mergedPrs)} merged ${v.mergedPrs === 1 ? "PR" : "PRs"}${sub}`,
      accent: "cyan",
    });
  }

  if (v.shippedReleases > 0) {
    let releaseSummary: string;
    if (
      v.releaseReposCount === 1 &&
      v.latestPublicReleaseTag &&
      v.latestPublicReleaseRepo
    ) {
      const repoTag = formatReleaseRepoTag(
        v.latestPublicReleaseRepo,
        v.latestPublicReleaseTag,
        32,
        "@"
      );
      releaseSummary = `${fmt(v.shippedReleases)} shipped · ${repoTag}`;
    } else if (v.latestPublicReleaseTag && v.latestPublicReleaseRepo) {
      const repoTag = formatReleaseRepoTag(
        v.latestPublicReleaseRepo,
        v.latestPublicReleaseTag,
        24,
        "@"
      );
      releaseSummary = `${fmt(v.shippedReleases)} shipped across ${fmt(v.releaseReposCount)} ${v.releaseReposCount === 1 ? "repo" : "repos"} · latest ${repoTag}`;
    } else {
      releaseSummary = `${fmt(v.shippedReleases)} shipped across ${fmt(v.releaseReposCount)} ${v.releaseReposCount === 1 ? "repo" : "repos"}`;
    }
    lines.push({
      key: "releases",
      summary: releaseSummary,
      accent: "indigo",
    });
  }

  if (v.ciChecksPassed > 0) {
    const rate = v.ciPassRate !== null ? ` (${v.ciPassRate.toFixed(1)}% pass)` : "";
    lines.push({
      key: "ci_checks",
      summary: `${fmt(v.ciChecksPassed)}/${fmt(v.ciChecksTotal)} passed${rate}`,
      accent: "teal",
    });
  }

  if (v.inspectedCommits > 0 && v.hardeningCommits > 0) {
    lines.push({
      key: "hygiene",
      summary: `${v.hardeningRatio}% hardening (${fmt(v.fixAndSecurityCommits)} fix/sec, ${fmt(v.refactorAndHardenCommits)} refactor)`,
      accent: "amber",
    });
  }

  if (v.hasLocalVerifiedSignature) {
    lines.push({
      key: "signature",
      summary: "GPG/SSH local commit signature verified",
      accent: "emerald",
    });
  }

  if (lines.length === 0) {
    lines.push({
      key: "status",
      summary: "awaiting verified GitHub activity in current window",
      accent: "cyan",
    });
  }

  return lines;
}

export function renderTerminalSvg(
  profile: AnalyzedProfile,
  mode: ThemeMode
): string {
  const theme = getTheme(mode, profile.colors);
  const width = LAYOUT_WIDTHS.terminal; // 720
  const padX = 18;
  const showPeriod = profile.periodDisplay.includes("card");

  const lines = buildTerminalLines(profile);
  const lineHeight = 25;
  const headerH = 36;
  const cmdBlockH = 44;
  const footerH = 44;
  const height = headerH + cmdBlockH + lines.length * lineHeight + footerH;

  const windowFlag =
    showPeriod
      ? profile.lookbackMonths === "all"
        ? " --window=all"
        : ` --window=${profile.lookbackMonths}m`
      : "";
  const privateFlag = profile.includePrivateStats ? " --private" : "";
  const cmdText = `$ signoff audit @${profile.username}${windowFlag}${privateFlag}`;

  const gpgSvg = profile.verification.hasLocalVerifiedSignature
    ? renderGpgStampPill({
        rightX: width - padX,
        y: 7,
        theme,
        height: 22,
      }).svg
    : "";

  const startY = headerH + 48;
  const linesSvg = lines
    .map((line, idx) => {
      const ly = startY + idx * lineHeight;
      const accent = getAccentColor(theme, line.accent);
      const isPlaceholder = line.key === "status";
      const icon = isPlaceholder ? "•" : "✓";
      return `
    <g class="settle d${Math.min(5, idx + 1)}">
      <text x="${padX + 4}" y="${ly}" class="mono" font-size="12" font-weight="700" fill="${accent.fg}">${icon}</text>
      <text x="${padX + 20}" y="${ly}" class="mono" font-size="11.5" font-weight="700" fill="${theme.textSecondary}">${escapeXml(line.key.padEnd(11, " "))}</text>
      <text x="${padX + 120}" y="${ly}" class="mono" font-size="11.5" fill="${theme.textPrimary}">${escapeXml(truncateMono(line.summary, 62))}</text>
    </g>`;
    })
    .join("");

  const footerY = height - 16;
  const footerRight = showPeriod
    ? `${profile.scopeLabel} · ${profile.periodLabel}`
    : profile.scopeLabel;
  const statusShort = truncateMono(profile.statusText.toUpperCase(), 26);

  const body = `
  <!-- Terminal Chrome Bar -->
  <rect x="1" y="1" width="${width - 2}" height="${headerH}" rx="7" fill="${theme.bgCard}"/>
  <rect x="1" y="${headerH - 6}" width="${width - 2}" height="7" fill="${theme.bgCard}"/>
  <line x1="1" y1="${headerH}" x2="${width - 1}" y2="${headerH}" stroke="${theme.border}" stroke-width="1"/>

  <g class="settle d1">
    <circle cx="${padX + 2}" cy="18" r="4.5" fill="${theme.crimson}" opacity="0.8"/>
    <circle cx="${padX + 18}" cy="18" r="4.5" fill="${theme.amber}" opacity="0.8"/>
    <circle cx="${padX + 34}" cy="18" r="4.5" fill="${theme.emerald}" opacity="0.85"/>
    <text x="${padX + 54}" y="22" class="mono" font-size="11.5" font-weight="600" fill="${theme.textSecondary}">${escapeXml(`${truncateMono(profile.displayName, 40)} — Signoff`)}</text>
  </g>
  ${gpgSvg}

  <!-- Command Prompt -->
  <g class="settle d1">
    <text x="${padX + 4}" y="${headerH + 24}" class="mono" font-size="12" font-weight="700" fill="${theme.cyan}">${escapeXml(truncateMono(cmdText, 72))}</text>
  </g>

  <!-- Dynamic Non-Zero Audit Output Lines -->
  ${linesSvg}

  <!-- Footer Status Line -->
  <line x1="${padX}" y1="${height - 36}" x2="${width - padX}" y2="${height - 36}" stroke="${theme.borderMuted}" stroke-width="1"/>
  <g class="settle d5">
    <circle cx="${padX + 6}" cy="${footerY - 3.5}" r="3" fill="${theme.emerald}"/>
    <text x="${padX + 16}" y="${footerY}" class="mono" font-size="10.5" font-weight="600" fill="${theme.textSecondary}">${escapeXml(statusShort)}</text>
    <text x="${width - padX}" y="${footerY}" text-anchor="end" class="mono" font-size="10.2" fill="${theme.textMuted}">${escapeXml(footerRight)}</text>
  </g>
`;

  const rawSvg = renderSvgDocument({
    width,
    height,
    title: `${profile.displayName} (@${profile.username}) — CLI Audit Terminal`,
    desc: `CLI audit output summary showing non-zero verified engineering metrics for @${profile.username}`,
    theme,
    body,
  });

  return optimizeSvg(rawSvg);
}
