import { getAccentColor, getTheme, SVG_WIDTH } from "../theme/tokens.js";
import type { AnalyzedProfile, ThemeMode } from "../types.js";
import { optimizeSvg } from "./optimizer.js";
import {
  escapeXml,
  renderSvgDocument,
  truncateMono,
} from "./primitives.js";

export function renderLedgerSvg(
  profile: AnalyzedProfile,
  mode: ThemeMode
): string {
  const theme = getTheme(mode, profile.colors);
  const height = 278;

  const padX = 24;
  const cardGap = 14;
  const cardWidth = 197.5;
  const cardHeight = 86;
  const cardsY = 46;

  const kpiCardsSvg = profile.kpis
    .map((kpi, idx) => {
      const cx = padX + idx * (cardWidth + cardGap);
      const accent = getAccentColor(theme, kpi.accent);
      const label = truncateMono(kpi.label, 22);
      const sublabel = truncateMono(kpi.sublabel, 24);

      return `
    <g class="settle d${idx + 1}" transform="translate(${cx}, ${cardsY})">
      <rect x="0" y="0" width="${cardWidth}" height="${cardHeight}" rx="6" fill="${theme.bgCard}" stroke="${theme.border}" stroke-width="1"/>
      <rect x="0" y="0" width="${cardWidth}" height="3" rx="1.5" fill="${accent.fg}"/>
      <text x="14" y="24" class="mono" font-size="9.5" font-weight="700" fill="${theme.textSecondary}" letter-spacing="0.4">${escapeXml(label)}</text>
      <text x="14" y="56" class="mono" font-size="25" font-weight="700" fill="${theme.textPrimary}">${escapeXml(kpi.value)}</text>
      <text x="14" y="74" class="mono" font-size="9.5" fill="${accent.fg}">${escapeXml(sublabel)}</text>
    </g>`;
    })
    .join("\n");

  // Bottom Card: Engineering Work & Verification Mix (Stacked Horizontal Bar)
  const mixY = 148;
  const mixBoxWidth = SVG_WIDTH - padX * 2; // 832
  const mixBoxHeight = 110;

  const barX = padX + 16;
  const barY = mixY + 52;
  const barWidth = mixBoxWidth - 32; // 800
  const barHeight = 14;
  const segGap = 2.5;
  const clipId = `work-mix-bar-${mode}`;

  const segments = profile.workMixSegments;
  const totalSignals = profile.workMixTotal;

  let barSegmentsSvg = "";
  let legendSvg = "";

  if (segments.length === 0 || totalSignals === 0) {
    barSegmentsSvg = `<rect x="${barX}" y="${barY}" width="${barWidth}" height="${barHeight}" rx="5" fill="${theme.bgSubtle}" stroke="${theme.border}" stroke-width="0.8"/>`;
    legendSvg = `<text x="${barX}" y="${barY + 34}" class="mono" font-size="10" fill="${theme.textMuted}">No audited review, hardening, or release signals recorded yet — add CI, tests, or conventional commits.</text>`;
  } else {
    const usableWidth = barWidth - segGap * Math.max(0, segments.length - 1);
    let cursorX = barX;
    const barParts: string[] = [];

    segments.forEach((seg, idx) => {
      const accent = getAccentColor(theme, seg.accent);
      const isLast = idx === segments.length - 1;
      const rawW = isLast
        ? Math.max(4, barX + barWidth - cursorX)
        : Math.max(6, Math.round((seg.count / totalSignals) * usableWidth));

      barParts.push(
        `<rect x="${cursorX.toFixed(1)}" y="${barY}" width="${rawW.toFixed(1)}" height="${barHeight}" fill="${accent.fg}"/>`
      );
      cursorX += rawW + segGap;
    });

    barSegmentsSvg = `
      <rect x="${barX}" y="${barY}" width="${barWidth}" height="${barHeight}" rx="5" fill="${theme.bgSubtle}"/>
      <g clip-path="url(#${clipId})">${barParts.join("")}</g>`;

    // Evenly spaced legend columns (up to 4 items across 800px)
    const colWidth = barWidth / Math.max(1, segments.length);
    const legendY = barY + 35;

    legendSvg = segments
      .map((seg, idx) => {
        const lx = barX + idx * colWidth;
        const accent = getAccentColor(theme, seg.accent);
        const countText = seg.count.toLocaleString("en-US");
        return `
      <g transform="translate(${lx.toFixed(1)}, ${legendY})">
        <circle cx="4" cy="0" r="4" fill="${accent.fg}"/>
        <text x="14" y="0" dominant-baseline="central" class="mono" font-size="10.5" font-weight="600" fill="${theme.textPrimary}">${escapeXml(seg.label)}</text>
        <text x="14" y="15" dominant-baseline="central" class="mono" font-size="9.5" fill="${theme.textSecondary}">${seg.percent}% · ${countText}</text>
      </g>`;
      })
      .join("");
  }

  const totalBadgeText =
    totalSignals > 0
      ? `${totalSignals.toLocaleString("en-US")} AUDITED SIGNALS`
      : "AWAITING SIGNALS";

  const defs = `
    <clipPath id="${clipId}">
      <rect x="${barX}" y="${barY}" width="${barWidth}" height="${barHeight}" rx="5"/>
    </clipPath>`;

  const headerMetaText = profile.periodDisplay.includes("ledger")
    ? `${profile.scopeLabel} · ${profile.periodLabel}`
    : profile.scopeLabel;

  const body = `
  <!-- Section Header -->
  <g class="settle d1">
    <text x="${padX}" y="29" class="mono" font-size="11.5" font-weight="700" fill="${theme.textPrimary}" letter-spacing="0.8">VERIFICATION &amp; AUDIT LEDGER</text>
    <text x="${SVG_WIDTH - padX}" y="29" text-anchor="end" class="mono" font-size="10" fill="${theme.textMuted}">${escapeXml(headerMetaText)}</text>
  </g>

  <!-- Top 4 Dynamic KPI Cards -->
  ${kpiCardsSvg}

  <!-- Bottom Engineering Work & Verification Mix -->
  <g class="settle d5">
    <rect x="${padX}" y="${mixY}" width="${mixBoxWidth}" height="${mixBoxHeight}" rx="6" fill="${theme.bgCard}" stroke="${theme.border}" stroke-width="1"/>
    <text x="${barX}" y="${mixY + 22}" class="mono" font-size="10.5" font-weight="700" fill="${theme.textPrimary}" letter-spacing="0.5">${escapeXml(profile.workMixTitle)}</text>
    <text x="${SVG_WIDTH - padX - 16}" y="${mixY + 22}" text-anchor="end" class="mono" font-size="9.5" font-weight="600" fill="${theme.emerald}">${escapeXml(totalBadgeText)}</text>
    <text x="${barX}" y="${mixY + 38}" class="sans" font-size="10.5" fill="${theme.textMuted}">${escapeXml(profile.workMixSubtitle)}</text>

    <!-- Stacked Proportion Bar -->
    ${barSegmentsSvg}

    <!-- Breakdown Legend -->
    ${legendSvg}
  </g>
`;

  const rawSvg = renderSvgDocument({
    height,
    title: `${profile.username} — Verification & Audit Ledger`,
    desc: `Top 4 dynamic engineering verification KPIs and proportional work mix for @${profile.username}`,
    theme,
    defs,
    body,
  });

  return optimizeSvg(rawSvg);
}
