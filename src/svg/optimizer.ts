function minifyCssBlock(css: string): string {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\s+/g, " ")
    .replace(/\s*([{};])\s*/g, "$1")
    .replace(/;}/g, "}")
    .trim();
}

/**
 * Lightweight, zero-dependency SVG minifier tailored to Signoff's deterministic
 * SVG output. Avoids bundling heavy CSS/HTML parser tables (csso/mdn-data) into
 * the GitHub Action distribution while preserving accessibility tags, viewBox,
 * text/tspan spacing, and prefers-reduced-motion rules.
 */
export function optimizeSvg(svg: string): string {
  const withMinCss = svg.replace(
    /<style><!\[CDATA\[([\s\S]*?)\]\]><\/style>/g,
    (_match, css: string) => `<style><![CDATA[${minifyCssBlock(css)}]]></style>`
  );

  return withMinCss
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/>\s+</g, "><")
    .replace(/\n\s*/g, "")
    .trim();
}
