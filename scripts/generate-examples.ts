import fs from "node:fs";
import path from "node:path";
import { getDefaultPeriodDisplay } from "../src/config/loader.js";
import { analyzeProfile } from "../src/github/analyzer.js";
import { renderAllSvgs } from "../src/index.js";
import { getPreviewRawData } from "../src/preview/mock-data.js";
import { optimizeSvg } from "../src/svg/optimizer.js";
import {
  escapeXml,
  renderSvgDocument,
  renderVerifiedStamp,
  resolveStampPresentation,
} from "../src/svg/primitives.js";
import { getTheme } from "../src/theme/tokens.js";
import {
  ALL_AUDIT_SOURCES,
  ALL_LAYOUTS,
  ALL_MODULES,
  DEFAULT_VERIFICATION_STATUSES,
  LAYOUT_WIDTHS,
  type LayoutKey,
  type ProfileConfig,
  type StampState,
  type ThemeMode,
} from "../src/types.js";

const verifyOnly = process.argv.includes("--verify");

function validateSvgOutput(
  name: string,
  svg: string,
  expectedWidth: number
): void {
  if (!svg.startsWith("<svg ") || !svg.endsWith("</svg>")) {
    throw new Error(`[verify] ${name}: malformed SVG root tags`);
  }
  if (!svg.includes(`viewBox="0 0 ${expectedWidth} `)) {
    throw new Error(
      `[verify] ${name}: missing expected ${expectedWidth}px viewBox`
    );
  }
  if (
    !svg.includes('role="img"') ||
    !svg.includes("<title>") ||
    !svg.includes("<desc>")
  ) {
    throw new Error(`[verify] ${name}: missing accessibility tags`);
  }
  if (!svg.includes("prefers-reduced-motion: reduce")) {
    throw new Error(
      `[verify] ${name}: missing prefers-reduced-motion media query`
    );
  }
  if (svg.length < 400) {
    throw new Error(
      `[verify] ${name}: unexpectedly small SVG (${svg.length} bytes)`
    );
  }
}

function renderStampStatesShowcase(mode: ThemeMode): string {
  const theme = getTheme(mode);
  const width = 760;
  const height = 204;

  const items: Array<{
    state: StampState;
    cx: number;
    title: string;
    subtitle: string;
    bottomText: string;
  }> = [
    {
      state: "verified",
      cx: 136,
      title: "VERIFIED (Live · Active)",
      subtitle: "Live GraphQL + 1+ signal",
      bottomText: "ENGINEERING · 12M",
    },
    {
      state: "pending",
      cx: 380,
      title: "PENDING (Live · 0 Signals)",
      subtitle: "Live GraphQL · 0 signals",
      bottomText: "ENGINEERING · 12M",
    },
    {
      state: "offline",
      cx: 624,
      title: "OFFLINE (Fallback)",
      subtitle: "No token / API fallback",
      bottomText: "ENGINEERING",
    },
  ];

  const cards = items
    .map((item, idx) => {
      const cardW = 224;
      const cardX = item.cx - cardW / 2;
      const meta = resolveStampPresentation(item.state, theme);
      const stamp = renderVerifiedStamp({
        cx: item.cx,
        cy: 84,
        radius: 48,
        theme,
        idPrefix: `showcase-${item.state}-${mode}`,
        topText: "HUMAN SIGN-OFF",
        bottomText: item.bottomText,
        bannerText: meta.bannerText,
        color: meta.color,
      });

      return `
      <g class="settle d${idx + 1}">
        <rect x="${cardX}" y="16" width="${cardW}" height="172" rx="6" fill="${theme.bgCard}" stroke="${theme.border}" stroke-width="1"/>
        ${stamp}
        <text x="${item.cx}" y="158" text-anchor="middle" class="mono" font-size="10" font-weight="700" fill="${meta.color}">${escapeXml(item.title)}</text>
        <text x="${item.cx}" y="175" text-anchor="middle" class="mono" font-size="8.8" fill="${theme.textMuted}">${escapeXml(item.subtitle)}</text>
      </g>`;
    })
    .join("");

  const rawSvg = renderSvgDocument({
    width,
    height,
    title:
      "Signoff Circular Verification Seal States (VERIFIED, PENDING, OFFLINE)",
    desc: "3-state factual circular seal showcase for hero and passport layouts",
    theme,
    body: cards,
  });

  return optimizeSvg(rawSvg);
}

