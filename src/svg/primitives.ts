import {
  CARD_RADIUS,
  MONO_FONT,
  SANS_FONT,
  SVG_WIDTH,
  type ThemeTokens,
} from "../theme/tokens.js";

export function formatNumber(n: number): string {
  return n.toLocaleString("en-US");
}

export function escapeXml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Estimates character width units for monospace text (CJK/wide chars count as ~1.85x).
 */
export function measureMonoUnits(text: string): number {
  let units = 0;
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    const isWide =
      (code >= 0x1100 && code <= 0x11ff) ||
      (code >= 0x3000 && code <= 0x9fff) ||
      (code >= 0xac00 && code <= 0xd7af) ||
      (code >= 0xf900 && code <= 0xfaff) ||
      (code >= 0xff01 && code <= 0xff60);
    units += isWide ? 1.85 : 1;
  }
  return units;
}

export function measureMonoPx(text: string, fontSize: number): number {
  return Math.ceil(measureMonoUnits(text) * fontSize * 0.62);
}

export function truncateMono(text: string, maxUnits: number): string {
  if (measureMonoUnits(text) <= maxUnits) return text;
  let result = "";
  let units = 0;
  for (const ch of text) {
    const w = measureMonoUnits(ch);
    if (units + w > maxUnits - 1.5) break;
    result += ch;
    units += w;
  }
  return `${result.trimEnd()}…`;
}

/**
 * Formats a public release label as `repo tag` or `repo@tag` within maxUnits,
 * preserving the version tag and truncating the repository name first when tight.
 */
export function formatReleaseRepoTag(
  repo: string | undefined,
  tag: string,
  maxUnits: number,
  separator: " " | "@" = " "
): string {
  const cleanTag = tag.trim();
  const cleanRepo = repo?.trim();
  if (!cleanRepo) return truncateMono(cleanTag, maxUnits);

  const combined = `${cleanRepo}${separator}${cleanTag}`;
  if (measureMonoUnits(combined) <= maxUnits) return combined;

  const maxTagUnits = Math.min(14, Math.max(6, Math.floor(maxUnits * 0.55)));
  const safeTag = truncateMono(cleanTag, maxTagUnits);
  const repoBudget = Math.floor(
    maxUnits - measureMonoUnits(safeTag) - separator.length
  );
  if (repoBudget < 4) {
    return truncateMono(cleanTag, maxUnits);
  }
  return `${truncateMono(cleanRepo, repoBudget)}${separator}${safeTag}`;
}

export function wrapText(
  text: string,
  maxUnitsPerLine: number,
  maxLines: number
): string[] {
  const paragraphs = text.replace(/\r\n?/g, "\n").split("\n");
  const lines: string[] = [];
  let truncated = false;

  for (let pIdx = 0; pIdx < paragraphs.length; pIdx++) {
    const trimmed = paragraphs[pIdx].trim();
    if (!trimmed) continue;

    if (lines.length >= maxLines) {
      truncated = true;
      break;
    }

    const words = trimmed.split(/\s+/).filter(Boolean);
    let current = "";
    let wordOverflow = false;

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (measureMonoUnits(candidate) <= maxUnitsPerLine) {
        current = candidate;
      } else {
        if (current) {
          lines.push(current);
          if (lines.length >= maxLines) {
            wordOverflow = true;
            break;
          }
        }
        current =
          measureMonoUnits(word) > maxUnitsPerLine
            ? truncateMono(word, maxUnitsPerLine)
            : word;
      }
    }

    if (wordOverflow) {
      truncated = true;
      break;
    }

    if (current) {
      if (lines.length < maxLines) {
        lines.push(current);
      } else {
        truncated = true;
        break;
      }
    }
  }

  if (truncated && lines.length > 0) {
    lines[lines.length - 1] = truncateMono(
      lines[lines.length - 1],
      maxUnitsPerLine
    );
  }

  return lines;
}

