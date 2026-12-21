// Detect that a project has a second person (docs/17): at least 2 people with write access on GitHub, or at least 2
// different commit authors (excluding bots) in DAYS days. If so and stack.json does not enable "team" yet, open ONE
// issue reminding the project owner to switch to team mode, with a checklist. If an issue with label LABEL already
// exists (even closed: the project owner has decided), do not open another.
//   node scripts/detect-team.mjs          check and open the issue if needed (CI: .github/workflows/team.yml)
//   node scripts/detect-team.mjs --dry-run    only print the result, do not open an issue
// Needs gh logged in (CI uses GITHUB_TOKEN). If collaborators cannot be read, rely on commits only.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { readStack, ROOT } from "./lib/stack.mjs";

const DAYS = 90;
const LABEL = "team-mode";
// Do not filter on a bare "Claude" name: a real person may be called that. Claude's commits are recognized by email or
// the [bot] suffix.
const BOT = /\[bot\]|^dependabot|^github-actions|noreply@anthropic\.com/i;
const REQUEST_LOG = "docs/10-requirements-log.md";

/**
 * Number of real people in a list of commits `{ login?, name, email }`. One person often commits under several names
 * and emails (work machine, home machine, GitHub web): commits sharing a GitHub account, name or email are merged into
 * one person (connected components). `login` comes from the GitHub API and links even identities sharing neither name
 * nor email.
 * @returns {{ count: number, names: string[] }}
 */
export function countAuthors(commits) {
  const parent = new Map();
  const find = (node) => {
    while (parent.get(node) !== node) node = parent.get(node);
    return node;
  };
  const union = (first, second) => parent.set(find(second), find(first));
  const labels = new Map();
  for (const { login, name = "", email = "" } of commits) {
    if ([login ?? "", name, email].some((value) => BOT.test(value))) continue;
    const nodes = [
      login && `login:${login.toLowerCase()}`,
      name.trim() && `name:${name.trim().toLowerCase()}`,
      email.trim() && `email:${email.trim().toLowerCase()}`,
    ].filter(Boolean);
    if (!nodes.length) continue;
    for (const node of nodes) if (!parent.has(node)) parent.set(node, node);
    for (const node of nodes.slice(1)) union(nodes[0], node);
    labels.set(nodes[0], login ? `@${login}` : name.trim());
  }
  const people = new Map();
  for (const [node, label] of labels) {
    const root = find(node);
    if (!people.has(root) || label.startsWith("@")) people.set(root, label);
  }
  return { count: people.size, names: [...people.values()] };
}

/** Commits in DAYS days: via the GitHub API (with the author's account) if possible, else git log (name, email only). */
function recentCommits(repo) {
  const since = new Date(Date.now() - DAYS * 86_400_000).toISOString();
  const head = execFileSync("git", ["rev-parse", "HEAD"], { cwd: ROOT, encoding: "utf8" }).trim();
  // One JSON line per commit: --paginate runs --jq on each page (gh does not allow --slurp with --jq).
  const jq = ".[] | {login: .author.login, name: .commit.author.name, email: .commit.author.email} | tojson";
  const url = `repos/${repo}/commits?sha=${head}&since=${since}&per_page=100`;
  const api = repo ? tryGh(["api", "--paginate", url, "--jq", jq]) : undefined;
  if (api !== undefined) {
    return api
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line));
  }
  console.log("! Cannot read commits via the GitHub API: counting by name and email in git log (may overcount).");
  const log = execFileSync("git", ["log", `--since=${DAYS}.days`, "--format=%an|%ae"], { cwd: ROOT, encoding: "utf8" });
  return log
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [name, email] = line.split("|");
      return { name, email };
    });
}

/** People with write access, excluding bots. */
export function writers(collaborators) {
  return collaborators
    .filter((user) => user.type !== "Bot" && !BOT.test(user.login))
    .filter((user) => user.permissions?.push || user.permissions?.admin || user.permissions?.maintain)
    .map((user) => user.login);
}

