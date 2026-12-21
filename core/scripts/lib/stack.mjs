// Đọc stack.json ở gốc dự án: chỗ duy nhất khai báo lệnh và công cụ của stack (xem README của template).
// Script lõi (hook, git-flow) chỉ đọc lệnh từ đây, không ghi cứng pnpm/npm/poetry…, để thêm stack mới không phải sửa lõi.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

export const ROOT = path.resolve(import.meta.dirname, "..", "..");
const STACK_FILE = path.join(ROOT, "stack.json");

/**
 * @typedef {{ match: string, run: string[], blocking?: boolean }} FileHook
 * @typedef {{
 *   name: string,
 *   commands: { install: string, dev?: string, format?: string, check: string, stopCheck?: string, e2e?: string, preCommit?: string },
 *   fileHooks?: FileHook[],
 *   ignoreSegments?: string[],
 *   tests?: { files?: string, markers?: string },
 *   boundaries?: { public?: string[] },
 *   prSize?: { lines?: number, features?: number },
 *   lamNhom?: boolean,
 * }} Stack
 */

/** @returns {Stack | undefined} undefined khi chưa chạy init (repo template gốc). */
export function readStack() {
  if (!existsSync(STACK_FILE)) return undefined;
  return JSON.parse(readFileSync(STACK_FILE, "utf8"));
}

/** File của dự án (đã theo dõi và mới chưa bị .gitignore), đường dẫn tương đối dùng dấu `/`. */
export function listProjectFiles() {
  const git = (...args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8" });
  const files = [...git("ls-files").split("\n"), ...git("ls-files", "--others", "--exclude-standard").split("\n")];
  return [...new Set(files.filter(Boolean))].filter((file) => existsSync(path.join(ROOT, file)));
}

// `Features/` viết hoa là quy ước thư mục của C# (namespace theo thư mục).
const FEATURE_DIR = /^(.*?(?:^|\/)[Ff]eatures\/[^/]+)\//;

/** Thư mục tính năng chứa file (ví dụ `apps/web/features/orders`), hoặc undefined nếu file không nằm trong tính năng nào. */
export function featureOf(file) {
  return FEATURE_DIR.exec(file)?.[1];
}
