// Enables the project's git hooks (.githooks: blocks pushing directly to main/staging, runs the stack's pre-commit).
// Called from the stack's install command (e.g. pnpm's "prepare") so every clone gets the hooks, without husky.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { ROOT } from "../lib/stack.mjs";

if (existsSync(path.join(ROOT, ".git"))) {
  execFileSync("git", ["config", "core.hooksPath", ".githooks"], { cwd: ROOT });
}
