import { getBadgeColors, type getTheme } from "../theme/tokens.js";
import type {
  AnalyzedProfile,
  AuditLogItem,
  VerificationStatusKey,
} from "../types.js";
import {
  escapeXml,
  measureMonoPx,
  measureMonoUnits,
  truncateMono,
} from "./primitives.js";

export type RepoDisplayStyle = "spaced" | "compact";

export interface PreparedRow {
  entry: AuditLogItem;
  badgeLabel: string;
  badgeColors: ReturnType<typeof getBadgeColors>;
  rightTag: string;
  rightTagColor: string;
  repoLabel: string;
  cleanTitle: string;
}

function getVerificationTagColor(
  status: VerificationStatusKey | undefined,
  tag: string | undefined,
  theme: ReturnType<typeof getTheme>
): string {
  const key = status ?? tag;
  if (!key) return theme.textMuted;
  if (key === "CI PASSED" || key === "APPROVED" || key === "SIGNED") {
    return theme.emerald;
  }
  if (key === "MERGED" || key === "RELEASED") {
    return theme.cyan;
  }
  return theme.textSecondary;
}

function formatRepoDisplay(repo: string, style: RepoDisplayStyle): string {
  if (style === "spaced") {
    const slashIdx = repo.indexOf("/");
    if (slashIdx > 0 && slashIdx < repo.length - 1) {
      const owner = repo.slice(0, slashIdx).trim();
      const name = repo.slice(slashIdx + 1).trim();
      return `${owner} / ${name}`;
    }
  }
  return repo;
}

export function prepareRows(
  logs: AuditLogItem[],
  profile: AnalyzedProfile,
  theme: ReturnType<typeof getTheme>,
  availableTitlePx: (rightTagWidth: number) => number,
  fontSize: number,
  maxRepoUnits = 26,
  repoStyle: RepoDisplayStyle = "spaced"
): PreparedRow[] {
  return logs.map((entry) => {
    const badgeLabel = entry.badge;
    const badgeColors = getBadgeColors(
      theme,
      entry.badge,
      profile.customBadgeColors
    );
    const rightTag = entry.verificationTag ?? "";
    const rightTagColor = getVerificationTagColor(
      entry.verificationStatus,
      entry.verificationTag,
      theme
    );
    const rightTagWidth = rightTag ? measureMonoPx(rightTag, 10) + 16 : 0;
    const px = Math.max(140, availableTitlePx(rightTagWidth));
    const totalUnits = Math.floor(px / (fontSize * 0.62));
    const formattedRepo = formatRepoDisplay(entry.repo, repoStyle);
    const repoLabel = truncateMono(formattedRepo, maxRepoUnits);
    const sepUnits = repoStyle === "compact" ? 2 : 3;
    const repoPrefixUnits = measureMonoUnits(repoLabel) + sepUnits;
    const remainingTitleUnits = Math.max(12, totalUnits - repoPrefixUnits);
    const cleanTitle = truncateMono(entry.title, remainingTitleUnits);

    return {
      entry,
      badgeLabel,
      badgeColors,
      rightTag,
      rightTagColor,
      repoLabel,
      cleanTitle,
    };
  });
}

function renderRepoTitleTspans(
  row: PreparedRow,
  theme: ReturnType<typeof getTheme>,
  style: RepoDisplayStyle = "spaced"
): string {
  if (style === "compact") {
    const slashIdx = row.repoLabel.indexOf("/");
    if (slashIdx > 0 && slashIdx < row.repoLabel.length - 1) {
      const owner = row.repoLabel.slice(0, slashIdx);
      const repoName = row.repoLabel.slice(slashIdx + 1);
      return `<tspan fill="${theme.textMuted}">${escapeXml(owner)}/</tspan><tspan fill="${theme.textSecondary}" font-weight="600">${escapeXml(repoName)}</tspan><tspan dx="10" fill="${theme.textPrimary}">${escapeXml(row.cleanTitle)}</tspan>`;
    }
    return `<tspan fill="${theme.textSecondary}" font-weight="600">${escapeXml(row.repoLabel)}</tspan><tspan dx="10" fill="${theme.textPrimary}">${escapeXml(row.cleanTitle)}</tspan>`;
  }

  const spacedIdx = row.repoLabel.indexOf(" / ");
  if (spacedIdx > 0 && spacedIdx < row.repoLabel.length - 3) {
    const owner = row.repoLabel.slice(0, spacedIdx);
    const repoName = row.repoLabel.slice(spacedIdx + 3);
    return `<tspan fill="${theme.textMuted}">${escapeXml(owner)} / </tspan><tspan fill="${theme.textSecondary}" font-weight="600">${escapeXml(repoName)}</tspan><tspan fill="${theme.textMuted}"> · </tspan><tspan fill="${theme.textPrimary}">${escapeXml(row.cleanTitle)}</tspan>`;
  }
  return `<tspan fill="${theme.textSecondary}" font-weight="600">${escapeXml(row.repoLabel)}</tspan><tspan fill="${theme.textMuted}"> · </tspan><tspan fill="${theme.textPrimary}">${escapeXml(row.cleanTitle)}</tspan>`;
}

