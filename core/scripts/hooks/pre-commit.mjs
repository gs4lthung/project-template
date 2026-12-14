// Hook pre-commit của git: quét secret trong phần sắp commit (secret-scan.mjs), rồi chạy stack.json → commands.preCommit
// (ví dụ "pnpm exec lint-staged").
import { spawnSync } from "node:child_process";
import { readStack, ROOT } from "../lib/stack.mjs";
import { scanStagedSecrets } from "./secret-scan.mjs";

if (!scanStagedSecrets()) process.exit(1);
const command = readStack()?.commands.preCommit;
if (!command) process.exit(0);
const result = spawnSync(command, { cwd: ROOT, stdio: "inherit", shell: true });
process.exit(result.status ?? 1);
