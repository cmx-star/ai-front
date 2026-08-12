#!/usr/bin/env node

import {
  BRAND_CONFIG_PATH,
  CLI_PACKAGE_PATH,
  assertBrandConsistency,
  readJson,
} from "./brand-config.js";

try {
  const config = readJson(BRAND_CONFIG_PATH);
  const packageJson = readJson(CLI_PACKAGE_PATH);
  assertBrandConsistency(config, packageJson);
  console.log(
    `品牌配置一致: ${config.packageName} -> ${config.commandName} (${config.displayName})`,
  );
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
