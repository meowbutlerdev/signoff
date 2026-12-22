import { getTheme, SVG_WIDTH } from "../theme/tokens.js";
import type { AnalyzedProfile, ThemeMode } from "../types.js";
import { optimizeSvg } from "./optimizer.js";
import { escapeXml, renderSvgDocument } from "./primitives.js";

function parsePercent(value: string): number | null {
  const pctIdx = value.indexOf("%");
  if (pctIdx === -1) return null;

  let end = pctIdx;
  while (end > 0 && /\s/.test(value[end - 1])) {
    end--;
  }

  let start = end;
  let seenDot = false;
  let seenDigit = false;
  while (start > 0) {
    const ch = value[start - 1];
    if (ch >= "0" && ch <= "9") {
      seenDigit = true;
      start--;
    } else if (ch === "." && !seenDot && seenDigit) {
      seenDot = true;
      start--;
    } else {
      break;
    }
  }

  if (!seenDigit || start === end) return null;
  const numStr = value.slice(start, end);
  if (numStr.startsWith(".")) return null;
  const num = Number.parseFloat(numStr);
  return Number.isNaN(num) ? null : Math.max(0, Math.min(100, num));
}

function selectFooterGauge(profile: AnalyzedProfile): {
  pct: number;
  label: string;
} {
  // Prefer the first percentage KPI among the active Top-4 (e.g. GUARDRAILED, HARDENING, CI PASS, REVIEW)
  for (const kpi of profile.kpis) {
    const pct = parsePercent(kpi.value);
    if (pct !== null) {
      const shortName = kpi.label.startsWith("GUARDRAILED")
        ? "GUARDRAILED"
        : kpi.label.startsWith("HARDENING")
          ? "HARDENING"
          : kpi.label.startsWith("CI PASS")
            ? "CI PASS"
            : "REVIEW";
      return { pct, label: `${shortName} ${Math.round(pct)}%` };
    }
  }

  // Fallback to active checklist ratio (always meaningful even if all 4 KPIs are raw counts)
  const total = Math.max(1, profile.checklistItems.length);
  const active = profile.checklistItems.filter((i) => i.verified).length;
  const pct = Math.round((active / total) * 100);
  return { pct, label: `${active}/${total} CHECKS` };
}

export function renderSignoffSvg(
  profile: AnalyzedProfile,
  mode: ThemeMode
): string {
  const theme = getTheme(mode, profile.colors);
  const height = 112;
  const padX = 24;

  const auditMetaText = profile.periodDisplay.includes("signoff")
    ? `GITHUB GRAPHQL AUDIT · ${profile.scopeLabel} · ${profile.periodLabel}`
    : `GITHUB GRAPHQL AUDIT · ${profile.scopeLabel}`;
  const signoffText = `Reviewed · Verified · Owned by @${profile.username}`;
  const dateStamp = profile.fetchedAt.slice(0, 10);

  const gauge = selectFooterGauge(profile);
  const blockCount = 10;
  const filledBlocks = Math.round((gauge.pct / 100) * blockCount);
  const blockW = 9;
  const blockH = 11;
  const blockGap = 3;
  const blocksWidth = blockCount * (blockW + blockGap) - blockGap;
  const rightEdge = SVG_WIDTH - padX - 14;
  const blocksStartX = rightEdge - blocksWidth - 114;
  const gaugeY = 28;

  const blocks = Array.from({ length: blockCount }, (_, idx) => {
    const bx = blocksStartX + idx * (blockW + blockGap);
    const active = idx < filledBlocks;
    const fill = active ? theme.emerald : theme.circuitInactive;
    const opacity = active ? "0.95" : "0.7";
    return `<rect x="${bx}" y="${gaugeY}" width="${blockW}" height="${blockH}" rx="2" fill="${fill}" opacity="${opacity}"/>`;
  }).join("");

  const body = `
  <!-- Honest Audit Metadata Bar -->
  <g class="settle d1">
    <rect x="${padX}" y="16" width="${SVG_WIDTH - padX * 2}" height="36" rx="6" fill="${theme.bgCard}" stroke="${theme.border}" stroke-width="1"/>
    <circle cx="${padX + 18}" cy="34" r="4" fill="${theme.emerald}"/>
    <text x="${padX + 32}" y="38" class="mono" font-size="10.5" font-weight="700" fill="${theme.textPrimary}" letter-spacing="0.4">${escapeXml(auditMetaText)}</text>

    <!-- Data-driven Verification Gauge -->
    ${blocks}
    <text x="${rightEdge}" y="37.5" text-anchor="end" class="mono" font-size="10" font-weight="700" fill="${theme.emerald}">${escapeXml(gauge.label)}</text>
  </g>

  <!-- Human Accountability Sign-off Line -->
  <g class="settle d2">
    <path d="M ${padX + 2} 79 L ${padX + 7} 84 L ${padX + 16} 73" fill="none" stroke="${theme.emerald}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    <text x="${padX + 26}" y="83" class="mono" font-size="12.5" font-weight="700" fill="${theme.textPrimary}">${escapeXml(signoffText)}</text>
    <text x="${SVG_WIDTH - padX}" y="83" text-anchor="end" class="mono" font-size="10" fill="${theme.textMuted}">SIGNED ${escapeXml(dateStamp)} · [Signoff]</text>
  </g>
`;

  const rawSvg = renderSvgDocument({
    height,
    title: `${profile.username} — Human Sign-off Footer`,
    desc: `Engineering accountability sign-off footer for @${profile.username}`,
    theme,
    body,
  });

  return optimizeSvg(rawSvg);
}
