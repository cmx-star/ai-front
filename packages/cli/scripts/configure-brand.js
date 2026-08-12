#!/usr/bin/env node

import {
  BRAND_CONFIG_PATH,
  CLI_PACKAGE_PATH,
  assertBrandConsistency,
  readJson,
  validateBrandConfig,
  writeJson,
} from "./brand-config.js";

function readOption(args, name) {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
}

function printUsage() {
  console.log(
    "用法: pnpm brand --package <npm包名> --command <命令名> --display-name <显示名> --tag <npm dist-tag>",
  );
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    printUsage();
    return;
  }

  const current = readJson(BRAND_CONFIG_PATH);
  const next = {
    packageName: readOption(args, "--package") ?? current.packageName,
    commandName: readOption(args, "--command") ?? current.commandName,
    displayName: readOption(args, "--display-name") ?? current.displayName,
    distTag: readOption(args, "--tag") ?? current.distTag,
  };
  validateBrandConfig(next);

  const packageJson = readJson(CLI_PACKAGE_PATH);
  packageJson.name = next.packageName;
  packageJson.bin = { [next.commandName]: "./bin/trellis.js" };

  writeJson(BRAND_CONFIG_PATH, next);
  writeJson(CLI_PACKAGE_PATH, packageJson);
  assertBrandConsistency(next, packageJson);

  console.log(`已更新 npm 包名: ${next.packageName}`);
  console.log(`已更新终端命令: ${next.commandName}`);
  console.log(`已更新显示名称: ${next.displayName}`);
  console.log(`已更新 npm dist-tag: ${next.distTag}`);
  console.log("包名和 bin 不参与 pnpm 依赖解析，因此 pnpm-lock.yaml 无需改写。");
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
