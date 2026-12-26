import { describe, expect, it } from "vitest";
import { classifyEngineeringWork } from "../src/classifier/index.js";

describe("3-Stage Multilingual Commit & PR Classifier", () => {
  it("classifies English conventional commits and natural language verbs", () => {
    expect(
      classifyEngineeringWork({ title: "fix(auth): prevent token replay" })
    ).toMatchObject({ isHardening: true, badge: "FIX" });

    expect(
      classifyEngineeringWork({ title: "Resolved deadlock during queue flush" })
    ).toMatchObject({ isHardening: true, badge: "FIX" });

    expect(
      classifyEngineeringWork({ title: "Add unit test coverage for parser" })
    ).toMatchObject({ isHardening: true, badge: "HARDEN" });
  });

  it("classifies Korean, Japanese, and Chinese engineering hardening commits", () => {
    expect(
      classifyEngineeringWork({ title: "결제 웹훅 중복 처리 버그 수정" })
    ).toMatchObject({ isHardening: true, badge: "FIX", matchedBy: "lexicon" });

    expect(
      classifyEngineeringWork({ title: "인증 미들웨어 보안 취약점 패치" })
    ).toMatchObject({
      isHardening: true,
      badge: "SECURITY",
      matchedBy: "lexicon",
    });

    expect(
      classifyEngineeringWork({ title: "주문 상태 머신 구조 개선 및 리팩토링" })
    ).toMatchObject({
      isHardening: true,
      badge: "REFACTOR",
      matchedBy: "lexicon",
    });

    expect(
      classifyEngineeringWork({
        title: "キャッシュのレースコンディション不具合を修正",
      })
    ).toMatchObject({ isHardening: true, badge: "FIX", matchedBy: "lexicon" });

    expect(
      classifyEngineeringWork({ title: "重构数据库连接池并优化性能" })
    ).toMatchObject({
      isHardening: true,
      badge: "REFACTOR",
      matchedBy: "lexicon",
    });
  });

  it("excludes trivial typo, docs, and README edits across languages", () => {
    expect(
      classifyEngineeringWork({ title: "README 오타 수정" })
    ).toMatchObject({ isHardening: false, matchedBy: "excluded" });

    expect(
      classifyEngineeringWork({ title: "API 문서 수정 및 주석 정리" })
    ).toMatchObject({ isHardening: false, matchedBy: "excluded" });

    expect(
      classifyEngineeringWork({ title: "fix typo in changelog" })
    ).toMatchObject({ isHardening: false, matchedBy: "excluded" });

    // Non-code CJK edits containing generic "수정"/"修正"/"修改" must not inflate hardening ratio
    expect(
      classifyEngineeringWork({ title: "버튼 문구 수정 및 색상 변경" })
    ).toMatchObject({ isHardening: false, matchedBy: "excluded" });

    expect(
      classifyEngineeringWork({ title: "ヘッダーの文言修正とレイアウト修正" })
    ).toMatchObject({ isHardening: false, matchedBy: "excluded" });

    expect(
      classifyEngineeringWork({ title: "首页文案修改与样式调整" })
    ).toMatchObject({ isHardening: false, matchedBy: "excluded" });
  });

  it("recognizes language-agnostic Gitmoji, PR labels, and issue links", () => {
    expect(
      classifyEngineeringWork({ title: "🐛 로그인 실패 케이스 대응" })
    ).toMatchObject({ isHardening: true, badge: "FIX", matchedBy: "gitmoji" });

    expect(
      classifyEngineeringWork({ title: "🔒 enforce CSP headers" })
    ).toMatchObject({
      isHardening: true,
      badge: "SECURITY",
      matchedBy: "gitmoji",
    });

    expect(
      classifyEngineeringWork({
        title: "Update checkout pipeline",
        labels: ["security"],
      })
    ).toMatchObject({
      isHardening: true,
      badge: "SECURITY",
      matchedBy: "label",
    });

    expect(
      classifyEngineeringWork({ title: "Adjust retry backoff (Closes #128)" })
    ).toMatchObject({
      isHardening: true,
      badge: "FIX",
      matchedBy: "issue-link",
    });
  });

  it("honors custom hardening_keywords and exclude_keywords from profile.config.yml", () => {
    expect(
      classifyEngineeringWork({
        title: "[장애대응] 결제 타임아웃 임계치 조정",
        customHardeningKeywords: ["[장애대응]"],
      })
    ).toMatchObject({
      isHardening: true,
      badge: "HARDEN",
      matchedBy: "custom-keyword",
    });

    expect(
      classifyEngineeringWork({
        title: "[WIP] 임시 수정",
        customExcludeKeywords: ["[WIP]"],
      })
    ).toMatchObject({
      isHardening: false,
      matchedBy: "excluded",
    });

    // Explicit user exclude_keywords must override custom_badges and hardening_keywords
    expect(
      classifyEngineeringWork({
        title: "[WIP] perf: experiment with batch size",
        customBadges: [{ name: "PERF", color: "cyan", keywords: ["perf:"] }],
        customHardeningKeywords: ["experiment"],
        customExcludeKeywords: ["[WIP]"],
      })
    ).toMatchObject({
      isHardening: false,
      matchedBy: "excluded",
    });
  });

  it("classifies custom_badges rules by title keyword or PR label", () => {
    const customBadges = [
      { name: "PERF", color: "cyan" as const, keywords: ["perf:", "성능"] },
      {
        name: "INFRA",
        color: "amber" as const,
        keywords: ["terraform", "k8s"],
      },
    ];

    expect(
      classifyEngineeringWork({
        title: "perf(db): reduce query p99 latency by 40%",
        customBadges,
      })
    ).toMatchObject({
      isHardening: true,
      badge: "PERF",
      matchedBy: "custom-badge",
    });

    expect(
      classifyEngineeringWork({
        title: "Update cluster autoscaler",
        labels: ["k8s"],
        customBadges,
      })
    ).toMatchObject({
      isHardening: true,
      badge: "INFRA",
      matchedBy: "custom-badge",
    });
  });
});
