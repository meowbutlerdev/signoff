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
  renderSvgDocument,
  renderVerifiedStamp,
  resolveStampPresentation,
  truncateMono,
} from "./primitives.js";

interface PassportRow {
  key: string;
  value: string;
  accent: KpiAccentKey;
  verified: boolean;
}

function buildPassportRows(profile: AnalyzedProfile): PassportRow[] {
  const { guardrails: g, verification: v } = profile;

  const guardrailVal =
    g.inspectedRepos > 0
      ? `${g.coverageRatio}% (${g.guardrailedRepos}/${g.inspectedRepos} repos) · CI ${g.reposWithCi} · Tests ${g.reposWithTests} · AI ${g.reposWithAiGuardrails}`
      : "No repositories inspected in window";

  let governanceVal: string;
  let governanceVerified: boolean;
  if (v.prReviews > 0 || v.mergedPrs > 0) {
    const parts: string[] = [];
    if (v.prReviews > 0) {
      parts.push(
        `${fmt(v.prReviews)} PR ${v.prReviews === 1 ? "review" : "reviews"}`
      );
    }
    if (v.mergedPrs > 0) {
      const prWord = v.mergedPrs === 1 ? "PR" : "PRs";
      parts.push(
        v.externalMergedPrs > 0
          ? `${fmt(v.mergedPrs)} merged ${prWord} (${fmt(v.externalMergedPrs)} team/OSS)`
          : `${fmt(v.mergedPrs)} merged ${prWord}`
      );
    }
    governanceVal = parts.join(" · ");
    governanceVerified = true;
  } else if (v.ciChecksPassed > 0) {
    const rate =
      v.ciPassRate !== null ? ` (${v.ciPassRate.toFixed(1)}% pass)` : "";
    governanceVal = `${fmt(v.ciChecksPassed)}/${fmt(v.ciChecksTotal)} CI checks passed${rate}`;
    governanceVerified = true;
  } else {
    governanceVal = "Awaiting peer review or CI telemetry";
    governanceVerified = false;
  }

  let deliveryVal: string;
  let deliveryVerified: boolean;
  if (v.shippedReleases > 0) {
    const relWord = v.shippedReleases === 1 ? "release" : "releases";
    if (
      v.releaseReposCount === 1 &&
      v.latestPublicReleaseTag &&
      v.latestPublicReleaseRepo
    ) {
      const repoTag = formatReleaseRepoTag(
        v.latestPublicReleaseRepo,
        v.latestPublicReleaseTag,
        26,
        " "
      );
      deliveryVal = `${fmt(v.shippedReleases)} ${relWord} · ${repoTag}`;
    } else if (v.latestPublicReleaseTag && v.latestPublicReleaseRepo) {
      const repoTag = formatReleaseRepoTag(
        v.latestPublicReleaseRepo,
        v.latestPublicReleaseTag,
        20,
        " "
      );
      deliveryVal = `${fmt(v.shippedReleases)} ${relWord} · ${fmt(v.releaseReposCount)} ${v.releaseReposCount === 1 ? "repo" : "repos"} · ${repoTag}`;
    } else {
      deliveryVal = `${fmt(v.shippedReleases)} ${relWord} across ${fmt(v.releaseReposCount)} ${v.releaseReposCount === 1 ? "repo" : "repos"}`;
    }
    deliveryVerified = true;
  } else if (v.ciChecksPassed > 0) {
    deliveryVal = `${fmt(v.ciChecksPassed)} verified green ${v.ciChecksPassed === 1 ? "build" : "builds"}`;
    deliveryVerified = true;
  } else {
    deliveryVal = `${fmt(g.inspectedRepos)} active ${g.inspectedRepos === 1 ? "repo" : "repos"} audited`;
    deliveryVerified = g.inspectedRepos > 0;
  }

  const hygieneVal =
    v.inspectedCommits > 0 && v.hardeningCommits > 0
      ? `${v.hardeningRatio}% hardening (${fmt(v.fixAndSecurityCommits)} fix/sec · ${fmt(v.refactorAndHardenCommits)} refactor)`
      : "No hardening commits classified";

  const scopeShort = profile.includePrivateStats
    ? "Public + Private"
    : "Public only";
  const identityVal = v.hasLocalVerifiedSignature
    ? `Local GPG/SSH verified · ${scopeShort}`
    : `GitHub GraphQL · ${scopeShort}`;

  return [
    {
      key: "GUARDRAILS",
      value: guardrailVal,
      accent: "emerald",
      verified: g.guardrailedRepos > 0,
    },
    {
      key: "GOVERNANCE",
      value: governanceVal,
      accent: "cyan",
      verified: governanceVerified,
    },
    {
      key: "DELIVERY",
      value: deliveryVal,
      accent: "indigo",
      verified: deliveryVerified,
    },
    {
      key: "HYGIENE",
      value: hygieneVal,
      accent: "amber",
      verified: v.hardeningCommits > 0,
    },
    {
      key: "IDENTITY",
      value: identityVal,
      accent: "emerald",
      verified: true,
    },
  ];
}

