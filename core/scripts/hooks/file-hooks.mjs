// Claude Code PostToolUse hook: runs the stack's tools (format, lint…) on the file just edited.
// Tools are listed in stack.json → fileHooks: { match: regex, run: [command, …args, "{file}"], blocking }.
// A hook with blocking: true that fails exits with code 2 so Claude gets the error and fixes it right away.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { readStack, ROOT } from "../lib/stack.mjs";

const BLOCKING_EXIT_CODE = 2;
const ALWAYS_IGNORED = ["node_modules", ".git"];

const stack = readStack();
if (!stack?.fileHooks?.length) process.exit(0);

const input = JSON.parse(readFileSync(0, "utf8") || "{}");
const filePath = input.tool_input?.file_path ?? input.tool_response?.filePath;
if (!filePath) process.exit(0);

const relative = path.relative(ROOT, path.resolve(filePath));
const outsideRepo = relative.startsWith("..") || path.isAbsolute(relative);
const ignoredSegments = [...ALWAYS_IGNORED, ...(stack.ignoreSegments ?? [])];
const ignored = relative.split(/[\\/]/).some((segment) => ignoredSegments.includes(segment));
if (outsideRepo || ignored) process.exit(0);

// On Windows, commands like pnpm are .cmd files and must run through a shell. Node joins args with spaces without
// escaping, so wrap each arg in double quotes so paths with spaces or "&" are not split. Do NOT quote the command name:
// cmd.exe /s strips the first and last quotes of the whole line, so `"pnpm" "exec" …` breaks (docs/09).
const isWindows = process.platform === "win32";
const quote = (arg) => `"${arg.replace(/"/g, '""')}"`;
function run([command, ...args]) {
  if (!isWindows) return spawnSync(command, args, { cwd: ROOT, encoding: "utf8" });
  return spawnSync([command, ...args.map(quote)].join(" "), { cwd: ROOT, encoding: "utf8", shell: true });
}

for (const hook of stack.fileHooks) {
  if (!new RegExp(hook.match).test(relative)) continue;
  const result = run(hook.run.map((part) => part.replaceAll("{file}", relative)));
  if (hook.blocking && result.status !== 0) {
    process.stderr.write(`${hook.run[0]} reported errors in ${relative}:\n${result.stdout}${result.stderr}`);
    process.exit(BLOCKING_EXIT_CODE);
  }
}
