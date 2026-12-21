// Claude Code Stop hook: before the agent ends its turn, runs a quick check (scripts/check-boundaries.mjs, then
// stack.json → commands.stopCheck, or commands.check if absent). If red, exit 2: Claude Code blocks the stop and hands
// the error (stderr) back to the agent to keep fixing.
// Why a hook and not just a "run check before reporting done" line in CLAUDE.md: instructions are followed most of the
// time, not every time; mandatory steps are enforced by the machine (Claude Code docs, Böckeler 2026).
// Skipped when: no uncommitted changes, only .md files changed, changes identical to the last green run (stamp stored
// in .git), or the agent is continuing because this hook blocked it (stop_hook_active, avoids an infinite loop).
// Disable for one session: set the env var CLAUDE_STOP_CHECK=0.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { readStack, ROOT } from "../lib/stack.mjs";

const MAX_OUTPUT_LINES = 80;

function readInput() {
  try {
    return JSON.parse(readFileSync(0, "utf8") || "{}");
  } catch {
    return {};
  }
}

function git(args) {
  const result = spawnSync("git", args, { cwd: ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  return result.status === 0 ? result.stdout : "";
}

/** File path in a `git status --porcelain` line (the new name for a rename). */
function statusPath(line) {
  const rest = line.slice(3);
  const arrow = rest.indexOf(" -> ");
  return (arrow === -1 ? rest : rest.slice(arrow + 4)).replace(/^"|"$/g, "");
}

/** Fingerprint of all current changes: changing any file changes the fingerprint. */
function changeFingerprint(statusLines) {
  const hash = createHash("sha256")
    .update(statusLines.join("\n"))
    .update(git(["diff", "HEAD"]));
  for (const line of statusLines) {
    if (!line.startsWith("??")) continue;
    const file = path.join(ROOT, statusPath(line));
    if (existsSync(file)) hash.update(readFileSync(file));
  }
  return hash.digest("hex");
}

const input = readInput();
const stack = readStack();
const stackCommand = stack?.commands.stopCheck ?? stack?.commands.check;
if (input.stop_hook_active || process.env.CLAUDE_STOP_CHECK === "0" || !stackCommand) process.exit(0);
// Feature boundaries run first: cheap, and catch edits spilling into another feature early (docs/06).
const command = `node scripts/check-boundaries.mjs && ${stackCommand}`;

const statusLines = git(["status", "--porcelain", "--untracked-files=all"]).split("\n").filter(Boolean);
const codeChanged = statusLines.some((line) => !statusPath(line).endsWith(".md"));
if (!codeChanged) process.exit(0);

const gitDir = git(["rev-parse", "--absolute-git-dir"]).trim();
const stampFile = gitDir ? path.join(gitDir, "claude-stop-check") : "";
const fingerprint = changeFingerprint(statusLines);
if (stampFile && existsSync(stampFile) && readFileSync(stampFile, "utf8") === fingerprint) process.exit(0);

const result = spawnSync(command, { cwd: ROOT, encoding: "utf8", shell: true, maxBuffer: 64 * 1024 * 1024 });
if (result.status === 0) {
  if (stampFile) writeFileSync(stampFile, fingerprint);
  process.exit(0);
}

const output = `${result.stdout ?? ""}${result.stderr ?? ""}`.trimEnd().split("\n");
const tail = output.slice(-MAX_OUTPUT_LINES).join("\n");
process.stderr.write(
  [
    `Quick check before stopping is not green: \`${command}\` (exit ${result.status}).`,
    "Fix the root cause before reporting done; do not disable lint or skip tests. If the error was not caused by this change, tell the user clearly.",
    output.length > MAX_OUTPUT_LINES ? `(last ${MAX_OUTPUT_LINES} lines of output)` : "",
    tail,
  ]
    .filter(Boolean)
    .join("\n"),
);
process.exit(2);