function buildBaseCss(styles = ""): string {
  return `
    .mono { font-family: ${MONO_FONT}; }
    .sans { font-family: ${SANS_FONT}; }
    @keyframes signoffFadeIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }
    .settle {
      opacity: 0;
      animation: signoffFadeIn 0.45s cubic-bezier(0.22, 1, 0.36, 1) forwards;
    }
    .d1 { animation-delay: 0.05s; }
    .d2 { animation-delay: 0.12s; }
    .d3 { animation-delay: 0.19s; }
    .d4 { animation-delay: 0.26s; }
    .d5 { animation-delay: 0.33s; }
    ${styles}
    @media (prefers-reduced-motion: reduce) {
      * {
        animation: none !important;
        transition: none !important;
        opacity: 1 !important;
      }
    }
  `.trim();
}

export function renderSvgDocument(options: {
  width?: number;
  height: number;
  title: string;
  desc: string;
  theme: ThemeTokens;
  styles?: string;
  defs?: string;
  body: string;
}): string {
  const {
    width = SVG_WIDTH,
    height,
    title,
    desc,
    theme,
    styles = "",
    defs = "",
    body,
  } = options;

  const baseCss = buildBaseCss(styles);

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(title)}">`,
    `  <title>${escapeXml(title)}</title>`,
    `  <desc>${escapeXml(desc)}</desc>`,
    `  <style><![CDATA[\n${baseCss}\n]]></style>`,
    defs ? `  <defs>${defs}</defs>` : "",
    `  <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="${CARD_RADIUS}" fill="${theme.bgCanvas}" stroke="${theme.border}" stroke-width="1"/>`,
    body,
    `</svg>`,
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * Renders an open-ended vertical SVG slice ("top" | "middle" | "bottom") so
 * multiple stacked <picture> elements (each individually linkable via <a>)
 * visually merge into a single seamless card in GitHub READMEs.
 */
