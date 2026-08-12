import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { resolveBundledSkills } from "../../src/configurators/shared.js";
import { getBundledSkillTemplates } from "../../src/templates/common/index.js";
import { AI_TOOLS } from "../../src/types/ai-tools.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const cliRoot = path.resolve(__dirname, "../..");

const DEFAULT_TRELLIS_SKILLS = [
  "trellis-session-insight",
  "trellis-spec-bootstrap",
] as const;

const OPTIONAL_TRELLIS_SKILLS = ["trellis-channel", "trellis-meta"] as const;

const COMPANY_SKILLS = {
  collaboration: ["subagent-workflow"],
  core: [
    "github-community",
    "portable-interaction-output",
    ...DEFAULT_TRELLIS_SKILLS,
    "update-context",
  ],
  frontend: [],
  quality: [],
  rules: [],
  workflow: ["direct-workflow", "local-evidence-flow"],
} as const;

const ALL_SKILLS = Object.values(COMPANY_SKILLS).flat().sort();

const USER_INSTALLED_VUE_SKILLS = [
  "create-adaptable-composable",
  "vue-best-practices",
  "vue-debug-guides",
  "vue-pinia-best-practices",
  "vue-router-best-practices",
  "vue-testing-best-practices",
] as const;

describe("company bundled skills", () => {
  it("keeps one categorized bundled-skills source tree", () => {
    const sourceRoot = path.join(
      cliRoot,
      "src/templates/common/bundled-skills",
    );

    for (const [category, names] of Object.entries(COMPANY_SKILLS)) {
      expect(
        fs.existsSync(path.join(sourceRoot, category, "README.md")),
      ).toBe(true);
      expect(
        fs.existsSync(path.join(sourceRoot, category, "SKILL.md")),
      ).toBe(false);
      for (const name of names) {
        expect(
          fs.existsSync(path.join(sourceRoot, category, name, "SKILL.md")),
          `missing categorized source: ${category}/${name}`,
        ).toBe(true);
      }
    }

    for (const name of OPTIONAL_TRELLIS_SKILLS) {
      expect(
        fs.existsSync(path.join(sourceRoot, "core", name, "SKILL.md")),
        `missing optional source: core/${name}`,
      ).toBe(true);
    }

    expect(
      fs.existsSync(
        path.join(sourceRoot, "core", "humanize-zh-cn", "SKILL.md"),
      ),
    ).toBe(false);
  });

  it("ships the complete categorized company skill set", () => {
    const bundled = getBundledSkillTemplates();
    const names = bundled.map((skill) => skill.name).sort();

    expect(names).toEqual(ALL_SKILLS);

    expect(names).not.toContain("deprecated");
    expect(names).not.toContain("in-progress");
    expect(names).not.toContain("misc");
    for (const name of USER_INSTALLED_VUE_SKILLS) {
      expect(names).not.toContain(name);
    }
    for (const name of OPTIONAL_TRELLIS_SKILLS) {
      expect(names).not.toContain(name);
    }
  });

  it("requires Chinese-first human-readable task records", () => {
    const bundled = getBundledSkillTemplates();
    const skillContent = (name: string): string =>
      bundled
        .find((skill) => skill.name === name)
        ?.files.find((file) => file.relativePath === "SKILL.md")?.content ?? "";

    expect(skillContent("direct-workflow")).toContain(
      "面向人的 Markdown 文档与任务留痕默认使用中文",
    );
    expect(skillContent("local-evidence-flow")).toContain(
      "机器字段继续使用 ISO 8601",
    );
  });

  it("resolves every bundled skill for every platform", () => {
    for (const tool of Object.values(AI_TOOLS)) {
      const paths = new Set(
        resolveBundledSkills(tool.templateContext).map(
          (file) => file.relativePath,
        ),
      );

      for (const name of ALL_SKILLS) {
        expect(
          paths.has(`${name}/SKILL.md`),
          `${tool.name} is missing ${name}`,
        ).toBe(true);
      }
    }
  });

  it("keeps generated skill paths flat after source categorization", () => {
    const paths = resolveBundledSkills(AI_TOOLS.codex.templateContext).map(
      (file) => file.relativePath,
    );

    expect(paths).toContain("portable-interaction-output/SKILL.md");
    expect(paths).not.toContain("trellis-meta/SKILL.md");
    expect(paths).not.toContain("trellis-channel/SKILL.md");
    expect(paths.some((file) => file.startsWith("core/"))).toBe(false);
    for (const category of Object.keys(COMPANY_SKILLS)) {
      expect(paths.some((file) => file.startsWith(`${category}/`))).toBe(false);
    }
    expect(paths.some((file) => file.startsWith("vendor/"))).toBe(false);
  });

  it("keeps Chinese company metadata", () => {
    const sourceRoot = path.join(
      cliRoot,
      "src/templates/common/bundled-skills",
    );

    for (const [category, names] of Object.entries(COMPANY_SKILLS)) {
      for (const name of names) {
        if (name.startsWith("trellis-")) continue;
        const content = fs.readFileSync(
          path.join(sourceRoot, category, name, "SKILL.md"),
          "utf-8",
        );
        expect(content).toMatch(/^description:.*[\u3400-\u9fff]/m);
      }
    }

  });

  it("preserves nested references and scripts while excluding metadata junk", () => {
    const files = resolveBundledSkills(AI_TOOLS.codex.templateContext).map(
      (file) => file.relativePath,
    );

    expect(files).toContain("local-evidence-flow/references/frame.md");
    expect(files).toContain("local-evidence-flow/references/build.md");
    expect(files).toContain("local-evidence-flow/references/verify.md");
    expect(files).not.toContain("planning-with-files/SKILL.md");
    expect(files.some((file) => file.endsWith(".DS_Store"))).toBe(false);
  });
});

describe("usrfrontend CLI alias", () => {
  it("uses the same executable as trellis and tl", () => {
    const packageJson = JSON.parse(
      fs.readFileSync(path.join(cliRoot, "package.json"), "utf-8"),
    ) as { bin?: Record<string, string>; files?: string[] };

    expect(packageJson.bin?.usrfrontend).toBe("./bin/trellis.js");
    expect(packageJson.bin?.usrfrontend).toBe(packageJson.bin?.trellis);
    expect(packageJson.bin?.usrfrontend).toBe(packageJson.bin?.tl);
    expect(packageJson.files).not.toContain("THIRD_PARTY_NOTICES.md");
  });
});
