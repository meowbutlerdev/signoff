import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  analyzeProfile,
  selectDynamicTop4Kpis,
} from "../src/github/analyzer.js";
import { renderAllSvgs, run } from "../src/index.js";
import {
  END_MARKER,
  injectProfileIntoReadmeContent,
  START_MARKER,
} from "../src/readme/updater.js";
import { getTheme } from "../src/theme/tokens.js";
import {
  ALL_AUDIT_SOURCES,
  ALL_MODULES,
  COMPACT_LAYOUTS,
  DEFAULT_PERIOD_DISPLAY_COMPACT,
  DEFAULT_PERIOD_DISPLAY_FULL,
  DEFAULT_VERIFICATION_STATUSES,
  LAYOUT_WIDTHS,
  type ProfileConfig,
  type RawGitHubData,
} from "../src/types.js";

const baseConfig: ProfileConfig = {
  username: "octocat",
  statusText: "AUDITING PRODUCTION",
  layout: "full",
  includeAuditLog: false,
  clickableAuditLog: false,
  periodDisplay: [...DEFAULT_PERIOD_DISPLAY_FULL],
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
};

const okDiagnostics = {
  hasPat: false,
  coreOk: true,
  soloEnrichmentExecuted: true,
  soloEnrichmentOk: true,
  aiClassifiedCount: 0,
  warnings: [],
};

const hybridRaw: RawGitHubData = {
  username: "octocat",
  displayName: "Mona Octocat",
  bio: "Distributed systems reviewer and production reliability advocate.",
  fetchedAt: "2026-12-17T00:00:00.000Z",
  periodStart: "2025-12-17",
  periodEnd: "2026-12-17",
  lookbackMonths: 12,
  includePrivateStats: false,
  collaborator: {
    prReviews: 64,
    mergedPrs: 18,
    externalMergedPrs: 12,
    totalCommits: 160,
    ciPassRate: 95.2,
  },
  solo: {
    ciChecksPassed: 40,
    ciChecksTotal: 42,
    shippedReleases: 4,
    releaseReposCount: 2,
    signedCommits: 35,
    signedCommitsRatio: 70,
    hardeningRatio: 30,
    hardeningCommits: 15,
    inspectedCommits: 50,
    guardrailedReposRatio: 70,
    guardrailedReposCount: 7,
    inspectedReposCount: 10,
    reposWithCi: 7,
    reposWithTests: 6,
    reposWithAiGuardrails: 3,
  },
  workBreakdown: {
    fixAndSecurity: 9,
    refactorAndHarden: 6,
  },
  collaboratorLogs: [
    {
      hash: "a1b2c3d",
      badge: "REVIEW",
      title: "Enforce strict schema validation on webhook payloads",
      date: "2026-12",
      repo: "core-api",
      branchIndex: 0,
      verificationTag: "APPROVED",
      sortKey: "2026-12-15T10:00:00Z",
    },
    {
      hash: "e4f5a6b",
      badge: "FIX",
      title: "fix(queue): prevent dead-letter retry starvation",
      date: "2026-11",
      repo: "mq",
      branchIndex: 1,
      verificationTag: "MERGED",
      sortKey: "2026-11-20T12:00:00Z",
    },
  ],
  soloLogs: [
    {
      hash: "99a8b7c",
      badge: "RELEASE",
      title: "v1.2.0 — Unified Audit Engine",
      date: "2026-12",
      repo: "signoff",
      branchIndex: 0,
      sortKey: "2026-12-16T08:00:00Z",
    },
  ],
  isFallbackData: false,
  diagnostics: okDiagnostics,
};

const soloOnlyRaw: RawGitHubData = {
  ...hybridRaw,
  username: "solobuilder",
  displayName: "Solo Builder",
  collaborator: {
    prReviews: 0,
    mergedPrs: 0,
    externalMergedPrs: 0,
    totalCommits: 220,
    ciPassRate: 97.0,
  },
  solo: {
    ciChecksPassed: 128,
    ciChecksTotal: 132,
    shippedReleases: 10,
    releaseReposCount: 4,
    signedCommits: 82,
    signedCommitsRatio: 82,
    hardeningRatio: 48,
    hardeningCommits: 48,
    inspectedCommits: 100,
    guardrailedReposRatio: 80,
    guardrailedReposCount: 8,
    inspectedReposCount: 10,
    reposWithCi: 8,
    reposWithTests: 7,
    reposWithAiGuardrails: 4,
  },
  workBreakdown: {
    fixAndSecurity: 28,
    refactorAndHarden: 20,
  },
  collaboratorLogs: [],
  soloLogs: [
    {
      hash: "99a8b7c",
      badge: "RELEASE",
      title: "v1.2.0 — Unified Verification Ledger",
      date: "2026-12",
      repo: "signoff",
      branchIndex: 0,
      sortKey: "2026-12-16T08:00:00Z",
    },
    {
      hash: "11c2d3e",
      badge: "HARDEN",
      title: "test(svg): verify prefers-reduced-motion rules",
      date: "2026-12",
      repo: "signoff",
      branchIndex: 2,
      verificationTag: "CI PASSED",
      sortKey: "2026-12-10T08:00:00Z",
    },
  ],
};

