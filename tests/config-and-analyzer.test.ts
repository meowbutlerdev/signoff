import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  getDefaultPeriodDisplay,
  loadConfig,
  parseAuditLogStrategy,
  parseLayout,
  parseLookbackMonths,
  parsePeriodDisplayInput,
  parsePinKpisInput,
  resolveAiApiKey,
  resolveGitHubToken,
} from "../src/config/loader.js";
import { analyzeProfile } from "../src/github/analyzer.js";
import {
  detectRepoGuardrailRules,
  detectRepoGuardrails,
  formatAuditRepoLabel,
  isLocalVerifiedSignature,
} from "../src/github/fetcher.js";
import { getPreviewRawData } from "../src/preview/mock-data.js";
import {
  ALL_AUDIT_SOURCES,
  ALL_MODULES,
  DEFAULT_PERIOD_DISPLAY_COMPACT,
  DEFAULT_VERIFICATION_STATUSES,
  type ProfileConfig,
} from "../src/types.js";

function makeBaseConfig(overrides: Partial<ProfileConfig> = {}): ProfileConfig {
  return {
    username: "test-dev",
    statusText: "AUDITING PRODUCTION",
    layout: "telemetry",
    includeAuditLog: false,
    clickableAuditLog: true,
    periodDisplay: [...DEFAULT_PERIOD_DISPLAY_COMPACT],
    outputDir: "assets/signoff",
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
    ...overrides,
  };
}