export function renderSliceSvgDocument(options: {
  width?: number;
  height: number;
  title: string;
  desc: string;
  theme: ThemeTokens;
  position: "top" | "middle" | "bottom";
  styles?: string;
  defs?: string;
  body: string;
}): string {
  const {
    width = SVG_WIDTH,
    height,
    title,
    desc,
    theme,
    position,
    styles = "",
    defs = "",
    body,
  } = options;

  const baseCss = buildBaseCss(styles);

  const r = CARD_RADIUS;
  let frameSvg: string;
  if (position === "top") {
    const d = `M 0.5,${height} L 0.5,${r} A ${r},${r} 0 0,1 ${r},0.5 L ${width - r},0.5 A ${r},${r} 0 0,1 ${width - 0.5},${r} L ${width - 0.5},${height}`;
    frameSvg = `  <path d="${d} Z" fill="${theme.bgCanvas}"/>\n  <path d="${d}" fill="none" stroke="${theme.border}" stroke-width="1"/>`;
  } else if (position === "bottom") {
    const d = `M 0.5,0 L 0.5,${height - r} A ${r},${r} 0 0,0 ${r},${height - 0.5} L ${width - r},${height - 0.5} A ${r},${r} 0 0,0 ${width - 0.5},${height - r} L ${width - 0.5},0`;
    frameSvg = `  <path d="${d} Z" fill="${theme.bgCanvas}"/>\n  <path d="${d}" fill="none" stroke="${theme.border}" stroke-width="1"/>`;
  } else {
    frameSvg = `  <rect x="0.5" y="0" width="${width - 1}" height="${height}" fill="${theme.bgCanvas}"/>\n  <line x1="0.5" y1="0" x2="0.5" y2="${height}" stroke="${theme.border}" stroke-width="1"/>\n  <line x1="${width - 0.5}" y1="0" x2="${width - 0.5}" y2="${height}" stroke="${theme.border}" stroke-width="1"/>`;
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(title)}">`,
    `  <title>${escapeXml(title)}</title>`,
    `  <desc>${escapeXml(desc)}</desc>`,
    `  <style><![CDATA[\n${baseCss}\n]]></style>`,
    defs ? `  <defs>${defs}</defs>` : "",
    frameSvg,
    body,
    `</svg>`,
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * Renders the unified local GPG/SSH verification stamp pill `[✓ GPG/SSH]`.
 * Returns the SVG markup and its rendered width for right-aligned layout math.
 */
export function renderGpgStampPill(options: {
  rightX: number;
  y: number;
  theme: ThemeTokens;
  height?: number;
}): { svg: string; width: number } {
  const { rightX, y, theme, height = 22 } = options;
  const label = "✓ GPG/SSH";
  const pillW = measureMonoPx(label, 10) + 16;
  const x = rightX - pillW;
  const cy = y + height / 2;

  const svg = `
  <g class="settle d2">
    <rect x="${x.toFixed(1)}" y="${y}" width="${pillW}" height="${height}" rx="4" fill="${theme.emeraldSoft}" stroke="${theme.emerald}" stroke-width="0.9"/>
    <text x="${(x + pillW / 2).toFixed(1)}" y="${cy}" dominant-baseline="central" text-anchor="middle" class="mono" font-size="10" font-weight="700" fill="${theme.emerald}">${escapeXml(label)}</text>
  </g>`;

  return { svg, width: pillW };
}

/**
 * Renders up to maxChips rule chips plus a `+N` overflow badge within maxWidth.
 */
export function renderRuleChips(options: {
  x: number;
  y: number;
  maxWidth: number;
  rules: string[];
  maxChips?: number;
  theme: ThemeTokens;
}): string {
  const { x, y, maxWidth, rules, maxChips = 4, theme } = options;
  if (rules.length === 0) {
    return `<text x="${x}" y="${y + 13}" class="mono" font-size="10" fill="${theme.textMuted}">No CI / test / AI rule files detected</text>`;
  }

  const chipH = 20;
  const gap = 6;
  const selected: string[] = [];
  let usedW = 0;
  const plusReserve = 36;

  for (let i = 0; i < rules.length && selected.length < maxChips; i++) {
    const label = truncateMono(rules[i], 16);
    const chipW = measureMonoPx(label, 10) + 14;
    const remainingAfter = rules.length - (selected.length + 1);
    const needed =
      usedW +
      (selected.length > 0 ? gap : 0) +
      chipW +
      (remainingAfter > 0 ? gap + plusReserve : 0);
    if (needed > maxWidth && selected.length > 0) break;
    selected.push(label);
    usedW += (selected.length > 1 ? gap : 0) + chipW;
  }

  const overflow = rules.length - selected.length;
  let cursorX = x;
  const parts: string[] = [];

  for (const label of selected) {
    const chipW = measureMonoPx(label, 10) + 14;
    parts.push(
      `<rect x="${cursorX.toFixed(1)}" y="${y}" width="${chipW}" height="${chipH}" rx="4" fill="${theme.bgSubtle}" stroke="${theme.border}" stroke-width="0.8"/>` +
        `<text x="${(cursorX + chipW / 2).toFixed(1)}" y="${y + chipH / 2}" dominant-baseline="central" text-anchor="middle" class="mono" font-size="10" font-weight="600" fill="${theme.textSecondary}">${escapeXml(label)}</text>`
    );
    cursorX += chipW + gap;
  }

  if (overflow > 0) {
    const plusLabel = `+${overflow}`;
    const plusW = measureMonoPx(plusLabel, 10) + 14;
    parts.push(
      `<rect x="${cursorX.toFixed(1)}" y="${y}" width="${plusW}" height="${chipH}" rx="4" fill="${theme.emeraldSoft}" stroke="${theme.emerald}" stroke-width="0.8"/>` +
        `<text x="${(cursorX + plusW / 2).toFixed(1)}" y="${y + chipH / 2}" dominant-baseline="central" text-anchor="middle" class="mono" font-size="10" font-weight="700" fill="${theme.emerald}">${escapeXml(plusLabel)}</text>`
    );
  }

  return parts.join("");
}

export function resolveStampPresentation(
  stampState: "verified" | "pending" | "offline",
  theme: ThemeTokens
): { bannerText: string; color: string } {
  switch (stampState) {
    case "offline":
      return { bannerText: "OFFLINE", color: theme.textMuted };
    case "pending":
      return { bannerText: "PENDING", color: theme.amber };
    case "verified":
    default:
      return { bannerText: "VERIFIED", color: theme.emerald };
  }
}

/**
 * Renders the tilted rubber-stamp verification seal:
 * double concentric rings + curved upright top/bottom arc labels + center
 * rectangular banner extending slightly past the outer ring.
 */
export function renderVerifiedStamp(options: {
  cx: number;
  cy: number;
  radius: number;
  theme: ThemeTokens;
  idPrefix: string;
  topText?: string;
  bottomText?: string;
  bannerText?: string;
  color?: string;
  tiltDeg?: number;
}): string {
  const {
    cx,
    cy,
    radius,
    theme,
    idPrefix,
    topText = "HUMAN SIGN-OFF",
    bottomText = "ENGINEERING",
    bannerText = "VERIFIED",
    color = theme.emerald,
    tiltDeg = -13,
  } = options;

  const outerStroke = Number(Math.max(2.6, radius * 0.062).toFixed(2));
  const innerRingR = Number((radius * 0.68).toFixed(2));
  const innerStroke = Number(Math.max(1.3, radius * 0.03).toFixed(2));
  const midR = Number((radius * 0.832).toFixed(2));
  const topPathId = `${idPrefix}-stamp-top`;
  const botPathId = `${idPrefix}-stamp-bot`;

  const bannerW = Number((radius * 2.22).toFixed(1));
  const bannerH = Number((radius * 0.56).toFixed(1));
  const bannerX = Number((-bannerW / 2).toFixed(1));
  const bannerY = Number((-bannerH / 2).toFixed(1));
  const bannerStroke = Number(Math.max(2.4, radius * 0.056).toFixed(2));

  const topFontSize = Number(Math.max(6.4, radius * 0.148).toFixed(2));
  const bottomFontSize =
    bottomText.length >= 19
      ? Number(Math.max(5.6, radius * 0.112).toFixed(2))
      : bottomText.length >= 14
        ? Number(Math.max(6.0, radius * 0.126).toFixed(2))
        : topFontSize;
  const topLetterSpacing = Number(Math.max(0.85, radius * 0.025).toFixed(2));
  const bottomLetterSpacing =
    bottomText.length >= 19
      ? Number(Math.max(0.45, radius * 0.011).toFixed(2))
      : bottomText.length >= 14
        ? Number(Math.max(0.65, radius * 0.015).toFixed(2))
        : Number(Math.max(1.3, radius * 0.04).toFixed(2));
  const bannerFontSize = Number(Math.max(12, radius * 0.335).toFixed(2));
  const bannerLetterSpacing = Number(Math.max(1.4, radius * 0.042).toFixed(2));

  return `
  <g class="settle d1" transform="translate(${cx}, ${cy})">
    <g transform="rotate(${tiltDeg})">
      <defs>
        <path id="${topPathId}" d="M -${midR},0 A ${midR},${midR} 0 0,1 ${midR},0"/>
        <path id="${botPathId}" d="M -${midR},0 A ${midR},${midR} 0 0,0 ${midR},0"/>
      </defs>
      <circle cx="0" cy="0" r="${radius}" fill="none" stroke="${color}" stroke-width="${outerStroke}"/>
      <circle cx="0" cy="0" r="${innerRingR}" fill="none" stroke="${color}" stroke-width="${innerStroke}"/>
      <text class="mono" font-size="${topFontSize}" font-weight="700" fill="${color}" letter-spacing="${topLetterSpacing}" dominant-baseline="central">
        <textPath href="#${topPathId}" startOffset="50.5%" text-anchor="middle">${escapeXml(topText)}</textPath>
      </text>
      <text class="mono" font-size="${bottomFontSize}" font-weight="700" fill="${color}" letter-spacing="${bottomLetterSpacing}" dominant-baseline="central">
        <textPath href="#${botPathId}" startOffset="50.5%" text-anchor="middle">${escapeXml(bottomText)}</textPath>
      </text>
      <rect x="${bannerX}" y="${bannerY}" width="${bannerW}" height="${bannerH}" rx="4.5" fill="${theme.bgCanvas}" stroke="${color}" stroke-width="${bannerStroke}"/>
      <text x="0" y="0" dominant-baseline="central" text-anchor="middle" class="sans" font-size="${bannerFontSize}" font-weight="800" fill="${color}" letter-spacing="${bannerLetterSpacing}">${escapeXml(bannerText)}</text>
    </g>
  </g>`;
}
