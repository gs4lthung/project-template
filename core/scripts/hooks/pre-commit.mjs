// Git pre-commit hook: scans staged changes for secrets (secret-scan.mjs), then runs stack.json → commands.preCommit
// (e.g. "pnpm exec lint-staged").
import { spawnSync } from "node:child_process";
import { readStack, ROOT } from "../lib/stack.mjs";
import { scanStagedSecrets } from "./secret-scan.mjs";

if (!scanStagedSecrets()) process.exit(1);
const command = readStack()?.commands.preCommit;
if (!command) process.exit(0);
const result = spawnSync(command, { cwd: ROOT, stdio: "inherit", shell: true });
process.exit(result.status ?? 1);