export function buildInnerBoxSlice(
  x: number,
  w: number,
  yTop: number,
  height: number,
  position: "top" | "middle" | "bottom",
  theme: ReturnType<typeof getTheme>,
  rx = 6
): string {
  const x2 = x + w;
  if (position === "top") {
    const d = `M ${x},${height} L ${x},${yTop + rx} A ${rx},${rx} 0 0,1 ${x + rx},${yTop} L ${x2 - rx},${yTop} A ${rx},${rx} 0 0,1 ${x2},${yTop + rx} L ${x2},${height}`;
    return `<path d="${d} Z" fill="${theme.bgCard}"/><path d="${d}" fill="none" stroke="${theme.border}" stroke-width="1"/>`;
  }
  if (position === "bottom") {
    const yBot = yTop;
    const d = `M ${x},0 L ${x},${yBot - rx} A ${rx},${rx} 0 0,0 ${x + rx},${yBot} L ${x2 - rx},${yBot} A ${rx},${rx} 0 0,0 ${x2},${yBot - rx} L ${x2},0`;
    return `<path d="${d} Z" fill="${theme.bgCard}"/><path d="${d}" fill="none" stroke="${theme.border}" stroke-width="1"/>`;
  }
  return `<rect x="${x}" y="0" width="${w}" height="${height}" fill="${theme.bgCard}"/><line x1="${x}" y1="0" x2="${x}" y2="${height}" stroke="${theme.border}" stroke-width="1"/><line x1="${x2}" y1="0" x2="${x2}" y2="${height}" stroke="${theme.border}" stroke-width="1"/>`;
}

export function renderFullRowGroup(
  row: PreparedRow,
  idx: number,
  cy: number,
  width: number,
  theme: ReturnType<typeof getTheme>,
  includeAltBg: boolean
): string {
  const padX = 24;
  const rowHeight = 40;
  const spineX = padX + 24;
  const hashX = spineX + 20;
  const badgeX = hashX + 66;
  const badgeW = 76;
  const titleX = badgeX + badgeW + 12;
  const rightTagX = width - padX - 14;
  const rowBg =
    includeAltBg && idx % 2 === 0
      ? `<rect x="${padX + 6}" y="${cy - 16}" width="${width - padX * 2 - 12}" height="${rowHeight - 4}" rx="5" fill="${theme.bgSubtle}" opacity="0.55"/>`
      : "";
  const rightTagSvg = row.rightTag
    ? `<text x="${rightTagX}" y="${cy}" dominant-baseline="central" text-anchor="end" class="mono" font-size="10.8" font-weight="600" fill="${row.rightTagColor}">${escapeXml(row.rightTag)}</text>`
    : "";

  return `
    <g class="settle d${Math.min(5, idx + 1)}">
      ${rowBg}
      <circle cx="${spineX}" cy="${cy}" r="5" fill="${theme.bgCanvas}" stroke="${row.badgeColors.fg}" stroke-width="2.4"/>
      <circle cx="${spineX}" cy="${cy}" r="2" fill="${row.badgeColors.fg}"/>
      <text x="${hashX}" y="${cy}" dominant-baseline="central" class="mono" font-size="11.5" font-weight="500" fill="${theme.textMuted}">${escapeXml(row.entry.hash)}</text>
      <rect x="${badgeX}" y="${cy - 10.5}" width="${badgeW}" height="21" rx="4" fill="${row.badgeColors.bg}" stroke="${row.badgeColors.fg}" stroke-width="0.8"/>
      <text x="${badgeX + badgeW / 2}" y="${cy}" dominant-baseline="central" text-anchor="middle" class="mono" font-size="10.2" font-weight="700" fill="${row.badgeColors.fg}">${escapeXml(row.badgeLabel)}</text>
      <text x="${titleX}" y="${cy}" dominant-baseline="central" class="mono" font-size="12">${renderRepoTitleTspans(row, theme, "spaced")}</text>
      ${rightTagSvg}
    </g>`;
}

