import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import {
  CLI_COMMAND,
  CLI_DISPLAY_NAME,
  NPM_DIST_TAG,
  PACKAGE_NAME,
} from "../../src/constants/version.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const cliRoot = path.resolve(__dirname, "../..");

describe("CLI brand configuration", () => {
  it("keeps runtime constants, brand config, and package metadata aligned", () => {
    const brand = JSON.parse(
      fs.readFileSync(path.join(cliRoot, "brand.config.json"), "utf-8"),
    ) as {
      packageName: string;
      commandName: string;
      displayName: string;
      distTag: string;
    };
    const packageJson = JSON.parse(
      fs.readFileSync(path.join(cliRoot, "package.json"), "utf-8"),
    ) as { name: string; bin: Record<string, string> };

    expect(PACKAGE_NAME).toBe(brand.packageName);
    expect(CLI_COMMAND).toBe(brand.commandName);
    expect(CLI_DISPLAY_NAME).toBe(brand.displayName);
    expect(NPM_DIST_TAG).toBe(brand.distTag);
    expect(packageJson.name).toBe(brand.packageName);
    expect(packageJson.bin).toEqual({
      [brand.commandName]: "./bin/trellis.js",
    });
  });
});
