import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import chalk from "chalk";

const GRAPH_DB_PATH = path.join(".code-review-graph", "graph.db");
const GRAPH_IGNORE_ENTRY = ".code-review-graph/";
const BUILT_COMMIT_PATTERN = /^Built at commit:\s+([0-9a-f]{7,40})\s*$/im;

export type CodeReviewGraphInitMode = "build" | "update";

export interface CodeReviewGraphInitResult {
  mode: CodeReviewGraphInitMode;
  ok: boolean;
}

function ensureGraphIgnored(cwd: string): void {
  const gitignorePath = path.join(cwd, ".gitignore");
  const existing = fs.existsSync(gitignorePath)
    ? fs.readFileSync(gitignorePath, "utf-8")
    : "";
  const entries = existing.split(/\r?\n/).map((line) => line.trim());
  if (entries.includes(GRAPH_IGNORE_ENTRY)) return;

  const separator = existing.length === 0 || existing.endsWith("\n") ? "" : "\n";
  const prefix = existing.length === 0 ? "" : "\n";
  fs.writeFileSync(
    gitignorePath,
    `${existing}${separator}${prefix}# Local code knowledge graph\n${GRAPH_IGNORE_ENTRY}\n`,
    "utf-8",
  );
}

function readIndexedCommit(cwd: string): string | null {
  try {
    const output = execSync("uvx code-review-graph status --repo .", {
      cwd,
      encoding: "utf-8",
      stdio: "pipe",
    });
    return output.match(BUILT_COMMIT_PATTERN)?.[1] ?? null;
  } catch {
    return null;
  }
}

/**
 * Build or refresh the repository-local code-review-graph index.
 *
 * This is an optional enhancement: failures are reported but never abort
 * Trellis initialization. Existing indexes update from their recorded commit;
 * an unreadable or incomplete index is rebuilt for correctness.
 */
export function initializeCodeReviewGraph(
  cwd: string,
): CodeReviewGraphInitResult {
  ensureGraphIgnored(cwd);

  const graphExists = fs.existsSync(path.join(cwd, GRAPH_DB_PATH));
  const indexedCommit = graphExists ? readIndexedCommit(cwd) : null;
  const mode: CodeReviewGraphInitMode = indexedCommit ? "update" : "build";
  const command = indexedCommit
    ? `uvx code-review-graph update --repo . --base ${indexedCommit} -q`
    : "uvx code-review-graph build --repo . -q";

  try {
    console.log(
      chalk.blue(
        mode === "update"
          ? "🔎 Updating project code graph..."
          : "🔎 Building project code graph...",
      ),
    );
    try {
      execSync(command, { cwd, encoding: "utf-8", stdio: "pipe" });
    } catch (error) {
      if (!indexedCommit) throw error;

      console.warn(
        chalk.yellow(
          "⚠ Incremental graph update failed; retrying a full build.",
        ),
      );
      execSync("uvx code-review-graph build --repo . -q", {
        cwd,
        encoding: "utf-8",
        stdio: "pipe",
      });
      console.log(chalk.green("✓ code-review-graph is ready"));
      return { mode: "build", ok: true };
    }
    console.log(chalk.green("✓ code-review-graph is ready"));
    return { mode, ok: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn(
      chalk.yellow(
        `⚠ code-review-graph setup failed; Trellis initialization will continue. ${message}`,
      ),
    );
    console.warn(
      chalk.gray("  Run manually: uvx code-review-graph build --repo ."),
    );
    return { mode, ok: false };
  }
}
