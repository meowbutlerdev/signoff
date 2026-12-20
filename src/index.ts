import fs from "node:fs";
import path from "node:path";
import {
  loadConfig,
  resolveAiApiKey,
  resolveGitHubToken,
} from "./config/loader.js";
import { autoCommitChanges } from "./git/committer.js";
import { analyzeProfile } from "./github/analyzer.js";
import { fetchGitHubAuditData } from "./github/fetcher.js";
import {
  updateReadmeFile,
  type ClickableAuditLogSliceMeta,
} from "./readme/updater.js";
import {
  renderAuditLogSvg,
  renderSplitAuditLogSvgs,
} from "./svg/audit-log.js";
import { renderBentoSvg } from "./svg/bento.js";
import { renderHeroSvg } from "./svg/hero.js";
import { renderLedgerSvg } from "./svg/ledger.js";
import { renderPassportSvg } from "./svg/passport.js";
import { renderSignoffSvg } from "./svg/signoff.js";
import { renderTelemetrySvg } from "./svg/telemetry.js";
import { renderTerminalSvg } from "./svg/terminal.js";
import {
  ALL_MODULES,
  LAYOUT_WIDTHS,
  type AnalyzedProfile,
  type ModuleKey,
  type RenderTargetKey,
  type ThemeMode,
} from "./types.js";

export interface GeneratedAssets {
  profile: AnalyzedProfile;
  files: Record<string, string>;
  preservedExisting: boolean;
}

export function resolveRenderTargets(
  profile: Pick<AnalyzedProfile, "layout" | "includeAuditLog">,
  modules: readonly ModuleKey[] = ALL_MODULES
): RenderTargetKey[] {
  if (profile.layout === "full") {
    return modules.length > 0 ? [...modules] : [...ALL_MODULES];
  }
  return profile.includeAuditLog
    ? [profile.layout, "audit-log"]
    : [profile.layout];
}

export function shouldUseClickableAuditLog(
  profile: Pick<AnalyzedProfile, "clickableAuditLog" | "auditLogs">
): boolean {
  return profile.clickableAuditLog && profile.auditLogs.length > 0;
}

function renderAllSvgsInternal(
  profile: AnalyzedProfile,
  modules: readonly ModuleKey[] = ALL_MODULES
): {
  files: Record<string, string>;
  clickableAuditLogParts?: ClickableAuditLogSliceMeta[];
} {
  const modes: ThemeMode[] = ["dark", "light"];
  const targets = resolveRenderTargets(profile, modules);
  const layoutWidth = LAYOUT_WIDTHS[profile.layout];
  const splitAuditLog = shouldUseClickableAuditLog(profile);
  const files: Record<string, string> = {};
  let clickableAuditLogParts: ClickableAuditLogSliceMeta[] | undefined;

  for (const mode of modes) {
    for (const target of targets) {
      switch (target) {
        case "telemetry":
          files[`telemetry-${mode}.svg`] = renderTelemetrySvg(profile, mode);
          break;
        case "bento":
          files[`bento-${mode}.svg`] = renderBentoSvg(profile, mode);
          break;
        case "passport":
          files[`passport-${mode}.svg`] = renderPassportSvg(profile, mode);
          break;
        case "terminal":
          files[`terminal-${mode}.svg`] = renderTerminalSvg(profile, mode);
          break;
        case "hero":
          files[`hero-${mode}.svg`] = renderHeroSvg(profile, mode);
          break;
        case "ledger":
          files[`ledger-${mode}.svg`] = renderLedgerSvg(profile, mode);
          break;
        case "audit-log":
          if (splitAuditLog) {
            const parts = renderSplitAuditLogSvgs(profile, mode, layoutWidth);
            if (mode === "dark") {
              clickableAuditLogParts = parts.map(({ key, alt, url }) => ({
                key,
                alt,
                url,
              }));
            }
            for (const part of parts) {
              files[`${part.key}-${mode}.svg`] = part.svg;
            }
          } else {
            files[`audit-log-${mode}.svg`] = renderAuditLogSvg(
              profile,
              mode,
              layoutWidth
            );
          }
          break;
        case "signoff":
          files[`signoff-${mode}.svg`] = renderSignoffSvg(profile, mode);
          break;
      }
    }
  }

  return { files, clickableAuditLogParts };
}

export function renderAllSvgs(
  profile: AnalyzedProfile,
  modules: readonly ModuleKey[] = ALL_MODULES
): Record<string, string> {
  return renderAllSvgsInternal(profile, modules).files;
}

export function cleanupStaleAuditLogFiles(
  absOutDir: string,
  newFiles: Record<string, string>
): void {
  if (!fs.existsSync(absOutDir)) return;
  const staleRe = /^audit-log(?:-(?:header|footer|row-\d+))?-(?:dark|light)\.svg$/;
  for (const entry of fs.readdirSync(absOutDir)) {
    if (staleRe.test(entry) && !(entry in newFiles)) {
      try {
        fs.unlinkSync(path.join(absOutDir, entry));
      } catch {
        // Ignore cleanup failures
      }
    }
  }
}

