// Bật hook git của dự án (.githooks: chặn đẩy thẳng main/staging, chạy pre-commit của stack).
// Gọi từ lệnh cài đặt của stack (ví dụ "prepare" của pnpm) để mọi máy clone về đều có hook, không cần husky.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { ROOT } from "../lib/stack.mjs";

if (existsSync(path.join(ROOT, ".git"))) {
  execFileSync("git", ["config", "core.hooksPath", ".githooks"], { cwd: ROOT });
}
