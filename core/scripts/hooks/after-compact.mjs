// SessionStart hook (after the conversation is compacted): gives Claude back the *state of the current work* so it
// does not lose the thread. Does not repeat rules: Claude Code reloads CLAUDE.md (and AGENTS.md via @import) after
// compaction; printing them again only costs context and loads two copies (Claude Code Memory docs). What compaction
// loses is state: branch, requests in progress, files being edited, recent commits.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { issueFromBranch, requestId } from "../git-flow.mjs";
import { readStack, ROOT } from "../lib/stack.mjs";

const MAX_FILES = 40;
const RECENT_COMMITS = 5;
const REQUEST_LOG = path.join(ROOT, "docs", "10-requirements-log.md");

function git(args) {
  return (spawnSync("git", args, { cwd: ROOT, encoding: "utf8" }).stdout || "").trim();
}

function list(lines, limit, empty) {
  if (!lines.length) return empty;
  const extra = lines.length > limit ? `\n… and ${lines.length - limit} more lines` : "";
  return lines.slice(0, limit).join("\n") + extra;
}

/** Request rows in progress in docs/10. */
function openRequests() {
  if (!existsSync(REQUEST_LOG)) return [];
  return readFileSync(REQUEST_LOG, "utf8")
    .split("\n")
    .filter((line) => /^\|\s*REQ-\d+/.test(line) && /\|\s*in progress\s*\|\s*$/.test(line));
}

/** Team mode (docs/17): the request in progress is the issue in the branch name, not in docs/10. */
function currentRequests(branch) {
  if (!readStack()?.team) return list(openRequests(), 10, "(no rows with status in progress)");
  const issue = issueFromBranch(branch);
  return issue
    ? `Issue #${issue} (${requestId(issue)}): reread it with gh issue view ${issue}`
    : "(branch not linked to an issue; see: gh issue list --assignee @me)";
}

const branch = git(["branch", "--show-current"]);
const changed = git(["status", "--short"]).split("\n").filter(Boolean);
const commits = git(["log", `-${RECENT_COMMITS}`, "--format=%h %s"])
  .split("\n")
  .filter(Boolean);

const context = [
  "The conversation was just compacted. Current state (reread files before editing, do not rely on memory):",
  "",
  `Branch: ${branch || "(detached HEAD)"}`,
  "",
  "Requests in progress:",
  currentRequests(branch),
  "",
  "Changed files (git status):",
  list(changed, MAX_FILES, "(no uncommitted changes)"),
  "",
  "Recent commits:",
  list(commits, RECENT_COMMITS, "(no commits yet)"),
].join("\n");

process.stdout.write(
  JSON.stringify({ hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: context } }),
);
