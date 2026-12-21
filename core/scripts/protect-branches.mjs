// Enable protection for main and staging on GitHub (ruleset), a guard the local pre-push hook cannot replace: the hook
// can be bypassed (not installed, agent running in the cloud, `--no-verify`), the ruleset cannot (docs/11 section 6).
//   node scripts/protect-branches.mjs              create or update the ruleset "protect-main-staging"
//   node scripts/protect-branches.mjs --checks "check,traceability"   also require these CI jobs green before merge
//   node scripts/protect-branches.mjs --code-owners   PRs touching areas in .github/CODEOWNERS need code owner approval.
//     Enable only when the team has at least 2 people: GitHub does not let authors approve their own PRs, so working
//     alone no PR could be merged.
// Needs GitHub CLI (gh) logged in with repo admin rights. Private repos on GitHub Free have no rulesets (API returns
// 403): the script then says so and the pre-push hook remains the only guard.
import { spawnSync } from "node:child_process";
import { ROOT } from "./lib/stack.mjs";

const RULESET_NAME = "protect-main-staging";
/**
 * Ruleset name in old template versions: if found, update (and rename) it instead of creating a second ruleset. The
 * string is split so the template's rename table (renames.mjs) does not rename this old name when migrating a project.
 */
const LEGACY_NAMES = ["bao-ve-" + "main-staging"];

function gh(args, input) {
  const result = spawnSync("gh", args, { cwd: ROOT, encoding: "utf8", input });
  if (result.error) {
    console.error("✗ GitHub CLI (gh) is required: https://cli.github.com, then `gh auth login`.");
    process.exit(1);
  }
  return result;
}

function requiredChecks() {
  const index = process.argv.indexOf("--checks");
  if (index === -1) return [];
  return (process.argv[index + 1] ?? "")
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean);
}

function buildRuleset({ checks, codeOwners }) {
  const rules = [
    { type: "deletion" },
    { type: "non_fast_forward" },
    {
      type: "pull_request",
      parameters: {
        required_approving_review_count: codeOwners ? 1 : 0,
        dismiss_stale_reviews_on_push: true,
        require_code_owner_review: codeOwners,
        require_last_push_approval: false,
        required_review_thread_resolution: false,
      },
    },
  ];
  if (checks.length) {
    rules.push({
      type: "required_status_checks",
      parameters: {
        strict_required_status_checks_policy: false,
        required_status_checks: checks.map((context) => ({ context })),
      },
    });
  }
  return {
    name: RULESET_NAME,
    target: "branch",
    enforcement: "active",
    // Nobody may bypass, not even admins and bots: an agent running with the user's token is blocked too.
    bypass_actors: [],
    conditions: { ref_name: { include: ["refs/heads/main", "refs/heads/staging"], exclude: [] } },
    rules,
  };
}

function main() {
  const repo = gh(["repo", "view", "--json", "nameWithOwner", "--jq", ".nameWithOwner"]).stdout.trim();
  if (!repo) {
    console.error("✗ Cannot determine the GitHub repo (did you run `git remote add origin` and `gh auth login`?).");
    process.exit(1);
  }
  const names = JSON.stringify([RULESET_NAME, ...LEGACY_NAMES]);
  const list = gh([
    "api",
    `repos/${repo}/rulesets`,
    "--jq",
    `[.[] | select(.name as $name | ${names} | index($name))] | .[0].id // empty`,
  ]);
  if (list.status !== 0) {
    const plan = /Upgrade to GitHub Pro|403/.test(list.stderr);
    console.error(
      plan
        ? "✗ The current GitHub plan has no rulesets for private repos (needs GitHub Pro/Team or a public repo).\n" +
            "  Remaining guards: the local pre-push hook and deny rules in .claude/settings.json (docs/11 section 5)."
        : `✗ Cannot read rulesets: ${list.stderr.trim()}`,
    );
    process.exit(1);
  }
  const existingId = list.stdout.trim();
  const codeOwners = process.argv.includes("--code-owners");
  const body = JSON.stringify(buildRuleset({ checks: requiredChecks(), codeOwners }));
  const args = existingId
    ? ["api", "-X", "PUT", `repos/${repo}/rulesets/${existingId}`, "--input", "-"]
    : ["api", "-X", "POST", `repos/${repo}/rulesets`, "--input", "-"];
  const result = gh(args, body);
  if (result.status !== 0) {
    console.error(`✗ Cannot write ruleset: ${result.stderr.trim()}`);
    process.exit(1);
  }
  console.log(`✓ ${existingId ? "Updated" : "Created"} ruleset "${RULESET_NAME}" for main and staging of ${repo}.`);
  if (codeOwners) console.log("✓ PRs touching areas in .github/CODEOWNERS need code owner approval.");
}

main();
