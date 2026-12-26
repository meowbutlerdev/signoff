import { getTheme, SVG_WIDTH } from "../theme/tokens.js";
import type {
  AnalyzedProfile,
  AuditLogItem,
  LayoutKey,
  ThemeMode,
} from "../types.js";
import {
  prepareRows,
  renderBentoRowGroup,
  renderFullRowGroup,
  renderPassportRowGroup,
  renderTelemetryRowGroup,
  renderTerminalChrome,
  renderTerminalRowGroup,
} from "./audit-log-shared.js";
import { optimizeSvg } from "./optimizer.js";
import { escapeXml, renderSvgDocument } from "./primitives.js";

export {
  renderSplitAuditLogSvgs,
  type SplitAuditLogPart,
} from "./audit-log-split.js";

function renderFullAuditLog(
  profile: AnalyzedProfile,
  logs: AuditLogItem[],
  theme: ReturnType<typeof getTheme>,
  width: number
): { height: number; body: string } {
  const padX = 24;
  const rowHeight = 40;
  const startY = 60;
  const height = startY + Math.max(1, logs.length) * rowHeight + 24;
  const spineX = padX + 24;
  const titleX = spineX + 20 + 66 + 76 + 12;
  const rightTagX = width - padX - 14;

  let spineSvg = "";
  const rowsSvg: string[] = [];

  if (logs.length === 0) {
    rowsSvg.push(`
    <g class="settle d2">
      <text x="${padX + 16}" y="${startY + 20}" class="mono" font-size="12" fill="${theme.textMuted}">No public audit entries recorded in the current window.</text>
    </g>`);
  } else {
    if (logs.length > 1) {
      const topY = startY + 16;
      const bottomY = startY + (logs.length - 1) * rowHeight + 16;
      spineSvg = `<line x1="${spineX}" y1="${topY}" x2="${spineX}" y2="${bottomY}" stroke="${theme.border}" stroke-width="2"/>`;
    }
    const prepared = prepareRows(
      logs,
      profile,
      theme,
      (rtw) => rightTagX - rtw - titleX,
      12,
      26,
      "spaced"
    );
    prepared.forEach((row, idx) => {
      rowsSvg.push(
        renderFullRowGroup(
          row,
          idx,
          startY + idx * rowHeight + 16,
          width,
          theme,
          true
        )
      );
    });
  }

  const body = `
  <g class="settle d1">
    <text x="${padX}" y="30" class="mono" font-size="12" font-weight="700" fill="${theme.textPrimary}" letter-spacing="0.8">AUTOMATED AUDIT &amp; RELEASE LOG</text>
    <text x="${width - padX}" y="30" text-anchor="end" class="mono" font-size="10.5" fill="${theme.textMuted}">PUBLIC TIMELINE · PRs, RELEASES &amp; HARDENING</text>
  </g>
  <rect x="${padX}" y="44" width="${width - padX * 2}" height="${height - 58}" rx="6" fill="${theme.bgCard}" stroke="${theme.border}" stroke-width="1"/>
  <g class="settle d1">${spineSvg}</g>
  ${rowsSvg.join("")}
`;

  return { height, body };
}

function renderTelemetryAuditLog(
  profile: AnalyzedProfile,
  logs: AuditLogItem[],
  theme: ReturnType<typeof getTheme>,
  width: number
): { height: number; body: string } {
  const padX = 20;
  const cardY = 14;
  const headerH = 34;
  const rowH = 34;
  const cardH = headerH + Math.max(1, logs.length) * rowH + 8;
  const height = cardY + cardH + 14;
  const titleX = padX + 28 + 62 + 70 + 10;
  const rightTagX = width - padX - 14;

  const rowsSvg: string[] = [];
  if (logs.length === 0) {
    rowsSvg.push(`
    <g class="settle d2">
      <text x="${padX + 14}" y="${cardY + headerH + 20}" class="mono" font-size="11.5" fill="${theme.textMuted}">No public audit entries recorded in the current window.</text>
    </g>`);
  } else {
    const prepared = prepareRows(
      logs,
      profile,
      theme,
      (rtw) => rightTagX - rtw - titleX,
      11.5,
      24,
      "spaced"
    );
    prepared.forEach((row, idx) => {
      const cy = cardY + headerH + idx * rowH + 18;
      const divider =
        idx > 0
          ? `<line x1="${padX + 12}" y1="${cy - 17}" x2="${width - padX - 12}" y2="${cy - 17}" stroke="${theme.borderMuted}" stroke-width="1"/>`
          : "";
      rowsSvg.push(
        divider + renderTelemetryRowGroup(row, idx, cy, width, theme)
      );
    });
  }

  const body = `
  <g class="settle d1">
    <rect x="${padX}" y="${cardY}" width="${width - padX * 2}" height="${cardH}" rx="6" fill="${theme.bgCard}" stroke="${theme.border}" stroke-width="1"/>
    <text x="${padX + 14}" y="${cardY + 22}" class="mono" font-size="11" font-weight="700" fill="${theme.textSecondary}" letter-spacing="0.4">AUDIT &amp; RELEASE STREAM</text>
    <text x="${width - padX - 14}" y="${cardY + 22}" text-anchor="end" class="mono" font-size="10" fill="${theme.textMuted}">PUBLIC TIMELINE</text>
    <line x1="${padX + 12}" y1="${cardY + headerH}" x2="${width - padX - 12}" y2="${cardY + headerH}" stroke="${theme.borderMuted}" stroke-width="1"/>
  </g>
  ${rowsSvg.join("")}
`;

  return { height, body };
}

