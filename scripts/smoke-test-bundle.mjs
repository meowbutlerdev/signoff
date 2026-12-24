import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const bundlePath = path.join(repoRoot, "dist", "index.cjs");

if (!fs.existsSync(bundlePath)) {
  console.error(
    `[smoke-test] Missing ${bundlePath}. Run 'npm run build' before 'npm run test:smoke'.`
  );
  process.exit(1);
}

function buildCleanEnv(extraEnv) {
  const clean = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (
      value === undefined ||
      key.startsWith("INPUT_") ||
      key === "GITHUB_TOKEN" ||
      key === "GH_PAT" ||
      key === "GH_TOKEN" ||
      key === "GITHUB_REPOSITORY_OWNER" ||
      key === "AI_API_KEY"
    ) {
      continue;
    }
    clean[key] = value;
  }
  return { ...clean, ...extraEnv };
}

function runBundle(cwd, extraEnv) {
  const result = spawnSync(process.execPath, [bundlePath], {
    cwd,
    env: buildCleanEnv(extraEnv),
    encoding: "utf8",
  });

  if (result.error) {
    throw result.error;
  }
  assert.equal(
    result.status,
    0,
    `Bundle exited with code ${result.status}.\nSTDOUT:\n${result.stdout}\nSTDERR:\n${result.stderr}`
  );
  return result;
}

function assertValidSvg(filePath) {
  assert.ok(fs.existsSync(filePath), `Expected SVG file to exist: ${filePath}`);
  const content = fs.readFileSync(filePath, "utf8").trim();
  assert.ok(content.startsWith("<svg "), `Missing <svg> root in ${filePath}`);
  assert.ok(content.endsWith("</svg>"), `Missing </svg> close in ${filePath}`);
  assert.ok(content.includes('viewBox="'), `Missing viewBox in ${filePath}`);
  assert.ok(
    content.includes("prefers-reduced-motion"),
    `Missing prefers-reduced-motion media query in ${filePath}`
  );
}

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "signoff-smoke-"));

try {
  // Case 1: Zero-config Action env inputs (compact layout + clickable audit-log)
  const compactOut = path.join(tmpDir, "out-compact");
  runBundle(tmpDir, {
    INPUT_USERNAME: "smoke-test",
    INPUT_LAYOUT: "telemetry",
    INPUT_INCLUDE_AUDIT_LOG: "true",
    INPUT_CLICKABLE_AUDIT_LOG: "true",
    INPUT_OUTPUT_DIR: "out-compact",
    INPUT_DRY_RUN: "true",
  });

  for (const filename of [
    "telemetry-dark.svg",
    "telemetry-light.svg",
    "audit-log-header-dark.svg",
    "audit-log-header-light.svg",
    "audit-log-row-1-dark.svg",
    "audit-log-row-1-light.svg",
  ]) {
    assertValidSvg(path.join(compactOut, filename));
  }

  // Case 2: YAML profile.config.yml parsing + Zod schema validation + full 4-card layout
  const configYaml = [
    'username: "smoke-config-user"',
    'layout: "full"',
    "pin_kpis: [pr_reviews, merged_prs]",
    "colors:",
    '  emerald: "#3FB950"',
    '  cyan: "#58A6FF"',
    "adr_logs:",
    '  - hash: "a1b2c3d"',
    '    badge: "ADR"',
    '    title: "ADR-001: Verify CJS bundle config loading"',
    '    date: "2026-12"',
    '    repo: "signoff"',
    '    url: "https://github.com/meowbutlerdev/signoff"',
  ].join("\n");
  fs.writeFileSync(
    path.join(tmpDir, "profile.config.yml"),
    `${configYaml}\n`,
    "utf8"
  );

  const fullOut = path.join(tmpDir, "out-full");
  runBundle(tmpDir, {
    INPUT_OUTPUT_DIR: "out-full",
    INPUT_DRY_RUN: "true",
  });

  for (const filename of [
    "hero-dark.svg",
    "hero-light.svg",
    "ledger-dark.svg",
    "ledger-light.svg",
    "signoff-dark.svg",
    "signoff-light.svg",
    "audit-log-header-dark.svg",
    "audit-log-row-1-dark.svg",
  ]) {
    assertValidSvg(path.join(fullOut, filename));
  }

  // Validate every generated SVG in both output directories
  for (const dir of [compactOut, fullOut]) {
    const svgs = fs.readdirSync(dir).filter((f) => f.endsWith(".svg"));
    assert.ok(svgs.length > 0, `Expected SVGs in ${dir}`);
    for (const file of svgs) {
      assertValidSvg(path.join(dir, file));
    }
  }

  console.log(
    "[smoke-test] Passed: dist/index.cjs verified for zero-config compact and YAML full layouts."
  );
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
