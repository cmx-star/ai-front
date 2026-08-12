#!/usr/bin/env node

import { execFileSync } from "node:child_process";
import {
  BRAND_CONFIG_PATH,
  CLI_DIR,
  readJson,
  validateBrandConfig,
} from "./brand-config.js";

const config = readJson(BRAND_CONFIG_PATH);
validateBrandConfig(config);

console.log(
  `准备发布 ${config.packageName}，dist-tag=${config.distTag}，命令=${config.commandName}`,
);
execFileSync(
  "pnpm",
  ["publish", "--tag", config.distTag, "--access", "public", "--no-git-checks"],
  { cwd: CLI_DIR, stdio: "inherit" },
);
