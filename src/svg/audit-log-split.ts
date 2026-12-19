import { CARD_RADIUS, getTheme, SVG_WIDTH } from "../theme/tokens.js";
import type { AnalyzedProfile, LayoutKey, ThemeMode } from "../types.js";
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

export interface SplitAuditLogPart {
  key: string; // e.g. "audit-log-header", "audit-log-row-1", ..., optional "audit-log-footer"
  svg: string;
  url?: string;
  alt: string;
}

/**
 * Renders clickable per-row Audit Log SVGs as self-contained closed cards.
 *
 * GitHub README strips inline CSS and renders stacked `<picture><img /></picture><br />`
 * elements with ~4–6px baseline descender spacing (and even larger gaps when scaled
 * down on mobile). Using closed rounded cards instead of open-ended vertical slices
 * turns that unavoidable gap into clean, consistent spacing with zero broken borders.
 */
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

  const makeCard = (
    key: string,
    height: number,
    title: string,
    desc: string,
    body: string,
    options?: { url?: string; surface?: "canvas" | "card" }
  ) => {
    const surface = options?.surface ?? "canvas";
    const cardBg =
      surface === "card"
        ? `<rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="${CARD_RADIUS}" fill="${theme.bgCard}" stroke="${theme.border}" stroke-width="1"/>`
        : "";
    const raw = renderSvgDocument({
      width,
      height,
      title,
      desc,
      theme,
      body: `${cardBg}${body}`,
    });
    parts.push({ key, svg: optimizeSvg(raw), url: options?.url, alt: title });
  };

  if (variant === "telemetry") {
    const padX = 20;
    const headerH = 38;
    const rowH = 36;
    const titleX = padX + 28 + 62 + 70 + 10;
    const rightTagX = width - padX - 14;

    makeCard(
      "audit-log-header",
      headerH,
      `${profile.username} — Audit & Release Stream`,
      `Public engineering audit stream header for @${profile.username}`,
      `
      <g class="settle d1">
        <text x="${padX + 14}" y="${headerH / 2}" dominant-baseline="central" class="mono" font-size="11" font-weight="700" fill="${theme.textSecondary}" letter-spacing="0.4">AUDIT &amp; RELEASE STREAM</text>
        <text x="${width - padX - 14}" y="${headerH / 2}" dominant-baseline="central" text-anchor="end" class="mono" font-size="10" fill="${theme.textMuted}">PUBLIC TIMELINE</text>
      </g>`
    );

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
      makeCard(
        `audit-log-row-${idx + 1}`,
        rowH,
        `[${row.badgeLabel}] ${row.repoLabel} — ${row.entry.title}`,
        `Audit log entry ${idx + 1} for @${profile.username}`,
        renderTelemetryRowGroup(row, idx, rowH / 2, width, theme),
        { url: row.entry.url, surface: "card" }
      );
    });

    return parts;
  }

  if (variant === "bento") {
    const padX = 18;
    const headerH = 42;
    const rowH = 38;
    const titleX = padX + 14 + 10 + 72 + 12;
    const rightTagX = width - padX - 14;
    const countLabel = `${logs.length} ${logs.length === 1 ? "ENTRY" : "ENTRIES"} · PUBLIC`;

    makeCard(
      "audit-log-header",
      headerH,
      `${profile.username} — Public Audit Timeline`,
      `Public audit timeline header for @${profile.username}`,
      `
      <rect x="1" y="1" width="${width - 2}" height="3" rx="2" fill="${theme.cyan}" opacity="0.9"/>
      <g class="settle d1">
        <text x="${padX + 14}" y="${headerH / 2 + 1.5}" dominant-baseline="central" class="mono" font-size="11" font-weight="700" fill="${theme.textSecondary}" letter-spacing="0.4">PUBLIC AUDIT TIMELINE</text>
        <text x="${width - padX - 14}" y="${headerH / 2 + 1.5}" dominant-baseline="central" text-anchor="end" class="mono" font-size="10" fill="${theme.textMuted}">${escapeXml(countLabel)}</text>
      </g>`
    );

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
      makeCard(
        `audit-log-row-${idx + 1}`,
        rowH,
        `[${row.badgeLabel}] ${row.repoLabel} — ${row.entry.title}`,
        `Audit log entry ${idx + 1} for @${profile.username}`,
        renderBentoRowGroup(row, idx, rowH / 2, width, theme),
        { url: row.entry.url, surface: "card" }
      );
    });

    return parts;
  }

  if (variant === "passport") {
    const padX = 20;
    const headerH = 38;
    const rowH = 36;
    const titleX = padX + 114;
    const rightTagX = width - padX - 14;

    makeCard(
      "audit-log-header",
      headerH,
      `${profile.username} — Audit Log Appendix`,
      `Passport audit log appendix header for @${profile.username}`,
      `
      <rect x="5.5" y="5.5" width="${width - 11}" height="${headerH - 11}" rx="4" fill="none" stroke="${theme.borderMuted}" stroke-width="0.8" stroke-dasharray="4 3"/>
      <g class="settle d1">
        <text x="${padX}" y="${headerH / 2}" dominant-baseline="central" class="mono" font-size="10" font-weight="700" fill="${theme.emerald}" letter-spacing="1.1">AUDIT LOG APPENDIX</text>
        <text x="${width - padX}" y="${headerH / 2}" dominant-baseline="central" text-anchor="end" class="mono" font-size="10" fill="${theme.textMuted}">PUBLIC TIMELINE · @${escapeXml(profile.username)}</text>
      </g>`
    );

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
      makeCard(
        `audit-log-row-${idx + 1}`,
        rowH,
        `[${row.badgeLabel}] ${row.repoLabel} — ${row.entry.title}`,
        `Audit log entry ${idx + 1} for @${profile.username}`,
        renderPassportRowGroup(row, idx, rowH / 2, width, theme),
        { url: row.entry.url, surface: "card" }
      );
    });

    return parts;
  }

  if (variant === "terminal") {
    const padX = 18;
    const chromeH = 36;
    const headerH = 72;
    const rowH = 30;
    const footerH = 32;
    const titleX = padX + 4 + 60 + 74;
    const rightTagX = width - padX;

    makeCard(
      "audit-log-header",
      headerH,
      `${profile.username} — Signoff Log`,
      `CLI audit log header for @${profile.username}`,
      renderTerminalChrome(profile, width, chromeH, theme)
    );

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
      makeCard(
        `audit-log-row-${idx + 1}`,
        rowH,
        `[${row.badgeLabel}] ${row.repoLabel} — ${row.entry.title}`,
        `CLI audit log entry ${idx + 1} for @${profile.username}`,
        renderTerminalRowGroup(row, idx, rowH / 2, width, theme, true),
        { url: row.entry.url, surface: "canvas" }
      );
    });

    makeCard(
      "audit-log-footer",
      footerH,
      `${profile.username} — Signoff Log Footer`,
      `CLI audit log footer for @${profile.username}`,
      `
      <g class="settle d5">
        <text x="${padX + 4}" y="${footerH / 2}" dominant-baseline="central" class="mono" font-size="10" fill="${theme.textMuted}">PUBLIC TIMELINE · PRs, RELEASES &amp; HARDENING</text>
        <text x="${width - padX}" y="${footerH / 2}" dominant-baseline="central" text-anchor="end" class="mono" font-size="10" fill="${theme.textMuted}">${logs.length} ${logs.length === 1 ? "entry" : "entries"}</text>
      </g>`,
      { surface: "card" }
    );
    return parts;
  }

  // Default: "full" layout
  const padX = 24;
  const headerH = 42;
  const rowH = 40;
  const spineX = padX + 24;
  const titleX = spineX + 20 + 66 + 76 + 12;
  const rightTagX = width - padX - 14;

  makeCard(
    "audit-log-header",
    headerH,
    `${profile.username} — Automated Audit & Release Log`,
    `Automated audit & release log header for @${profile.username}`,
    `
    <g class="settle d1">
      <text x="${padX}" y="${headerH / 2}" dominant-baseline="central" class="mono" font-size="12" font-weight="700" fill="${theme.textPrimary}" letter-spacing="0.8">AUTOMATED AUDIT &amp; RELEASE LOG</text>
      <text x="${width - padX}" y="${headerH / 2}" dominant-baseline="central" text-anchor="end" class="mono" font-size="10.5" fill="${theme.textMuted}">PUBLIC TIMELINE · PRs, RELEASES &amp; HARDENING</text>
    </g>`
  );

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
    makeCard(
      `audit-log-row-${idx + 1}`,
      rowH,
      `[${row.badgeLabel}] ${row.repoLabel} — ${row.entry.title}`,
      `Audit log entry ${idx + 1} for @${profile.username}`,
      renderFullRowGroup(row, idx, rowH / 2, width, theme, false),
      { url: row.entry.url, surface: "card" }
    );
  });

  return parts;
}