describe("Config Loader & Token Resolution", () => {
  it("parses lookback_months integers and 'all' with safe fallbacks", () => {
    expect(parseLookbackMonths("24", 12)).toBe(24);
    expect(parseLookbackMonths("all", 12)).toBe("all");
    expect(parseLookbackMonths("ALL", 12)).toBe("all");
    expect(parseLookbackMonths("0", 12)).toBe(12);
    expect(parseLookbackMonths("-5", 12)).toBe(12);
    expect(parseLookbackMonths("invalid", 12)).toBe(12);
    expect(parseLookbackMonths(undefined, 18)).toBe(18);
  });

  it("detects user-scoped tokens (ghp_, github_pat_, gho_) vs default GITHUB_TOKEN", () => {
    expect(resolveGitHubToken({ GH_PAT: "ghp_secret123" })).toEqual({
      token: "ghp_secret123",
      hasPat: true,
    });
    expect(resolveGitHubToken({ GITHUB_TOKEN: "gho_oauth456" })).toEqual({
      token: "gho_oauth456",
      hasPat: true,
    });
    expect(resolveGitHubToken({ GITHUB_TOKEN: "github_pat_fine789" })).toEqual({
      token: "github_pat_fine789",
      hasPat: true,
    });
    expect(resolveGitHubToken({ GITHUB_TOKEN: "ghs_actions_default" })).toEqual(
      {
        token: "ghs_actions_default",
        hasPat: false,
      }
    );
    // Explicit Action input takes precedence over ambient GH_PAT env var
    expect(
      resolveGitHubToken({
        INPUT_GITHUB_TOKEN: "ghs_explicit_input",
        GH_PAT: "ghp_ambient_env",
      })
    ).toEqual({
      token: "ghs_explicit_input",
      hasPat: false,
    });
    expect(resolveGitHubToken({})).toEqual({
      token: "",
      hasPat: false,
    });
  });

  it("respects env inputs when loading defaults without profile.config.yml", () => {
    const cfg = loadConfig({
      cwd: "/tmp",
      env: {
        INPUT_USERNAME: "meowbutlerdev",
        INPUT_LOOKBACK_MONTHS: "all",
        INPUT_INCLUDE_PRIVATE_STATS: "true",
        GITHUB_TOKEN: "gho_local_test",
      },
    });
    expect(cfg.username).toBe("meowbutlerdev");
    expect(cfg.lookbackMonths).toBe("all");
    expect(cfg.includePrivateStats).toBe(true);
    expect(cfg.hasPat).toBe(true);
    expect(cfg.layout).toBe("telemetry");
    expect(cfg.includeAuditLog).toBe(false);
    expect(cfg.periodDisplay).toEqual(["card"]);
  });

  it("parses layout, include_audit_log, and period_display defaults and overrides", () => {
    expect(parseLayout("bento", "telemetry")).toBe("bento");
    expect(parseLayout("PASSPORT", "telemetry")).toBe("passport");
    expect(parseLayout("invalid", "telemetry")).toBe("telemetry");
    expect(getDefaultPeriodDisplay("full")).toEqual(["ledger", "readme"]);
    expect(getDefaultPeriodDisplay("telemetry")).toEqual(["card"]);
    expect(parsePeriodDisplayInput("none")).toEqual([]);
    expect(parsePeriodDisplayInput("hero,ledger,readme")).toEqual([
      "hero",
      "ledger",
      "readme",
    ]);

    const fullCfg = loadConfig({
      cwd: "/tmp",
      env: {
        INPUT_LAYOUT: "full",
      },
    });
    expect(fullCfg.layout).toBe("full");
    expect(fullCfg.periodDisplay).toEqual(["ledger", "readme"]);

    const hiddenPeriodCfg = loadConfig({
      cwd: "/tmp",
      env: {
        INPUT_LAYOUT: "passport",
        INPUT_INCLUDE_AUDIT_LOG: "true",
        INPUT_PERIOD_DISPLAY: "none",
      },
    });
    expect(hiddenPeriodCfg.layout).toBe("passport");
    expect(hiddenPeriodCfg.includeAuditLog).toBe(true);
    expect(hiddenPeriodCfg.periodDisplay).toEqual([]);
  });

  it("collects canonical guardrail rule chips prioritizing specific AI rule files before generic CI/Tests", () => {
    expect(
      detectRepoGuardrailRules(
        new Set(["AGENTS.md", "CLAUDE.md", "tests"]),
        new Set(["workflows", "copilot-instructions.md"])
      )
    ).toEqual([
      "AGENTS.md",
      "CLAUDE.md",
      "copilot-instructions.md",
      "CI Workflows",
      "Tests",
    ]);
  });

  it("detects expanded test configs (conftest.py, tox.ini, e2e/, Rust *_test.rs) and omits generic chips when AI rules exist", () => {
    expect(
      detectRepoGuardrails(
        new Set(["conftest.py", "src"]),
        new Set(),
        new Map([
          ["conftest.py", "blob"],
          ["src", "tree"],
        ])
      )
    ).toEqual({ hasCi: false, hasTests: true, hasAiGuardrail: false });

    expect(
      detectRepoGuardrails(
        new Set(["e2e", "package.json"]),
        new Set(),
        new Map([
          ["e2e", "tree"],
          ["package.json", "blob"],
        ])
      )
    ).toEqual({ hasCi: false, hasTests: true, hasAiGuardrail: false });

    expect(
      detectRepoGuardrails(
        new Set(["src", "Cargo.toml"]),
        new Set(),
        new Map([
          ["src", "tree"],
          ["Cargo.toml", "blob"],
        ]),
        new Set(["lib.rs", "parser_test.rs"]),
        new Map([
          ["lib.rs", "blob"],
          ["parser_test.rs", "blob"],
        ])
      )
    ).toEqual({ hasCi: false, hasTests: true, hasAiGuardrail: false });

    const withAi = getPreviewRawData("solo");
    const withAiProfile = analyzeProfile(
      withAi,
      makeBaseConfig({ username: withAi.username })
    );
    expect(withAiProfile.guardrails.detectedRules).not.toContain(
      "CI Workflows"
    );
    expect(withAiProfile.guardrails.detectedRules).not.toContain("Tests");
    expect(withAiProfile.guardrails.detectedRules).toContain("AGENTS.md");

    const ciOnly = getPreviewRawData("solo");
    ciOnly.solo.detectedGuardrailRules = ["CI Workflows", "Tests"];
    const ciOnlyProfile = analyzeProfile(
      ciOnly,
      makeBaseConfig({ username: ciOnly.username })
    );
    expect(ciOnlyProfile.guardrails.detectedRules).toEqual([
      "CI Workflows",
      "Tests",
    ]);
  });

  it("avoids false positives on standalone spec/ folders and detects multi-ecosystem test dirs & configs", () => {
    expect(
      detectRepoGuardrails(
        new Set(["spec", "src", "README.md"]),
        new Set(),
        new Map([
          ["spec", "tree"],
          ["src", "tree"],
          ["README.md", "blob"],
        ])
      )
    ).toEqual({ hasCi: false, hasTests: false, hasAiGuardrail: false });

    expect(
      detectRepoGuardrails(
        new Set(["spec", "Gemfile", "lib"]),
        new Set(),
        new Map([
          ["spec", "tree"],
          ["Gemfile", "blob"],
          ["lib", "tree"],
        ])
      )
    ).toEqual({ hasCi: false, hasTests: true, hasAiGuardrail: false });

    expect(
      detectRepoGuardrails(
        new Set(["MyApp", "MyAppTests", "MyAppUITests"]),
        new Set(),
        new Map([
          ["MyApp", "tree"],
          ["MyAppTests", "tree"],
          ["MyAppUITests", "tree"],
        ])
      )
    ).toEqual({ hasCi: false, hasTests: true, hasAiGuardrail: false });

    expect(
      detectRepoGuardrails(
        new Set(["Sources", "Tests", "Package.swift"]),
        new Set(),
        new Map([
          ["Sources", "tree"],
          ["Tests", "tree"],
          ["Package.swift", "blob"],
        ])
      )
    ).toEqual({ hasCi: false, hasTests: true, hasAiGuardrail: false });

    expect(
      detectRepoGuardrails(
        new Set(["src", "vitest.config.ts", "package.json"]),
        new Set(),
        new Map([
          ["src", "tree"],
          ["vitest.config.ts", "blob"],
          ["package.json", "blob"],
        ])
      )
    ).toEqual({ hasCi: false, hasTests: true, hasAiGuardrail: false });

    expect(
      detectRepoGuardrails(
        new Set(["src", "pytest.ini"]),
        new Set(),
        new Map([
          ["src", "tree"],
          ["pytest.ini", "blob"],
        ])
      )
    ).toEqual({ hasCi: false, hasTests: true, hasAiGuardrail: false });
  });

  it("detects multi-provider CI configurations beyond GitHub Actions", () => {
    expect(
      detectRepoGuardrails(
        new Set([".circleci", "src"]),
        new Set(),
        new Map([
          [".circleci", "tree"],
          ["src", "tree"],
        ])
      )
    ).toEqual({ hasCi: true, hasTests: false, hasAiGuardrail: false });

    expect(
      detectRepoGuardrails(
        new Set(["Jenkinsfile", "src"]),
        new Set(),
        new Map([
          ["Jenkinsfile", "blob"],
          ["src", "tree"],
        ])
      )
    ).toEqual({ hasCi: true, hasTests: false, hasAiGuardrail: false });

    expect(
      detectRepoGuardrails(
        new Set([".travis.yml"]),
        new Set(),
        new Map([[".travis.yml", "blob"]])
      )
    ).toEqual({ hasCi: true, hasTests: false, hasAiGuardrail: false });

    expect(
      detectRepoGuardrails(
        new Set([".gitlab-ci.yml"]),
        new Set(),
        new Map([[".gitlab-ci.yml", "blob"]])
      )
    ).toEqual({ hasCi: true, hasTests: false, hasAiGuardrail: false });

    expect(
      detectRepoGuardrails(
        new Set(["ci_scripts"]),
        new Set(),
        new Map([["ci_scripts", "tree"]])
      )
    ).toEqual({ hasCi: true, hasTests: false, hasAiGuardrail: false });
  });

  it("detects src/ nested tests (Java/Kotlin src/test, JS src/__tests__, Go *_test.go)", () => {
    expect(
      detectRepoGuardrails(
        new Set(["src", "pom.xml"]),
        new Set(),
        new Map([
          ["src", "tree"],
          ["pom.xml", "blob"],
        ]),
        new Set(["main", "test"]),
        new Map([
          ["main", "tree"],
          ["test", "tree"],
        ])
      )
    ).toEqual({ hasCi: false, hasTests: true, hasAiGuardrail: false });

    expect(
      detectRepoGuardrails(
        new Set(["src", "go.mod"]),
        new Set(),
        new Map([
          ["src", "tree"],
          ["go.mod", "blob"],
        ]),
        new Set(["server.go", "server_test.go"]),
        new Map([
          ["server.go", "blob"],
          ["server_test.go", "blob"],
        ])
      )
    ).toEqual({ hasCi: false, hasTests: true, hasAiGuardrail: false });
  });

  it("treats empty adr_logs[].url string as omitted instead of failing Zod validation", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "signoff-cfg-"));
    try {
      fs.writeFileSync(
        path.join(tmpDir, "profile.config.yml"),
        [
          "adr_logs:",
          '  - title: "ADR-001: Keep empty URL safe"',
          '    date: "2026-12"',
          '    url: ""',
        ].join("\n"),
        "utf8"
      );
      const cfg = loadConfig({ cwd: tmpDir, env: {} });
      expect(cfg.adrLogs).toHaveLength(1);
      expect(cfg.adrLogs[0].url).toBeUndefined();
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("lets profile.config.yml take effect when GitHub Action INPUT_* defaults are empty strings", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "signoff-yaml-"));
    try {
      fs.writeFileSync(
        path.join(tmpDir, "profile.config.yml"),
        [
          'username: "custom-user"',
          'layout: "bento"',
          "include_audit_log: true",
          "clickable_audit_log: false",
          'lookback_months: "all"',
          "auto_commit: true",
        ].join("\n"),
        "utf8"
      );

      // Simulates GitHub Actions runtime injecting empty-string defaults from action.yml
      const cfg = loadConfig({
        cwd: tmpDir,
        env: {
          GITHUB_REPOSITORY_OWNER: "repo-owner",
          INPUT_USERNAME: "",
          INPUT_LAYOUT: "",
          INPUT_INCLUDE_AUDIT_LOG: "",
          INPUT_CLICKABLE_AUDIT_LOG: "",
          INPUT_LOOKBACK_MONTHS: "",
          INPUT_AUTO_COMMIT: "",
        },
      });
      expect(cfg.username).toBe("custom-user");
      expect(cfg.layout).toBe("bento");
      expect(cfg.includeAuditLog).toBe(true);
      expect(cfg.clickableAuditLog).toBe(false);
      expect(cfg.lookbackMonths).toBe("all");
      expect(cfg.autoCommit).toBe(true);

      // Explicit non-empty workflow input still overrides profile.config.yml
      const overridden = loadConfig({
        cwd: tmpDir,
        env: {
          GITHUB_REPOSITORY_OWNER: "repo-owner",
          INPUT_LAYOUT: "passport",
          INPUT_LOOKBACK_MONTHS: "6",
        },
      });
      expect(overridden.layout).toBe("passport");
      expect(overridden.lookbackMonths).toBe(6);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("rejects output_dir and readme_path values that escape the workspace", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "signoff-path-"));
    try {
      expect(() =>
        loadConfig({
          cwd: tmpDir,
          env: { INPUT_OUTPUT_DIR: "../../outside" },
        })
      ).toThrow(/output_dir.*within the repository workspace/);

      expect(() =>
        loadConfig({
          cwd: tmpDir,
          env: { INPUT_README_PATH: "../outside.md" },
        })
      ).toThrow(/readme_path.*within the repository workspace/);

      const safe = loadConfig({
        cwd: tmpDir,
        env: {
          INPUT_OUTPUT_DIR: "./assets/custom",
          INPUT_README_PATH: "docs/README.md",
        },
      });
      expect(safe.outputDir).toBe("./assets/custom");
      expect(safe.readmePath).toBe("docs/README.md");
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("loads OpenAI-compatible AI settings with empty defaults and rejects ai_api_key in YAML", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "signoff-ai-cfg-"));
    try {
      const defaultCfg = loadConfig({ cwd: tmpDir, env: {} });
      expect(defaultCfg.aiClassifier).toBe(false);
      expect(defaultCfg.aiBaseUrl).toBe("");
      expect(defaultCfg.aiModel).toBe("");

      fs.writeFileSync(
        path.join(tmpDir, "profile.config.yml"),
        [
          "ai_classifier: true",
          'ai_base_url: "https://generativelanguage.googleapis.com/v1beta/openai"',
          'ai_model: "gemini-2.5-flash"',
        ].join("\n"),
        "utf8"
      );
      const yamlCfg = loadConfig({ cwd: tmpDir, env: {} });
      expect(yamlCfg.aiClassifier).toBe(true);
      expect(yamlCfg.aiBaseUrl).toBe(
        "https://generativelanguage.googleapis.com/v1beta/openai"
      );
      expect(yamlCfg.aiModel).toBe("gemini-2.5-flash");

      expect(
        resolveAiApiKey({
          INPUT_AI_API_KEY: "sk-input",
          SIGNOFF_AI_API_KEY: "sk-env",
        })
      ).toBe("sk-input");
      expect(
        resolveAiApiKey({
          SIGNOFF_AI_API_KEY: "sk-sig",
          AI_API_KEY: "sk-gen",
        })
      ).toBe("sk-sig");
      expect(resolveAiApiKey({ AI_API_KEY: "sk-gen" })).toBe("sk-gen");
      expect(resolveAiApiKey({})).toBe("");

      fs.writeFileSync(
        path.join(tmpDir, "profile.config.yml"),
        'ai_api_key: "should-not-be-committed"\n',
        "utf8"
      );
      expect(() => loadConfig({ cwd: tmpDir, env: {} })).toThrow(
        /Invalid profile\.config\.yml/
      );
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("parses and loads audit_log_strategy and pin_kpis from YAML and env inputs", () => {
    expect(parseAuditLogStrategy("balanced", "chronological")).toBe("balanced");
    expect(parseAuditLogStrategy("CHRONOLOGICAL", "balanced")).toBe(
      "chronological"
    );
    expect(parseAuditLogStrategy("invalid", "chronological")).toBe(
      "chronological"
    );

    expect(
      parsePinKpisInput(
        "hardening_ratio, signed_commits, pr_reviews, ci_checks, merged_prs"
      )
    ).toEqual(["hardening_ratio", "signed_commits", "pr_reviews", "ci_checks"]);
    expect(
      parsePinKpisInput("signed_commits, signed_commits, unknown_key")
    ).toEqual(["signed_commits"]);

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "signoff-p2-cfg-"));
    try {
      fs.writeFileSync(
        path.join(tmpDir, "profile.config.yml"),
        [
          'audit_log_strategy: "balanced"',
          "pin_kpis: [hardening_ratio, signed_commits]",
        ].join("\n"),
        "utf8"
      );
      const yamlCfg = loadConfig({ cwd: tmpDir, env: {} });
      expect(yamlCfg.auditLogStrategy).toBe("balanced");
      expect(yamlCfg.pinKpis).toEqual(["hardening_ratio", "signed_commits"]);

      const envOverride = loadConfig({
        cwd: tmpDir,
        env: {
          INPUT_AUDIT_LOG_STRATEGY: "chronological",
          INPUT_PIN_KPIS: "shipped_releases,ci_checks",
        },
      });
      expect(envOverride.auditLogStrategy).toBe("chronological");
      expect(envOverride.pinKpis).toEqual(["shipped_releases", "ci_checks"]);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("keeps action.yml free of invalid secrets expressions that fail GitHub Actions parsing", () => {
    const actionYml = fs.readFileSync(
      path.resolve(process.cwd(), "action.yml"),
      "utf8"
    );
    expect(actionYml).not.toMatch(/\$\{\{\s*secrets\./);
  });
});

describe("Profile Analyzer — Badges, KPIs & Scope Labels", () => {
  it("keeps SOLO BUILDER badge when a solo developer only self-merges PRs in personal repos", () => {
    const raw = getPreviewRawData("solo");
    raw.collaborator.prReviews = 0;
    raw.collaborator.mergedPrs = 12;
    raw.collaborator.externalMergedPrs = 0;

    const profile = analyzeProfile(
      raw,
      makeBaseConfig({ username: raw.username })
    );
    expect(profile.profileBadge).toBe("SOLO BUILDER · HARDENING");
    expect(
      profile.kpis.some((k) => k.label === "MERGED PRs" && k.value === "12")
    ).toBe(true);
  });

  it("promotes HYBRID badge when both collaboration and builder signals are active", () => {
    const raw = getPreviewRawData("collaborator");
    const profile = analyzeProfile(
      raw,
      makeBaseConfig({ username: raw.username })
    );
    expect(profile.profileBadge).toBe("HYBRID · REVIEWER & BUILDER");
    expect(profile.kpis).toHaveLength(4);
    expect(profile.kpis[0].label).toBe("PR REVIEWS");
    expect(profile.kpis[1].label).toBe("MERGED PRs");
  });

  it("formats custom lookback_months and private scope labels accurately", () => {
    const raw = getPreviewRawData("solo");
    raw.lookbackMonths = "all";
    raw.includePrivateStats = true;
    raw.periodStart = "2022-03-01";
    raw.periodEnd = "2026-12-18";

    const profile = analyzeProfile(
      raw,
      makeBaseConfig({
        username: raw.username,
        lookbackMonths: "all",
        includePrivateStats: true,
      })
    );
    expect(profile.periodLabel).toBe("ALL TIME · 2022.03–2026.12");
    expect(profile.scopeLabel).toBe("PUBLIC + PRIVATE STATS");
  });

  it("reflects external/team vs personal repo breakdown in MERGED PRs sublabel", () => {
    const mixed = getPreviewRawData("collaborator");
    mixed.collaborator.mergedPrs = 18;
    mixed.collaborator.externalMergedPrs = 12;
    const mixedProfile = analyzeProfile(
      mixed,
      makeBaseConfig({ username: mixed.username })
    );
    expect(
      mixedProfile.kpis.find((k) => k.label === "MERGED PRs")?.sublabel
    ).toBe("12 in team/OSS repos");

    const allExternal = getPreviewRawData("collaborator");
    allExternal.collaborator.mergedPrs = 10;
    allExternal.collaborator.externalMergedPrs = 10;
    const extProfile = analyzeProfile(
      allExternal,
      makeBaseConfig({ username: allExternal.username })
    );
    expect(
      extProfile.kpis.find((k) => k.label === "MERGED PRs")?.sublabel
    ).toBe("all in team/OSS repos");

    const personalOnly = getPreviewRawData("solo");
    personalOnly.collaborator.mergedPrs = 7;
    personalOnly.collaborator.externalMergedPrs = 0;
    const personalProfile = analyzeProfile(
      personalOnly,
      makeBaseConfig({ username: personalOnly.username })
    );
    expect(
      personalProfile.kpis.find((k) => k.label === "MERGED PRs")?.sublabel
    ).toBe("in personal repos");
  });

  it("detects expanded AI guardrail files in root and .github directories", () => {
    expect(
      detectRepoGuardrails(
        new Set(["README.md"]),
        new Set(["copilot-instructions.md"])
      )
    ).toEqual({ hasCi: false, hasTests: false, hasAiGuardrail: true });

    expect(
      detectRepoGuardrails(
        new Set(["GEMINI.md", "tests"]),
        new Set(["workflows"])
      )
    ).toEqual({ hasCi: true, hasTests: true, hasAiGuardrail: true });

    expect(
      detectRepoGuardrails(new Set([".windsurfrules"]), new Set())
    ).toEqual({ hasCi: false, hasTests: false, hasAiGuardrail: true });

    expect(detectRepoGuardrails(new Set([".clinerules"]), new Set())).toEqual({
      hasCi: false,
      hasTests: false,
      hasAiGuardrail: true,
    });

    expect(
      detectRepoGuardrails(new Set(["src"]), new Set(["instructions"]))
    ).toEqual({ hasCi: false, hasTests: false, hasAiGuardrail: true });
  });

  it("displays substantive review ratio on PR REVIEWS card and falls back cleanly when 0 or absent", () => {
    const active = getPreviewRawData("collaborator");
    active.collaborator.substantiveReviewCount = 19;
    active.collaborator.sampledReviewCount = 50;
    active.collaborator.substantiveReviewRatio = 38;
    const activeProfile = analyzeProfile(
      active,
      makeBaseConfig({ username: active.username })
    );
    expect(
      activeProfile.kpis.find((k) => k.label === "PR REVIEWS")?.sublabel
    ).toBe("38% changes/comments");

    const approvalsOnly = getPreviewRawData("collaborator");
    approvalsOnly.collaborator.substantiveReviewCount = 0;
    approvalsOnly.collaborator.sampledReviewCount = 20;
    approvalsOnly.collaborator.substantiveReviewRatio = 0;
    const approvalsProfile = analyzeProfile(
      approvalsOnly,
      makeBaseConfig({ username: approvalsOnly.username })
    );
    expect(
      approvalsProfile.kpis.find((k) => k.label === "PR REVIEWS")?.sublabel
    ).toBe("peer & team reviews");
  });

  it("excludes GitHub Web UI auto-signed commits from local verified GPG/SSH signatures", () => {
    expect(
      isLocalVerifiedSignature({ isValid: true, wasSignedByGitHub: false })
    ).toBe(true);
    expect(isLocalVerifiedSignature({ isValid: true })).toBe(true);
    expect(
      isLocalVerifiedSignature({ isValid: true, wasSignedByGitHub: true })
    ).toBe(false);
    expect(
      isLocalVerifiedSignature({ isValid: false, wasSignedByGitHub: false })
    ).toBe(false);
    expect(isLocalVerifiedSignature(null)).toBe(false);
  });

  it("formats own repos as repo and external/org repos as owner/repo", () => {
    expect(
      formatAuditRepoLabel(
        "signoff",
        "meowbutlerdev/signoff",
        "meowbutlerdev",
        "meowbutlerdev"
      )
    ).toBe("signoff");
    expect(
      formatAuditRepoLabel(
        "next.js",
        "vercel/next.js",
        "vercel",
        "meowbutlerdev"
      )
    ).toBe("vercel/next.js");
    expect(
      formatAuditRepoLabel(
        "core-api",
        "acme-org/core-api",
        undefined,
        "meowbutlerdev"
      )
    ).toBe("acme-org/core-api");
  });

  it("infers 3-state circular seal (verified, pending, offline) from live signals and fallback status", () => {
    const verifiedRaw = getPreviewRawData("collaborator");
    expect(
      analyzeProfile(
        verifiedRaw,
        makeBaseConfig({ username: verifiedRaw.username })
      ).stampState
    ).toBe("verified");

    const pendingRaw = getPreviewRawData("solo");
    pendingRaw.collaborator = {
      prReviews: 0,
      mergedPrs: 0,
      externalMergedPrs: 0,
      totalCommits: 0,
      ciPassRate: null,
    };
    pendingRaw.solo = {
      ...pendingRaw.solo,
      ciChecksPassed: 0,
      ciChecksTotal: 0,
      shippedReleases: 0,
      releaseReposCount: 0,
      signedCommits: 0,
      signedCommitsRatio: 0,
      hardeningCommits: 0,
      hardeningRatio: 0,
      guardrailedReposCount: 0,
      guardrailedReposRatio: 0,
    };
    expect(
      analyzeProfile(
        pendingRaw,
        makeBaseConfig({ username: pendingRaw.username })
      ).stampState
    ).toBe("pending");

    const offlineRaw = { ...verifiedRaw, isFallbackData: true };
    expect(
      analyzeProfile(
        offlineRaw,
        makeBaseConfig({ username: offlineRaw.username })
      ).stampState
    ).toBe("offline");
  });

  it("deduplicates merged PRs against their squash, merge, and rebase commits without dropping releases", () => {
    const gh = (p: string) => ["https:", "", "github.com", p].join("/");
    const raw = getPreviewRawData("collaborator");
    raw.collaboratorLogs = [
      {
        hash: "71e788d",
        badge: "HARDEN",
        title: "ci: add runtime smoke test for dist/index.cjs bundle",
        date: "2026-12",
        repo: "signoff",
        url: gh("test-dev/signoff/pull/12"),
        branchIndex: 1,
        source: "pr",
        verificationStatus: "MERGED",
        verificationTag: "MERGED",
        sortKey: "2026-12-24T12:20:00Z",
      },
      {
        hash: "aaa1111",
        badge: "FIX",
        title: "fix: guard null webhook payload",
        date: "2026-12",
        repo: "localkpay",
        url: gh("test-dev/localkpay/pull/9"),
        branchIndex: 1,
        source: "pr",
        verificationStatus: "MERGED",
        verificationTag: "MERGED",
        sortKey: "2026-12-24T11:00:00Z",
      },
      {
        hash: "bbb2222",
        badge: "REFACTOR",
        title: "refactor: extract shared parser",
        date: "2026-12",
        repo: "taut",
        url: gh("test-dev/taut/pull/4"),
        branchIndex: 2,
        source: "pr",
        verificationStatus: "MERGED",
        verificationTag: "MERGED",
        sortKey: "2026-12-24T10:00:00Z",
      },
    ];
    raw.soloLogs = [
      // Squash-merge commit (same SHA + (#12) suffix, even with slightly newer timestamp)
      {
        hash: "71e788d",
        badge: "HARDEN",
        title: "ci: add runtime smoke test for dist/index.cjs bundle (#12)",
        date: "2026-12",
        repo: "signoff",
        url: gh("test-dev/signoff/commit/71e788d"),
        branchIndex: 2,
        source: "commit",
        verificationStatus: "CI PASSED",
        verificationTag: "CI PASSED",
        sortKey: "2026-12-24T12:20:01Z",
      },
      // Standard merge commit referencing PR #9
      {
        hash: "ccc3333",
        badge: "FIX",
        title: "Merge pull request #9 from test-dev/fix-webhook",
        date: "2026-12",
        repo: "localkpay",
        url: gh("test-dev/localkpay/commit/ccc3333"),
        branchIndex: 1,
        source: "commit",
        verificationStatus: "CI PASSED",
        verificationTag: "CI PASSED",
        sortKey: "2026-12-24T11:00:00Z",
      },
      // Rebase commit with different SHA but identical normalized title
      {
        hash: "ddd4444",
        badge: "REFACTOR",
        title: "refactor: extract shared parser",
        date: "2026-12",
        repo: "taut",
        url: gh("test-dev/taut/commit/ddd4444"),
        branchIndex: 2,
        source: "commit",
        verificationStatus: "SIGNED",
        verificationTag: "SIGNED",
        sortKey: "2026-12-24T09:59:00Z",
      },
      // Standalone commit in same repo (must be kept)
      {
        hash: "eee5555",
        badge: "FIX",
        title: "fix(portone): timeToPay ISO-8601 validation",
        date: "2026-12",
        repo: "localkpay",
        url: gh("test-dev/localkpay/commit/eee5555"),
        branchIndex: 1,
        source: "commit",
        verificationStatus: "CI PASSED",
        verificationTag: "CI PASSED",
        sortKey: "2026-12-24T09:00:00Z",
      },
      // Release tagged on the exact same SHA as PR #12 (must NOT be dropped)
      {
        hash: "71e788d",
        badge: "RELEASE",
        title: "v1.2.3",
        date: "2026-12",
        repo: "signoff",
        url: gh("test-dev/signoff/releases/tag/v1.2.3"),
        branchIndex: 0,
        source: "release",
        verificationStatus: "SIGNED",
        verificationTag: "SIGNED",
        sortKey: "2026-12-24T12:25:00Z",
      },
      // Newer standalone commit reusing an older merged PR's headline (different hash, no #N -> must be kept)
      {
        hash: "fff6666",
        badge: "REFACTOR",
        title: "refactor: extract shared parser",
        date: "2026-12",
        repo: "taut",
        url: gh("test-dev/taut/commit/fff6666"),
        branchIndex: 2,
        source: "commit",
        verificationStatus: "CI PASSED",
        verificationTag: "CI PASSED",
        sortKey: "2026-12-25T10:00:00Z",
      },
    ];

    const profile = analyzeProfile(
      raw,
      makeBaseConfig({ username: raw.username, auditLogLimit: 10 })
    );

    expect(
      profile.auditLogs.map((l) => `${l.source}:${l.repo}:${l.title}`)
    ).toEqual([
      "commit:taut:refactor: extract shared parser",
      "release:signoff:v1.2.3",
      "pr:signoff:ci: add runtime smoke test for dist/index.cjs bundle",
      "pr:localkpay:fix: guard null webhook payload",
      "pr:taut:refactor: extract shared parser",
      "commit:localkpay:fix(portone): timeToPay ISO-8601 validation",
    ]);

    // When audit_log_sources excludes 'pr', the commit entries remain available
    const commitsOnly = analyzeProfile(
      raw,
      makeBaseConfig({
        username: raw.username,
        auditLogLimit: 10,
        auditLogSources: ["commit"],
      })
    );
    expect(commitsOnly.auditLogs).toHaveLength(5);
    expect(commitsOnly.auditLogs[0].title).toBe(
      "refactor: extract shared parser"
    );
    expect(commitsOnly.auditLogs[1].title).toBe(
      "ci: add runtime smoke test for dist/index.cjs bundle (#12)"
    );
  });

  it("deduplicates release PRs against releases while keeping regular PRs and respecting audit_log_sources", () => {
    const gh = (p: string) => ["https:", "", "github.com", p].join("/");
    const raw = getPreviewRawData("collaborator");
    raw.collaboratorLogs = [
      // Release Please PR with exact same SHA as release v0.1.2
      {
        hash: "111aaaa",
        badge: "FIX",
        title: "chore(release): 0.1.2",
        date: "2026-12",
        repo: "rigproof",
        url: gh("test-dev/rigproof/pull/15"),
        branchIndex: 1,
        source: "pr",
        verificationStatus: "MERGED",
        verificationTag: "MERGED",
        sortKey: "2026-12-26T10:00:00Z",
      },
      // Real CI hardening PR mentioning release (must NOT be dropped)
      {
        hash: "222bbbb",
        badge: "HARDEN",
        title:
          "ci(release): add publish environments and allow dirty Cargo.lock",
        date: "2026-12",
        repo: "rigproof",
        url: gh("test-dev/rigproof/pull/14"),
        branchIndex: 1,
        source: "pr",
        verificationStatus: "MERGED",
        verificationTag: "MERGED",
        sortKey: "2026-12-26T09:00:00Z",
      },
      // Release Please PR whose SHA differs from release `1.2.0 — v1.2.0` (version + timestamp match)
      {
        hash: "333cccc",
        badge: "FIX",
        title: "chore(release): 1.2.0",
        date: "2026-12",
        repo: "AudioTapKit",
        url: gh("test-dev/AudioTapKit/pull/8"),
        branchIndex: 1,
        source: "pr",
        verificationStatus: "MERGED",
        verificationTag: "MERGED",
        sortKey: "2026-12-25T15:00:00Z",
      },
      // Automated release PR whose corresponding release fell past the 20-item soloLogs cap
      {
        hash: "444dddd",
        badge: "FIX",
        title: "chore(main): release 0.9.0",
        date: "2026-12",
        repo: "signoff",
        url: gh("test-dev/signoff/pull/22"),
        branchIndex: 1,
        source: "pr",
        verificationStatus: "MERGED",
        verificationTag: "MERGED",
        sortKey: "2026-12-24T12:00:00Z",
      },
      // Scoped-package Release Please PR (must be excluded when release source is enabled)
      {
        hash: "445dddd",
        badge: "FIX",
        title: "chore(main): release @scope/pkg 1.2.0",
        date: "2026-12",
        repo: "signoff",
        url: gh("test-dev/signoff/pull/23"),
        branchIndex: 1,
        source: "pr",
        verificationStatus: "MERGED",
        verificationTag: "MERGED",
        sortKey: "2026-12-24T11:30:00Z",
      },
      // Non-release chore PR mentioning "release" without a version (must NOT be dropped)
      {
        hash: "446dddd",
        badge: "HARDEN",
        title: "chore(ci): release workflow permissions",
        date: "2026-12",
        repo: "signoff",
        url: gh("test-dev/signoff/pull/24"),
        branchIndex: 1,
        source: "pr",
        verificationStatus: "MERGED",
        verificationTag: "MERGED",
        sortKey: "2026-12-24T11:15:00Z",
      },
      // Changesets automated release PR
      {
        hash: "555eeee",
        badge: "FIX",
        title: "Version Packages",
        date: "2026-12",
        repo: "signoff",
        url: gh("test-dev/signoff/pull/21"),
        branchIndex: 1,
        source: "pr",
        verificationStatus: "MERGED",
        verificationTag: "MERGED",
        sortKey: "2026-12-24T11:00:00Z",
      },
      // Manual release PR paired with a matching release by parenthesized version
      {
        hash: "666ffff",
        badge: "FIX",
        title: "Release (v2.0.0)",
        date: "2026-12",
        repo: "taut",
        url: gh("test-dev/taut/pull/10"),
        branchIndex: 1,
        source: "pr",
        verificationStatus: "MERGED",
        verificationTag: "MERGED",
        sortKey: "2026-12-23T10:00:00Z",
      },
      // Manual release PR with NO matching release (must be kept)
      {
        hash: "777aaaa",
        badge: "FIX",
        title: "release: v2.1.0",
        date: "2026-12",
        repo: "taut",
        url: gh("test-dev/taut/pull/11"),
        branchIndex: 1,
        source: "pr",
        verificationStatus: "MERGED",
        verificationTag: "MERGED",
        sortKey: "2026-12-23T09:00:00Z",
      },
    ];
    raw.soloLogs = [
      {
        hash: "111aaaa",
        badge: "RELEASE",
        title: "v0.1.2",
        date: "2026-12",
        repo: "rigproof",
        url: gh("test-dev/rigproof/releases/tag/v0.1.2"),
        branchIndex: 0,
        source: "release",
        verificationStatus: "RELEASED",
        verificationTag: "RELEASED",
        sortKey: "2026-12-26T10:01:00Z",
      },
      {
        hash: "999zzzz",
        badge: "RELEASE",
        title: "1.2.0 — v1.2.0",
        date: "2026-12",
        repo: "AudioTapKit",
        url: gh("test-dev/AudioTapKit/releases/tag/1.2.0"),
        branchIndex: 0,
        source: "release",
        verificationStatus: "RELEASED",
        verificationTag: "RELEASED",
        sortKey: "2026-12-25T15:02:00Z",
      },
      {
        hash: "888yyyy",
        badge: "RELEASE",
        title: "v2.0.0",
        date: "2026-12",
        repo: "taut",
        url: gh("test-dev/taut/releases/tag/v2.0.0"),
        branchIndex: 0,
        source: "release",
        verificationStatus: "RELEASED",
        verificationTag: "RELEASED",
        sortKey: "2026-12-23T10:05:00Z",
      },
    ];

    const profile = analyzeProfile(
      raw,
      makeBaseConfig({ username: raw.username, auditLogLimit: 10 })
    );

    expect(
      profile.auditLogs.map((l) => `${l.source}:${l.repo}:${l.title}`)
    ).toEqual([
      "release:rigproof:v0.1.2",
      "pr:rigproof:ci(release): add publish environments and allow dirty Cargo.lock",
      "release:AudioTapKit:1.2.0 — v1.2.0",
      "pr:signoff:chore(ci): release workflow permissions",
      "release:taut:v2.0.0",
      "pr:taut:release: v2.1.0",
    ]);

    // When audit_log_sources excludes 'release', release PRs remain visible
    const prsOnly = analyzeProfile(
      raw,
      makeBaseConfig({
        username: raw.username,
        auditLogLimit: 10,
        auditLogSources: ["pr"],
      })
    );
    expect(prsOnly.auditLogs.map((l) => l.title)).toContain(
      "chore(release): 0.1.2"
    );
    expect(prsOnly.auditLogs.map((l) => l.title)).toContain(
      "chore(main): release @scope/pkg 1.2.0"
    );
    expect(prsOnly.auditLogs.map((l) => l.title)).toContain("Version Packages");
    expect(prsOnly.auditLogs.map((l) => l.title)).toContain("Release (v2.0.0)");
  });

  it("handles chore(release) maintenance PRs, build metadata versions, and release description versions accurately", () => {
    const gh = (p: string) => ["https:", "", "github.com", p].join("/");
    const raw = getPreviewRawData("collaborator");
    raw.collaboratorLogs = [
      // Maintenance PR under chore(release) scope without version payload (must stay visible)
      {
        hash: "a01aaaa",
        badge: "HARDEN",
        title: "chore(release): fix workflow permissions",
        date: "2026-12",
        repo: "rigproof",
        url: gh("test-dev/rigproof/pull/30"),
        branchIndex: 1,
        source: "pr",
        verificationStatus: "MERGED",
        verificationTag: "MERGED",
        sortKey: "2026-12-27T10:00:00Z",
      },
      // Manual release PR with SemVer build metadata matching release v1.2.0+build.4
      {
        hash: "a02bbbb",
        badge: "FIX",
        title: "Release v1.2.0+build.4",
        date: "2026-12",
        repo: "signoff",
        url: gh("test-dev/signoff/pull/31"),
        branchIndex: 1,
        source: "pr",
        verificationStatus: "MERGED",
        verificationTag: "MERGED",
        sortKey: "2026-12-27T09:00:00Z",
      },
      // Manual release PR for v1.0.0 (must NOT be dropped by v2.0.0 release mentioning v1.0.0 in its description)
      {
        hash: "a03cccc",
        badge: "FIX",
        title: "Release v1.0.0",
        date: "2026-12",
        repo: "taut",
        url: gh("test-dev/taut/pull/32"),
        branchIndex: 1,
        source: "pr",
        verificationStatus: "MERGED",
        verificationTag: "MERGED",
        sortKey: "2026-12-27T08:00:00Z",
      },
    ];
    raw.soloLogs = [
      {
        hash: "b02bbbb",
        badge: "RELEASE",
        title: "v1.2.0+build.4",
        date: "2026-12",
        repo: "signoff",
        url: gh("test-dev/signoff/releases/tag/v1.2.0%2Bbuild.4"),
        branchIndex: 0,
        source: "release",
        verificationStatus: "RELEASED",
        verificationTag: "RELEASED",
        sortKey: "2026-12-27T09:01:00Z",
      },
      {
        hash: "b03cccc",
        badge: "RELEASE",
        title: "v2.0.0 — Migration from v1.0.0",
        date: "2026-12",
        repo: "taut",
        url: gh("test-dev/taut/releases/tag/v2.0.0"),
        branchIndex: 0,
        source: "release",
        verificationStatus: "RELEASED",
        verificationTag: "RELEASED",
        sortKey: "2026-12-27T08:01:00Z",
      },
    ];

    const profile = analyzeProfile(
      raw,
      makeBaseConfig({ username: raw.username, auditLogLimit: 10 })
    );

    expect(
      profile.auditLogs.map((l) => `${l.source}:${l.repo}:${l.title}`)
    ).toEqual([
      "pr:rigproof:chore(release): fix workflow permissions",
      "release:signoff:v1.2.0+build.4",
      "release:taut:v2.0.0 — Migration from v1.0.0",
      "pr:taut:Release v1.0.0",
    ]);
  });
});
