const STYLE_OPEN = "<style><![CDATA[";
const STYLE_CLOSE = "]]></style>";

function stripDelimitedBlocks(
  input: string,
  openToken: string,
  closeToken: string
): string {
  let current = input;
  while (true) {
    const start = current.indexOf(openToken);
    if (start === -1) break;
    const end = current.indexOf(closeToken, start + openToken.length);
    if (end === -1) break;
    current = current.slice(0, start) + current.slice(end + closeToken.length);
  }
  return current;
}

function minifyCssBlock(css: string): string {
  return stripDelimitedBlocks(css, "/*", "*/")
    .replace(/\s+/g, " ")
    .replace(/\s*([{};])\s*/g, "$1")
    .replace(/;}/g, "}")
    .trim();
}

function minifyStyleBlocks(svg: string): string {
  let result = "";
  let cursor = 0;

  while (cursor < svg.length) {
    const start = svg.indexOf(STYLE_OPEN, cursor);
    if (start === -1) {
      result += svg.slice(cursor);
      break;
    }
    const contentStart = start + STYLE_OPEN.length;
    const end = svg.indexOf(STYLE_CLOSE, contentStart);
    if (end === -1) {
      result += svg.slice(cursor);
      break;
    }
    result += svg.slice(cursor, contentStart);
    result += minifyCssBlock(svg.slice(contentStart, end));
    result += STYLE_CLOSE;
    cursor = end + STYLE_CLOSE.length;
  }

  return result;
}

/**
 * Lightweight, zero-dependency SVG minifier tailored to Signoff's deterministic
 * SVG output. Avoids bundling heavy CSS/HTML parser tables (csso/mdn-data) into
 * the GitHub Action distribution while preserving accessibility tags, viewBox,
 * text/tspan spacing, and prefers-reduced-motion rules.
 */
export function optimizeSvg(svg: string): string {
  const withMinCss = minifyStyleBlocks(svg);

  return stripDelimitedBlocks(withMinCss, "<!--", "-->")
    .replace(/>\s+</g, "><")
    .replace(/\n\s*/g, "")
    .trim();
}
