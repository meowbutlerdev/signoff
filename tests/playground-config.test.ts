import { describe, expect, it } from "vitest";
import {
  AI_PROVIDER_PRESETS,
  buildProfileConfigYaml,
  buildWorkflowYaml,
  DEFAULT_COLORS,
  deserializeQueryToPatch,
  getDownloadFilename,
  needsProfileConfigFile,
  type PlaygroundShareState,
  serializeStateToQuery,
} from "../playground/src/config-share.js";
import { ALL_AUDIT_SOURCES, ALL_MODULES } from "../src/types.js";

function createDefaultState(
  overrides: Partial<PlaygroundShareState> = {}
): PlaygroundShareState {
  return {
    scenario: "collaborator",
    layout: "telemetry",
    includeAuditLog: false,
    clickableAuditLog: true,
    modules: [...ALL_MODULES],
    auditLogSources: [...ALL_AUDIT_SOURCES],
    auditLogStrategy: "chronological",
    pinKpis: [],
    lookbackMonths: 12,
    periodChoice: "default",
    auditLogLimit: 5,
    includePrivateStats: false,
    title: "",
    bio: "",
    statusText: "AUDITING PRODUCTION",
    colors: { ...DEFAULT_COLORS },
    statusLabels: {},
    customBadges: [],
    aiClassifier: false,
    aiBaseUrl: AI_PROVIDER_PRESETS.gemini.baseUrl,
    aiModel: AI_PROVIDER_PRESETS.gemini.model,
    themeView: "split",
    ...overrides,
  };
}

describe("Playground config-share — URL serialization & advanced YAML", () => {
  it("produces an empty query string for default state", () => {
    const query = serializeStateToQuery(createDefaultState());
    expect(query).toBe("");
  });

  it("round-trips advanced playground options through URL query params", () => {
    const original = createDefaultState({
      scenario: "solo",
      layout: "bento",
      includeAuditLog: true,
      clickableAuditLog: false,
      auditLogStrategy: "balanced",
      auditLogLimit: 8,
      pinKpis: ["hardening_ratio", "signed_commits"],
      lookbackMonths: 24,
      periodChoice: "card,readme",
      includePrivateStats: true,
      title: "Jane Doe",
      statusText: "SHIPPING DAILY",
      colors: {
        ...DEFAULT_COLORS,
        emerald: "#A3BE8C",
        cyan: "#88C0D0",
      },
      statusLabels: {
        "CI PASSED": "CI OK",
        SIGNED: "GPG SIGNED",
      },
      customBadges: [
        {
          name: "PERF",
          color: "cyan",
          keywords: ["perf:", "latency"],
        },
      ],
      aiClassifier: true,
      aiBaseUrl: AI_PROVIDER_PRESETS.groq.baseUrl,
      aiModel: AI_PROVIDER_PRESETS.groq.model,
      themeView: "dark",
    });

    const query = serializeStateToQuery(original);
    const restored = {
      ...createDefaultState(),
      ...deserializeQueryToPatch(`?${query}`),
    };

    expect(restored).toEqual(original);
  });

  it("sanitizes invalid query parameters safely", () => {
    const patch = deserializeQueryToPatch(
      '?layout=invalid&limit=99&c_emerald=nothex&kpis=pr_reviews,merged_prs,ci_checks,signed_commits,hardening_ratio&badges=[{"name":"bad!","color":"purple","keywords":[]}]&labels=not-json'
    );

    expect(patch.layout).toBeUndefined();
    expect(patch.auditLogLimit).toBeUndefined();
    expect(patch.colors).toBeUndefined();
    expect(patch.pinKpis).toEqual([
      "pr_reviews",
      "merged_prs",
      "ci_checks",
      "signed_commits",
    ]);
    expect(patch.customBadges).toBeUndefined();
    expect(patch.statusLabels).toBeUndefined();
  });

  it("emits status_labels, custom_badges, and ai_classifier in profile.config.yml without exposing api keys", () => {
    const state = createDefaultState({
      includeAuditLog: true,
      statusLabels: {
        "CI PASSED": "CI OK",
        SIGNED: "GPG",
      },
      customBadges: [
        {
          name: "PERF",
          color: "cyan",
          keywords: ["perf:", "benchmark"],
        },
      ],
      aiClassifier: true,
      aiBaseUrl: AI_PROVIDER_PRESETS.openrouter.baseUrl,
      aiModel: AI_PROVIDER_PRESETS.openrouter.model,
    });

    expect(needsProfileConfigFile(state)).toBe(true);

    const yaml = buildProfileConfigYaml(state);
    expect(yaml).toContain("status_labels:");
    expect(yaml).toContain('  "CI PASSED": "CI OK"');
    expect(yaml).toContain('  SIGNED: "GPG"');
    expect(yaml).toContain("custom_badges:");
    expect(yaml).toContain('  - name: "PERF"');
    expect(yaml).toContain("    color: cyan");
    expect(yaml).toContain('    keywords: ["perf:", "benchmark"]');
    expect(yaml).toContain("ai_classifier: true");
    expect(yaml).toContain(
      `ai_base_url: "${AI_PROVIDER_PRESETS.openrouter.baseUrl}"`
    );
    expect(yaml).toContain(
      `ai_model: "${AI_PROVIDER_PRESETS.openrouter.model}"`
    );
    expect(yaml).not.toContain("ai_api_key:");
  });

  it("emits ai_classifier inputs and secret reference in workflow YAML", () => {
    const state = createDefaultState({
      aiClassifier: true,
      aiBaseUrl: AI_PROVIDER_PRESETS.gemini.baseUrl,
      aiModel: AI_PROVIDER_PRESETS.gemini.model,
    });

    const workflow = buildWorkflowYaml(state, "17 4 * * *");
    expect(workflow).toContain('ai_classifier: "true"');
    expect(workflow).toContain(
      `ai_base_url: "${AI_PROVIDER_PRESETS.gemini.baseUrl}"`
    );
    expect(workflow).toContain(
      `ai_model: "${AI_PROVIDER_PRESETS.gemini.model}"`
    );
    expect(workflow).toContain("ai_api_key: ${{ secrets.AI_API_KEY }}");
  });

  it("returns appropriate download filenames per code tab", () => {
    expect(getDownloadFilename("workflow")).toBe("signoff.yml");
    expect(getDownloadFilename("config")).toBe("profile.config.yml");
    expect(getDownloadFilename("readme")).toBe("README-snippet.md");
  });
});