function renderBentoAuditLog(
  profile: AnalyzedProfile,
  logs: AuditLogItem[],
  theme: ReturnType<typeof getTheme>,
  width: number
): { height: number; body: string } {
  const padX = 18;
  const tileY = 14;
  const headerH = 38;
  const rowH = 36;
  const tileH = headerH + Math.max(1, logs.length) * rowH + 10;
  const height = tileY + tileH + 14;
  const titleX = padX + 14 + 10 + 72 + 12;
  const rightTagX = width - padX - 14;

  const rowsSvg: string[] = [];
  if (logs.length === 0) {
    rowsSvg.push(`
    <g class="settle d2">
      <text x="${padX + 14}" y="${tileY + headerH + 22}" class="mono" font-size="11.8" fill="${theme.textMuted}">No public audit entries recorded in the current window.</text>
    </g>`);
  } else {
    const prepared = prepareRows(
      logs,
      profile,
      theme,
      (rtw) => rightTagX - rtw - titleX,
      11.8,
      26,
      "spaced"
    );
    prepared.forEach((row, idx) => {
      const cy = tileY + headerH + idx * rowH + 19;
      const divider =
        idx > 0
          ? `<line x1="${padX + 14}" y1="${cy - 18}" x2="${width - padX - 14}" y2="${cy - 18}" stroke="${theme.borderMuted}" stroke-width="1"/>`
          : "";
      rowsSvg.push(divider + renderBentoRowGroup(row, idx, cy, width, theme));
    });
  }

  const countLabel = `${logs.length} ${logs.length === 1 ? "ENTRY" : "ENTRIES"} · PUBLIC`;
  const body = `
  <g class="settle d1">
    <rect x="${padX}" y="${tileY}" width="${width - padX * 2}" height="${tileH}" rx="6" fill="${theme.bgCard}" stroke="${theme.border}" stroke-width="1"/>
    <rect x="${padX}" y="${tileY}" width="${width - padX * 2}" height="3" rx="1.5" fill="${theme.cyan}"/>
    <text x="${padX + 14}" y="${tileY + 25}" class="mono" font-size="11" font-weight="700" fill="${theme.textSecondary}" letter-spacing="0.4">PUBLIC AUDIT TIMELINE</text>
    <text x="${width - padX - 14}" y="${tileY + 25}" text-anchor="end" class="mono" font-size="10" fill="${theme.textMuted}">${escapeXml(countLabel)}</text>
    <line x1="${padX + 14}" y1="${tileY + headerH}" x2="${width - padX - 14}" y2="${tileY + headerH}" stroke="${theme.borderMuted}" stroke-width="1"/>
  </g>
  ${rowsSvg.join("")}
`;

  return { height, body };
}

