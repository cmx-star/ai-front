/**
 * Package version and name constants.
 *
 * Extracted from cli/index.ts to avoid import-time side effects
 * (program.parse(), checkForUpdates, etc.) when only VERSION is needed.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

interface PackageJson {
  name: string;
  version: string;
}

interface BrandConfig {
  packageName: string;
  commandName: string;
  displayName: string;
  distTag: string;
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const packageJsonPath = path.resolve(__dirname, "../../package.json");
const brandConfigPath = path.resolve(__dirname, "../../brand.config.json");
const packageJson: PackageJson = JSON.parse(
  fs.readFileSync(packageJsonPath, "utf-8"),
);
const brandConfig: BrandConfig = JSON.parse(
  fs.readFileSync(brandConfigPath, "utf-8"),
);

export const VERSION: string = packageJson.version;
export const PACKAGE_NAME: string = packageJson.name;
export const CLI_COMMAND: string = brandConfig.commandName;
export const CLI_DISPLAY_NAME: string = brandConfig.displayName;
export const NPM_DIST_TAG: string = brandConfig.distTag;
