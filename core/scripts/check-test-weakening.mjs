// Blocks weakening checks to get a pass (docs/12 section 9): under pressure to "make it green", agents (and people)
// tend to delete or skip tests, add lint-disable comments, silence type errors, lower thresholds. This is the reverse
// of check-tests.mjs.
//   node scripts/check-test-weakening.mjs [base branch]     default origin/staging; CI passes the PR's target branch
// Errors (block the PR): total test cases decrease; skip/only/ignore added; lint-disable or type-check-disable comment added.
// Warnings (do not block, shown on the PR for careful review): changes to test, lint, type, mutation or CI config.
// Intentional (removing a duplicate test, disabling a rule for a reason): write "[relax checks]" with a reason in the
// PR description (env var PR_BODY).
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { readStack, ROOT } from "./lib/stack.mjs";

const DEFAULT_BASE = "origin/staging";
const SKIP_MARKER = "[relax checks]";
const SELF = "scripts/check-test-weakening.mjs";
const IGNORED_FILE =
  /(?:\.md$|^docs\/|(?:^|\/)(?:package-lock\.json|pnpm-lock\.yaml|Cargo\.lock|packages\.lock\.json)$)/;
// Warning-suppression lines written by code generators, not by people: ignore only that exact line, in that exact
// file type. `dotnet ef migrations add` writes this line into every Designer and ModelSnapshot file (dotnet-postgres stack).
const GENERATED_SUPPRESSIONS = [
  {
    file: /(?:^|\/)Migrations\/[^/]+(?:\.Designer|ModelSnapshot)\.cs$/,
    line: /^\s*#pragma warning disable 612, 618\s*$/,
  },
];
const isGeneratedSuppression = (file, line) =>
  GENERATED_SUPPRESSIONS.some((generated) => generated.file.test(file) && generated.line.test(line));

const TEST_CASE = [
  /^\s*(?:it|test)(?:\.(?:each|concurrent)\b[^(]*)?\s*\(/,
  /#\[(?:tokio::)?test\]/,
  /^\s*(?:async\s+)?def test_/,
  /\[(?:Fact|Theory)\b/,
];
const SKIPPED_TEST = [
  /\b(?:it|test|describe)\.(?:skip|only|fixme)\b/,
  /\b(?:xit|xtest|xdescribe|fit|fdescribe)\s*\(/,
  /#\[ignore\b/,
  /@pytest\.mark\.(?:skip|xfail)|@unittest\.skip/,
  /\[(?:Fact|Theory)\s*\([^)]*\bSkip(?:When|Unless)?\s*=|\bAssert\.Skip(?:When|Unless)?\s*\(/,
];
const SUPPRESSION = [
  /eslint-disable/,
  /@ts-(?:ignore|nocheck|expect-error)/,
  /#!?\[allow\(/,
  /#\s*(?:noqa|type:\s*ignore)/,
  /\b(?:istanbul|c8|v8) ignore\b/,
  /biome-ignore/,
  /#pragma\s+warning\s+disable/,
  /\[(?:assembly:\s*)?SuppressMessage\(/,
  /<NoWarn>/,
];
const CHECK_CONFIG =
  /(?:^|\/)(?:(?:stryker|vitest|playwright|eslint|jest)\.config\.[a-z]+|\.eslintrc[^/]*|tsconfig[^/]*\.json|\.?clippy\.toml|rustfmt\.toml|mutants\.toml|\.prettierrc[^/]*|\.gitleaks\.toml|pyproject\.toml|stack\.json|\.editorconfig|\.globalconfig|Directory\.Build\.(?:props|targets)|stryker-config\.json|global\.json)$|^\.github\/workflows\//;

const git = (...args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });

/** Added and removed lines per file, comparing the merge base with the working tree (includes local uncommitted changes). */
function diffByFile(base) {
  const mergeBase = git("merge-base", base, "HEAD").trim();
  const files = new Map();
  let current;
  for (const line of git("diff", "--unified=0", "--no-color", "-M", mergeBase).split("\n")) {
    const header = /^diff --git a\/(.+) b\/(.+)$/.exec(line);
    if (header) {
      current = { added: [], removed: [] };
      files.set(header[2], current);
    } else if (current && line.startsWith("+") && !line.startsWith("+++")) current.added.push(line.slice(1));
    else if (current && line.startsWith("-") && !line.startsWith("---")) current.removed.push(line.slice(1));
  }
  return files;
}

const matchesAny = (patterns) => (line) => patterns.some((pattern) => pattern.test(line));

export function analyze(files, testCasePatterns) {
  const isTestCase = matchesAny(testCasePatterns);
  const errors = [];
  const warnings = [];
  let netCases = 0;
  for (const [file, { added, removed }] of files) {
    if (file === SELF || IGNORED_FILE.test(file)) continue;
    netCases += added.filter(isTestCase).length - removed.filter(isTestCase).length;
    for (const line of added.filter(matchesAny(SKIPPED_TEST)))
      errors.push({ file, message: `skip/only added: ${line.trim()}` });
    for (const line of added.filter(matchesAny(SUPPRESSION)).filter((line) => !isGeneratedSuppression(file, line)))
      errors.push({ file, message: `check-disabling comment added: ${line.trim()}` });
    if (CHECK_CONFIG.test(file))
      warnings.push({
        file,
        message: "check config changed: review whether thresholds were lowered or rules disabled",
      });
  }
  if (netCases < 0)
    errors.unshift({ file: "", message: `total test cases decreased by ${-netCases} against the base branch` });
  return { errors, warnings };
}

function report({ errors, warnings }) {
  const annotate = process.env.GITHUB_ACTIONS === "true";
  for (const { file, message } of warnings) {
    console.log(annotate ? `::warning file=${file}::${message}` : `! ${file}: ${message}`);
  }
  for (const { file, message } of errors) {
    const where = file ? `${file}: ` : "";
    console.error(annotate && file ? `::error file=${file}::${message}` : `✗ ${where}${message}`);
  }
}

/** PR description without HTML comments (the PR template's guidance mentions the skip marker; it must not count). */
const prBody = () => (process.env.PR_BODY ?? "").replace(/<!--[\s\S]*?-->/g, "");

function main() {
  const base = process.argv[2] ?? DEFAULT_BASE;
  const markers = readStack()?.tests?.markers;
  const result = analyze(diffByFile(base), markers ? [...TEST_CASE, new RegExp(markers)] : TEST_CASE);
  report(result);
  if (!result.errors.length) {
    console.log("✓ No tests deleted or skipped, no checks disabled.");
    return;
  }
  if (prBody().includes(SKIP_MARKER)) {
    console.log(`! ${result.errors.length} relaxed checks, PR description says ${SKIP_MARKER}: allowed.`);
    return;
  }
  console.error(
    [
      `✗ ${result.errors.length} weakened checks against ${base}. Fix the root cause instead of deleting, skipping or disabling checks.`,
      `If intentional (duplicate test, unsuitable rule), write "${SKIP_MARKER}" with a reason in the PR description.`,
    ].join("\n"),
  );
  process.exitCode = 1;
}

// Runs when called directly; importing from a test only takes the functions.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
