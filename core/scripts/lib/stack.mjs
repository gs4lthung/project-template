// Reads stack.json at the project root: the single place that declares the stack's commands and tools (see the template README).
// Core scripts (hooks, git-flow) read commands only from here, never hard-code pnpm/npm/poetry…, so adding a stack needs no core change.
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
 *   team?: boolean,
 * }} Stack
 */

/** @returns {Stack | undefined} undefined before init has run (the template repo itself). */
export function readStack() {
  if (!existsSync(STACK_FILE)) return undefined;
  return JSON.parse(readFileSync(STACK_FILE, "utf8"));
}

/** Project files (tracked, plus new ones not in .gitignore), relative paths using `/`. */
export function listProjectFiles() {
  const git = (...args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8" });
  const files = [...git("ls-files").split("\n"), ...git("ls-files", "--others", "--exclude-standard").split("\n")];
  return [...new Set(files.filter(Boolean))].filter((file) => existsSync(path.join(ROOT, file)));
}

// Capitalized `Features/` is the C# folder convention (namespaces follow folders).
const FEATURE_DIR = /^(.*?(?:^|\/)[Ff]eatures\/[^/]+)\//;

/** Feature folder containing the file (e.g. `apps/web/features/orders`), or undefined if the file is in no feature. */
export function featureOf(file) {
  return FEATURE_DIR.exec(file)?.[1];
}
