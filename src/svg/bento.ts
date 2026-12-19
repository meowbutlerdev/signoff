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

  // Strictly use latestPublicReleaseTag (never private release tags)
  const releaseSub =
    v.latestPublicReleaseTag && v.releaseReposCount > 0
      ? `latest ${truncateMono(v.latestPublicReleaseTag, 14)} · ${fmt(v.releaseReposCount)} ${v.releaseReposCount === 1 ? "repo" : "repos"}`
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
      key: "releases_shipped",
      active: v.shippedReleases > 0,
      priority: 95,
      label: "RELEASES SHIPPED",
      value: fmt(v.shippedReleases),
      sublabel: releaseSub,
      accent: "indigo",
    },
    {
      key: "ci_checks",
      active: v.ciChecksPassed > 0,
      priority: 90,
      label: "CI CHECKS PASSED",
      value: fmt(v.ciChecksPassed),
      sublabel: ciSub,
      accent: "teal",
    },
    {
      key: "merged_prs",
      active: v.mergedPrs > 0,
      priority: 85,
      label: "MERGED PRs",
      value: fmt(v.mergedPrs),
      sublabel: mergedPrSub,
      accent: "cyan",
    },
    {
      key: "hardening",
      active: v.inspectedCommits > 0 && v.hardeningCommits > 0,
      priority: 80,
      label: "HARDENING RATIO",
      value: `${v.hardeningRatio}%`,
      sublabel: hardeningSub,
      accent: "crimson",
    },
  ];
}

