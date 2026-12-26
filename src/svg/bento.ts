import { getAccentColor, getTheme } from "../theme/tokens.js";
import {
  type AnalyzedProfile,
  type KpiAccentKey,
  LAYOUT_WIDTHS,
  type ThemeMode,
} from "../types.js";
import { optimizeSvg } from "./optimizer.js";
import {
  escapeXml,
  formatNumber as fmt,
  formatReleaseRepoTag,
  measureMonoPx,
  renderGpgStampPill,
  renderRuleChips,
  renderSvgDocument,
  truncateMono,
} from "./primitives.js";

interface BentoSignal {
  key: string;
  active: boolean;
  priority: number;
  label: string;
  value: string;
  sublabel: string;
  accent: KpiAccentKey;
}

function buildBentoCandidates(profile: AnalyzedProfile): BentoSignal[] {
  const { verification: v } = profile;

  const reviewSub =
    v.substantiveReviewRatio !== null && v.substantiveReviewRatio > 0
      ? `${v.substantiveReviewRatio}% changes/comments`
      : "peer & team reviews";

  // Show repo + tag only when releases come from a single public repo; otherwise show repo count
  const releaseSub =
    v.releaseReposCount === 1 &&
    v.latestPublicReleaseTag &&
    v.latestPublicReleaseRepo
      ? formatReleaseRepoTag(
          v.latestPublicReleaseRepo,
          v.latestPublicReleaseTag,
          28,
          " "
        )
      : v.releaseReposCount > 0
        ? `across ${fmt(v.releaseReposCount)} ${v.releaseReposCount === 1 ? "repo" : "repos"}`
        : "published releases";

  const ciSub =
    v.ciPassRate !== null && v.ciChecksTotal > 0
      ? `${v.ciPassRate.toFixed(1)}% pass · of ${fmt(v.ciChecksTotal)}`
      : v.ciChecksTotal > 0
        ? `of ${fmt(v.ciChecksTotal)} checks`
        : "verified builds";

  const mergedPrSub =
    v.externalMergedPrs > 0 && v.externalMergedPrs < v.mergedPrs
      ? `${fmt(v.externalMergedPrs)} team/OSS`
      : v.externalMergedPrs > 0 && v.externalMergedPrs === v.mergedPrs
        ? "all team/OSS"
        : "personal repos";

  const hardeningSub = `${fmt(v.hardeningCommits)}/${fmt(v.inspectedCommits)} commits`;
  const signedSub =
    v.signedCommitsRatio !== null
      ? `${v.signedCommitsRatio}% GPG/SSH`
      : "GPG/SSH signed";

  return [
    {
      key: "pr_reviews",
      active: v.prReviews > 0,
      priority: 100,
      label: "PR REVIEWS",
      value: fmt(v.prReviews),
      sublabel: reviewSub,
      accent: "emerald",
    },
    {
      key: "merged_prs",
      active: v.mergedPrs > 0,
      priority: 95,
      label: "MERGED PRs",
      value: fmt(v.mergedPrs),
      sublabel: mergedPrSub,
      accent: "cyan",
    },
    {
      key: "shipped_releases",
      active: v.shippedReleases > 0,
      priority: 90,
      label: "SHIPPED RELEASES",
      value: fmt(v.shippedReleases),
      sublabel: releaseSub,
      accent: "indigo",
    },
    {
      key: "ci_checks",
      active: v.ciChecksPassed > 0,
      priority: 85,
      label: "CI CHECKS PASSED",
      value: fmt(v.ciChecksPassed),
      sublabel: ciSub,
      accent: "teal",
    },
    {
      key: "hardening_ratio",
      active: v.inspectedCommits > 0 && v.hardeningCommits > 0,
      priority: 80,
      label: "HARDENING RATIO",
      value: `${v.hardeningRatio}%`,
      sublabel: hardeningSub,
      accent: "crimson",
    },
    {
      key: "signed_commits",
      active: false,
      priority: 70,
      label: "SIGNED COMMITS",
      value: fmt(v.signedCommits),
      sublabel: signedSub,
      accent: "violet",
    },
  ];
}