export function renderTelemetryRowGroup(
  row: PreparedRow,
  idx: number,
  cy: number,
  width: number,
  theme: ReturnType<typeof getTheme>
): string {
  const padX = 20;
  const dotX = padX + 16;
  const hashX = padX + 28;
  const badgeX = hashX + 62;
  const badgeW = 70;
  const titleX = badgeX + badgeW + 10;
  const rightTagX = width - padX - 14;
  const rightTagSvg = row.rightTag
    ? `<text x="${rightTagX}" y="${cy}" dominant-baseline="central" text-anchor="end" class="mono" font-size="10.2" font-weight="600" fill="${row.rightTagColor}">${escapeXml(row.rightTag)}</text>`
    : "";

  return `
      <g class="settle d${Math.min(5, idx + 1)}">
        <circle cx="${dotX}" cy="${cy}" r="3" fill="${row.badgeColors.fg}"/>
        <text x="${hashX}" y="${cy}" dominant-baseline="central" class="mono" font-size="10.8" fill="${theme.textMuted}">${escapeXml(row.entry.hash)}</text>
        <rect x="${badgeX}" y="${cy - 10}" width="${badgeW}" height="20" rx="4" fill="${row.badgeColors.bg}" stroke="${row.badgeColors.fg}" stroke-width="0.8"/>
        <text x="${badgeX + badgeW / 2}" y="${cy}" dominant-baseline="central" text-anchor="middle" class="mono" font-size="9.8" font-weight="700" fill="${row.badgeColors.fg}">${escapeXml(row.badgeLabel)}</text>
        <text x="${titleX}" y="${cy}" dominant-baseline="central" class="mono" font-size="11.5">${renderRepoTitleTspans(row, theme, "spaced")}</text>
        ${rightTagSvg}
      </g>`;
}

export function renderBentoRowGroup(
  row: PreparedRow,
  idx: number,
  cy: number,
  width: number,
  theme: ReturnType<typeof getTheme>
): string {
  const padX = 18;
  const barX = padX + 14;
  const badgeX = barX + 10;
  const badgeW = 72;
  const titleX = badgeX + badgeW + 12;
  const rightTagX = width - padX - 14;
  const rightTagSvg = row.rightTag
    ? `<text x="${rightTagX}" y="${cy}" dominant-baseline="central" text-anchor="end" class="mono" font-size="10.5" font-weight="600" fill="${row.rightTagColor}">${escapeXml(row.rightTag)}</text>`
    : "";

  return `
      <g class="settle d${Math.min(5, idx + 1)}">
        <rect x="${barX}" y="${cy - 9}" width="3" height="18" rx="1.5" fill="${row.badgeColors.fg}"/>
        <rect x="${badgeX}" y="${cy - 10}" width="${badgeW}" height="20" rx="4" fill="${row.badgeColors.bg}" stroke="${row.badgeColors.fg}" stroke-width="0.8"/>
        <text x="${badgeX + badgeW / 2}" y="${cy}" dominant-baseline="central" text-anchor="middle" class="mono" font-size="10" font-weight="700" fill="${row.badgeColors.fg}">${escapeXml(row.badgeLabel)}</text>
        <text x="${titleX}" y="${cy}" dominant-baseline="central" class="mono" font-size="11.8">${renderRepoTitleTspans(row, theme, "spaced")}</text>
        ${rightTagSvg}
      </g>`;
}