export function renderBentoSvg(
  profile: AnalyzedProfile,
  mode: ThemeMode
): string {
  const theme = getTheme(mode, profile.colors);
  const width = LAYOUT_WIDTHS.bento; // 840
  const height = 260;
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
      y: 12,
      theme,
      height: 20,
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
    ? `<text x="${rightCursor}" y="25.5" text-anchor="end" class="mono" font-size="9.5" fill="${theme.textMuted}">${escapeXml(periodMeta)}</text>`
    : "";

  const metaWidth = periodMeta ? measureMonoPx(periodMeta, 9.5) + 16 : 0;
  const handleWidth = measureMonoPx(handle, 11) + 12;
  const availNamePx = rightCursor - metaWidth - (padX + 15) - handleWidth - 12;
  const maxNameUnits = Math.max(16, Math.floor(availNamePx / (14 * 0.62)));
  const displayName = truncateMono(profile.displayName, maxNameUnits);

  // Left Tall Tile: Guardrails Donut Chart + Detected Rules
  const leftX = padX;
  const gridY = 46;
  const leftW = 284;
  const leftH = 198;
  const g = profile.guardrails;
  const donutCx = leftX + leftW / 2;
  const donutCy = gridY + 76;
  const donutR = 38;
  const circumference = 2 * Math.PI * donutR;
  const pct = Math.max(0, Math.min(100, g.coverageRatio));
  const dashOffset = circumference * (1 - pct / 100);
  const donutColor =
    pct >= 70 ? theme.emerald : pct >= 40 ? theme.amber : theme.textMuted;

  const leftBreakdown = `CI ${g.reposWithCi} · Tests ${g.reposWithTests} · AI ${g.reposWithAiGuardrails}`;
  const leftChips = renderRuleChips({
    x: leftX + 14,
    y: gridY + 166,
    maxWidth: leftW - 28,
    rules: g.detectedRules,
    maxChips: 3,
    theme,
  });

  // Right Grid: Top 2 Dynamic Tiles + Bottom Wide Verified Signals Tile
  const rightX = leftX + leftW + gap; // 314
  const rightTotalW = width - padX - rightX; // 508
  const topTileW = (rightTotalW - gap) / 2; // 248
  const topTileH = 92;

  const candidates = buildBentoCandidates(profile);
  const activeCandidates = candidates
    .filter((c) => c.active)
    .sort((a, b) => b.priority - a.priority);

  // Pick top 2 active tiles (dynamically promotes when PR Reviews or Releases is 0)
  const topTiles: BentoSignal[] = [...activeCandidates.slice(0, 2)];
  const topKeys = new Set(topTiles.map((t) => t.key));
  for (const fallbackKey of ["releases_shipped", "ci_checks"]) {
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
      <text x="14" y="24" class="mono" font-size="9.5" font-weight="700" fill="${theme.textSecondary}" letter-spacing="0.5">${escapeXml(tile.label)}</text>
      <text x="14" y="58" class="mono" font-size="26" font-weight="700" fill="${theme.textPrimary}">${escapeXml(tile.value)}</text>
      <text x="14" y="78" class="mono" font-size="9.5" fill="${accent.fg}">${escapeXml(truncateMono(tile.sublabel, 32))}</text>
    </g>`;
    })
    .join("");

  // Bottom Wide Tile: Verified Signals (dynamically promotes remaining active signals)
  const botY = gridY + topTileH + gap; // 150
  const botH = leftH - topTileH - gap; // 94

  const remainingActive = activeCandidates.filter((c) => !topKeys.has(c.key));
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
  const signalsSvg = signalItems
    .map((sig, idx) => {
      const sx = rightX + 14 + idx * colW;
      const accent = getAccentColor(theme, sig.accent);
      const divider =
        idx > 0
          ? `<line x1="${(sx - 8).toFixed(1)}" y1="${botY + 34}" x2="${(sx - 8).toFixed(1)}" y2="${botY + 76}" stroke="${theme.borderMuted}" stroke-width="1"/>`
          : "";
      return `
      ${divider}
      <g class="settle d${Math.min(5, idx + 3)}">
        <text x="${sx.toFixed(1)}" y="${botY + 42}" class="mono" font-size="8.8" font-weight="700" fill="${theme.textMuted}" letter-spacing="0.4">${escapeXml(sig.label)}</text>
        <text x="${sx.toFixed(1)}" y="${botY + 62}" class="mono" font-size="16" font-weight="700" fill="${theme.textPrimary}">${escapeXml(sig.value)}</text>
        <text x="${sx.toFixed(1)}" y="${botY + 76}" class="mono" font-size="8.8" fill="${accent.fg}">${escapeXml(truncateMono(sig.sublabel, 22))}</text>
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
      const segAccentKey: KpiAccentKey =
        seg.label === "Releases" ? "indigo" : seg.accent;
      const accent = getAccentColor(theme, segAccentKey);
      const isLast = idx === profile.workMixSegments.length - 1;
      const rw = isLast
        ? Math.max(3, miniBarX + miniBarW - cx)
        : Math.max(4, Math.round((seg.count / profile.workMixTotal) * miniBarW));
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
    <circle cx="${padX + 5}" cy="22" r="3.5" fill="${theme.emerald}"/>
    <text x="${padX + 15}" y="26.5" class="sans" font-size="14" font-weight="700" fill="${theme.textPrimary}">${escapeXml(displayName)}<tspan dx="8" class="mono" font-size="11" font-weight="600" fill="${theme.cyan}">${escapeXml(handle)}</tspan></text>
    ${headerMetaSvg}
  </g>
  ${gpgSvg}

  <!-- Left Tall Tile: Guardrails Donut -->
  <g class="settle d2">
    <rect x="${leftX}" y="${gridY}" width="${leftW}" height="${leftH}" rx="6" fill="${theme.bgCard}" stroke="${theme.border}" stroke-width="1"/>
    <text x="${leftX + 14}" y="${gridY + 22}" class="mono" font-size="9.5" font-weight="700" fill="${theme.textSecondary}" letter-spacing="0.5">GUARDRAILS</text>
    <text x="${leftX + leftW - 14}" y="${gridY + 22}" text-anchor="end" class="mono" font-size="9.5" font-weight="700" fill="${donutColor}">${g.guardrailedRepos}/${g.inspectedRepos} REPOS</text>

    <!-- Donut Ring -->
    <circle cx="${donutCx}" cy="${donutCy}" r="${donutR}" fill="none" stroke="${theme.bgSubtle}" stroke-width="10"/>
    ${
      pct > 0
        ? `<circle cx="${donutCx}" cy="${donutCy}" r="${donutR}" fill="none" stroke="${donutColor}" stroke-width="10" stroke-linecap="round" stroke-dasharray="${circumference.toFixed(2)}" stroke-dashoffset="${dashOffset.toFixed(2)}" transform="rotate(-90 ${donutCx} ${donutCy})"/>`
        : ""
    }
    <text x="${donutCx}" y="${donutCy - 2}" text-anchor="middle" dominant-baseline="central" class="mono" font-size="18" font-weight="700" fill="${theme.textPrimary}">${pct}%</text>
    <text x="${donutCx}" y="${donutCy + 14}" text-anchor="middle" class="mono" font-size="8" font-weight="600" fill="${theme.textMuted}" letter-spacing="0.6">COVERED</text>

    <text x="${donutCx}" y="${gridY + 146}" text-anchor="middle" class="mono" font-size="9.5" fill="${theme.textSecondary}">${escapeXml(leftBreakdown)}</text>
    <line x1="${leftX + 14}" y1="${gridY + 156}" x2="${leftX + leftW - 14}" y2="${gridY + 156}" stroke="${theme.borderMuted}" stroke-width="1"/>
    ${leftChips}
  </g>

  <!-- Right Top 2 Dynamic Tiles -->
  ${topTilesSvg}

  <!-- Right Bottom Wide Tile: Verified Signals -->
  <g class="settle d3">
    <rect x="${rightX}" y="${botY}" width="${rightTotalW}" height="${botH}" rx="6" fill="${theme.bgCard}" stroke="${theme.border}" stroke-width="1"/>
    <text x="${rightX + 14}" y="${botY + 21}" class="mono" font-size="9.5" font-weight="700" fill="${theme.textSecondary}" letter-spacing="0.5">VERIFIED SIGNALS</text>
    <text x="${rightX + rightTotalW - 14}" y="${botY + 21}" text-anchor="end" class="mono" font-size="8.5" fill="${theme.textMuted}">${escapeXml(statusShort)}</text>
    <line x1="${rightX + 14}" y1="${botY + 29}" x2="${rightX + rightTotalW - 14}" y2="${botY + 29}" stroke="${theme.borderMuted}" stroke-width="1"/>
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
