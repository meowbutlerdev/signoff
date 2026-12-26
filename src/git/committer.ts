import { execFileSync } from "node:child_process";

export interface AutoCommitOptions {
  cwd: string;
  outputDir: string;
  readmePath: string;
  commitMessage: string;
  dryRun: boolean;
}

export interface AutoCommitResult {
  committed: boolean;
  reason: string;
}

function runGit(args: string[], cwd: string): string {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

export function autoCommitChanges(
  options: AutoCommitOptions
): AutoCommitResult {
  const { cwd, outputDir, readmePath, commitMessage, dryRun } = options;

  if (dryRun) {
    return { committed: false, reason: "dry-run enabled" };
  }

  try {
    runGit(["rev-parse", "--is-inside-work-tree"], cwd);
  } catch {
    return { committed: false, reason: "not inside a git repository" };
  }

  // Ensure bot identity is configured locally if not already set
  try {
    runGit(["config", "user.name"], cwd);
  } catch {
    runGit(["config", "user.name", "github-actions[bot]"], cwd);
  }
  try {
    runGit(["config", "user.email"], cwd);
  } catch {
    runGit(
      ["config", "user.email", "github-actions[bot]@users.noreply.github.com"],
      cwd
    );
  }

  runGit(["add", "--", outputDir, readmePath], cwd);

  // Check if there are staged changes
  try {
    runGit(["diff", "--cached", "--quiet"], cwd);
    return { committed: false, reason: "no changes to commit" };
  } catch {
    // Non-zero exit code means there ARE staged changes
  }

  runGit(["commit", "-m", commitMessage], cwd);
  try {
    runGit(["push"], cwd);
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    throw new Error(
      `git push failed (check workflow \`permissions: contents: write\`, branch protection, or concurrent runs): ${detail}`
    );
  }

  return { committed: true, reason: "committed and pushed" };
}
