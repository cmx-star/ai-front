import { execSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("node:child_process", () => ({
  execSync: vi.fn(),
}));

import { initializeCodeReviewGraph } from "../../src/utils/code-review-graph.js";

// eslint-disable-next-line @typescript-eslint/no-empty-function
const noop = () => {};

describe("initializeCodeReviewGraph", () => {
  let cwd: string;

  beforeEach(() => {
    cwd = fs.mkdtempSync(path.join(os.tmpdir(), "trellis-crg-"));
    vi.mocked(execSync).mockReset();
    vi.mocked(execSync).mockReturnValue("");
    vi.spyOn(console, "log").mockImplementation(noop);
    vi.spyOn(console, "warn").mockImplementation(noop);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    fs.rmSync(cwd, { recursive: true, force: true });
  });

  it("builds a repository-local graph on first initialization", () => {
    expect(initializeCodeReviewGraph(cwd)).toEqual({ mode: "build", ok: true });

    expect(execSync).toHaveBeenCalledWith(
      "uvx code-review-graph build --repo . -q",
      expect.objectContaining({ cwd }),
    );
    expect(fs.readFileSync(path.join(cwd, ".gitignore"), "utf-8")).toContain(
      ".code-review-graph/",
    );
  });

  it("updates from the commit recorded by an existing graph", () => {
    fs.mkdirSync(path.join(cwd, ".code-review-graph"));
    fs.writeFileSync(path.join(cwd, ".code-review-graph", "graph.db"), "");
    vi.mocked(execSync)
      .mockReturnValueOnce("Built at commit: abcdef1234567890\n")
      .mockReturnValueOnce("");

    expect(initializeCodeReviewGraph(cwd)).toEqual({
      mode: "update",
      ok: true,
    });
    expect(execSync).toHaveBeenNthCalledWith(
      2,
      "uvx code-review-graph update --repo . --base abcdef1234567890 -q",
      expect.objectContaining({ cwd }),
    );
  });

  it("rebuilds when an existing graph has no trustworthy commit", () => {
    fs.mkdirSync(path.join(cwd, ".code-review-graph"));
    fs.writeFileSync(path.join(cwd, ".code-review-graph", "graph.db"), "");
    vi.mocked(execSync).mockReturnValue("");

    expect(initializeCodeReviewGraph(cwd)).toEqual({ mode: "build", ok: true });
    expect(execSync).toHaveBeenLastCalledWith(
      "uvx code-review-graph build --repo . -q",
      expect.objectContaining({ cwd }),
    );
  });

  it("falls back to a full build when the recorded commit cannot be updated", () => {
    fs.mkdirSync(path.join(cwd, ".code-review-graph"));
    fs.writeFileSync(path.join(cwd, ".code-review-graph", "graph.db"), "");
    vi.mocked(execSync)
      .mockReturnValueOnce("Built at commit: abcdef1234567890\n")
      .mockImplementationOnce(() => {
        throw new Error("unknown revision");
      })
      .mockReturnValueOnce("");

    expect(initializeCodeReviewGraph(cwd)).toEqual({ mode: "build", ok: true });
    expect(execSync).toHaveBeenNthCalledWith(
      3,
      "uvx code-review-graph build --repo . -q",
      expect.objectContaining({ cwd }),
    );
  });

  it("warns without aborting Trellis when CRG fails", () => {
    vi.mocked(execSync).mockImplementation(() => {
      throw new Error("uvx unavailable");
    });

    expect(initializeCodeReviewGraph(cwd)).toEqual({ mode: "build", ok: false });
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining("Trellis initialization will continue"),
    );
  });
});
