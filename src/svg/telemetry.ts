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

interface TelemetryRow {
  key: string;
  active: boolean;
  priority: number;
  label: string;
  value: string;
  detail: string;
  accent: KpiAccentKey;
}

function selectVerificationRows(profile: AnalyzedProfile): TelemetryRow[] {
  const { verification: v, guardrails: g } = profile;

  const prReviewDetail =
    v.substantiveReviewRatio !== null && v.substantiveReviewRatio > 0
      ? `${v.substantiveReviewRatio}% substantive`
      : "peer reviews";

  const mergedPrDetail =
    v.externalMergedPrs > 0 && v.externalMergedPrs < v.mergedPrs
      ? `${fmt(v.externalMergedPrs)} team/OSS`
      : v.externalMergedPrs > 0 && v.externalMergedPrs === v.mergedPrs
        ? "all team/OSS"
        : "personal repos";

  const releaseDetail =
    v.releaseReposCount === 1 &&
    v.latestPublicReleaseTag &&
    v.latestPublicReleaseRepo
      ? formatReleaseRepoTag(
          v.latestPublicReleaseRepo,
          v.latestPublicReleaseTag,
          21,
          " "
        )
      : v.releaseReposCount > 0
        ? `across ${fmt(v.releaseReposCount)} ${v.releaseReposCount === 1 ? "repo" : "repos"}`
        : "published";

  const ciDetail =
    v.ciPassRate !== null && v.ciChecksTotal > 0
      ? `${v.ciPassRate.toFixed(1)}% of ${fmt(v.ciChecksTotal)}`
      : v.ciChecksTotal > 0
        ? `of ${fmt(v.ciChecksTotal)} checks`
        : "green builds";

  const candidates: TelemetryRow[] = [
    {
      key: "pr_reviews",
      active: v.prReviews > 0,
      priority: 100,
      label: "PR Reviews",
      value: fmt(v.prReviews),
      detail: prReviewDetail,
      accent: "emerald",
    },
    {
      key: "merged_prs",
      active: v.mergedPrs > 0,
      priority: 95,
      label: "Merged PRs",
      value: fmt(v.mergedPrs),
      detail: mergedPrDetail,
      accent: "cyan",
    },
    {
      key: "shipped_releases",
      active: v.shippedReleases > 0,
      priority: 90,
      label: "Shipped Releases",
      value: fmt(v.shippedReleases),
      detail: releaseDetail,
      accent: "indigo",
    },
    {
      key: "ci_checks",
      active: v.ciChecksPassed > 0,
      priority: 85,
      label: "CI Checks Passed",
      value: fmt(v.ciChecksPassed),
      detail: ciDetail,
      accent: "teal",
    },
    {
      key: "hardening_ratio",
      active: v.inspectedCommits > 0 && v.hardeningCommits > 0,
      priority: 80,
      label: "Hardening Ratio",
      value: `${v.hardeningRatio}%`,
      detail: `${fmt(v.hardeningCommits)}/${fmt(v.inspectedCommits)} commits`,
      accent: "crimson",
    },
    {
      key: "guardrailed_repos",
      active: g.inspectedRepos > 0 && g.guardrailedRepos > 0,
      priority: 70,
      label: "Guardrailed Repos",
      value: `${g.coverageRatio}%`,
      detail: `${fmt(g.guardrailedRepos)}/${fmt(g.inspectedRepos)} repos`,
      accent: "amber",
    },
    {
      key: "signed_commits",
      active: false,
      priority: 60,
      label: "Signed Commits",
      value: fmt(v.signedCommits),
      detail: `${v.signedCommitsRatio}% GPG/SSH`,
      accent: "violet",
    },
  ];

  const active = candidates
    .filter((c) => c.active)
    .sort((a, b) => b.priority - a.priority);

  const selected: TelemetryRow[] = [];
  const seen = new Set<string>();

  for (const pinnedKey of profile.pinKpis) {
    if (selected.length >= 4) break;
    if (seen.has(pinnedKey)) continue;
    const found = candidates.find((c) => c.key === pinnedKey);
    if (found) {
      selected.push(found);
      seen.add(found.key);
    }
  }

  for (const item of active) {
    if (selected.length >= 4) break;
    if (seen.has(item.key)) continue;
    selected.push(item);
    seen.add(item.key);
  }

  const fallbackKeys = [
    "shipped_releases",
    "ci_checks",
    "hardening_ratio",
    "guardrailed_repos",
  ];
  for (const key of fallbackKeys) {
    if (selected.length >= 4) break;
    if (seen.has(key)) continue;
    const found = candidates.find((c) => c.key === key);
    if (found) {
      selected.push(found);
      seen.add(key);
    }
  }
  return selected.slice(0, 4);
}

