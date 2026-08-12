/** Integration coverage for task-local progress, receipts, and final review. */

import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const TEMPLATE_SCRIPTS = path.resolve(
  __dirname,
  "../../src/templates/trellis/scripts",
);

function hasPython(): boolean {
  try {
    execFileSync("python3", ["--version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

function runTask(repo: string, args: string[]) {
  return spawnSync("python3", [".trellis/scripts/task.py", ...args], {
    cwd: repo,
    encoding: "utf-8",
    env: { ...process.env, TRELLIS_CONTEXT_ID: "evidence-session" },
  });
}

function setupRepo(repo: string): void {
  const scriptsDest = path.join(repo, ".trellis", "scripts");
  fs.mkdirSync(scriptsDest, { recursive: true });
  fs.cpSync(TEMPLATE_SCRIPTS, scriptsDest, { recursive: true });
  fs.writeFileSync(
    path.join(repo, ".trellis", ".developer"),
    "name=tester\ninitialized_at=2026-08-12T00:00:00Z\n",
  );
}

function createTask(repo: string): string {
  const result = runTask(repo, [
    "create",
    "Evidence task",
    "--slug",
    "evidence-task",
    "--no-start",
  ]);
  expect(result.status).toBe(0);
  const dir = fs
    .readdirSync(path.join(repo, ".trellis", "tasks"))
    .find((entry) => entry.endsWith("-evidence-task"));
  if (!dir) throw new Error("task directory was not created");
  return `.trellis/tasks/${dir}`;
}

describe.skipIf(!hasPython())("task evidence lifecycle", () => {
  let tmp: string;

  beforeEach(() => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), "trellis-task-evidence-"));
    setupRepo(tmp);
  });

  afterEach(() => {
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it("creates task-local evidence files and records progress across runs", () => {
    const task = createTask(tmp);
    expect(fs.existsSync(path.join(tmp, task, "progress.md"))).toBe(true);
    expect(fs.readFileSync(path.join(tmp, task, "receipts.jsonl"), "utf-8")).toBe("");

    const prd = fs.readFileSync(path.join(tmp, task, "prd.md"), "utf-8");
    expect(prd).toContain("## 目标");
    expect(prd).toContain("## 需求");
    expect(prd).toContain("## 验收标准");

    expect(
      runTask(tmp, ["progress", task, "first step", "--run", "conversation-a"])
        .status,
    ).toBe(0);
    expect(
      runTask(tmp, ["progress", task, "second step", "--run", "conversation-b"])
        .status,
    ).toBe(0);

    const progress = fs.readFileSync(path.join(tmp, task, "progress.md"), "utf-8");
    expect(progress).toContain("# 进度：Evidence task");
    expect(progress).toContain("## 时间线");
    expect(progress).toMatch(
      /- \d{4}年\d{1,2}月\d{1,2}日 \d{2}:\d{2}:\d{2}（UTC[+-]\d{2}:\d{2}） \| conversation-a/,
    );
    expect(progress).toContain("conversation-a | note | first step");
    expect(progress).toContain("conversation-b | note | second step");
    expect(progress).not.toMatch(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
  });

  it("records passed and failed command receipts while preserving exit codes", () => {
    const task = createTask(tmp);
    const passed = runTask(tmp, [
      "receipt",
      task,
      "--stage",
      "verify",
      "--",
      "python3",
      "-c",
      "raise SystemExit(0)",
    ]);
    const failed = runTask(tmp, [
      "receipt",
      task,
      "--stage",
      "verify",
      "--",
      "python3",
      "-c",
      "raise SystemExit(7)",
    ]);

    expect(passed.status).toBe(0);
    expect(failed.status).toBe(7);
    const receipts = fs
      .readFileSync(path.join(tmp, task, "receipts.jsonl"), "utf-8")
      .trim()
      .split("\n")
      .map(
        (line) =>
          JSON.parse(line) as {
            timestamp: string;
            status: string;
            exit_code: number;
          },
      );
    expect(receipts).toMatchObject([
      { status: "passed", exit_code: 0 },
      { status: "failed", exit_code: 7 },
    ]);
    expect(receipts[0]?.timestamp).toMatch(
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+00:00$/,
    );
  });

  it("requires approval for new tasks but keeps legacy tasks archivable", () => {
    const task = createTask(tmp);
    const blocked = runTask(tmp, ["archive", task, "--no-commit"]);
    expect(blocked.status).toBe(1);
    expect(blocked.stderr).toContain("final user review is not approved");

    const review = runTask(tmp, [
      "review",
      task,
      "--decision",
      "approved",
      "--summary",
      "accepted",
    ]);
    expect(review.status).toBe(0);
    expect(runTask(tmp, ["archive", task, "--no-commit"]).status).toBe(0);

    const legacyDir = path.join(tmp, ".trellis", "tasks", "legacy-task");
    fs.mkdirSync(legacyDir, { recursive: true });
    fs.writeFileSync(
      path.join(legacyDir, "task.json"),
      JSON.stringify({ title: "Legacy", status: "in_progress", meta: {} }),
    );
    expect(runTask(tmp, ["archive", "legacy-task", "--no-commit"]).status).toBe(0);
  });

  it("reports review and receipt state as JSON", () => {
    const task = createTask(tmp);
    runTask(tmp, [
      "receipt",
      task,
      "--stage",
      "verify",
      "--",
      "python3",
      "-c",
      "raise SystemExit(0)",
    ]);
    const status = runTask(tmp, ["status", task, "--json"]);
    expect(status.status).toBe(0);
    expect(JSON.parse(status.stdout)).toMatchObject({
      status: "planning",
      review: { required: true, status: "pending" },
      receipt_count: 1,
    });
  });
});