function renderPassportAuditLog(
  profile: AnalyzedProfile,
  logs: AuditLogItem[],
  theme: ReturnType<typeof getTheme>,
  width: number
): { height: number; body: string } {
  const padX = 20;
  const tableY = 40;
  const rowH = 34;
  const tableH = Math.max(1, logs.length) * rowH + 10;
  const height = tableY + tableH + 18;
  const titleX = padX + 114;
  const rightTagX = width - padX - 14;

  const rowsSvg: string[] = [];
  if (logs.length === 0) {
    rowsSvg.push(`
    <g class="settle d2">
      <text x="${padX + 16}" y="${tableY + 22}" class="mono" font-size="11" fill="${theme.textMuted}">No public audit entries recorded in the current window.</text>
    </g>`);
  } else {
    const prepared = prepareRows(
      logs,
      profile,
      theme,
      (rtw) => rightTagX - rtw - titleX,
      11,
      24,
      "spaced"
    );
    prepared.forEach((row, idx) => {
      const cy = tableY + 22 + idx * rowH;
      const divider =
        idx > 0
          ? `<line x1="${padX + 12}" y1="${cy - 17}" x2="${width - padX - 12}" y2="${cy - 17}" stroke="${theme.borderMuted}" stroke-width="1"/>`
          : "";
      rowsSvg.push(
        divider + renderPassportRowGroup(row, idx, cy, width, theme)
      );
    });
  }

  const body = `
  <rect x="7" y="7" width="${width - 14}" height="${height - 14}" rx="6" fill="none" stroke="${theme.borderMuted}" stroke-width="0.8" stroke-dasharray="4 3"/>
  <g class="settle d1">
    <text x="${padX}" y="26" class="mono" font-size="10" font-weight="700" fill="${theme.emerald}" letter-spacing="1.1">AUDIT LOG APPENDIX</text>
    <text x="${width - padX}" y="26" text-anchor="end" class="mono" font-size="10" fill="${theme.textMuted}">PUBLIC TIMELINE · @${escapeXml(profile.username)}</text>
  </g>
  <g class="settle d2">
    <rect x="${padX}" y="${tableY}" width="${width - padX * 2}" height="${tableH}" rx="6" fill="${theme.bgCard}" stroke="${theme.border}" stroke-width="1"/>
    ${rowsSvg.join("")}
  </g>
`;

  return { height, body };
}

function renderTerminalAuditLog(
  profile: AnalyzedProfile,
  logs: AuditLogItem[],
  theme: ReturnType<typeof getTheme>,
  width: number
): { height: number; body: string } {
  const padX = 18;
  const headerH = 36;
  const cmdBlockH = 42;
  const lineHeight = 26;
  const footerH = 36;
  const height =
    headerH + cmdBlockH + Math.max(1, logs.length) * lineHeight + footerH;
  const startY = headerH + 48;
  const titleX = padX + 4 + 60 + 74;
  const rightTagX = width - padX;

  const rowsSvg: string[] = [];
  if (logs.length === 0) {
    rowsSvg.push(`
    <g class="settle d2">
      <text x="${padX + 4}" y="${startY}" class="mono" font-size="11.5" fill="${theme.textMuted}">• no public audit entries recorded in current window</text>
    </g>`);
  } else {
    const prepared = prepareRows(
      logs,
      profile,
      theme,
      (rtw) => rightTagX - rtw - titleX,
      11.5,
      22,
      "compact"
    );
    prepared.forEach((row, idx) => {
      rowsSvg.push(
        renderTerminalRowGroup(
          row,
          idx,
          startY + idx * lineHeight,
          width,
          theme,
          false
        )
      );
    });
  }

  const footerY = height - 13;
  const body = `
  ${renderTerminalChrome(profile, width, headerH, theme)}
  ${rowsSvg.join("")}
  <line x1="${padX}" y1="${height - 29}" x2="${width - padX}" y2="${height - 29}" stroke="${theme.borderMuted}" stroke-width="1"/>
  <g class="settle d5">
    <text x="${padX + 4}" y="${footerY}" class="mono" font-size="10" fill="${theme.textMuted}">PUBLIC TIMELINE · PRs, RELEASES &amp; HARDENING</text>
    <text x="${width - padX}" y="${footerY}" text-anchor="end" class="mono" font-size="10" fill="${theme.textMuted}">${logs.length} ${logs.length === 1 ? "entry" : "entries"}</text>
  </g>
`;

  return { height, body };
}

export function renderAuditLogSvg(
  profile: AnalyzedProfile,
  mode: ThemeMode,
  width: number = SVG_WIDTH,
  variant: LayoutKey = profile.layout
): string {
  const theme = getTheme(mode, profile.colors);
  const limit = Math.max(1, Math.min(10, profile.auditLogLimit || 5));
  const logs = profile.auditLogs.slice(0, limit);

  let rendered: { height: number; body: string };
  switch (variant) {
    case "telemetry":
      rendered = renderTelemetryAuditLog(profile, logs, theme, width);
      break;
    case "bento":
      rendered = renderBentoAuditLog(profile, logs, theme, width);
      break;
    case "passport":
      rendered = renderPassportAuditLog(profile, logs, theme, width);
      break;
    case "terminal":
      rendered = renderTerminalAuditLog(profile, logs, theme, width);
      break;
    case "full":
    default:
      rendered = renderFullAuditLog(profile, logs, theme, width);
      break;
  }

  const rawSvg = renderSvgDocument({
    width,
    height: rendered.height,
    title: `${profile.username} — Automated Audit & Release Log`,
    desc: `Unified public engineering timeline for @${profile.username}`,
    theme,
    body: rendered.body,
  });

  return optimizeSvg(rawSvg);
}
