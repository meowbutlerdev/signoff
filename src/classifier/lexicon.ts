import type { AuditBadgeType } from "../types.js";

/**
 * Community-extensible multilingual lexicon & language-agnostic signal tables.
 * Contributors can add new language roots here without changing classifier logic.
 */

export const GITMOJI_TO_BADGE: ReadonlyArray<{
  emojis: readonly string[];
  badge: AuditBadgeType;
}> = [
  { emojis: ["🔒", "🔐", "🛡️"], badge: "SECURITY" },
  { emojis: ["🐛", "🩹", "🚑", "🥅"], badge: "FIX" },
  { emojis: ["♻️", "🔨"], badge: "REFACTOR" },
  { emojis: ["✅", "🧪", "⚡", "🤡", "🔍"], badge: "HARDEN" },
];

export const LABEL_TO_BADGE: Readonly<Record<string, AuditBadgeType>> = {
  security: "SECURITY",
  vulnerability: "SECURITY",
  cve: "SECURITY",
  bug: "FIX",
  bugfix: "FIX",
  hotfix: "FIX",
  fix: "FIX",
  defect: "FIX",
  refactor: "REFACTOR",
  refactoring: "REFACTOR",
  "tech-debt": "REFACTOR",
  cleanup: "REFACTOR",
  test: "HARDEN",
  tests: "HARDEN",
  testing: "HARDEN",
  performance: "HARDEN",
  perf: "HARDEN",
  reliability: "HARDEN",
  stability: "HARDEN",
  ci: "HARDEN",
};

/**
 * Exclude patterns prevent trivial documentation, typo, or formatting commits
 * from inflating the engineering hardening ratio.
 */
export const DEFAULT_EXCLUDE_PATTERNS: readonly RegExp[] = [
  // English
  /\b(typo|typos|readme|changelog|comment|comments|whitespace|formatting|prettier|eslint\s+format)\b/i,
  /^(docs|style|chore\(deps-dev\))(\([^)]+\))?!?:/i,
  /\bbump\s+version\b/i,
  // Korean
  /(오타|(문서|문구|텍스트|표기|색상|스타일|레이아웃|아이콘|이미지|배지|링크|번역|리드미|readme)\s*(수정|변경|정리|업데이트)|리드미|주석\s*(추가|수정|정리)|띄어쓰기|포맷팅)/i,
  // Japanese
  /(誤字|タイポ|(ドキュメント|コメント|文言|テキスト|表記|スタイル|色|レイアウト|アイコン|リンク|翻訳)修正)/i,
  // Chinese
  /(错别字|(文档|注释|文案|文本|样式|颜色|布局|图标|链接|翻译)(修改|调整|更新)|格式调整)/i,
];

export interface LexiconBucket {
  badge: AuditBadgeType;
  /** English word-boundary / conventional commit patterns */
  en: readonly RegExp[];
  /** Korean / Japanese / Chinese substring roots */
  cjk: readonly string[];
}

export const MULTILINGUAL_LEXICON: readonly LexiconBucket[] = [
  {
    badge: "SECURITY",
    en: [
      /^security(\([^)]+\))?!?:/i,
      /\b(security|vuln|vulnerability|cve-\d+|xss|csrf|sqli|sanitize|hmac|auth\s+bypass|hardening)\b/i,
    ],
    cjk: [
      // Korean
      "보안",
      "취약점",
      "인증 강화",
      "권한 검증",
      "암호화",
      // Japanese
      "セキュリティ",
      "脆弱性",
      // Chinese
      "安全",
      "漏洞",
      "鉴权",
    ],
  },
  {
    badge: "FIX",
    en: [
      /^(fix|hotfix|bugfix)(\([^)]+\))?!?:/i,
      /^(fix|fixed|fixes|patch|patched|resolve|resolved|resolves|repair|repaired|prevent|prevented)\b/i,
      /\b(bugfix|hotfix|crash|deadlock|race\s+condition|memory\s+leak|null\s+pointer|regression)\b/i,
      /^revert\s+"/i,
    ],
    cjk: [
      // Korean
      "버그",
      "오류",
      "에러",
      "수정",
      "해결",
      "핫픽스",
      "장애",
      "복구",
      "롤백",
      "예외처리",
      "예외 처리",
      "방어 코드",
      "방어코드",
      "크래시",
      // Japanese
      "修正",
      "バグ",
      "エラー",
      "不具合",
      "障害",
      "復旧",
      "ロールバック",
      // Chinese
      "修复",
      "缺陷",
      "错误",
      "回滚",
      "崩溃",
      "热修复",
    ],
  },
  {
    badge: "REFACTOR",
    en: [
      /^refactor(\([^)]+\))?!?:/i,
      /^(refactor|refactored|restructure|simplify|decouple|deduplicate|extract)\b/i,
      /\b(refactoring|tech\s+debt)\b/i,
    ],
    cjk: [
      // Korean
      "리팩토링",
      "리팩터",
      "구조 개선",
      "구조개선",
      "중복 제거",
      "모듈 분리",
      // Japanese
      "リファクタ",
      "構造改善",
      // Chinese
      "重构",
      "结构优化",
    ],
  },
  {
    badge: "HARDEN",
    en: [
      /^(test|tests|perf|ci|build)(\([^)]+\))?!?:/i,
      /^(test|tested|harden|hardened|optimize|optimized|benchmark|verify|verified|validate|validated)\b/i,
      /\b(unit\s+test|integration\s+test|e2e\s+test|fuzz|coverage|performance|latency|guardrail|ci\s+workflow)\b/i,
    ],
    cjk: [
      // Korean
      "테스트",
      "성능",
      "최적화",
      "안정화",
      "검증",
      "커버리지",
      "벤치마크",
      "가드레일",
      // Japanese
      "テスト",
      "最適化",
      "パフォーマンス",
      "安定化",
      "検証",
      // Chinese
      "测试",
      "优化",
      "性能",
      "加固",
      "验证",
    ],
  },
];
