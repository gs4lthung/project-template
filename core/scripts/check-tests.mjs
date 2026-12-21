// Blocks bug fixes without a regression test (docs/12 section 5): a branch with a `fix(...)` commit must add or change a test.
//   node scripts/check-tests.mjs [base branch]     default origin/staging; CI passes the PR's target branch
// Tests are recognized via stack.json → tests: { files: regex for test file paths, markers: regex for added lines that
// are tests (for languages that put tests in the source file, like Rust's #[test]) }.
// Intentional skip: the PR description (env var PR_BODY) contains "[no test needed]" with a reason.
import { execFileSync } from "node:child_process";
import { readStack, ROOT } from "./lib/stack.mjs";

const DEFAULT_BASE = "origin/staging";
const FIX_COMMIT = /^fix(\([^)]*\))?!?:/;
const SKIP_MARKER = "[no test needed]";

const git = (...args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8" }).trim();
const lines = (text) => text.split("\n").filter(Boolean);

/** Files changed against the base branch, including uncommitted changes (run locally before ship). */
function changedFiles(base) {
  const committed = lines(git("diff", "--name-only", `${base}...HEAD`));
  const uncommitted = lines(git("status", "--porcelain")).map((line) => line.slice(3));
  return [...new Set([...committed, ...uncommitted])];
}

function addedLines(base) {
  return lines(git("diff", "--unified=0", `${base}...HEAD`)).filter(
    (line) => line.startsWith("+") && !line.startsWith("+++"),
  );
}

function touchesTests({ base, tests }) {
  if (tests.files && changedFiles(base).some((file) => new RegExp(tests.files).test(file))) return true;
  return Boolean(tests.markers) && addedLines(base).some((line) => new RegExp(tests.markers).test(line));
}

/** PR description without HTML comments (the PR template's guidance mentions the skip marker; it must not count). */
const prBody = () => (process.env.PR_BODY ?? "").replace(/<!--[\s\S]*?-->/g, "");

function main() {
  const base = process.argv[2] ?? DEFAULT_BASE;
  const tests = readStack()?.tests;
  if (!tests) {
    console.log("stack.json declares no tests: skipping check.");
    return;
  }
  const fixes = lines(git("log", "--format=%s", `${base}..HEAD`)).filter((subject) => FIX_COMMIT.test(subject));
  if (!fixes.length) {
    console.log("✓ No fix commits: regression test not required.");
    return;
  }
  if (touchesTests({ base, tests })) {
    console.log(`✓ ${fixes.length} fix commits, tests added/changed.`);
    return;
  }
  if (prBody().includes(SKIP_MARKER)) {
    console.log(`! ${fixes.length} fix commits without tests, PR description says ${SKIP_MARKER}: allowed.`);
    return;
  }
  console.error(
    [
      `✗ Fix commits but no tests added/changed against ${base}:`,
      ...fixes.map((subject) => `  - ${subject}`),
      "Add a test that reproduces the bug (docs/12 section 5). If the fix cannot be tested (text, config), write",
      `"${SKIP_MARKER}" with a reason in the PR description.`,
    ].join("\n"),
  );
  process.exit(1);
}

main();
