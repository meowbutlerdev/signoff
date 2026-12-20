const AI_GUARDRAIL_FILES = new Set([
  "AGENTS.md",
  "CLAUDE.md",
  "GEMINI.md",
  ".cursorrules",
  ".cursor",
  ".claude",
  ".windsurfrules",
  ".clinerules",
]);

const GITHUB_AI_GUARDRAIL_FILES = new Set([
  "copilot-instructions.md",
  "instructions",
]);

const CI_ROOT_DIRS = new Set([
  ".circleci",
  ".buildkite",
  ".woodpecker",
  "ci_scripts",
]);

const CI_ROOT_FILES = new Set([
  ".travis.yml",
  "Jenkinsfile",
  ".gitlab-ci.yml",
  "azure-pipelines.yml",
  ".azure-pipelines.yml",
  "bitbucket-pipelines.yml",
  ".drone.yml",
  ".cirrus.yml",
  ".woodpecker.yml",
  ".woodpecker.yaml",
]);

const EXACT_TEST_DIRS_LOWER = new Set(["tests", "test", "__tests__", "e2e"]);
const TEST_DIR_SUFFIX_RE = /(?:Tests|UITests|\.Tests|\.Test|_tests|_test)$/;
const RUBY_SPEC_SIGNALS = new Set([".rspec", "Gemfile", "Rakefile"]);
const TEST_CONFIG_FILE_RE =
  /^(?:vitest\.(?:config|workspace)\.(?:[cm]?[jt]s)|jest\.(?:config|preset)\.(?:[cm]?[jt]s|json)|playwright\.config\.(?:[cm]?[jt]s)|cypress\.config\.(?:[cm]?[jt]s)|wdio\.conf\.(?:[cm]?[jt]s)|karma\.conf\.[jt]s|ava\.config\.[cm]?[jt]s|\.mocharc\.(?:json|ya?ml|[cm]?js)|mocha\.opts|pytest\.ini|conftest\.py|tox\.ini|noxfile\.py|\.rspec|phpunit\.xml(?:\.dist)?|testng\.xml|kotest\.properties)$/i;

function hasRepoCi(
  rootNames: ReadonlySet<string>,
  githubEntries: ReadonlySet<string>,
  rootTypes?: ReadonlyMap<string, string>
): boolean {
  if (githubEntries.has("workflows")) return true;
  for (const name of rootNames) {
    const entryType = rootTypes?.get(name);
    const isDir = entryType === undefined || entryType === "tree";
    const isFile = entryType === undefined || entryType === "blob";
    if (isDir && CI_ROOT_DIRS.has(name)) return true;
    if (isFile && CI_ROOT_FILES.has(name)) return true;
  }
  return false;
}

const SRC_TEST_DIRS_LOWER = new Set([
  "test",
  "tests",
  "__tests__",
  "androidtest",
  "testfixtures",
  "e2e",
  "spec",
]);
const SRC_TEST_FILE_RE = /(?:_test\.(?:go|rs)|\.(?:test|spec)\.[cm]?[jt]sx?)$/i;

function hasRepoTests(
  rootNames: ReadonlySet<string>,
  rootTypes?: ReadonlyMap<string, string>,
  srcEntries?: ReadonlySet<string>,
  srcTypes?: ReadonlyMap<string, string>
): boolean {
  let hasRubySignal = false;
  for (const sig of RUBY_SPEC_SIGNALS) {
    if (rootNames.has(sig)) {
      hasRubySignal = true;
      break;
    }
  }

  for (const name of rootNames) {
    const entryType = rootTypes?.get(name);
    const isDir = entryType === undefined || entryType === "tree";
    const isFile = entryType === undefined || entryType === "blob";

    if (isDir) {
      const lower = name.toLowerCase();
      if (EXACT_TEST_DIRS_LOWER.has(lower)) {
        return true;
      }
      if (TEST_DIR_SUFFIX_RE.test(name)) {
        return true;
      }
      // Only treat `spec/` as tests when Ruby/RSpec project signals exist,
      // avoiding false positives on language/protocol/API specification folders.
      if (lower === "spec" && hasRubySignal) {
        return true;
      }
    }

    if (isFile && TEST_CONFIG_FILE_RE.test(name)) {
      return true;
    }
  }

  // Inspect 1-level `src/` entries (covers Java/Kotlin `src/test`, Android `src/androidTest`,
  // JS/TS `src/__tests__` & co-located `*.test.ts`, and Go `*_test.go`)
  if (srcEntries) {
    for (const name of srcEntries) {
      const entryType = srcTypes?.get(name);
      const isDir = entryType === undefined || entryType === "tree";
      const isFile = entryType === undefined || entryType === "blob";

      if (isDir && SRC_TEST_DIRS_LOWER.has(name.toLowerCase())) {
        return true;
      }
      if (isFile && SRC_TEST_FILE_RE.test(name)) {
        return true;
      }
    }
  }

  return false;
}

export function detectRepoGuardrails(
  rootNames: ReadonlySet<string>,
  githubEntries: ReadonlySet<string>,
  rootTypes?: ReadonlyMap<string, string>,
  srcEntries?: ReadonlySet<string>,
  srcTypes?: ReadonlyMap<string, string>
): { hasCi: boolean; hasTests: boolean; hasAiGuardrail: boolean } {
  const hasCi = hasRepoCi(rootNames, githubEntries, rootTypes);
  const hasTests = hasRepoTests(rootNames, rootTypes, srcEntries, srcTypes);
  let hasAiGuardrail = false;
  for (const file of AI_GUARDRAIL_FILES) {
    if (rootNames.has(file)) {
      hasAiGuardrail = true;
      break;
    }
  }
  if (!hasAiGuardrail) {
    for (const file of GITHUB_AI_GUARDRAIL_FILES) {
      if (githubEntries.has(file)) {
        hasAiGuardrail = true;
        break;
      }
    }
  }
  return { hasCi, hasTests, hasAiGuardrail };
}

export function detectRepoGuardrailRules(
  rootNames: ReadonlySet<string>,
  githubEntries: ReadonlySet<string>,
  rootTypes?: ReadonlyMap<string, string>,
  srcEntries?: ReadonlySet<string>,
  srcTypes?: ReadonlyMap<string, string>
): string[] {
  const rules: string[] = [];
  for (const file of AI_GUARDRAIL_FILES) {
    if (rootNames.has(file)) {
      rules.push(file);
    }
  }
  for (const file of GITHUB_AI_GUARDRAIL_FILES) {
    if (githubEntries.has(file)) {
      rules.push(file === "instructions" ? ".github/instructions" : file);
    }
  }
  if (hasRepoCi(rootNames, githubEntries, rootTypes)) {
    rules.push("CI Workflows");
  }
  if (hasRepoTests(rootNames, rootTypes, srcEntries, srcTypes)) {
    rules.push("Tests");
  }
  return rules;
}