export function renderBentoSvg(
  profile: AnalyzedProfile,
  mode: ThemeMode
): string {
  const theme = getTheme(mode, profile.colors);
  const width = LAYOUT_WIDTHS.bento; // 840
  const height = 290;
  const padX = 18;
  const gap = 12;

  const showPeriod = profile.periodDisplay.includes("card");
  const handle = `@${profile.username}`;
  const statusShort = truncateMono(profile.statusText.toUpperCase(), 20);

  // Header right elements: [✓ GPG/SSH] + optional period
  let rightCursor = width - padX;
  let gpgSvg = "";
  if (profile.verification.hasLocalVerifiedSignature) {
    const stamp = renderGpgStampPill({
      rightX: rightCursor,
      y: 13,
      theme,
      height: 22,
    });
    gpgSvg = stamp.svg;
    rightCursor -= stamp.width + 10;
  }

  const periodMeta = showPeriod
    ? profile.includePrivateStats
      ? `PUB+PRIV · ${profile.periodLabel}`
      : profile.periodLabel
    : profile.includePrivateStats
      ? "PUB+PRIV"
      : "";
  const headerMetaSvg = periodMeta
    ? `<text x="${rightCursor}" y="28" text-anchor="end" class="mono" font-size="10.5" fill="${theme.textMuted}">${escapeXml(periodMeta)}</text>`
    : "";

  const metaWidth = periodMeta ? measureMonoPx(periodMeta, 10.5) + 16 : 0;
  const handleWidth = measureMonoPx(handle, 12.5) + 12;
  const availNamePx = rightCursor - metaWidth - (padX + 16) - handleWidth - 12;
  const maxNameUnits = Math.max(14, Math.floor(availNamePx / (16 * 0.62)));
  const displayName = truncateMono(profile.displayName, maxNameUnits);

  // Left Tall Tile: Guardrails Donut Chart + Detected Rules
  const leftX = padX;
  const gridY = 50;
  const leftW = 284;
  const leftH = 222;
  const g = profile.guardrails;
  const donutCx = leftX + leftW / 2;
  const donutCy = gridY + 84;
  const donutR = 40;
  const circumference = 2 * Math.PI * donutR;
  const pct = Math.max(0, Math.min(100, g.coverageRatio));
  const dashOffset = circumference * (1 - pct / 100);
  const donutColor =
    pct >= 70 ? theme.emerald : pct >= 40 ? theme.amber : theme.textMuted;

  const leftBreakdown = `CI ${g.reposWithCi} · Tests ${g.reposWithTests} · AI ${g.reposWithAiGuardrails}`;
  const leftChips = renderRuleChips({
    x: leftX + 14,
    y: gridY + 186,
    maxWidth: leftW - 28,
    rules: g.detectedRules,
    maxChips: 3,
    theme,
  });

  // Right Grid: Top 2 Dynamic Tiles + Bottom Wide Verified Signals Tile
  const rightX = leftX + leftW + gap; // 314
  const rightTotalW = width - padX - rightX; // 508
  const topTileW = (rightTotalW - gap) / 2; // 248
  const topTileH = 102;

  const candidates = buildBentoCandidates(profile);
  const byKey = new Map(candidates.map((c) => [c.key, c]));
  const orderedSignals: BentoSignal[] = [];
  const seen = new Set<string>();

  for (const pinnedKey of profile.pinKpis) {
    const candidate = byKey.get(pinnedKey);
    if (candidate && !seen.has(candidate.key)) {
      orderedSignals.push(candidate);
      seen.add(candidate.key);
    }
  }

  const activeCandidates = candidates
    .filter((c) => c.active && !seen.has(c.key))
    .sort((a, b) => b.priority - a.priority);
  orderedSignals.push(...activeCandidates);

  // Pick top 2 tiles (pinned first, then highest-priority active)
  const topTiles: BentoSignal[] = [...orderedSignals.slice(0, 2)];
  const topKeys = new Set(topTiles.map((t) => t.key));
  for (const fallbackKey of ["shipped_releases", "ci_checks"]) {
    if (topTiles.length >= 2) break;
    if (topKeys.has(fallbackKey)) continue;
    const found = candidates.find((c) => c.key === fallbackKey);
    if (found) {
      topTiles.push(found);
      topKeys.add(fallbackKey);
    }
  }

  const topTilesSvg = topTiles
    .map((tile, idx) => {
      const tx = rightX + idx * (topTileW + gap);
      const accent = getAccentColor(theme, tile.accent);
      return `
    <g class="settle d${idx + 2}" transform="translate(${tx}, ${gridY})">
      <rect x="0" y="0" width="${topTileW}" height="${topTileH}" rx="6" fill="${theme.bgCard}" stroke="${theme.border}" stroke-width="1"/>
      <rect x="0" y="0" width="${topTileW}" height="3" rx="1.5" fill="${accent.fg}"/>
      <text x="14" y="26" class="mono" font-size="11" font-weight="700" fill="${theme.textSecondary}" letter-spacing="0.4">${escapeXml(tile.label)}</text>
      <text x="14" y="63" class="mono" font-size="28" font-weight="700" fill="${theme.textPrimary}">${escapeXml(tile.value)}</text>
      <text x="14" y="86" class="mono" font-size="11" fill="${accent.fg}">${escapeXml(truncateMono(tile.sublabel, 28))}</text>
    </g>`;
    })
    .join("");

  // Bottom Wide Tile: Verified Signals (dynamically promotes remaining pinned/active signals)
  const botY = gridY + topTileH + gap; // 164
  const botH = leftH - topTileH - gap; // 108

  const remainingActive = orderedSignals.filter((c) => !topKeys.has(c.key));
  const v = profile.verification;
  const hygieneFallback: BentoSignal = {
    key: "hygiene_split",
    active: v.fixAndSecurityCommits + v.refactorAndHardenCommits > 0,
    priority: 50,
    label: "FIX & REFACTOR",
    value: `${fmt(v.fixAndSecurityCommits)} / ${fmt(v.refactorAndHardenCommits)}`,
    sublabel: "fix/sec · refactor",
    accent: "amber",
  };

  const signalItems: BentoSignal[] = [...remainingActive.slice(0, 3)];
  if (signalItems.length < 3 && hygieneFallback.active) {
    signalItems.push(hygieneFallback);
  }
  if (signalItems.length === 0) {
    signalItems.push({
      key: "awaiting",
      active: false,
      priority: 0,
      label: "SIGNALS",
      value: "0",
      sublabel: "awaiting verified activity",
      accent: "cyan",
    });
  }

  const colW = (rightTotalW - 28) / Math.max(1, signalItems.length);
  const maxSubUnits =
    signalItems.length === 1 ? 42 : signalItems.length === 2 ? 26 : 19;
  const signalsSvg = signalItems
    .map((sig, idx) => {
      const sx = rightX + 14 + idx * colW;
      const accent = getAccentColor(theme, sig.accent);
      const divider =
        idx > 0
          ? `<line x1="${(sx - 8).toFixed(1)}" y1="${botY + 38}" x2="${(sx - 8).toFixed(1)}" y2="${botY + 88}" stroke="${theme.borderMuted}" stroke-width="1"/>`
          : "";
      return `
      ${divider}
      <g class="settle d${Math.min(5, idx + 3)}">
        <text x="${sx.toFixed(1)}" y="${botY + 48}" class="mono" font-size="10" font-weight="700" fill="${theme.textMuted}" letter-spacing="0.4">${escapeXml(sig.label)}</text>
        <text x="${sx.toFixed(1)}" y="${botY + 71}" class="mono" font-size="18" font-weight="700" fill="${theme.textPrimary}">${escapeXml(sig.value)}</text>
        <text x="${sx.toFixed(1)}" y="${botY + 88}" class="mono" font-size="10" fill="${accent.fg}">${escapeXml(truncateMono(sig.sublabel, maxSubUnits))}</text>
      </g>`;
    })
    .join("");

  // Thin Code Hygiene bar at the bottom of the Verified Signals tile
  const miniBarX = rightX + 14;
  const miniBarY = botY + botH - 10;
  const miniBarW = rightTotalW - 28;
  const miniBarH = 4;
  const miniClipId = `bento-mix-${mode}`;
  let miniBarSvg = `<rect x="${miniBarX}" y="${miniBarY}" width="${miniBarW}" height="${miniBarH}" rx="2" fill="${theme.bgSubtle}"/>`;
  if (profile.workMixSegments.length > 0 && profile.workMixTotal > 0) {
    let cx = miniBarX;
    const parts: string[] = [];
    profile.workMixSegments.forEach((seg, idx) => {
      const accent = getAccentColor(theme, seg.accent);
      const isLast = idx === profile.workMixSegments.length - 1;
      const rw = isLast
        ? Math.max(3, miniBarX + miniBarW - cx)
        : Math.max(
            4,
            Math.round((seg.count / profile.workMixTotal) * miniBarW)
          );
      parts.push(
        `<rect x="${cx.toFixed(1)}" y="${miniBarY}" width="${rw.toFixed(1)}" height="${miniBarH}" fill="${accent.fg}"/>`
      );
      cx += rw + 1.5;
    });
    miniBarSvg = `
      <rect x="${miniBarX}" y="${miniBarY}" width="${miniBarW}" height="${miniBarH}" rx="2" fill="${theme.bgSubtle}"/>
      <g clip-path="url(#${miniClipId})">${parts.join("")}</g>`;
  }

  const defs = `
    <clipPath id="${miniClipId}">
      <rect x="${miniBarX}" y="${miniBarY}" width="${miniBarW}" height="${miniBarH}" rx="2"/>
    </clipPath>`;

  const body = `
  <!-- Top accent bar -->
  <rect x="1" y="1" width="${width - 2}" height="3" rx="2" fill="${theme.emerald}" opacity="0.88"/>

  <!-- Header -->
  <g class="settle d1">
    <circle cx="${padX + 5}" cy="24" r="3.5" fill="${theme.emerald}"/>
    <text x="${padX + 16}" y="29" class="sans" font-size="16" font-weight="700" fill="${theme.textPrimary}">${escapeXml(displayName)}<tspan dx="8" class="mono" font-size="12.5" font-weight="600" fill="${theme.cyan}">${escapeXml(handle)}</tspan></text>
    ${headerMetaSvg}
  </g>
  ${gpgSvg}

  <!-- Left Tall Tile: Guardrails Donut -->
  <g class="settle d2">
    <rect x="${leftX}" y="${gridY}" width="${leftW}" height="${leftH}" rx="6" fill="${theme.bgCard}" stroke="${theme.border}" stroke-width="1"/>
    <text x="${leftX + 14}" y="${gridY + 25}" class="mono" font-size="11" font-weight="700" fill="${theme.textSecondary}" letter-spacing="0.4">GUARDRAILS</text>
    <text x="${leftX + leftW - 14}" y="${gridY + 25}" text-anchor="end" class="mono" font-size="11" font-weight="700" fill="${donutColor}">${g.guardrailedRepos}/${g.inspectedRepos} REPOS</text>

    <!-- Donut Ring -->
    <circle cx="${donutCx}" cy="${donutCy}" r="${donutR}" fill="none" stroke="${theme.bgSubtle}" stroke-width="10"/>
    ${
      pct > 0
        ? `<circle cx="${donutCx}" cy="${donutCy}" r="${donutR}" fill="none" stroke="${donutColor}" stroke-width="10" stroke-linecap="round" stroke-dasharray="${circumference.toFixed(2)}" stroke-dashoffset="${dashOffset.toFixed(2)}" transform="rotate(-90 ${donutCx} ${donutCy})"/>`
        : ""
    }
    <text x="${donutCx}" y="${donutCy - 3}" text-anchor="middle" dominant-baseline="central" class="mono" font-size="19" font-weight="700" fill="${theme.textPrimary}">${pct}%</text>
    <text x="${donutCx}" y="${donutCy + 15}" text-anchor="middle" class="mono" font-size="9.5" font-weight="600" fill="${theme.textMuted}" letter-spacing="0.5">COVERED</text>

    <text x="${donutCx}" y="${gridY + 162}" text-anchor="middle" class="mono" font-size="10.5" fill="${theme.textSecondary}">${escapeXml(leftBreakdown)}</text>
    <line x1="${leftX + 14}" y1="${gridY + 174}" x2="${leftX + leftW - 14}" y2="${gridY + 174}" stroke="${theme.borderMuted}" stroke-width="1"/>
    ${leftChips}
  </g>

  <!-- Right Top 2 Dynamic Tiles -->
  ${topTilesSvg}

  <!-- Right Bottom Wide Tile: Verified Signals -->
  <g class="settle d3">
    <rect x="${rightX}" y="${botY}" width="${rightTotalW}" height="${botH}" rx="6" fill="${theme.bgCard}" stroke="${theme.border}" stroke-width="1"/>
    <text x="${rightX + 14}" y="${botY + 23}" class="mono" font-size="11" font-weight="700" fill="${theme.textSecondary}" letter-spacing="0.4">VERIFIED SIGNALS</text>
    <text x="${rightX + rightTotalW - 14}" y="${botY + 23}" text-anchor="end" class="mono" font-size="10" fill="${theme.textMuted}">${escapeXml(statusShort)}</text>
    <line x1="${rightX + 14}" y1="${botY + 33}" x2="${rightX + rightTotalW - 14}" y2="${botY + 33}" stroke="${theme.borderMuted}" stroke-width="1"/>
    ${signalsSvg}
    ${miniBarSvg}
  </g>
`;

  const rawSvg = renderSvgDocument({
    width,
    height,
    title: `${profile.displayName} (${handle}) — Engineering Bento Grid`,
    desc: `Modular bento grid showing guardrail donut coverage, releases, reviews, and verified signals for ${handle}`,
    theme,
    defs,
    body,
  });

  return optimizeSvg(rawSvg);
}
