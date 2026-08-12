import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { resolveBundledSkills } from "../../src/configurators/shared.js";
import { getBundledSkillTemplates } from "../../src/templates/common/index.js";
import { AI_TOOLS } from "../../src/types/ai-tools.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const cliRoot = path.resolve(__dirname, "../..");

const MATTPOCOCK_SKILLS = [
  "ask-matt",
  "code-review",
  "codebase-design",
  "diagnosing-bugs",
  "domain-modeling",
  "grill-me",
  "grill-with-docs",
  "grilling",
  "handoff",
  "implement",
  "improve-codebase-architecture",
  "prototype",
  "research",
  "resolving-merge-conflicts",
  "setup-matt-pocock-skills",
  "tdd",
  "teach",
  "to-questionnaire",
  "to-spec",
  "to-tickets",
  "triage",
  "wait-what",
  "wayfinder",
  "wizard",
  "writing-for-agents",
] as const;

describe("company bundled skills", () => {
  it("ships the public stable mattpocock skill set", () => {
    const bundled = getBundledSkillTemplates();
    const names = new Set(bundled.map((skill) => skill.name));

    for (const name of MATTPOCOCK_SKILLS) {
      expect(names.has(name), `missing bundled skill: ${name}`).toBe(true);
    }

    expect(names.has("deprecated")).toBe(false);
    expect(names.has("in-progress")).toBe(false);
    expect(names.has("misc")).toBe(false);
  });

  it("keeps valid frontmatter and the MIT license with every imported skill", () => {
    const bundled = new Map(
      getBundledSkillTemplates().map((skill) => [skill.name, skill.files]),
    );

    for (const name of MATTPOCOCK_SKILLS) {
      const files = bundled.get(name);
      expect(files).toBeDefined();

      const skillFile = files?.find((file) => file.relativePath === "SKILL.md");
      const licenseFile = files?.find((file) => file.relativePath === "LICENSE");

      expect(skillFile?.content).toMatch(/^---\n/);
      expect(skillFile?.content).toContain(`\nname: ${name}\n`);
      expect(skillFile?.content).toContain("\ndescription:");
      expect(licenseFile?.content).toContain("MIT License");
      expect(licenseFile?.content).toContain("Copyright (c) 2026 Matt Pocock");
    }
  });

  it("resolves the imported skills for every Trellis platform", () => {
    for (const tool of Object.values(AI_TOOLS)) {
      const paths = new Set(
        resolveBundledSkills(tool.templateContext).map(
          (file) => file.relativePath,
        ),
      );

      for (const name of MATTPOCOCK_SKILLS) {
        expect(
          paths.has(`${name}/SKILL.md`),
          `${tool.name} is missing ${name}`,
        ).toBe(true);
      }
    }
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
    expect(packageJson.files).toContain("THIRD_PARTY_NOTICES.md");
  });

  it("records the imported source revision and license", () => {
    const notice = fs.readFileSync(
      path.join(cliRoot, "THIRD_PARTY_NOTICES.md"),
      "utf-8",
    );

    expect(notice).toContain(
      "84fdeffd12f2ee307994d1eb6feb48173b6e0502",
    );
    expect(notice).toContain("MIT License");
  });
});