export function renderTelemetrySvg(
  profile: AnalyzedProfile,
  mode: ThemeMode
): string {
  const theme = getTheme(mode, profile.colors);
  const width = LAYOUT_WIDTHS.telemetry; // 800
  const height = 246;
  const padX = 20;

  const showPeriod = profile.periodDisplay.includes("card");
  const handle = `@${profile.username}`;
  const statusShort = truncateMono(profile.statusText.toUpperCase(), 20);

  // Header right elements: [✓ GPG/SSH] stamp + optional period label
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

  // Left Panel: Guardrail Coverage
  const leftX = padX;
  const leftY = 54;
  const leftW = 368;
  const leftH = 120;
  const g = profile.guardrails;
  const barX = leftX + 14;
  const barY = leftY + 38;
  const barW = leftW - 28; // 340
  const barH = 9;
  const fillW = Math.max(
    g.coverageRatio > 0 ? 6 : 0,
    Math.round((Math.min(100, g.coverageRatio) / 100) * barW)
  );
  const covColor =
    g.coverageRatio >= 70
      ? theme.emerald
      : g.coverageRatio >= 40
        ? theme.amber
        : theme.textMuted;

  const guardrailBreakdown = `CI ${g.reposWithCi}/${g.inspectedRepos} · Tests ${g.reposWithTests}/${g.inspectedRepos} · AI Rules ${g.reposWithAiGuardrails}/${g.inspectedRepos}`;
  const chipsSvg = renderRuleChips({
    x: barX,
    y: leftY + 86,
    maxWidth: barW,
    rules: g.detectedRules,
    maxChips: 4,
    theme,
  });

  // Right Panel: Verification & Shipping (4-row dynamic promotion)
  const rightX = leftX + leftW + 14; // 402
  const rightY = 54;
  const rightW = width - padX - rightX; // 378
  const rightH = 120;
  const rows = selectVerificationRows(profile);

  const rowsSvg = rows
    .map((row, idx) => {
      const ry = rightY + 42 + idx * 21.5;
      const accent = getAccentColor(theme, row.accent);
      const valX = rightX + 162;
      const detailText = truncateMono(row.detail, 21);
      return `
      <g class="settle d${Math.min(5, idx + 2)}">
        <circle cx="${rightX + 18}" cy="${ry - 3.5}" r="3" fill="${accent.fg}"/>
        <text x="${rightX + 28}" y="${ry}" class="mono" font-size="11" font-weight="600" fill="${theme.textPrimary}">${escapeXml(truncateMono(row.label, 17))}</text>
        <text x="${valX}" y="${ry}" class="mono" font-size="11.5" font-weight="700" fill="${accent.fg}">${escapeXml(row.value)}</text>
        <text x="${rightX + rightW - 14}" y="${ry}" text-anchor="end" class="mono" font-size="10.2" fill="${theme.textMuted}">${escapeXml(detailText)}</text>
      </g>`;
    })
    .join("");

  // Bottom Strip: Code Hygiene Stacked Bar
  const botY = 186;
  const botW = width - padX * 2; // 760
  const botH = 44;
  const mixClipId = `telemetry-hygiene-${mode}`;
  const segs = profile.workMixSegments;
  const mixTotal = profile.workMixTotal;
  const mixBarX = padX + 124;
  const mixBarY = botY + 17;
  const mixBarW = 220;
  const mixBarH = 10;

  let mixBarSvg = "";
  let mixLegendSvg = "";

  if (segs.length === 0 || mixTotal === 0) {
    mixBarSvg = `<rect x="${mixBarX}" y="${mixBarY}" width="${mixBarW}" height="${mixBarH}" rx="4" fill="${theme.bgSubtle}" stroke="${theme.border}" stroke-width="0.7"/>`;
    mixLegendSvg = `<text x="${mixBarX + mixBarW + 16}" y="${botY + 25.5}" class="mono" font-size="10.2" fill="${theme.textMuted}">No audited hygiene signals recorded yet</text>`;
  } else {
    const gap = 2;
    const usable = mixBarW - gap * Math.max(0, segs.length - 1);
    let cx = mixBarX;
    const rects: string[] = [];
    segs.forEach((seg, idx) => {
      const accent = getAccentColor(theme, seg.accent);
      const isLast = idx === segs.length - 1;
      const rw = isLast
        ? Math.max(4, mixBarX + mixBarW - cx)
        : Math.max(5, Math.round((seg.count / mixTotal) * usable));
      rects.push(
        `<rect x="${cx.toFixed(1)}" y="${mixBarY}" width="${rw.toFixed(1)}" height="${mixBarH}" fill="${accent.fg}"/>`
      );
      cx += rw + gap;
    });

    mixBarSvg = `
      <rect x="${mixBarX}" y="${mixBarY}" width="${mixBarW}" height="${mixBarH}" rx="4" fill="${theme.bgSubtle}"/>
      <g clip-path="url(#${mixClipId})">${rects.join("")}</g>`;

    // Compact inline legend right of bar
    const shortLabels: Record<string, string> = {
      "Code Reviews": "Reviews",
      "Fix & Security": "Fix/Sec",
      "Refactor & Harden": "Refactor",
      Releases: "Releases",
    };
    let lx = mixBarX + mixBarW + 16;
    const maxLegendX = width - padX - 10;
    const legendParts: string[] = [];
    for (const seg of segs) {
      const accent = getAccentColor(theme, seg.accent);
      const itemLabel = `${shortLabels[seg.label] ?? seg.label} ${seg.percent}%`;
      const itemW = 12 + measureMonoPx(itemLabel, 10.2) + 12;
      if (lx + itemW > maxLegendX && legendParts.length > 0) break;
      legendParts.push(
        `<circle cx="${lx + 4}" cy="${botY + 22}" r="3.5" fill="${accent.fg}"/>` +
          `<text x="${lx + 12}" y="${botY + 25.5}" class="mono" font-size="10.2" font-weight="600" fill="${theme.textSecondary}">${escapeXml(itemLabel)}</text>`
      );
      lx += itemW;
    }
    mixLegendSvg = legendParts.join("");
  }

  const defs = `
    <clipPath id="${mixClipId}">
      <rect x="${mixBarX}" y="${mixBarY}" width="${mixBarW}" height="${mixBarH}" rx="4"/>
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
  <line x1="${padX}" y1="45" x2="${width - padX}" y2="45" stroke="${theme.borderMuted}" stroke-width="1"/>

  <!-- Left Card: Guardrail Coverage -->
  <g class="settle d2">
    <rect x="${leftX}" y="${leftY}" width="${leftW}" height="${leftH}" rx="6" fill="${theme.bgCard}" stroke="${theme.border}" stroke-width="1"/>
    <text x="${barX}" y="${leftY + 24}" class="mono" font-size="11" font-weight="700" fill="${theme.textSecondary}" letter-spacing="0.4">GUARDRAIL COVERAGE</text>
    <text x="${leftX + leftW - 14}" y="${leftY + 24}" text-anchor="end" class="mono" font-size="11.5" font-weight="700" fill="${covColor}">${g.coverageRatio}% (${g.guardrailedRepos}/${g.inspectedRepos})</text>

    <rect x="${barX}" y="${barY}" width="${barW}" height="${barH}" rx="4" fill="${theme.bgSubtle}"/>
    ${fillW > 0 ? `<rect x="${barX}" y="${barY}" width="${fillW}" height="${barH}" rx="4" fill="${covColor}"/>` : ""}

    <text x="${barX}" y="${leftY + 69}" class="mono" font-size="10.5" fill="${theme.textSecondary}">${escapeXml(guardrailBreakdown)}</text>
    ${chipsSvg}
  </g>

  <!-- Right Card: Verification & Shipping -->
  <g class="settle d2">
    <rect x="${rightX}" y="${rightY}" width="${rightW}" height="${rightH}" rx="6" fill="${theme.bgCard}" stroke="${theme.border}" stroke-width="1"/>
    <text x="${rightX + 14}" y="${rightY + 22}" class="mono" font-size="11" font-weight="700" fill="${theme.textSecondary}" letter-spacing="0.4">VERIFICATION &amp; SHIPPING</text>
    <text x="${rightX + rightW - 14}" y="${rightY + 22}" text-anchor="end" class="mono" font-size="10" fill="${theme.textMuted}">${escapeXml(statusShort)}</text>
    ${rowsSvg}
  </g>

  <!-- Bottom Strip: Code Hygiene -->
  <g class="settle d4">
    <rect x="${padX}" y="${botY}" width="${botW}" height="${botH}" rx="6" fill="${theme.bgCard}" stroke="${theme.border}" stroke-width="1"/>
    <text x="${padX + 14}" y="${botY + 25.5}" class="mono" font-size="11" font-weight="700" fill="${theme.textSecondary}" letter-spacing="0.4">CODE HYGIENE</text>
    ${mixBarSvg}
    ${mixLegendSvg}
  </g>
`;

  const rawSvg = renderSvgDocument({
    width,
    height,
    title: `${profile.displayName} (${handle}) — Engineering Telemetry`,
    desc: `Compact engineering telemetry dashboard showing guardrail coverage, verification metrics, and code hygiene for ${handle}`,
    theme,
    defs,
    body,
  });

  return optimizeSvg(rawSvg);
}