export function renderPassportRowGroup(
  row: PreparedRow,
  idx: number,
  cy: number,
  width: number,
  theme: ReturnType<typeof getTheme>
): string {
  const padX = 20;
  const dotX = padX + 18;
  const badgeColX = padX + 30;
  const titleX = padX + 114;
  const rightTagX = width - padX - 14;
  const rightTagSvg = row.rightTag
    ? `<text x="${rightTagX}" y="${cy}" dominant-baseline="central" text-anchor="end" class="mono" font-size="10" font-weight="600" fill="${row.rightTagColor}">${escapeXml(row.rightTag)}</text>`
    : "";

  return `
      <g class="settle d${Math.min(5, idx + 1)}">
        <circle cx="${dotX}" cy="${cy}" r="3.2" fill="${row.badgeColors.fg}"/>
        <text x="${badgeColX}" y="${cy}" dominant-baseline="central" class="mono" font-size="10.2" font-weight="700" fill="${row.badgeColors.fg}" letter-spacing="0.4">${escapeXml(row.badgeLabel)}</text>
        <text x="${titleX}" y="${cy}" dominant-baseline="central" class="mono" font-size="11">${renderRepoTitleTspans(row, theme, "spaced")}</text>
        ${rightTagSvg}
      </g>`;
}

export function renderTerminalRowGroup(
  row: PreparedRow,
  idx: number,
  y: number,
  width: number,
  theme: ReturnType<typeof getTheme>,
  centralBaseline: boolean
): string {
  const padX = 18;
  const hashX = padX + 4;
  const badgeX = hashX + 60;
  const titleX = badgeX + 74;
  const rightTagX = width - padX;
  const baselineAttr = centralBaseline ? ' dominant-baseline="central"' : "";
  const rightTagSvg = row.rightTag
    ? `<text x="${rightTagX}" y="${y}"${baselineAttr} text-anchor="end" class="mono" font-size="10.4" font-weight="600" fill="${row.rightTagColor}">${escapeXml(row.rightTag)}</text>`
    : "";

  return `
      <g class="settle d${Math.min(5, idx + 1)}">
        <text x="${hashX}" y="${y}"${baselineAttr} class="mono" font-size="11" fill="${theme.textMuted}">${escapeXml(row.entry.hash)}</text>
        <text x="${badgeX}" y="${y}"${baselineAttr} class="mono" font-size="11" font-weight="700" fill="${row.badgeColors.fg}">${escapeXml(`[${row.badgeLabel}]`)}</text>
        <text x="${titleX}" y="${y}"${baselineAttr} class="mono" font-size="11.5">${renderRepoTitleTspans(row, theme, "compact")}</text>
        ${rightTagSvg}
      </g>`;
}

export function renderTerminalChrome(
  profile: AnalyzedProfile,
  width: number,
  headerH: number,
  theme: ReturnType<typeof getTheme>
): string {
  const padX = 18;
  const limit = Math.max(1, Math.min(10, profile.auditLogLimit || 5));
  const cmdText = `$ signoff log @${profile.username} --public --limit=${limit}`;
  return `
  <rect x="1" y="1" width="${width - 2}" height="${headerH}" rx="7" fill="${theme.bgCard}"/>
  <rect x="1" y="${headerH - 6}" width="${width - 2}" height="7" fill="${theme.bgCard}"/>
  <line x1="1" y1="${headerH}" x2="${width - 1}" y2="${headerH}" stroke="${theme.border}" stroke-width="1"/>
  <g class="settle d1">
    <circle cx="${padX + 2}" cy="${headerH / 2}" r="4.5" fill="${theme.crimson}" opacity="0.8"/>
    <circle cx="${padX + 18}" cy="${headerH / 2}" r="4.5" fill="${theme.amber}" opacity="0.8"/>
    <circle cx="${padX + 34}" cy="${headerH / 2}" r="4.5" fill="${theme.emerald}" opacity="0.85"/>
    <text x="${padX + 54}" y="${headerH / 2 + 4}" class="mono" font-size="11.5" font-weight="600" fill="${theme.textSecondary}">${escapeXml(`${truncateMono(profile.displayName, 40)} — Signoff Log`)}</text>
  </g>
  <g class="settle d1">
    <text x="${padX + 4}" y="${headerH + 24}" class="mono" font-size="12" font-weight="700" fill="${theme.cyan}">${escapeXml(truncateMono(cmdText, 72))}</text>
  </g>`;
}