const scenarios: Array<"collaborator" | "solo"> = ["collaborator", "solo"];
const scenarioLayouts: Record<"collaborator" | "solo", readonly LayoutKey[]> = {
  collaborator: ALL_LAYOUTS,
  solo: ["telemetry", "bento", "passport", "terminal"],
};
let totalCount = 0;

for (const scenario of scenarios) {
  const raw = getPreviewRawData(scenario);
  const outDir = path.resolve(process.cwd(), "docs/examples", scenario);
  if (!verifyOnly) {
    fs.mkdirSync(outDir, { recursive: true });
  }

  for (const layout of scenarioLayouts[scenario]) {
    const config: ProfileConfig = {
      username: raw.username,
      statusText: "AUDITING PRODUCTION",
      layout,
      includeAuditLog: scenario === "collaborator" && layout !== "full",
      clickableAuditLog: false,
      periodDisplay: getDefaultPeriodDisplay(layout),
      outputDir: `docs/examples/${scenario}`,
      readmePath: "README.md",
      hasPat: false,
      includePrivateStats: false,
      lookbackMonths: 12,
      dryRun: true,
      preserveOnError: true,
      autoCommit: false,
      commitMessage: "chore(signoff): update verified engineering profile",
      aiClassifier: false,
      aiBaseUrl: "",
      aiModel: "",
      modules: [...ALL_MODULES],
      auditLogLimit: 5,
      auditLogSources: [...ALL_AUDIT_SOURCES],
      showVerificationStatuses: [...DEFAULT_VERIFICATION_STATUSES],
      statusLabels: {},
      customBadges: [],
      hardeningKeywords: [],
      excludeKeywords: [],
      adrLogs: [],
    };

    const profile = analyzeProfile(raw, config);
    const svgs = renderAllSvgs(profile);
    const expectedWidth = LAYOUT_WIDTHS[layout];

    for (const [filename, content] of Object.entries(svgs)) {
      const outFilename =
        layout !== "full" && filename.startsWith("audit-log-")
          ? `${layout}-${filename}`
          : filename;
      const outPath = path.join(outDir, outFilename);
      validateSvgOutput(`${scenario}/${outFilename}`, content, expectedWidth);
      if (verifyOnly) {
        if (
          !fs.existsSync(outPath) ||
          fs.readFileSync(outPath, "utf8") !== content
        ) {
          throw new Error(
            `[verify] ${scenario}/${outFilename} is out of sync with current renderer — run "npm run examples"`
          );
        }
      } else {
        fs.writeFileSync(outPath, content, "utf8");
      }
      totalCount += 1;
    }
  }
}

// Generate 3-state circular seal showcase SVGs (VERIFIED / PENDING / OFFLINE)
const examplesRoot = path.resolve(process.cwd(), "docs/examples");
for (const mode of ["dark", "light"] as const) {
  const filename = `stamps-${mode}.svg`;
  const outPath = path.join(examplesRoot, filename);
  const svg = renderStampStatesShowcase(mode);
  validateSvgOutput(filename, svg, 760);
  if (verifyOnly) {
    if (!fs.existsSync(outPath) || fs.readFileSync(outPath, "utf8") !== svg) {
      throw new Error(
        `[verify] ${filename} is out of sync with current renderer — run "npm run examples"`
      );
    }
  } else {
    fs.writeFileSync(outPath, svg, "utf8");
  }
  totalCount += 1;
}

console.log(
  verifyOnly
    ? `[signoff] Verified all ${totalCount} example SVGs across 5 layouts + seal states (dark + light) successfully.`
    : `[signoff] Generated and verified ${totalCount} example SVGs across 5 layouts + seal states in docs/examples.`
);
