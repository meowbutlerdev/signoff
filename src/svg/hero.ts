import { getTheme } from "../theme/tokens.js";
import type { AnalyzedProfile, ThemeMode } from "../types.js";
import { optimizeSvg } from "./optimizer.js";
import {
  escapeXml,
  measureMonoPx,
  renderSvgDocument,
  renderVerifiedStamp,
  resolveStampPresentation,
  truncateMono,
  wrapText,
} from "./primitives.js";

export function renderHeroSvg(
  profile: AnalyzedProfile,
  mode: ThemeMode
): string {
  const theme = getTheme(mode, profile.colors);
  const height = 248;

  const displayName = truncateMono(profile.displayName, 28);
  const handle = `@${profile.username}`;
  const bioLines = wrapText(profile.bio, 48, 2);
  const badgeLabel = profile.profileBadge;
  const statusLabel = `STATUS: ${truncateMono(profile.statusText.toUpperCase(), 30)}`;

  const statusPillWidth = Math.min(390, measureMonoPx(statusLabel, 10.5) + 34);
  const badgePillWidth = measureMonoPx(badgeLabel, 9.5) + 20;

  const extraStyles = `
    @keyframes statusBlink {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.35; }
    }
    .status-dot {
      animation: statusBlink 2.4s ease-in-out infinite;
    }
  `;

  const stampMeta = resolveStampPresentation(profile.stampState, theme);
  const stamp = renderVerifiedStamp({
    cx: 76,
    cy: 76,
    radius: 43,
    theme,
    idPrefix: `hero-${mode}`,
    topText: "HUMAN SIGN-OFF",
    bottomText: "ENGINEERING",
    bannerText: stampMeta.bannerText,
    color: stampMeta.color,
  });

  const bioSvg = bioLines
    .map(
      (line, idx) =>
        `<text x="30" y="${150 + idx * 19}" class="sans" font-size="13" fill="${theme.textSecondary}">${escapeXml(line)}</text>`
    )
    .join("\n    ");

  // Right-side Engineering Verification Checklist Card
  const cardX = 564;
  const cardY = 24;
  const cardW = 290;
  const cardH = 200;
  const verifiedCount = profile.checklistItems.filter((i) => i.verified).length;

  const checklistRows = profile.checklistItems
    .slice(0, 4)
    .map((item, idx) => {
      const ry = cardY + 52 + idx * 34;
      const icon = item.verified
        ? `<circle cx="${cardX + 20}" cy="${ry - 3}" r="7" fill="${theme.emeraldSoft}" stroke="${theme.emerald}" stroke-width="1"/>
           <path d="M ${cardX + 16.5} ${ry - 3} L ${cardX + 19} ${ry - 0.5} L ${cardX + 23.5} ${ry - 5.5}" fill="none" stroke="${theme.emerald}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`
        : `<circle cx="${cardX + 20}" cy="${ry - 3}" r="7" fill="none" stroke="${theme.border}" stroke-width="1.2"/>
           <circle cx="${cardX + 20}" cy="${ry - 3}" r="2" fill="${theme.textMuted}"/>`;
      const detailColor = item.verified ? theme.emerald : theme.textMuted;

      return `
      <g class="settle d${idx + 2}">
        ${icon}
        <text x="${cardX + 35}" y="${ry}" class="mono" font-size="10.5" font-weight="600" fill="${theme.textPrimary}">${escapeXml(truncateMono(item.label, 19))}</text>
        <text x="${cardX + cardW - 14}" y="${ry}" text-anchor="end" class="mono" font-size="10" font-weight="600" fill="${detailColor}">${escapeXml(truncateMono(item.detail, 15))}</text>
      </g>`;
    })
    .join("\n");

  const checklistCard = `
  <g class="settle d2">
    <rect x="${cardX}" y="${cardY}" width="${cardW}" height="${cardH}" rx="6" fill="${theme.bgCard}" stroke="${theme.border}" stroke-width="1"/>
    <rect x="${cardX}" y="${cardY}" width="${cardW}" height="3" rx="1.5" fill="${theme.emerald}"/>
    <text x="${cardX + 14}" y="${cardY + 24}" class="mono" font-size="9.5" font-weight="700" fill="${theme.textSecondary}" letter-spacing="0.6">${escapeXml(profile.checklistTitle)}</text>
    <text x="${cardX + cardW - 14}" y="${cardY + 24}" text-anchor="end" class="mono" font-size="9.5" font-weight="700" fill="${theme.emerald}">${verifiedCount}/${profile.checklistItems.length} ACTIVE</text>
    <line x1="${cardX + 14}" y1="${cardY + 34}" x2="${cardX + cardW - 14}" y2="${cardY + 34}" stroke="${theme.borderMuted}" stroke-width="1"/>
    ${checklistRows}
    <line x1="${cardX + 14}" y1="${cardY + cardH - 26}" x2="${cardX + cardW - 14}" y2="${cardY + cardH - 26}" stroke="${theme.borderMuted}" stroke-width="1"/>
    <text x="${cardX + 14}" y="${cardY + cardH - 10}" class="mono" font-size="8.5" fill="${theme.textMuted}">SOURCE: GITHUB GRAPHQL</text>
    <text x="${cardX + cardW - 14}" y="${cardY + cardH - 10}" text-anchor="end" class="mono" font-size="8.5" fill="${theme.textMuted}">${escapeXml(profile.periodDisplay.includes("hero") ? profile.periodLabel : profile.scopeLabel)}</text>
  </g>`;

  const body = `
  <!-- Subtle header top accent bar -->
  <rect x="1" y="1" width="878" height="3" rx="2" fill="${theme.emerald}" opacity="0.85"/>

  ${stamp}

  <!-- Identity block -->
  <g class="settle d2">
    <text x="138" y="62" class="sans" font-size="25" font-weight="700" fill="${theme.textPrimary}">${escapeXml(displayName)}</text>
    <text x="138" y="86" class="mono" font-size="13.5" font-weight="600" fill="${theme.cyan}">${escapeXml(handle)}</text>
    <rect x="138" y="98" width="${badgePillWidth}" height="20" rx="4" fill="${theme.bgCard}" stroke="${theme.border}" stroke-width="1"/>
    <text x="148" y="111.5" class="mono" font-size="9.5" font-weight="600" fill="${theme.textSecondary}">${escapeXml(badgeLabel)}</text>
  </g>

  <!-- Bio -->
  <g class="settle d3">
    ${bioSvg}
  </g>

  <!-- Live Status Badge -->
  <g class="settle d4" transform="translate(30, 196)">
    <rect x="0" y="0" width="${statusPillWidth}" height="28" rx="6" fill="${theme.bgCard}" stroke="${theme.border}" stroke-width="1"/>
    <circle class="status-dot" cx="15" cy="14" r="4" fill="${theme.emerald}"/>
    <text x="27" y="17.5" class="mono" font-size="10.5" font-weight="600" fill="${theme.textPrimary}">${escapeXml(statusLabel)}</text>
  </g>

  <!-- Engineering Verification Checklist Card -->
  ${checklistCard}
`;

  const rawSvg = renderSvgDocument({
    height,
    title: `${profile.displayName} (${handle}) — Sign-off Engineering Hero`,
    desc: `Human sign-off profile header and engineering checklist for ${handle}`,
    theme,
    styles: extraStyles,
    body,
  });

  return optimizeSvg(rawSvg);
}
