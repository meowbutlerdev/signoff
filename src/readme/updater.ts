import fs from "node:fs";
import path from "node:path";
import {
  ALL_MODULES,
  type CompactLayoutKey,
  LAYOUT_WIDTHS,
  type LookbackMonths,
  type RenderTargetKey,
} from "../types.js";

export const START_MARKER = "<!-- SIGNOFF-PROFILE:START -->";
export const END_MARKER = "<!-- SIGNOFF-PROFILE:END -->";

const TARGET_ALT: Record<RenderTargetKey, string> = {
  telemetry: "Engineering Telemetry Dashboard",
  bento: "Engineering Bento Grid",
  passport: "Engineering Audit Passport",
  terminal: "CLI Engineering Audit Output",
  hero: "Engineering Sign-off Hero",
  ledger: "Verification & Audit Ledger",
  "audit-log": "Automated Audit & Merge Log",
  signoff: "Human Sign-off Footer",
};

export interface AuditPeriodMeta {
  periodStart: string; // YYYY-MM-DD
  periodEnd: string; // YYYY-MM-DD
  lookbackMonths: LookbackMonths;
  includePrivateStats?: boolean;
}

export interface ClickableAuditLogSliceMeta {
  key: string; // e.g. "audit-log-header", "audit-log-row-1", "audit-log-footer"
  alt: string;
  url?: string;
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function toPosixRelative(fromDir: string, targetDir: string): string {
  const rel = path.relative(fromDir, targetDir);
  const normalized = rel.split(path.sep).join("/");
  if (!normalized || normalized === ".") return ".";
  return normalized.startsWith(".") ? normalized : `./${normalized}`;
}

function formatPeriodCaption(meta: AuditPeriodMeta): string {
  const windowLabel =
    meta.lookbackMonths === "all"
      ? "All time"
      : `${meta.lookbackMonths} ${meta.lookbackMonths === 1 ? "month" : "months"}`;
  const scope = meta.includePrivateStats ? "Public + Private stats" : "Public";
  return `<sub>Audited period: ${meta.periodStart} – ${meta.periodEnd} (${windowLabel}) · Scope: ${scope}</sub>`;
}

function inferImageWidth(
  targets: readonly RenderTargetKey[],
  explicitWidth?: number
): number {
  if (explicitWidth) return explicitWidth;
  const first = targets[0];
  if (
    first === "telemetry" ||
    first === "bento" ||
    first === "passport" ||
    first === "terminal"
  ) {
    return LAYOUT_WIDTHS[first as CompactLayoutKey];
  }
  return LAYOUT_WIDTHS.full;
}

function renderClickableAuditLogStack(
  base: string,
  parts: readonly ClickableAuditLogSliceMeta[],
  width: number
): string {
  // Zero blank lines + single-line <picture> tags joined by <br /> so GitHub
  // renders the slices as one continuous card without <p> margins.
  return parts
    .map((part, idx) => {
      const alt = escapeHtmlAttr(part.alt);
      const pic = `<picture><source media="(prefers-color-scheme: dark)" srcset="${base}/${part.key}-dark.svg" /><source media="(prefers-color-scheme: light)" srcset="${base}/${part.key}-light.svg" /><img alt="${alt}" src="${base}/${part.key}-dark.svg" width="${width}" /></picture>`;
      const wrapped = part.url
        ? `<a href="${escapeHtmlAttr(part.url)}">${pic}</a>`
        : pic;
      return idx < parts.length - 1 ? `${wrapped}<br />` : wrapped;
    })
    .join("\n");
}

export function buildReadmePictureBlock(
  assetBasePath: string,
  targets: readonly RenderTargetKey[] = ALL_MODULES,
  periodMeta?: AuditPeriodMeta,
  imgWidth?: number,
  clickableAuditLogParts?: readonly ClickableAuditLogSliceMeta[]
): string {
  let base = assetBasePath;
  while (base.endsWith("/")) {
    base = base.slice(0, -1);
  }
  const activeTargets = targets.length > 0 ? targets : ALL_MODULES;
  const width = inferImageWidth(activeTargets, imgWidth);

  const pictures = activeTargets
    .map((key) => {
      if (
        key === "audit-log" &&
        clickableAuditLogParts &&
        clickableAuditLogParts.length > 0
      ) {
        return renderClickableAuditLogStack(
          base,
          clickableAuditLogParts,
          width
        );
      }
      const alt = TARGET_ALT[key];
      return [
        `<picture>`,
        `  <source media="(prefers-color-scheme: dark)" srcset="${base}/${key}-dark.svg" />`,
        `  <source media="(prefers-color-scheme: light)" srcset="${base}/${key}-light.svg" />`,
        `  <img alt="${alt}" src="${base}/${key}-dark.svg" width="${width}" />`,
        `</picture>`,
      ].join("\n");
    })
    .join("\n\n");

  const captionLines = periodMeta ? ["", formatPeriodCaption(periodMeta)] : [];

  return [
    START_MARKER,
    `<div align="center">`,
    "",
    pictures,
    ...captionLines,
    "",
    `</div>`,
    END_MARKER,
  ].join("\n");
}

export function injectProfileIntoReadmeContent(
  existingContent: string,
  assetBasePath: string,
  targets: readonly RenderTargetKey[] = ALL_MODULES,
  periodMeta?: AuditPeriodMeta,
  imgWidth?: number,
  clickableAuditLogParts?: readonly ClickableAuditLogSliceMeta[]
): string {
  const block = buildReadmePictureBlock(
    assetBasePath,
    targets,
    periodMeta,
    imgWidth,
    clickableAuditLogParts
  );
  const startIdx = existingContent.indexOf(START_MARKER);
  const endIdx = existingContent.indexOf(END_MARKER);

  if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
    const before = existingContent.slice(0, startIdx);
    const after = existingContent.slice(endIdx + END_MARKER.length);
    return `${before}${block}${after}`;
  }

  const trimmed = existingContent.trimEnd();
  if (!trimmed) {
    return `${block}\n`;
  }
  return `${trimmed}\n\n${block}\n`;
}

export function updateReadmeFile(options: {
  readmePath: string;
  outputDir: string;
  modules?: readonly RenderTargetKey[];
  periodMeta?: AuditPeriodMeta;
  imgWidth?: number;
  clickableAuditLogParts?: readonly ClickableAuditLogSliceMeta[];
  cwd?: string;
}): { updated: boolean; targetPath: string } {
  const cwd = options.cwd ?? process.cwd();
  const absReadme = path.resolve(cwd, options.readmePath);
  const absOutputDir = path.resolve(cwd, options.outputDir);
  const readmeDir = path.dirname(absReadme);

  const assetBasePath = toPosixRelative(readmeDir, absOutputDir);
  const existing = fs.existsSync(absReadme)
    ? fs.readFileSync(absReadme, "utf8")
    : "";

  const nextContent = injectProfileIntoReadmeContent(
    existing,
    assetBasePath,
    options.modules ?? ALL_MODULES,
    options.periodMeta,
    options.imgWidth,
    options.clickableAuditLogParts
  );
  if (nextContent === existing) {
    return { updated: false, targetPath: absReadme };
  }

  fs.mkdirSync(readmeDir, { recursive: true });
  fs.writeFileSync(absReadme, nextContent, "utf8");
  return { updated: true, targetPath: absReadme };
}