describe("Unified Dynamic Top-4 KPI & Profile Analyzer", () => {
  it("combines collaboration and builder KPIs for hybrid engineers", () => {
    const profile = analyzeProfile(hybridRaw, baseConfig);
    expect(profile.profileBadge).toBe("HYBRID · REVIEWER & BUILDER");
    expect(profile.periodLabel).toBe("2025.12–2026.12 (12M)");
    expect(profile.scopeLabel).toBe("PUBLIC");
    const labels = profile.kpis.map((k) => k.label);
    expect(labels).toEqual([
      "PR REVIEWS",
      "MERGED PRs",
      "GUARDRAILED REPOS",
      "SHIPPED RELEASES",
    ]);
    expect(profile.kpis[1].sublabel).toBe("12 in team/OSS repos");
  });

  it("automatically promotes solo builder KPIs without showing zeros when collaboration is 0", () => {
    const kpis = selectDynamicTop4Kpis(soloOnlyRaw);
    expect(kpis.map((k) => k.label)).toEqual([
      "GUARDRAILED REPOS",
      "SHIPPED RELEASES",
      "CI CHECKS PASSED",
      "HARDENING RATIO",
    ]);
    const profile = analyzeProfile(soloOnlyRaw, baseConfig);
    expect(profile.profileBadge).toBe("SOLO BUILDER · HARDENING");
  });

  it("promotes SIGNED COMMITS when higher-priority builder signals are absent", () => {
    const signedRaw: RawGitHubData = {
      ...soloOnlyRaw,
      solo: {
        ...soloOnlyRaw.solo,
        ciChecksPassed: 0,
        ciChecksTotal: 0,
        shippedReleases: 0,
        releaseReposCount: 0,
      },
    };
    const kpis = selectDynamicTop4Kpis(signedRaw);
    expect(kpis.some((k) => k.label === "SIGNED COMMITS")).toBe(true);
  });

  it("keeps SOLO BUILDER badge when personal-repo PRs are merged without peer reviews", () => {
    const personalPrSoloRaw: RawGitHubData = {
      ...soloOnlyRaw,
      collaborator: {
        ...soloOnlyRaw.collaborator,
        prReviews: 0,
        mergedPrs: 15,
        externalMergedPrs: 0,
      },
    };
    const profile = analyzeProfile(personalPrSoloRaw, baseConfig);
    expect(profile.profileBadge).toBe("SOLO BUILDER · HARDENING");
    expect(profile.kpis.some((k) => k.label === "MERGED PRs")).toBe(true);
  });

  it("prioritizes manual adr_logs before automated GitHub logs and sorts intra-month entries by sortKey", () => {
    const profile = analyzeProfile(hybridRaw, {
      ...baseConfig,
      adrLogs: [
        {
          hash: "deadbee",
          badge: "ADR",
          title: "ADR-001: Adopt Unified Zero-Config SVG Engine",
          date: "2026-12",
        },
      ],
    });

    expect(profile.auditLogs[0].badge).toBe("ADR");
    expect(profile.auditLogs[0].hash).toBe("deadbee");
    expect(profile.auditLogs[0].verificationTag).toBeUndefined();
    // 2026-12-16 RELEASE should appear before 2026-12-15 REVIEW
    expect(profile.auditLogs[1].badge).toBe("RELEASE");
    expect(profile.auditLogs[2].badge).toBe("REVIEW");
  });

  it("balances audit_log across sources and repos when audit_log_strategy is 'balanced'", () => {
    const noisyRaw: RawGitHubData = {
      ...hybridRaw,
      collaboratorLogs: [
        {
          hash: "rev0001",
          badge: "REVIEW",
          title: "Review core auth middleware",
          date: "2026-12",
          repo: "auth-service",
          branchIndex: 0,
          verificationTag: "APPROVED",
          sortKey: "2026-12-10T10:00:00Z",
        },
        {
          hash: "pr00001",
          badge: "FIX",
          title: "Merge retry jitter fix",
          date: "2026-12",
          repo: "queue-worker",
          branchIndex: 1,
          verificationTag: "MERGED",
          sortKey: "2026-12-09T10:00:00Z",
        },
      ],
      soloLogs: [
        {
          hash: "rel0001",
          badge: "RELEASE",
          title: "v2.0.0 — Stable Engine",
          date: "2026-12",
          repo: "signoff",
          branchIndex: 0,
          sortKey: "2026-12-11T08:00:00Z",
        },
        // 5 very recent fix commits in the same repo that would crowd out everything in chronological mode
        ...Array.from({ length: 5 }, (_, i) => ({
          hash: `cm0000${i + 1}`,
          badge: "FIX" as const,
          title: `fix(ui): minor tweak #${i + 1}`,
          date: "2026-12",
          repo: "noisy-repo",
          branchIndex: 2,
          verificationTag: "CI PASSED",
          sortKey: `2026-12-16T1${5 - i}:00:00Z`,
        })),
      ],
    };

    const chrono = analyzeProfile(noisyRaw, {
      ...baseConfig,
      auditLogLimit: 5,
      auditLogStrategy: "chronological",
    });
    expect(chrono.auditLogs.every((l) => l.repo === "noisy-repo")).toBe(true);

    const balanced = analyzeProfile(noisyRaw, {
      ...baseConfig,
      auditLogLimit: 5,
      auditLogStrategy: "balanced",
      adrLogs: [
        {
          hash: "adr0001",
          badge: "ADR",
          title: "ADR-001: Keep manual decisions pinned",
          date: "2026-11",
        },
      ],
    });
    expect(balanced.auditLogs).toHaveLength(5);
    expect(balanced.auditLogs[0].badge).toBe("ADR");
    const autoItems = balanced.auditLogs.slice(1);
    expect(autoItems.some((l) => l.badge === "RELEASE")).toBe(true);
    expect(autoItems.some((l) => l.badge === "REVIEW")).toBe(true);
    expect(autoItems.some((l) => l.repo === "queue-worker")).toBe(true);
    expect(autoItems.some((l) => l.repo === "noisy-repo")).toBe(true);
    // Auto items remain sorted newest-first
    expect(autoItems[0].repo).toBe("noisy-repo");
    expect(autoItems[1].badge).toBe("RELEASE");
  });

  it("pins requested KPIs first in ledger, telemetry, and bento without changing defaults", () => {
    const pinnedProfile = analyzeProfile(hybridRaw, {
      ...baseConfig,
      pinKpis: ["hardening_ratio", "signed_commits"],
    });
    expect(pinnedProfile.kpis.slice(0, 2).map((k) => k.label)).toEqual([
      "HARDENING RATIO",
      "SIGNED COMMITS",
    ]);

    const telemetryPinned = renderAllSvgs(
      analyzeProfile(hybridRaw, {
        ...baseConfig,
        layout: "telemetry",
        pinKpis: ["signed_commits", "hardening_ratio"],
      })
    )["telemetry-dark.svg"];
    expect(telemetryPinned).toContain("Signed Commits");
    expect(telemetryPinned).toContain("Hardening Ratio");

    const bentoPinned = renderAllSvgs(
      analyzeProfile(hybridRaw, {
        ...baseConfig,
        layout: "bento",
        pinKpis: ["signed_commits", "hardening_ratio"],
      })
    )["bento-dark.svg"];
    expect(bentoPinned).toContain("SIGNED COMMITS");
    expect(bentoPinned).toContain("HARDENING RATIO");
  });
});

