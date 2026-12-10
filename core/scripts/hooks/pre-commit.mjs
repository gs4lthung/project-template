// Hook pre-commit của git: chạy stack.json → commands.preCommit (ví dụ "pnpm exec lint-staged").
import { spawnSync } from "node:child_process";
import { readStack, ROOT } from "../lib/stack.mjs";

const command = readStack()?.commands.preCommit;
if (!command) process.exit(0);
const result = spawnSync(command, { cwd: ROOT, stdio: "inherit", shell: true });
process.exit(result.status ?? 1);