export function hasExistingGeneratedSvgs(
  absOutDir: string,
  targets: readonly RenderTargetKey[]
): boolean {
  if (!fs.existsSync(absOutDir)) return false;
  return targets.some((t) => {
    if (
      fs.existsSync(path.join(absOutDir, `${t}-dark.svg`)) ||
      fs.existsSync(path.join(absOutDir, `${t}-light.svg`))
    ) {
      return true;
    }
    if (t === "audit-log") {
      return (
        fs.existsSync(path.join(absOutDir, "audit-log-header-dark.svg")) ||
        fs.existsSync(path.join(absOutDir, "audit-log-header-light.svg"))
      );
    }
    return false;
  });
}

export async function run(options?: {
  cwd?: string;
  env?: NodeJS.ProcessEnv;
}): Promise<GeneratedAssets> {
  const cwd = options?.cwd ?? process.cwd();
  const env = options?.env ?? process.env;

  const config = loadConfig({ cwd, env });
  const { token } = resolveGitHubToken(env);
  const aiApiKey = resolveAiApiKey(env);

  console.log(
    `[signoff] Fetching unified GitHub audit telemetry for @${config.username} (token: ${
      !token ? "none" : config.hasPat ? "user-scoped" : "GITHUB_TOKEN"
    })...`
  );

  const raw = await fetchGitHubAuditData({
    username: config.username,
    token,
    hasPat: config.hasPat,
    includePrivateStats: config.includePrivateStats,
    lookbackMonths: config.lookbackMonths,
    customBadges: config.customBadges,
    hardeningKeywords: config.hardeningKeywords,
    excludeKeywords: config.excludeKeywords,
    aiClassifier: config.aiClassifier,
    aiBaseUrl: config.aiBaseUrl,
    aiApiKey,
    aiModel: config.aiModel,
  });

  for (const warn of raw.diagnostics.warnings) {
    console.warn(`[signoff] Diagnostic: ${warn}`);
  }

  const profile = analyzeProfile(raw, config);
  const targets = resolveRenderTargets(profile, config.modules);
  console.log(
    `[signoff] Layout: ${profile.layout} | Profile badge: ${profile.profileBadge} | Period: ${profile.periodStart}..${profile.periodEnd}${
      profile.isFallbackData ? " (fallback dataset)" : ""
    } | Targets: ${targets.join(", ")}`
  );

  const absOutDir = path.resolve(cwd, config.outputDir);

  if (
    raw.isFallbackData &&
    config.preserveOnError &&
    hasExistingGeneratedSvgs(absOutDir, targets)
  ) {
    console.warn(
      `[signoff] API fallback triggered with preserve_on_error=true. Existing SVGs in ${config.outputDir} were preserved untouched.`
    );
    return { profile, files: {}, preservedExisting: true };
  }

  const { files, clickableAuditLogParts } = renderAllSvgsInternal(
    profile,
    config.modules
  );
  fs.mkdirSync(absOutDir, { recursive: true });
  cleanupStaleAuditLogFiles(absOutDir, files);

  for (const [filename, svgContent] of Object.entries(files)) {
    const target = path.join(absOutDir, filename);
    fs.writeFileSync(target, svgContent, "utf8");
  }
  console.log(
    `[signoff] Wrote ${Object.keys(files).length} SVGs to ${config.outputDir}`
  );

  if (!config.dryRun) {
    const showReadmePeriod = profile.periodDisplay.includes("readme");

    const res = updateReadmeFile({
      readmePath: config.readmePath,
      outputDir: config.outputDir,
      modules: targets,
      imgWidth: LAYOUT_WIDTHS[profile.layout],
      clickableAuditLogParts,
      periodMeta: showReadmePeriod
        ? {
            periodStart: profile.periodStart,
            periodEnd: profile.periodEnd,
            lookbackMonths: profile.lookbackMonths,
            includePrivateStats: profile.includePrivateStats,
          }
        : undefined,
      cwd,
    });
    console.log(
      res.updated
        ? `[signoff] Updated ${config.readmePath} between SIGNOFF-PROFILE markers.`
        : `[signoff] ${config.readmePath} is already up to date.`
    );

    if (config.autoCommit) {
      const commitRes = autoCommitChanges({
        cwd,
        outputDir: config.outputDir,
        readmePath: config.readmePath,
        commitMessage: config.commitMessage,
        dryRun: config.dryRun,
      });
      console.log(`[signoff] auto_commit: ${commitRes.reason}`);
    }
  } else {
    console.log("[signoff] Dry-run enabled; skipped README.md update.");
  }

  return { profile, files, preservedExisting: false };
}

// Execute immediately only when invoked directly as CLI or GitHub Action entrypoint
const entryArg = (process.argv[1] ?? "").replace(/\\/g, "/");
const isMainModule =
  entryArg === "src/index.ts" ||
  entryArg === "dist/index.cjs" ||
  entryArg.endsWith("/src/index.ts") ||
  entryArg.endsWith("/dist/index.cjs");

if (isMainModule) {
  run().catch((err) => {
    console.error("[signoff] Fatal error:", err);
    process.exitCode = 1;
  });
}