/** "in progress" rows in docs/10: they must move to issues when team mode is enabled. */
export function openRequestRows(text) {
  return text.split("\n").filter((line) => /^\|\s*REQ-\d+/.test(line) && /\|\s*in progress\s*\|\s*$/.test(line));
}

export function issueBody({ logins, authors, rows, owner }) {
  const who = [
    logins.length >= 2 ? `- People with write access on GitHub: ${logins.map((login) => `@${login}`).join(", ")}` : "",
    authors.count >= 2 ? `- Commit authors in the last ${DAYS} days: ${authors.names.join(", ")}` : "",
  ].filter(Boolean);
  const moved = rows.length
    ? ["  Current in-progress rows:", "", ...rows.map((row) => `  ${row}`), ""]
    : ["  (There are no in-progress rows right now.)"];
  return [
    `${owner ? `@${owner} ` : ""}The project now has at least 2 people. Consider switching to team mode (docs/17-teamwork.md).`,
    "",
    "**Detected:**",
    ...who,
    "",
    "**Checklist** (you can ask the agent to do it, one commit per step on a branch):",
    "",
    '- [ ] Add `"team": true` to `stack.json`.',
    "- [ ] Turn each `in progress` row in `docs/10-requirements-log.md` into an issue (note the old REQ code in the issue), assigned to the person working on it.",
    ...moved,
    "- [ ] Add new people to `.github/CODEOWNERS` for the areas they own.",
    '- [ ] Require code owner approval on PRs: `node scripts/protect-branches.mjs --code-owners --checks "<CI job>"`.',
    "- [ ] New people: read `docs/17`, run `commands.install` (installs git hooks), claim work with `git-flow.mjs start <type> --issue <number>`.",
    "",
    "Not switching: close this issue and you will not be reminded again.",
  ].join("\n");
}

function gh(args) {
  return execFileSync("gh", args, { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
}

function tryGh(args) {
  try {
    return gh(args);
  } catch {
    return undefined;
  }
}

function main() {
  if (readStack()?.team) {
    console.log("✓ stack.json already enables team: no check needed.");
    return;
  }
  const repo = tryGh(["repo", "view", "--json", "nameWithOwner", "--jq", ".nameWithOwner"]);
  const authors = countAuthors(recentCommits(repo));
  const collaborators = repo ? tryGh(["api", `repos/${repo}/collaborators?per_page=100`]) : undefined;
  const logins = collaborators ? writers(JSON.parse(collaborators)) : [];
  if (!collaborators) console.log("! Cannot read GitHub collaborators: relying on commit authors only.");

  console.log(`People with write access: ${logins.length}. Commit authors in ${DAYS} days: ${authors.count}.`);
  if (logins.length < 2 && authors.count < 2) {
    console.log("✓ One-person project: keeping the current mode.");
    return;
  }
  if (process.argv.includes("--dry-run") || !repo) {
    console.log("! At least 2 people: consider enabling team (docs/17).");
    return;
  }
  if (tryGh(["issue", "list", "--state", "all", "--label", LABEL, "--json", "number", "--jq", ".[0].number"])) {
    console.log(`✓ An issue labeled ${LABEL} already exists (open or closed): not opening another.`);
    return;
  }
  tryGh(["label", "create", LABEL, "--color", "5319E7", "--description", "Switch the project to team mode"]);
  const owner = repo.split("/")[0];
  const logFile = path.join(ROOT, REQUEST_LOG);
  const rows = existsSync(logFile) ? openRequestRows(readFileSync(logFile, "utf8")) : [];
  const url = gh([
    "issue",
    "create",
    "--title",
    "The project has a second person: switch to team mode",
    "--label",
    LABEL,
    "--body",
    issueBody({ logins, authors, rows, owner }),
  ]);
  console.log(`✓ Opened issue: ${url}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