describe("SVG Rendering & Accessibility Compliance", () => {
  it("renders all 8 dual-theme SVGs in unified hybrid view with two-tone repo/title and reduced-motion", () => {
    const profile = analyzeProfile(hybridRaw, baseConfig);
    const svgs = renderAllSvgs(profile);

    expect(Object.keys(svgs).sort()).toEqual([
      "audit-log-dark.svg",
      "audit-log-light.svg",
      "hero-dark.svg",
      "hero-light.svg",
      "ledger-dark.svg",
      "ledger-light.svg",
      "signoff-dark.svg",
      "signoff-light.svg",
    ]);

    for (const [name, content] of Object.entries(svgs)) {
      expect(content, `${name} should start with <svg`).toMatch(/^<svg /);
      expect(content, `${name} should have width 880`).toContain('width="880"');
      expect(content, `${name} must include prefers-reduced-motion`).toContain(
        "prefers-reduced-motion: reduce"
      );
    }

    expect(svgs["ledger-dark.svg"]).toContain("PR REVIEWS");
    expect(svgs["ledger-dark.svg"]).toContain("MERGED PRs");
    expect(svgs["ledger-dark.svg"]).toContain("SHIPPED RELEASES");
    expect(svgs["ledger-dark.svg"]).toContain("PUBLIC · 2025.12–2026.12 (12M)");
    expect(svgs["ledger-dark.svg"]).toContain(
      "ENGINEERING WORK &amp; VERIFICATION MIX"
    );
    expect(svgs["hero-dark.svg"]).toContain("HUMAN SIGN-OFF");
    expect(svgs["hero-dark.svg"]).toContain("Merged PRs");
    expect(svgs["hero-dark.svg"]).not.toContain("Upstream OSS PRs");
    expect(svgs["audit-log-dark.svg"]).toContain(">core-api<");
    expect(svgs["audit-log-dark.svg"]).toContain(" · ");
    expect(svgs["audit-log-dark.svg"]).toContain(">REVIEW<");
    expect(svgs["audit-log-dark.svg"]).toContain(">APPROVED<");
    expect(svgs["audit-log-dark.svg"]).not.toContain("[REVIEW]");
    expect(svgs["audit-log-dark.svg"]).not.toContain("[RELEASED");
    expect(svgs["signoff-dark.svg"]).toContain(
      "Reviewed · Verified · Owned by @octocat"
    );
    expect(svgs["hero-dark.svg"]).toMatchSnapshot("hybrid-hero-dark");
    expect(svgs["ledger-dark.svg"]).toMatchSnapshot("hybrid-ledger-dark");
  });

  it("renders solo builder KPIs cleanly when collaboration signals are zero", () => {
    const profile = analyzeProfile(soloOnlyRaw, baseConfig);
    const svgs = renderAllSvgs(profile);

    expect(svgs["ledger-light.svg"]).toContain("CI CHECKS PASSED");
    expect(svgs["ledger-light.svg"]).toContain("SHIPPED RELEASES");
    expect(svgs["ledger-light.svg"]).toContain("HARDENING RATIO");
    expect(svgs["ledger-light.svg"]).toContain("GUARDRAILED REPOS");
    expect(svgs["ledger-light.svg"]).toContain("AUDITED SIGNALS");
    expect(svgs["audit-log-dark.svg"]).toContain(">RELEASE<");
    expect(svgs["audit-log-dark.svg"]).toContain(">CI PASSED<");
    expect(svgs["audit-log-dark.svg"]).not.toContain("[CI PASSED");
    expect(svgs["ledger-light.svg"]).toMatchSnapshot("solo-ledger-light");
  });

  it("supports selective module rendering", () => {
    const profile = analyzeProfile(hybridRaw, baseConfig);
    const subset = renderAllSvgs(profile, ["hero", "ledger"]);
    expect(Object.keys(subset).sort()).toEqual([
      "hero-dark.svg",
      "hero-light.svg",
      "ledger-dark.svg",
      "ledger-light.svg",
    ]);
  });

  it("applies custom colors, audit_log_limit, audit_log_sources, and status_labels", () => {
    const customProfile = analyzeProfile(hybridRaw, {
      ...baseConfig,
      auditLogLimit: 2,
      auditLogSources: ["review", "release"],
      showVerificationStatuses: ["APPROVED", "RELEASED"],
      statusLabels: { APPROVED: "LGTM" },
      colors: { emerald: "#10B981" },
      customBadges: [
        { name: "PERF", color: "cyan", keywords: ["perf:", "성능"] },
      ],
    });

    expect(customProfile.auditLogs.length).toBe(2);
    expect(
      customProfile.auditLogs.every(
        (l) => l.badge === "REVIEW" || l.badge === "RELEASE"
      )
    ).toBe(true);
    expect(
      customProfile.auditLogs.find((l) => l.badge === "REVIEW")?.verificationTag
    ).toBe("LGTM");

    const svgs = renderAllSvgs(customProfile, ["hero", "audit-log"]);
    expect(svgs["hero-dark.svg"]).toContain("#10B981");
    expect(svgs["audit-log-dark.svg"]).toContain(">LGTM<");
  });

  it("shows SIGNED on the right only for signed releases while leaving unsigned releases blank by default", () => {
    const releaseMixRaw: RawGitHubData = {
      ...soloOnlyRaw,
      collaboratorLogs: [],
      soloLogs: [
        {
          hash: "aa11bb2",
          badge: "RELEASE",
          title: "v2.0.0 — Signed Tag Release",
          date: "2026-12",
          repo: "signoff",
          branchIndex: 0,
          source: "release",
          verificationStatus: "SIGNED",
          verificationTag: "SIGNED",
          sortKey: "2026-12-16T08:00:00Z",
        },
        {
          hash: "cc33dd4",
          badge: "RELEASE",
          title: "v1.9.0 — Unsigned Tag Release",
          date: "2026-11",
          repo: "signoff",
          branchIndex: 1,
          source: "release",
          verificationStatus: "RELEASED",
          verificationTag: "RELEASED",
          sortKey: "2026-11-16T08:00:00Z",
        },
      ],
    };

    const profile = analyzeProfile(releaseMixRaw, baseConfig);
    expect(profile.auditLogs[0].verificationTag).toBe("SIGNED");
    expect(profile.auditLogs[1].verificationTag).toBeUndefined();

    const svgs = renderAllSvgs(profile, ["audit-log"]);
    expect(svgs["audit-log-dark.svg"]).toContain(">SIGNED<");
    expect(svgs["audit-log-dark.svg"]).not.toContain(">RELEASED<");
  });
});

