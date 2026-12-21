// Branch workflow (see docs/11-git-workflow.md, teamwork: docs/17-teamwork.md):
//   node scripts/git-flow.mjs start feat feature-name     → create branch feat/feature-name from the latest staging
//   node scripts/git-flow.mjs start feat --issue 42      → claim issue #42 (assign to yourself; if someone else has it,
//                                                          stop, add --take-over to take it over), branch feat/42-<title>
//   node scripts/git-flow.mjs ship [--draft]             → merge the latest staging into the branch, run commands.check if
//                                                          anything was merged, push the current branch to origin and
//                                                          open a PR into staging
//   node scripts/git-flow.mjs who <keyword>      → open branches, PRs, issues that touch files/functions matching keyword
//   node scripts/git-flow.mjs release                    → open a PR staging → main to release
// A stack can define a shortcut (e.g. pnpm git:start) that calls this file.
import { execFileSync, spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { readStack, ROOT } from "./lib/stack.mjs";

const BRANCH_TYPES = ["feat", "fix", "chore", "docs", "refactor"];
const INTEGRATION_BRANCH = "staging";
const PRODUCTION_BRANCH = "main";
const PROTECTED = [INTEGRATION_BRANCH, PRODUCTION_BRANCH];
/** A branch with no new commit for more than this many days counts as abandoned: others may take over (docs/17 section 1). */
const STALE_DAYS = 7;
const DAY_SECONDS = 86_400;
const MAX_SLUG_LENGTH = 40;
/** Flags of the form `--name value`; all other flags are on/off. */
const VALUE_FLAGS = ["issue"];

class FlowError extends Error {}

function fail(message) {
  throw new FlowError(message);
}

/** Run a command and return stdout. On error, turn it into a short message instead of a stack trace. */
function capture(cmd, args) {
  try {
    return execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  } catch (error) {
    const stderr = error instanceof Error && "stderr" in error ? String(error.stderr).trim() : "";
    return fail(`Command "${cmd} ${args.join(" ")}" failed${stderr ? `:\n${stderr}` : "."}`);
  }
}

function run(cmd, args) {
  try {
    execFileSync(cmd, args, { stdio: "inherit" });
  } catch {
    fail(`Command "${cmd} ${args.join(" ")}" failed (see the output above).`);
  }
}

const git = (...args) => capture("git", args);

function hasRemote() {
  return git("remote").split("\n").includes("origin");
}

function hasGh() {
  try {
    execFileSync("gh", ["--version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

function branchExists(name) {
  try {
    execFileSync("git", ["show-ref", "--verify", "--quiet", `refs/heads/${name}`]);
    return true;
  } catch {
    return false;
  }
}

/** Strips accents, e.g. "Đăng nhập Google" → "dang-nhap-google" */
function slugify(text) {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Date in Vietnam time (before 7 a.m. the UTC date is still yesterday). */
function todayInVietnam() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
}

function openPrUrl({ head, base }) {
  return capture("gh", [
    "pr",
    "list",
    "--head",
    head,
    "--base",
    base,
    "--state",
    "open",
    "--json",
    "url",
    "--jq",
    ".[0].url",
  ]);
}

/** `["feat", "--issue", "42", "--take-over"]` → `{ positional: ["feat"], flags: { issue: "42", "take-over": true } }` */
export function parseArgs(args) {
  const positional = [];
  const flags = {};
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (!arg.startsWith("--")) {
      positional.push(arg);
      continue;
    }
    const name = arg.slice(2);
    if (VALUE_FLAGS.includes(name)) {
      flags[name] = args[index + 1];
      index += 1;
    } else {
      flags[name] = true;
    }
  }
  return { positional, flags };
}

/** Issue number at the start of the branch name: `feat/42-login` → 42. Branch without an issue → undefined. */
export function issueFromBranch(branch) {
  const match = /^[a-z]+\/(\d+)-/.exec(branch);
  return match ? Number(match[1]) : undefined;
}

/**
 * Requirement code of an issue in team mode (docs/17 section 2): "REQ-" + issue number padded to 3 digits. Do not
 * write a sample code with digits here: check-docs scans this file too and would demand that code exist in docs/10.
 */
export function requestId(issue) {
  return `REQ-${String(issue).padStart(3, "0")}`;
}

function ghJson(args) {
  try {
    return JSON.parse(execFileSync("gh", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }));
  } catch {
    return undefined;
  }
}

function parseIssue(value) {
  const issue = Number(value);
  if (!Number.isInteger(issue) || issue <= 0) fail(`--issue needs an issue number, e.g. --issue 42 (got "${value}").`);
  return issue;
}

/**
 * Claim an issue: assign it to yourself so the whole team sees who is working on it. If someone else has it, stop,
 * unless --take-over is given (you asked them in the issue, or their branch has had no commit for STALE_DAYS days).
 * Returns the issue title (for the branch name).
 */
function claimIssue(issue, takeOver) {
  if (!hasGh()) {
    console.log(`! GitHub CLI (gh) is not installed: assign issue #${issue} to yourself on GitHub.`);
    return "";
  }
  const data = ghJson(["issue", "view", String(issue), "--json", "state,title,assignees"]);
  if (!data) fail(`Cannot read issue #${issue} (wrong number, or not logged in with gh auth login).`);
  if (data.state !== "OPEN") fail(`Issue #${issue} is closed.`);
  const me = capture("gh", ["api", "user", "--jq", ".login"]);
  const others = data.assignees.map((assignee) => assignee.login).filter((login) => login !== me);
  if (others.length && !takeOver) {
    fail(
      `Issue #${issue} is claimed by ${others.map((login) => `@${login}`).join(", ")}. See how far they got: ` +
        `node scripts/git-flow.mjs who ${issue}-. Ask them in the issue first; once agreed, or if their branch ` +
        `has had no commit for ${STALE_DAYS} days, run again with --take-over (docs/17 section 1).`,
    );
  }
  const removed = others.flatMap((login) => ["--remove-assignee", login]);
  capture("gh", ["issue", "edit", String(issue), "--add-assignee", "@me", ...removed]);
  if (others.length) {
    const mentions = others.map((login) => `@${login}`).join(", ");
    capture("gh", ["issue", "comment", String(issue), "--body", `@${me} took over this work from ${mentions}.`]);
  }
  console.log(`✓ Claimed issue #${issue}: ${data.title}`);
  return data.title;
}

function start(args) {
  const {
    positional: [type, ...words],
    flags,
  } = parseArgs(args);
  if (!BRANCH_TYPES.includes(type)) fail(`Branch type must be one of: ${BRANCH_TYPES.join(", ")}`);
  const issue = flags.issue === undefined ? undefined : parseIssue(flags.issue);
  if (!issue && readStack()?.team) {
    console.log("! Team project: claim work through an issue (--issue <number>) so others know (docs/17 section 1).");
  }
  const named = slugify(words.join(" "));
  if (!named && !issue) fail("Missing branch name. Example: node scripts/git-flow.mjs start feat google-login");
  if (named) {
    const early = `${type}/${issue ? `${issue}-` : ""}${named}`;
    if (branchExists(early)) fail(`Branch ${early} already exists. Switch to it with: git switch ${early}`);
  }

  const title = issue ? claimIssue(issue, Boolean(flags["take-over"])) : "";
  const slug = named || slugify(title).slice(0, MAX_SLUG_LENGTH).replace(/-+$/, "");
  if (!slug) fail("Missing branch name (could not get the issue title). Add a name after the branch type.");
  const branch = `${type}/${issue ? `${issue}-` : ""}${slug}`;
  if (branchExists(branch)) fail(`Branch ${branch} already exists. Switch to it with: git switch ${branch}`);

  if (hasRemote()) {
    git("fetch", "origin", INTEGRATION_BRANCH);
    run("git", ["switch", "-c", branch, `origin/${INTEGRATION_BRANCH}`]);
  } else {
    run("git", ["switch", "-c", branch, INTEGRATION_BRANCH]);
  }
  console.log(`✓ On branch ${branch} (from ${INTEGRATION_BRANCH})`);
  if (issue) {
    console.log(
      `  Requirement code: ${requestId(issue)}. After the first commit, run "ship --draft" so the team sees what you are changing.`,
    );
  }
}

function isAncestor(ancestor, commit) {
  try {
    execFileSync("git", ["merge-base", "--is-ancestor", ancestor, commit], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

function refExists(ref) {
  try {
    execFileSync("git", ["rev-parse", "--verify", "--quiet", ref], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

/**
 * Merge the latest staging into the branch before pushing, so conflicts show up (and get resolved) locally instead of
 * waiting on the PR. Merge, not rebase: rebase forces a force push, and force push is blocked (docs/11 section 5).
 * On conflict, stop and list the files; the agent resolves them per docs/11 section 5, commits, and runs ship again.
 */
function mergeIntegration() {
  const target = `origin/${INTEGRATION_BRANCH}`;
  git("fetch", "origin", INTEGRATION_BRANCH);
  if (isAncestor(target, "HEAD")) return;
  try {
    execFileSync("git", ["merge", "--no-edit", target], { stdio: "inherit" });
  } catch {
    const conflicted = git("diff", "--name-only", "--diff-filter=U");
    if (!conflicted) fail(`Merging ${target} failed (see the output above).`);
    fail(
      `Merging ${target} has conflicts in:\n  ${conflicted.split("\n").join("\n  ")}\n` +
        `Resolve per docs/11 section 5 (keep the intent of both sides), "git add" each file, "git commit --no-edit", ` +
        `then run ship again: ship runs commands.check before pushing. To abandon this merge: git merge --abort.`,
    );
  }
}

/**
 * The commits about to be pushed include a merge commit (clean staging merge, or a just-resolved conflict): code from
 * both sides has never run together, so run commands.check before pushing. Without a merge, skip it (the Stop hook
 * and CI already checked).
 */
function checkMergedCode(branch) {
  const base = refExists(`origin/${branch}`) ? `origin/${branch}` : `origin/${INTEGRATION_BRANCH}`;
  if (!git("rev-list", "--merges", `${base}..HEAD`)) return;
  const check = readStack()?.commands?.check;
  if (!check) return;
  console.log(`Branch has a merge commit from ${INTEGRATION_BRANCH}: running commands.check before pushing (${check})`);
  // The command comes from the repo's own stack.json (not outside input) and is a shell command line (has &&), so
  // run it through the shell like the Stop hook (scripts/hooks/stop-check.mjs).
  const result = spawnSync(check, { cwd: ROOT, stdio: "inherit", shell: true });
  if (result.status !== 0) {
    fail(
      `commands.check is red after merging ${INTEGRATION_BRANCH}. Fix the root cause (the merge may bring new ` +
        `dependencies: run commands.install), commit, then run ship again. Nothing was pushed.`,
    );
  }
}

function ship(args) {
  const { flags } = parseArgs(args);
  const branch = git("branch", "--show-current");
  if (!branch) fail("In detached HEAD state. Switch to a feature branch first.");
  if (PROTECTED.includes(branch))
    fail(`Do not push directly to ${branch}. Create a branch with node scripts/git-flow.mjs start first.`);
  if (refExists("MERGE_HEAD"))
    fail(`A merge is in progress (conflicts remain). Resolve, "git add", "git commit --no-edit", then run ship again.`);
  if (git("status", "--porcelain")) fail("There are uncommitted changes. Commit them, then run again.");
  if (!hasRemote()) fail("No origin remote. Run: git remote add origin <repo-url>");

  mergeIntegration();
  checkMergedCode(branch);
  run("git", ["push", "-u", "origin", "HEAD"]);
  if (!hasGh()) {
    console.log(`GitHub CLI (gh) is not installed: open a PR into ${INTEGRATION_BRANCH} on GitHub yourself.`);
    return;
  }
  const existing = openPrUrl({ head: branch, base: INTEGRATION_BRANCH });
  if (existing) {
    console.log(`✓ Updated PR: ${existing}`);
    return;
  }
  git("fetch", "origin", INTEGRATION_BRANCH);
  if (!git("rev-list", `origin/${INTEGRATION_BRANCH}..HEAD`)) {
    fail(`Branch ${branch} has no new commits compared to ${INTEGRATION_BRANCH}.`);
  }
  run("gh", ["pr", "create", "--base", INTEGRATION_BRANCH, "--fill", ...(flags.draft ? ["--draft"] : [])]);
  linkIssue(branch);
  if (flags.draft) console.log(`  Draft PR: when the work is done, run "gh pr ready" to ask for review.`);
}

/** Branch tied to an issue (feat/42-…): add "Closes #42" to the PR so the issue closes on merge and shows the PR. */
function linkIssue(branch) {
  const issue = issueFromBranch(branch);
  if (!issue) return;
  const body = capture("gh", ["pr", "view", "--json", "body", "--jq", ".body"]);
  const closing = `Closes #${issue}`;
  if (body.includes(closing)) return;
  capture("gh", ["pr", "edit", "--body", `${body}\n\n${closing}`.trim()]);
}

/**
 * Files matching a keyword in a diff (`git diff -U0`): match by path (case-insensitive), or by added/removed code lines
 * and hunk headers (enclosing function name) that contain the keyword (case-sensitive, like function names in code).
 * @returns {{ file: string, by: "path" | "code" }[]}
 */
export function matchDiff(diff, keyword) {
  const needle = keyword.toLowerCase();
  const found = new Map();
  let file = "";
  for (const line of diff.split("\n")) {
    const header = /^diff --git a\/.+ b\/(.+)$/.exec(line);
    if (header) {
      file = header[1];
      if (file.toLowerCase().includes(needle)) found.set(file, "path");
      continue;
    }
    if (!file || found.has(file) || line.startsWith("+++") || line.startsWith("---")) continue;
    if (/^[+\-@]/.test(line) && line.includes(keyword)) found.set(file, "code");
  }
  return [...found].map(([path, by]) => ({ file: path, by }));
}

/** Branches on origin not yet merged into staging, with the author and time of the last commit. */
function openBranches(base) {
  const lines = git(
    "for-each-ref",
    "--format=%(refname:short)|%(committerdate:unix)|%(authorname)",
    "refs/remotes/origin",
  ).split("\n");
  const skip = new Set(["origin", "origin/HEAD", ...PROTECTED.map((name) => `origin/${name}`)]);
  return lines
    .filter(Boolean)
    .map((line) => {
      const [ref, time, author] = line.split("|");
      return { ref, name: ref.replace(/^origin\//, ""), time: Number(time), author };
    })
    .filter(({ ref }) => !skip.has(ref) && git("rev-list", "--count", `${base}..${ref}`) !== "0");
}

function describeAge(time) {
  const days = Math.floor((Date.now() / 1000 - time) / DAY_SECONDS);
  const age = days === 0 ? "today" : `${days} days ago`;
  return days > STALE_DAYS ? `${age}, over ${STALE_DAYS} days: may be abandoned` : age;
}

/** Who is changing code matching the keyword: unmerged branches (with PR if any), and claimed issues with a matching title. */
function whoIsWorking(args) {
  const keyword = args.join(" ").trim();
  if (!keyword) fail('Missing keyword. Example: who src/features/cart, who calculateTotal, who "42-"');
  if (!hasRemote()) fail("No origin remote: there are no other people's branches to look at.");
  git("fetch", "--prune", "--quiet", "origin");
  const base = refExists(`origin/${INTEGRATION_BRANCH}`)
    ? `origin/${INTEGRATION_BRANCH}`
    : `origin/${PRODUCTION_BRANCH}`;
  const gh = hasGh();
  const prs = new Map(
    (
      (gh &&
        ghJson(["pr", "list", "--state", "open", "--limit", "200", "--json", "number,author,isDraft,headRefName"])) ||
      []
    ).map((pr) => [pr.headRefName, pr]),
  );

  const hits = openBranches(base).flatMap((branch) => {
    const byName = branch.name.toLowerCase().includes(keyword.toLowerCase());
    const files = matchDiff(git("diff", "-U0", `${base}...${branch.ref}`), keyword);
    return byName || files.length ? [{ ...branch, files }] : [];
  });
  const issues = gh
    ? (
        ghJson([
          "issue",
          "list",
          "--state",
          "open",
          "--search",
          `${keyword} in:title`,
          "--json",
          "number,title,assignees",
        ]) ?? []
      ).filter((issue) => issue.assignees.length)
    : [];

  if (!hits.length && !issues.length) {
    console.log(`✓ No open branch or issue touches "${keyword}".`);
    return;
  }
  for (const hit of hits) {
    const pr = prs.get(hit.name);
    const owner = pr ? `@${pr.author.login}` : hit.author;
    const prText = pr ? `PR #${pr.number}${pr.isDraft ? " (draft)" : ""}` : "no PR";
    console.log(`• ${hit.name}  ${owner}  ${prText}  last commit ${describeAge(hit.time)}`);
    for (const { file, by } of hit.files) console.log(`    ${file}  (matches ${by})`);
  }
  for (const issue of issues) {
    const owners = issue.assignees.map((assignee) => `@${assignee.login}`).join(", ");
    console.log(`• Issue #${issue.number} ${issue.title}  claimed by ${owners}`);
  }
  console.log(
    "Overlaps what you plan to change: ask that person first, then split the work or wait for their merge (docs/17 section 3).",
  );
}

function release() {
  if (!hasRemote()) fail("No origin remote.");
  if (!hasGh()) fail("GitHub CLI (gh) is required to open the release PR.");
  const existing = openPrUrl({ head: INTEGRATION_BRANCH, base: PRODUCTION_BRANCH });
  if (existing) {
    console.log(`✓ A release PR is already open: ${existing}`);
    return;
  }
  run("gh", [
    "pr",
    "create",
    "--base",
    PRODUCTION_BRANCH,
    "--head",
    INTEGRATION_BRANCH,
    "--title",
    `Release ${todayInVietnam()}`,
    "--body",
    "Ship the changes tested on staging to production. See docs/10-requirements-log.md for the related requirements.",
  ]);
}

const COMMANDS = { start, ship, release, who: whoIsWorking };

function main() {
  const [command, ...rest] = process.argv.slice(2);
  try {
    const handler = COMMANDS[command];
    if (!handler) {
      fail("Commands: start <type> <name> [--issue <number>] | ship [--draft] | who <keyword> | release");
    }
    handler(rest);
  } catch (error) {
    if (!(error instanceof FlowError)) throw error;
    console.error(`✗ ${error.message}`);
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
