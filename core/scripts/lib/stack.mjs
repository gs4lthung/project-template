// Đọc stack.json ở gốc dự án: chỗ duy nhất khai báo lệnh và công cụ của stack (xem README của template).
// Script lõi (hook, git-flow) chỉ đọc lệnh từ đây, không ghi cứng pnpm/npm/poetry…, để thêm stack mới không phải sửa lõi.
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
 * }} Stack
 */

/** @returns {Stack | undefined} undefined khi chưa chạy init (repo template gốc). */
export function readStack() {
  if (!existsSync(STACK_FILE)) return undefined;
  return JSON.parse(readFileSync(STACK_FILE, "utf8"));
}