describe("README Marker Updater & Preserve-on-Error Guard", () => {
  it("replaces content strictly between SIGNOFF-PROFILE markers, respects selective modules, and appends period caption", () => {
    const existing = `# My Profile\n\nIntro paragraph.\n\n${START_MARKER}\nold content\n${END_MARKER}\n\nFooter notes.\n`;
    const updated = injectProfileIntoReadmeContent(
      existing,
      "./assets/signoff",
      ["hero", "ledger"],
      {
        periodStart: "2025-12-17",
        periodEnd: "2026-12-17",
        lookbackMonths: 12,
        includePrivateStats: false,
      }
    );

    expect(updated).toContain("# My Profile\n\nIntro paragraph.");
    expect(updated).toContain("Footer notes.");
    expect(updated).toContain('srcset="./assets/signoff/hero-dark.svg"');
    expect(updated).toContain('srcset="./assets/signoff/ledger-light.svg"');
    expect(updated).toContain(
      "Audited period: 2025-12-17 – 2026-12-17 (12 months) · Scope: Public"
    );
    expect(updated).not.toContain("audit-log-dark.svg");
    expect(updated).not.toContain("old content");
  });

  it("preserves existing SVGs when fallback occurs and preserve_on_error is true", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "signoff-preserve-"));
    const outDir = path.join(tmpDir, "assets/signoff");
    fs.mkdirSync(outDir, { recursive: true });
    const sentinel = "<svg><!-- existing live svg --></svg>";
    fs.writeFileSync(path.join(outDir, "telemetry-dark.svg"), sentinel, "utf8");

    const res = await run({
      cwd: tmpDir,
      env: {
        SIGNOFF_USERNAME: "testuser",
        SIGNOFF_PRESERVE_ON_ERROR: "true",
        SIGNOFF_DRY_RUN: "true",
      },
    });

    expect(res.preservedExisting).toBe(true);
    expect(
      fs.readFileSync(path.join(outDir, "telemetry-dark.svg"), "utf8")
    ).toBe(sentinel);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });
});

