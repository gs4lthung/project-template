// Tests for core/scripts/git-flow.mjs: pure functions, and the who command on a temporary git repo. Run: node --test tools/*.test.mjs
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { issueFromBranch, matchDiff, parseArgs, requestId } from "../core/scripts/git-flow.mjs";

const SCRIPT = path.resolve(import.meta.dirname, "..", "core", "scripts", "git-flow.mjs");
const GIT_ENV = {
  ...process.env,
  GIT_AUTHOR_NAME: "Lan",
  GIT_AUTHOR_EMAIL: "lan@example.com",
  GIT_COMMITTER_NAME: "Lan",
  GIT_COMMITTER_EMAIL: "lan@example.com",
};

test("parseArgs: value flags, on/off flags and positional arguments", () => {
  assert.deepEqual(parseArgs(["feat", "--issue", "42", "cart", "--take-over"]), {
    positional: ["feat", "cart"],
    flags: { issue: "42", "take-over": true },
  });
});

test("issueFromBranch: takes the issue number at the start of the branch name, undefined for branches without one", () => {
  assert.equal(issueFromBranch("feat/42-login"), 42);
  assert.equal(issueFromBranch("feat/login-2-step"), undefined);
  assert.equal(issueFromBranch("staging"), undefined);
});

test("requestId: pads to 3 digits to match the REQ code format of check-docs", () => {
  assert.equal(requestId(7), "REQ-007");
  assert.equal(requestId(1234), "REQ-1234");
});

const DIFF = [
  "diff --git a/src/cart/total.ts b/src/cart/total.ts",
  "--- a/src/cart/total.ts",
  "+++ b/src/cart/total.ts",
  "@@ -3 +3 @@ export function calculateTotal(items: Item[]) {",
  "-  return 0;",
  "+  return sum(items);",
  "diff --git a/src/orders/create.ts b/src/orders/create.ts",
  "--- a/src/orders/create.ts",
  "+++ b/src/orders/create.ts",
  "@@ -1 +1 @@",
  "+const total = calculateTotal(cart);",
  "diff --git a/README.md b/README.md",
  "+++ b/README.md",
  "+Unrelated",
].join("\n");

test("matchDiff: matches the function name in hunk headers and added/removed lines", () => {
  assert.deepEqual(matchDiff(DIFF, "calculateTotal"), [
    { file: "src/cart/total.ts", by: "code" },
    { file: "src/orders/create.ts", by: "code" },
  ]);
});

test("matchDiff: matches the path case-insensitively, once per file", () => {
  assert.deepEqual(matchDiff(DIFF, "SRC/CART"), [{ file: "src/cart/total.ts", by: "path" }]);
});

test("matchDiff: file header lines (+++/---) do not count as code", () => {
  assert.deepEqual(matchDiff(DIFF, "README"), [{ file: "README.md", by: "path" }]);
  assert.deepEqual(matchDiff(DIFF, "b/src"), []);
});

/** Bare origin + a clone with staging, and a pushed branch feat/42-total that changes calculateTotal. */
function setupRepos() {
  const dir = mkdtempSync(path.join(tmpdir(), "git-flow-"));
  const origin = path.join(dir, "origin.git");
  const work = path.join(dir, "work");
  const git = (cwd, ...args) => execFileSync("git", args, { cwd, env: GIT_ENV, encoding: "utf8", stdio: "pipe" });
  git(dir, "init", "--bare", "--initial-branch=main", origin);
  git(dir, "clone", "--quiet", origin, work);
  writeFileSync(path.join(work, "total.js"), "export function calculateTotal() {\n  return 0;\n}\n");
  git(work, "add", ".");
  git(work, "commit", "--quiet", "-m", "init");
  git(work, "push", "--quiet", "origin", "HEAD:main", "HEAD:staging");
  git(work, "switch", "--quiet", "-c", "feat/42-total");
  writeFileSync(path.join(work, "total.js"), "export function calculateTotal(items) {\n  return items.length;\n}\n");
  git(work, "commit", "--quiet", "-am", "feat: total");
  git(work, "push", "--quiet", "origin", "feat/42-total");
  git(work, "switch", "--quiet", "-c", "feat/merged", "origin/staging");
  git(work, "push", "--quiet", "origin", "feat/merged");
  return { dir, work };
}

const whoIsWorking = (cwd, keyword) =>
  execFileSync("node", [SCRIPT, "who", keyword], { cwd, env: GIT_ENV, encoding: "utf8" });

test("who: finds the unmerged branch changing the function, with its author; skips branches with no new commit", () => {
  const { dir, work } = setupRepos();
  try {
    const output = whoIsWorking(work, "calculateTotal");
    assert.match(output, /feat\/42-total {2}Lan {2}no PR {2}last commit today/);
    assert.match(output, /total\.js {2}\(matches code\)/);
    assert.doesNotMatch(output, /feat\/merged/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("who: says so clearly when nobody touches it", () => {
  const { dir, work } = setupRepos();
  try {
    assert.match(whoIsWorking(work, "nobodyTouches"), /✓ No open branch or issue touches "nobodyTouches"/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
