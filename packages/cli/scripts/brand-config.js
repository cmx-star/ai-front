import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const CLI_DIR = path.resolve(__dirname, "..");
export const REPO_ROOT = path.resolve(CLI_DIR, "../..");
export const BRAND_CONFIG_PATH = path.join(CLI_DIR, "brand.config.json");
export const CLI_PACKAGE_PATH = path.join(CLI_DIR, "package.json");

const PACKAGE_NAME_RE = /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/;
const COMMAND_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const DIST_TAG_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

export function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf-8"));
}

export function writeJson(filePath, value) {
  fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`);
}

export function validateBrandConfig(config) {
  const errors = [];

  if (
    typeof config.packageName !== "string" ||
    !PACKAGE_NAME_RE.test(config.packageName) ||
    config.packageName !== config.packageName.toLowerCase()
  ) {
    errors.push(
      "packageName 必须是合法的小写 npm 包名，例如 @cmx1996/usr-terills",
    );
  }
  if (
    typeof config.commandName !== "string" ||
    !COMMAND_NAME_RE.test(config.commandName)
  ) {
    errors.push(
      "commandName 只能包含字母、数字、点、下划线和连字符，且不能包含空白或路径分隔符",
    );
  }
  if (
    typeof config.displayName !== "string" ||
    config.displayName.trim().length === 0
  ) {
    errors.push("displayName 不能为空");
  }
  if (typeof config.distTag !== "string" || !DIST_TAG_RE.test(config.distTag)) {
    errors.push("distTag 必须是合法的 npm dist-tag，例如 next、latest、beta 或 rc");
  }

  if (errors.length > 0) {
    throw new Error(errors.join("\n"));
  }
}

export function assertBrandConsistency(config, packageJson) {
  validateBrandConfig(config);
  const expectedBin = { [config.commandName]: "./bin/trellis.js" };
  const actualBin = packageJson.bin ?? {};

  if (packageJson.name !== config.packageName) {
    throw new Error(
      `package.json.name 为 ${packageJson.name}，应与 brand.config.json 的 ${config.packageName} 一致`,
    );
  }
  if (JSON.stringify(actualBin) !== JSON.stringify(expectedBin)) {
    throw new Error(
      `package.json.bin 应为 ${JSON.stringify(expectedBin)}，当前为 ${JSON.stringify(actualBin)}`,
    );
  }
}