describe("5-Layout System (telemetry, bento, passport, terminal, full)", () => {
  const richHybridRaw: RawGitHubData = {
    ...hybridRaw,
    solo: {
      ...hybridRaw.solo,
      detectedGuardrailRules: [
        "CI Workflows",
        "Tests",
        "CLAUDE.md",
        "AGENTS.md",
        "GEMINI.md",
        ".cursorrules",
        ".windsurfrules",
        "copilot-instructions.md",
      ],
      latestPublicReleaseTag: "v1.2.0",
      latestPublicReleaseRepo: "signoff",
    },
  };

  it("renders all 4 compact layouts in Dark & Light modes with accessibility and reduced-motion", () => {
    for (const layout of COMPACT_LAYOUTS) {
      const profile = analyzeProfile(richHybridRaw, {
        ...baseConfig,
        layout,
        periodDisplay: [...DEFAULT_PERIOD_DISPLAY_COMPACT],
      });
      const svgs = renderAllSvgs(profile);
      expect(Object.keys(svgs).sort()).toEqual([
        `${layout}-dark.svg`,
        `${layout}-light.svg`,
      ]);

      const expectedW = LAYOUT_WIDTHS[layout];
      for (const [name, svg] of Object.entries(svgs)) {
        expect(svg, `${name} root`).toMatch(/^<svg /);
        expect(svg, `${name} width`).toContain(`width="${expectedW}"`);
        expect(svg, `${name} role`).toContain('role="img"');
        expect(svg, `${name} title`).toContain("<title>");
        expect(svg, `${name} desc`).toContain("<desc>");
        expect(svg, `${name} reduced-motion`).toContain(
          "prefers-reduced-motion: reduce"
        );
        expect(svg, `${name} GPG/SSH stamp`).toContain("✓ GPG/SSH");
      }
    }
  });

  it("renders telemetry with rule chips + overflow (+N), dynamic verification rows, and code hygiene bar", () => {
    const profile = analyzeProfile(richHybridRaw, {
      ...baseConfig,
      layout: "telemetry",
      periodDisplay: [...DEFAULT_PERIOD_DISPLAY_COMPACT],
      colors: { emerald: "#10B981" },
    });
    const svgs = renderAllSvgs(profile);
    const dark = svgs["telemetry-dark.svg"];
    expect(dark).toContain("GUARDRAIL COVERAGE");
    expect(dark).toContain("VERIFICATION &amp; SHIPPING");
    expect(dark).toContain("CODE HYGIENE");
    expect(dark).toContain("CLAUDE.md");
    expect(dark).not.toContain("CI Workflows");
    expect(dark).toContain("+3");
    expect(dark).toContain("#10B981");
    expect(dark).toContain("✓ GPG/SSH");
    expect(dark).toMatchSnapshot("hybrid-telemetry-dark");
  });

  it("renders bento with donut chart, dynamic solo promotion, and blocks private release tag leaks", () => {
    const privateOnlyReleaseRaw: RawGitHubData = {
      ...soloOnlyRaw,
      includePrivateStats: true,
      solo: {
        ...soloOnlyRaw.solo,
        shippedReleases: 5,
        releaseReposCount: 2,
        latestPublicReleaseTag: undefined,
      },
      soloLogs: [
        {
          hash: "11c2d3e",
          badge: "HARDEN",
          title: "test(svg): verify prefers-reduced-motion rules",
          date: "2026-12",
          repo: "signoff",
          branchIndex: 2,
          verificationTag: "CI PASSED",
          sortKey: "2026-12-10T08:00:00Z",
        },
      ],
    };

    const profile = analyzeProfile(privateOnlyReleaseRaw, {
      ...baseConfig,
      layout: "bento",
      includePrivateStats: true,
      periodDisplay: [...DEFAULT_PERIOD_DISPLAY_COMPACT],
    });
    const svgs = renderAllSvgs(profile);
    const dark = svgs["bento-dark.svg"];

    expect(dark).toContain("GUARDRAILS");
    expect(dark).toContain("SHIPPED RELEASES");
    expect(dark).toContain("CI CHECKS PASSED");
    expect(dark).not.toContain("PR REVIEWS");
    expect(dark).toContain("across 2 repos");
    expect(dark).not.toContain("latest ");
    expect(dark).toMatchSnapshot("solo-bento-dark");
  });

  it("formats release repo + version conditionally across compact and full layouts", () => {
    const singleRepoRaw: RawGitHubData = {
      ...soloOnlyRaw,
      solo: {
        ...soloOnlyRaw.solo,
        shippedReleases: 4,
        releaseReposCount: 1,
        latestPublicReleaseTag: "v1.2.0",
        latestPublicReleaseRepo: "signoff",
      },
    };

    const telemetrySingle = renderAllSvgs(
      analyzeProfile(singleRepoRaw, { ...baseConfig, layout: "telemetry" })
    )["telemetry-dark.svg"];
    expect(telemetrySingle).toContain("Shipped Releases");
    expect(telemetrySingle).toContain("signoff v1.2.0");

    const bentoSingle = renderAllSvgs(
      analyzeProfile(singleRepoRaw, { ...baseConfig, layout: "bento" })
    )["bento-dark.svg"];
    expect(bentoSingle).toContain("SHIPPED RELEASES");
    expect(bentoSingle).toContain("signoff v1.2.0");

    const ledgerSingle = renderAllSvgs(
      analyzeProfile(singleRepoRaw, { ...baseConfig, layout: "full" }),
      ["ledger"]
    )["ledger-dark.svg"];
    expect(ledgerSingle).toContain("signoff v1.2.0");

    const passportSingle = renderAllSvgs(
      analyzeProfile(singleRepoRaw, { ...baseConfig, layout: "passport" })
    )["passport-dark.svg"];
    expect(passportSingle).toContain("4 releases · signoff v1.2.0");

    const terminalSingle = renderAllSvgs(
      analyzeProfile(singleRepoRaw, { ...baseConfig, layout: "terminal" })
    )["terminal-dark.svg"];
    expect(terminalSingle).toContain("4 shipped · signoff@v1.2.0");

    // Multi-repo: tight cards show repo count only; passport/terminal include latest repo+tag
    const multiRepoTelemetry = renderAllSvgs(
      analyzeProfile(richHybridRaw, { ...baseConfig, layout: "telemetry" })
    )["telemetry-dark.svg"];
    expect(multiRepoTelemetry).toContain("across 2 repos");
    expect(multiRepoTelemetry).not.toContain("v1.2.0");

    const multiRepoPassport = renderAllSvgs(
      analyzeProfile(richHybridRaw, { ...baseConfig, layout: "passport" })
    )["passport-dark.svg"];
    expect(multiRepoPassport).toContain(
      "4 releases · 2 repos · signoff v1.2.0"
    );

    const multiRepoTerminal = renderAllSvgs(
      analyzeProfile(richHybridRaw, { ...baseConfig, layout: "terminal" })
    )["terminal-dark.svg"];
    expect(multiRepoTerminal).toContain(
      "4 shipped across 2 repos · latest signoff@v1.2.0"
    );

    // Long repo name preserves the version tag when truncated
    const longRepoRaw: RawGitHubData = {
      ...singleRepoRaw,
      solo: {
        ...singleRepoRaw.solo,
        latestPublicReleaseRepo: "very-long-organization-service-name",
        latestPublicReleaseTag: "v2.14.0",
      },
    };
    const telemetryLong = renderAllSvgs(
      analyzeProfile(longRepoRaw, { ...baseConfig, layout: "telemetry" })
    )["telemetry-dark.svg"];
    expect(telemetryLong).toContain("… v2.14.0");
  });

  it("renders passport with factual VERIFIED · 12M seal and never arbitrary TIER A+ grades", () => {
    const profile = analyzeProfile(richHybridRaw, {
      ...baseConfig,
      layout: "passport",
      periodDisplay: [...DEFAULT_PERIOD_DISPLAY_COMPACT],
    });
    const svgs = renderAllSvgs(profile);
    const dark = svgs["passport-dark.svg"];
    expect(dark).toContain("ENGINEERING AUDIT PASSPORT");
    expect(dark).toContain("GUARDRAILS");
    expect(dark).toContain("GOVERNANCE");
    expect(dark).toContain("DELIVERY");
    expect(dark).toContain("HYGIENE");
    expect(dark).toContain("IDENTITY");
    expect(dark).toContain(">VERIFIED<");
    expect(dark).toContain("ENGINEERING · 12M");
    expect(dark).toContain("rotate(-13");
    expect(dark).not.toContain("TIER");
    expect(dark).not.toContain("PUBL...");
    expect(dark).toMatchSnapshot("hybrid-passport-dark");
  });

  it("renders terminal hiding 0-count items and dynamically adjusting height", () => {
    const fullActivity = analyzeProfile(richHybridRaw, {
      ...baseConfig,
      layout: "terminal",
      periodDisplay: [...DEFAULT_PERIOD_DISPLAY_COMPACT],
    });
    const minimalRaw: RawGitHubData = {
      ...soloOnlyRaw,
      collaborator: {
        prReviews: 0,
        mergedPrs: 0,
        externalMergedPrs: 0,
        totalCommits: 20,
        ciPassRate: null,
      },
      solo: {
        ...soloOnlyRaw.solo,
        ciChecksPassed: 0,
        ciChecksTotal: 0,
        shippedReleases: 0,
        releaseReposCount: 0,
        signedCommits: 0,
        signedCommitsRatio: 0,
        hardeningCommits: 0,
        hardeningRatio: 0,
      },
    };
    const minimalActivity = analyzeProfile(minimalRaw, {
      ...baseConfig,
      layout: "terminal",
      periodDisplay: [...DEFAULT_PERIOD_DISPLAY_COMPACT],
    });

    const fullSvg = renderAllSvgs(fullActivity)["terminal-dark.svg"];
    const minSvg = renderAllSvgs(minimalActivity)["terminal-dark.svg"];

    const fullH = Number(fullSvg.match(/height="(\d+)"/)?.[1] ?? 0);
    const minH = Number(minSvg.match(/height="(\d+)"/)?.[1] ?? 0);

    expect(fullH).toBeGreaterThan(minH);
    expect(minSvg).not.toContain("reviews");
    expect(minSvg).not.toContain("releases");
    expect(minSvg).not.toContain("✓ GPG/SSH");
    expect(fullSvg).toMatchSnapshot("hybrid-terminal-dark");
  });

  it("omits GPG/SSH stamp in compact layouts when local signedCommits is 0", () => {
    const unsignedRaw: RawGitHubData = {
      ...richHybridRaw,
      solo: { ...richHybridRaw.solo, signedCommits: 0, signedCommitsRatio: 0 },
    };
    for (const layout of COMPACT_LAYOUTS) {
      const profile = analyzeProfile(unsignedRaw, {
        ...baseConfig,
        layout,
        periodDisplay: [...DEFAULT_PERIOD_DISPLAY_COMPACT],
      });
      const svg = renderAllSvgs(profile)[`${layout}-dark.svg`];
      expect(svg, `${layout} must omit GPG/SSH stamp`).not.toContain(
        "✓ GPG/SSH"
      );
    }
  });

  it("supports include_audit_log on compact layouts with width-matched layout-specific variants", () => {
    const expectedMarkers: Record<string, string> = {
      telemetry: "AUDIT &amp; RELEASE STREAM",
      bento: "PUBLIC AUDIT TIMELINE",
      passport: "AUDIT LOG APPENDIX",
      terminal: "$ signoff log @octocat",
    };

    for (const layout of COMPACT_LAYOUTS) {
      const profile = analyzeProfile(richHybridRaw, {
        ...baseConfig,
        layout,
        includeAuditLog: true,
        periodDisplay: [...DEFAULT_PERIOD_DISPLAY_COMPACT],
      });
      const svgs = renderAllSvgs(profile);
      expect(Object.keys(svgs).sort()).toEqual([
        "audit-log-dark.svg",
        "audit-log-light.svg",
        `${layout}-dark.svg`,
        `${layout}-light.svg`,
      ]);
      const auditSvg = svgs["audit-log-dark.svg"];
      expect(auditSvg).toContain(`width="${LAYOUT_WIDTHS[layout]}"`);
      expect(auditSvg).toContain(expectedMarkers[layout]);
      expect(auditSvg).toContain('role="img"');
    }
  });

  it("respects period_display across card, hero, ledger, signoff, and empty []", () => {
    const hiddenCompact = analyzeProfile(richHybridRaw, {
      ...baseConfig,
      layout: "telemetry",
      periodDisplay: [],
    });
    expect(renderAllSvgs(hiddenCompact)["telemetry-dark.svg"]).not.toContain(
      "2025.12–2026.12"
    );

    const hiddenFull = analyzeProfile(richHybridRaw, {
      ...baseConfig,
      layout: "full",
      periodDisplay: [],
    });
    const hiddenFullSvgs = renderAllSvgs(hiddenFull);
    expect(hiddenFullSvgs["hero-dark.svg"]).not.toContain("2025.12–2026.12");
    expect(hiddenFullSvgs["ledger-dark.svg"]).not.toContain("2025.12–2026.12");
    expect(hiddenFullSvgs["signoff-dark.svg"]).not.toContain("2025.12–2026.12");

    const allShownFull = analyzeProfile(richHybridRaw, {
      ...baseConfig,
      layout: "full",
      periodDisplay: ["hero", "ledger", "signoff", "readme"],
    });
    const allShownSvgs = renderAllSvgs(allShownFull);
    expect(allShownSvgs["hero-dark.svg"]).toContain("2025.12–2026.12");
    expect(allShownSvgs["ledger-dark.svg"]).toContain("2025.12–2026.12");
    expect(allShownSvgs["signoff-dark.svg"]).toContain("2025.12–2026.12");
  });

  it("renders PENDING and OFFLINE circular stamps on hero and passport when not verified", () => {
    const offlineProfile = analyzeProfile(
      { ...richHybridRaw, isFallbackData: true },
      { ...baseConfig, layout: "passport" }
    );
    const offlinePassport = renderAllSvgs(offlineProfile)["passport-dark.svg"];
    expect(offlinePassport).toContain(">OFFLINE<");
    expect(offlinePassport).not.toContain(">VERIFIED<");

    const pendingRaw: RawGitHubData = {
      ...soloOnlyRaw,
      collaborator: {
        prReviews: 0,
        mergedPrs: 0,
        externalMergedPrs: 0,
        totalCommits: 0,
        ciPassRate: null,
      },
      solo: {
        ...soloOnlyRaw.solo,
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
      },
    };
    const pendingHero = renderAllSvgs(
      analyzeProfile(pendingRaw, { ...baseConfig, layout: "full" }),
      ["hero"]
    )["hero-dark.svg"];
    expect(pendingHero).toContain(">PENDING<");
  });

  it("preserves external owner/repo labels and renders clickable split audit-log slices with README links", () => {
    const prLink = [
      "https:",
      "",
      "example.invalid",
      "acme-org",
      "core-api",
      "pull",
      "42",
    ].join("/");
    const relLink = [
      "https:",
      "",
      "example.invalid",
      "octocat",
      "signoff",
      "releases",
      "tag",
      "v1.2.0",
    ].join("/");
    const linkedRaw: RawGitHubData = {
      ...richHybridRaw,
      collaboratorLogs: [
        {
          hash: "a1b2c3d",
          badge: "REVIEW",
          title: "Enforce strict schema validation",
          date: "2026-12",
          repo: "acme-org/core-api",
          url: prLink,
          branchIndex: 0,
          verificationTag: "APPROVED",
          sortKey: "2026-12-15T10:00:00Z",
        },
      ],
      soloLogs: [
        {
          hash: "99a8b7c",
          badge: "RELEASE",
          title: "v1.2.0",
          date: "2026-12",
          repo: "signoff",
          url: relLink,
          branchIndex: 0,
          sortKey: "2026-12-16T08:00:00Z",
        },
      ],
    };

    for (const layout of [
      "telemetry",
      "bento",
      "passport",
      "terminal",
      "full",
    ] as const) {
      const profile = analyzeProfile(linkedRaw, {
        ...baseConfig,
        layout,
        includeAuditLog: true,
        clickableAuditLog: true,
      });
      const svgs = renderAllSvgs(profile);
      expect(svgs["audit-log-header-dark.svg"]).toMatch(/^<svg /);
      expect(svgs["audit-log-row-1-dark.svg"]).toContain("signoff");
      if (layout === "terminal") {
        expect(svgs["audit-log-row-2-dark.svg"]).toContain("acme-org/");
        expect(svgs["audit-log-row-2-dark.svg"]).toContain(">core-api<");
        expect(svgs["audit-log-row-2-dark.svg"]).toContain('dx="10"');
        expect(svgs["audit-log-row-2-dark.svg"]).not.toContain(" · ");
      } else {
        expect(svgs["audit-log-row-2-dark.svg"]).toContain("acme-org / ");
        expect(svgs["audit-log-row-2-dark.svg"]).toContain(">core-api<");
        expect(svgs["audit-log-row-2-dark.svg"]).toContain(" · ");
      }
      if (layout === "terminal") {
        expect(svgs["audit-log-footer-dark.svg"]).toMatch(/^<svg /);
      } else {
        expect(svgs["audit-log-footer-dark.svg"]).toBeUndefined();
      }
      expect(svgs["audit-log-dark.svg"]).toBeUndefined();
    }

    const readme = injectProfileIntoReadmeContent(
      `${START_MARKER}\nold\n${END_MARKER}`,
      "./assets/signoff",
      ["telemetry", "audit-log"],
      undefined,
      800,
      [
        { key: "audit-log-header", alt: "Header" },
        {
          key: "audit-log-row-1",
          alt: "Row 1",
          url: relLink,
        },
        { key: "audit-log-footer", alt: "Footer" },
      ]
    );
    expect(readme).toContain(`<a href="${relLink}"><picture>`);
    expect(readme).toContain("audit-log-header-dark.svg");
    expect(readme).toContain("audit-log-footer-dark.svg");
  });

  it("derives extended KPI accents (indigo, teal, violet, orange) when color presets override the primary palette", () => {
    const mono = {
      emerald: "#D0D7DE",
      cyan: "#8B949E",
      amber: "#A8B1BC",
      crimson: "#6E7681",
    };
    const defaultExtendedHexes = [
      "#818CF8",
      "#2DD4BF",
      "#A78BFA",
      "#FB923C",
      "#4F46E5",
      "#0D9488",
      "#7C3AED",
      "#EA580C",
    ];

    for (const mode of ["dark", "light"] as const) {
      const theme = getTheme(mode, mono);
      for (const hex of defaultExtendedHexes) {
        expect(theme.indigo).not.toBe(hex);
        expect(theme.teal).not.toBe(hex);
        expect(theme.violet).not.toBe(hex);
        expect(theme.orange).not.toBe(hex);
      }
    }

    for (const layout of [
      "telemetry",
      "bento",
      "passport",
      "terminal",
      "full",
    ] as const) {
      const profile = analyzeProfile(richHybridRaw, {
        ...baseConfig,
        layout,
        colors: mono,
      });
      const svgs = renderAllSvgs(profile);
      for (const [name, svg] of Object.entries(svgs)) {
        for (const hex of defaultExtendedHexes) {
          expect(
            svg.toUpperCase(),
            `${name} should not contain un-overridden ${hex}`
          ).not.toContain(hex);
        }
      }
    }
  });
});
