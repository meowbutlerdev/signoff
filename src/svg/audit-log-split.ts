import { getTheme, SVG_WIDTH } from "../theme/tokens.js";
import type { AnalyzedProfile, LayoutKey, ThemeMode } from "../types.js";
import {
  buildInnerBoxSlice,
  prepareRows,
  renderBentoRowGroup,
  renderFullRowGroup,
  renderPassportRowGroup,
  renderTelemetryRowGroup,
  renderTerminalChrome,
  renderTerminalRowGroup,
} from "./audit-log-shared.js";
import { optimizeSvg } from "./optimizer.js";
import { escapeXml, renderSliceSvgDocument } from "./primitives.js";

export interface SplitAuditLogPart {
  key: string; // e.g. "audit-log-header", "audit-log-row-1", ..., "audit-log-footer"
  svg: string;
  url?: string;
  alt: string;
}

export function renderSplitAuditLogSvgs(
  profile: AnalyzedProfile,
  mode: ThemeMode,
  width: number = SVG_WIDTH,
  variant: LayoutKey = profile.layout
): SplitAuditLogPart[] {
  const theme = getTheme(mode, profile.colors);
  const limit = Math.max(1, Math.min(10, profile.auditLogLimit || 5));
  const logs = profile.auditLogs.slice(0, limit);
  const parts: SplitAuditLogPart[] = [];

  const makeSlice = (
    key: string,
    height: number,
    position: "top" | "middle" | "bottom",
    title: string,
    desc: string,
    body: string,
    url?: string
  ) => {
    const raw = renderSliceSvgDocument({
      width,
      height,
      title,
      desc,
      theme,
      position,
      body,
    });
    parts.push({ key, svg: optimizeSvg(raw), url, alt: title });
  };

  if (variant === "telemetry") {
    const padX = 20;
    const headerH = 44;
    const rowH = 30;
    const footerH = 22;
    const titleX = padX + 28 + 58 + 64 + 10;
    const rightTagX = width - padX - 14;

    makeSlice(
      "audit-log-header",
      headerH,
      "top",
      `${profile.username} — Audit & Release Stream`,
      `Public engineering audit stream header for @${profile.username}`,
      `
      <g class="settle d1">
        ${buildInnerBoxSlice(padX, width - padX * 2, 14, headerH, "top", theme)}
        <text x="${padX + 14}" y="34" class="mono" font-size="9.5" font-weight="700" fill="${theme.textSecondary}" letter-spacing="0.5">AUDIT &amp; RELEASE STREAM</text>
        <text x="${width - padX - 14}" y="34" text-anchor="end" class="mono" font-size="8.8" fill="${theme.textMuted}">PUBLIC TIMELINE</text>
        <line x1="${padX + 12}" y1="${headerH - 0.5}" x2="${width - padX - 12}" y2="${headerH - 0.5}" stroke="${theme.borderMuted}" stroke-width="1"/>
      </g>`
    );

    const prepared = prepareRows(
      logs,
      profile,
      theme,
      (rtw) => rightTagX - rtw - titleX,
      10.2,
      24,
      "spaced"
    );
    prepared.forEach((row, idx) => {
      const divider =
        idx > 0
          ? `<line x1="${padX + 12}" y1="0.5" x2="${width - padX - 12}" y2="0.5" stroke="${theme.borderMuted}" stroke-width="1"/>`
          : "";
      makeSlice(
        `audit-log-row-${idx + 1}`,
        rowH,
        "middle",
        `[${row.badgeLabel}] ${row.repoLabel} — ${row.entry.title}`,
        `Audit log entry ${idx + 1} for @${profile.username}`,
        `${buildInnerBoxSlice(padX, width - padX * 2, 0, rowH, "middle", theme)}${divider}${renderTelemetryRowGroup(row, idx, rowH / 2, width, theme)}`,
        row.entry.url
      );
    });

    makeSlice(
      "audit-log-footer",
      footerH,
      "bottom",
      `${profile.username} — Audit & Release Stream Footer`,
      `Footer frame for @${profile.username} audit stream`,
      buildInnerBoxSlice(padX, width - padX * 2, footerH - 14, footerH, "bottom", theme)
    );
    return parts;
  }

  if (variant === "bento") {
    const padX = 18;
    const headerH = 48;
    const rowH = 32;
    const footerH = 24;
    const titleX = padX + 14 + 10 + 66 + 12;
    const rightTagX = width - padX - 14;
    const countLabel = `${logs.length} ${logs.length === 1 ? "ENTRY" : "ENTRIES"} · PUBLIC`;

    makeSlice(
      "audit-log-header",
      headerH,
      "top",
      `${profile.username} — Public Audit Timeline`,
      `Public audit timeline header for @${profile.username}`,
      `
      <g class="settle d1">
        ${buildInnerBoxSlice(padX, width - padX * 2, 14, headerH, "top", theme)}
        <rect x="${padX}" y="14" width="${width - padX * 2}" height="3" rx="1.5" fill="${theme.cyan}"/>
        <text x="${padX + 14}" y="37" class="mono" font-size="9.5" font-weight="700" fill="${theme.textSecondary}" letter-spacing="0.5">PUBLIC AUDIT TIMELINE</text>
        <text x="${width - padX - 14}" y="37" text-anchor="end" class="mono" font-size="8.8" fill="${theme.textMuted}">${escapeXml(countLabel)}</text>
        <line x1="${padX + 14}" y1="${headerH - 0.5}" x2="${width - padX - 14}" y2="${headerH - 0.5}" stroke="${theme.borderMuted}" stroke-width="1"/>
      </g>`
    );

    const prepared = prepareRows(
      logs,
      profile,
      theme,
      (rtw) => rightTagX - rtw - titleX,
      10.4,
      26,
      "spaced"
    );
    prepared.forEach((row, idx) => {
      const divider =
        idx > 0
          ? `<line x1="${padX + 14}" y1="0.5" x2="${width - padX - 14}" y2="0.5" stroke="${theme.borderMuted}" stroke-width="1"/>`
          : "";
      makeSlice(
        `audit-log-row-${idx + 1}`,
        rowH,
        "middle",
        `[${row.badgeLabel}] ${row.repoLabel} — ${row.entry.title}`,
        `Audit log entry ${idx + 1} for @${profile.username}`,
        `${buildInnerBoxSlice(padX, width - padX * 2, 0, rowH, "middle", theme)}${divider}${renderBentoRowGroup(row, idx, rowH / 2, width, theme)}`,
        row.entry.url
      );
    });

    makeSlice(
      "audit-log-footer",
      footerH,
      "bottom",
      `${profile.username} — Public Audit Timeline Footer`,
      `Footer frame for @${profile.username} audit timeline`,
      buildInnerBoxSlice(padX, width - padX * 2, footerH - 14, footerH, "bottom", theme)
    );
    return parts;
  }

  if (variant === "passport") {
    const padX = 20;
    const headerH = 44;
    const rowH = 30;
    const footerH = 24;
    const titleX = padX + 106;
    const rightTagX = width - padX - 14;
    const dashedTop = `M 7,${headerH} L 7,13 A 6,6 0 0,1 13,7 L ${width - 13},7 A 6,6 0 0,1 ${width - 7},13 L ${width - 7},${headerH}`;
    const dashedBottom = `M 7,0 L 7,${footerH - 13} A 6,6 0 0,0 13,${footerH - 7} L ${width - 13},${footerH - 7} A 6,6 0 0,0 ${width - 7},${footerH - 13} L ${width - 7},0`;

    makeSlice(
      "audit-log-header",
      headerH,
      "top",
      `${profile.username} — Audit Log Appendix`,
      `Passport audit log appendix header for @${profile.username}`,
      `
      <path d="${dashedTop}" fill="none" stroke="${theme.borderMuted}" stroke-width="0.8" stroke-dasharray="4 3"/>
      <g class="settle d1">
        <text x="${padX}" y="25" class="mono" font-size="8.8" font-weight="700" fill="${theme.emerald}" letter-spacing="1.2">AUDIT LOG APPENDIX</text>
        <text x="${width - padX}" y="25" text-anchor="end" class="mono" font-size="8.8" fill="${theme.textMuted}">PUBLIC TIMELINE · @${escapeXml(profile.username)}</text>
      </g>
      ${buildInnerBoxSlice(padX, width - padX * 2, 36, headerH, "top", theme)}`
    );

    const prepared = prepareRows(
      logs,
      profile,
      theme,
      (rtw) => rightTagX - rtw - titleX,
      9.8,
      24,
      "spaced"
    );
    prepared.forEach((row, idx) => {
      const divider =
        idx > 0
          ? `<line x1="${padX + 12}" y1="0.5" x2="${width - padX - 12}" y2="0.5" stroke="${theme.borderMuted}" stroke-width="1"/>`
          : "";
      makeSlice(
        `audit-log-row-${idx + 1}`,
        rowH,
        "middle",
        `[${row.badgeLabel}] ${row.repoLabel} — ${row.entry.title}`,
        `Audit log entry ${idx + 1} for @${profile.username}`,
        `
        <line x1="7" y1="0" x2="7" y2="${rowH}" stroke="${theme.borderMuted}" stroke-width="0.8" stroke-dasharray="4 3"/>
        <line x1="${width - 7}" y1="0" x2="${width - 7}" y2="${rowH}" stroke="${theme.borderMuted}" stroke-width="0.8" stroke-dasharray="4 3"/>
        ${buildInnerBoxSlice(padX, width - padX * 2, 0, rowH, "middle", theme)}
        ${divider}
        ${renderPassportRowGroup(row, idx, rowH / 2, width, theme)}`,
        row.entry.url
      );
    });

    makeSlice(
      "audit-log-footer",
      footerH,
      "bottom",
      `${profile.username} — Audit Log Appendix Footer`,
      `Footer frame for @${profile.username} passport appendix`,
      `
      <path d="${dashedBottom}" fill="none" stroke="${theme.borderMuted}" stroke-width="0.8" stroke-dasharray="4 3"/>
      ${buildInnerBoxSlice(padX, width - padX * 2, footerH - 16, footerH, "bottom", theme)}`
    );
    return parts;
  }

  if (variant === "terminal") {
    const padX = 18;
    const chromeH = 34;
    const headerH = 66;
    const rowH = 24;
    const footerH = 34;
    const titleX = padX + 4 + 56 + 68;
    const rightTagX = width - padX;

    makeSlice(
      "audit-log-header",
      headerH,
      "top",
      `${profile.username} — Signoff Log`,
      `CLI audit log header for @${profile.username}`,
      renderTerminalChrome(profile, width, chromeH, theme)
    );

    const prepared = prepareRows(
      logs,
      profile,
      theme,
      (rtw) => rightTagX - rtw - titleX,
      10.4,
      22,
      "compact"
    );
    prepared.forEach((row, idx) => {
      makeSlice(
        `audit-log-row-${idx + 1}`,
        rowH,
        "middle",
        `[${row.badgeLabel}] ${row.repoLabel} — ${row.entry.title}`,
        `CLI audit log entry ${idx + 1} for @${profile.username}`,
        renderTerminalRowGroup(row, idx, rowH / 2, width, theme, true),
        row.entry.url
      );
    });

    makeSlice(
      "audit-log-footer",
      footerH,
      "bottom",
      `${profile.username} — Signoff Log Footer`,
      `CLI audit log footer for @${profile.username}`,
      `
      <line x1="${padX}" y1="6" x2="${width - padX}" y2="6" stroke="${theme.borderMuted}" stroke-width="1"/>
      <g class="settle d5">
        <text x="${padX + 4}" y="${footerH - 13}" class="mono" font-size="9" fill="${theme.textMuted}">PUBLIC TIMELINE · PRs, RELEASES &amp; HARDENING</text>
        <text x="${width - padX}" y="${footerH - 13}" text-anchor="end" class="mono" font-size="9" fill="${theme.textMuted}">${logs.length} ${logs.length === 1 ? "entry" : "entries"}</text>
      </g>`
    );
    return parts;
  }

  // Default: "full" layout
  const padX = 24;
  const headerH = 52;
  const rowH = 36;
  const footerH = 22;
  const spineX = padX + 24;
  const titleX = spineX + 20 + 64 + 72 + 12;
  const rightTagX = width - padX - 14;

  makeSlice(
    "audit-log-header",
    headerH,
    "top",
    `${profile.username} — Automated Audit & Release Log`,
    `Automated audit & release log header for @${profile.username}`,
    `
    <g class="settle d1">
      <text x="${padX}" y="30" class="mono" font-size="11.5" font-weight="700" fill="${theme.textPrimary}" letter-spacing="0.8">AUTOMATED AUDIT &amp; RELEASE LOG</text>
      <text x="${width - padX}" y="30" text-anchor="end" class="mono" font-size="10" fill="${theme.textMuted}">PUBLIC TIMELINE · PRs, RELEASES &amp; HARDENING</text>
    </g>
    ${buildInnerBoxSlice(padX, width - padX * 2, 44, headerH, "top", theme)}`
  );

  const prepared = prepareRows(
    logs,
    profile,
    theme,
    (rtw) => rightTagX - rtw - titleX,
    11.5,
    26,
    "spaced"
  );
  prepared.forEach((row, idx) => {
    const cy = rowH / 2;
    const isFirst = idx === 0;
    const isLast = idx === prepared.length - 1;
    let spineSegment = "";
    if (prepared.length > 1) {
      const y1 = isFirst ? cy : 0;
      const y2 = isLast ? cy : rowH;
      spineSegment = `<line x1="${spineX}" y1="${y1}" x2="${spineX}" y2="${y2}" stroke="${theme.border}" stroke-width="2"/>`;
    }
    const rowBg =
      idx % 2 === 0
        ? `<rect x="${padX + 6}" y="2" width="${width - padX * 2 - 12}" height="${rowH - 4}" rx="5" fill="${theme.bgSubtle}" opacity="0.55"/>`
        : "";
    makeSlice(
      `audit-log-row-${idx + 1}`,
      rowH,
      "middle",
      `[${row.badgeLabel}] ${row.repoLabel} — ${row.entry.title}`,
      `Audit log entry ${idx + 1} for @${profile.username}`,
      `
      ${buildInnerBoxSlice(padX, width - padX * 2, 0, rowH, "middle", theme)}
      ${rowBg}
      ${spineSegment}
      ${renderFullRowGroup(row, idx, cy, width, theme, false)}`,
      row.entry.url
    );
  });

  makeSlice(
    "audit-log-footer",
    footerH,
    "bottom",
    `${profile.username} — Automated Audit & Release Log Footer`,
    `Footer frame for @${profile.username} audit log`,
    buildInnerBoxSlice(padX, width - padX * 2, footerH - 14, footerH, "bottom", theme)
  );
  return parts;
}