export function renderPassportSvg(
  profile: AnalyzedProfile,
  mode: ThemeMode
): string {
  const theme = getTheme(mode, profile.colors);
  const width = LAYOUT_WIDTHS.passport; // 760
  const height = 264;
  const padX = 20;

  const showPeriod = profile.periodDisplay.includes("card");
  const handle = `@${profile.username}`;
  const statusShort = truncateMono(profile.statusText.toUpperCase(), 20);

  // Header right: status pill + optional [✓ GPG/SSH] stamp
  let rightCursor = width - padX;
  let gpgSvg = "";
  if (profile.verification.hasLocalVerifiedSignature) {
    const stamp = renderGpgStampPill({
      rightX: rightCursor,
      y: 15,
      theme,
      height: 22,
    });
    gpgSvg = stamp.svg;
    rightCursor -= stamp.width + 8;
  }

  const statusPillW = measureMonoPx(statusShort, 10) + 18;
  const statusPillX = rightCursor - statusPillW;

  const handleWidth = measureMonoPx(handle, 12.5) + 12;
  const availNamePx = width - padX * 2 - handleWidth - 12;
  const maxNameUnits = Math.max(20, Math.floor(availNamePx / (16.5 * 0.62)));
  const displayName = truncateMono(profile.displayName, maxNameUnits);

  // Left Audit Table (5 structured rows)
  const tableX = padX;
  const tableY = 62;
  const tableW = 532;
  const tableH = 180;
  const rows = buildPassportRows(profile);

  const rowsSvg = rows
    .map((row, idx) => {
      const ry = tableY + 26 + idx * 34;
      const accent = getAccentColor(theme, row.accent);
      const divider =
        idx > 0
          ? `<line x1="${tableX + 12}" y1="${ry - 18}" x2="${tableX + tableW - 12}" y2="${ry - 18}" stroke="${theme.borderMuted}" stroke-width="1"/>`
          : "";
      const dot = row.verified
        ? `<circle cx="${tableX + 18}" cy="${ry - 3.5}" r="3.5" fill="${accent.fg}"/>`
        : `<circle cx="${tableX + 18}" cy="${ry - 3.5}" r="3.5" fill="none" stroke="${theme.border}" stroke-width="1.2"/>`;
      return `
      ${divider}
      <g class="settle d${Math.min(5, idx + 1)}">
        ${dot}
        <text x="${tableX + 30}" y="${ry}" class="mono" font-size="10.5" font-weight="700" fill="${theme.textSecondary}" letter-spacing="0.4">${escapeXml(row.key)}</text>
        <text x="${tableX + 128}" y="${ry}" class="mono" font-size="11" font-weight="500" fill="${theme.textPrimary}">${escapeXml(truncateMono(row.value, 47))}</text>
      </g>`;
    })
    .join("");

  // Right Circular Factual Verification Seal (NO arbitrary grade like TIER A+)
  const sealCx = 656;
  const sealCy = 144;
  const windowShort =
    profile.lookbackMonths === "all"
      ? "ALL TIME"
      : `${profile.lookbackMonths}M`;
  const sealBottomText = showPeriod
    ? `ENGINEERING · ${windowShort}`
    : "ENGINEERING";
  const stampMeta = resolveStampPresentation(profile.stampState, theme);
  const sealSvg = renderVerifiedStamp({
    cx: sealCx,
    cy: sealCy,
    radius: 56,
    theme,
    idPrefix: `passport-${mode}`,
    topText: "HUMAN SIGN-OFF",
    bottomText: sealBottomText,
    bannerText: stampMeta.bannerText,
    color: stampMeta.color,
  });
  const sealSubCaption = showPeriod
    ? `${profile.periodStart.slice(0, 7).replace("-", ".")}–${profile.periodEnd.slice(0, 7).replace("-", ".")}`
    : "GITHUB GRAPHQL";

  const body = `
  <!-- Top accent bar & subtle inner passport frame -->
  <rect x="1" y="1" width="${width - 2}" height="3" rx="2" fill="${theme.emerald}" opacity="0.88"/>
  <rect x="7" y="7" width="${width - 14}" height="${height - 14}" rx="6" fill="none" stroke="${theme.borderMuted}" stroke-width="0.8" stroke-dasharray="4 3"/>

  <!-- Header -->
  <g class="settle d1">
    <text x="${padX}" y="23" class="mono" font-size="10" font-weight="700" fill="${theme.emerald}" letter-spacing="1.1">ENGINEERING AUDIT PASSPORT</text>
    <text x="${padX}" y="45" class="sans" font-size="16.5" font-weight="700" fill="${theme.textPrimary}">${escapeXml(displayName)}<tspan dx="8" class="mono" font-size="12.5" font-weight="600" fill="${theme.cyan}">${escapeXml(handle)}</tspan></text>
    <rect x="${statusPillX}" y="15" width="${statusPillW}" height="22" rx="4" fill="${theme.bgCard}" stroke="${theme.border}" stroke-width="0.9"/>
    <text x="${statusPillX + statusPillW / 2}" y="26" dominant-baseline="central" text-anchor="middle" class="mono" font-size="10" font-weight="600" fill="${theme.textSecondary}">${escapeXml(statusShort)}</text>
  </g>
  ${gpgSvg}

  <!-- Left Structured Audit Rows -->
  <g class="settle d2">
    <rect x="${tableX}" y="${tableY}" width="${tableW}" height="${tableH}" rx="6" fill="${theme.bgCard}" stroke="${theme.border}" stroke-width="1"/>
    ${rowsSvg}
  </g>

  <!-- Right Factual Verification Seal -->
  ${sealSvg}
  <text x="${sealCx}" y="236" text-anchor="middle" class="mono" font-size="10" fill="${theme.textMuted}">${escapeXml(sealSubCaption)}</text>
`;

  const rawSvg = renderSvgDocument({
    width,
    height,
    title: `${profile.displayName} (${handle}) — Engineering Audit Passport`,
    desc: `Engineering audit passport displaying guardrails, governance, delivery, hygiene, and factual verification seal for ${handle}`,
    theme,
    body,
  });

  return optimizeSvg(rawSvg);
}
