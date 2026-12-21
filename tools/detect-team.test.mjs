// Tests for the people counting in core/scripts/detect-team.mjs. Run: node --test tools/*.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { countAuthors, issueBody, openRequestRows, writers } from "../core/scripts/detect-team.mjs";

/** `"Name|email"` or `"login:Name|email"` → a commit as recentCommits returns it. */
const commits = (...lines) =>
  lines.map((line) => {
    const [who, email] = line.split("|");
    const [login, name] = who.includes(":") ? who.split(":") : [null, who];
    return { login, name, email };
  });

test("countAuthors: same name or same email is one person", () => {
  const { count } = countAuthors(
    commits("Lan|lan@company.com", "Lan|123+lan@users.noreply.github.com", "Nguyen Lan|lan@company.com"),
  );
  assert.equal(count, 1);
});

test("countAuthors: different name and email but the same GitHub account is one person", () => {
  // Reproduces: one person commits under 3 identities, git log sees 2 people, the GitHub API ties all three to one account.
  const result = countAuthors(
    commits("hung:King Felix|hung@school.edu", "hung:Lam Tien Hung|hung@school.edu", "hung:Tien Hung|hung93@gmail.com"),
  );
  assert.deepEqual(result, { count: 1, names: ["@hung"] });
});

test("countAuthors: excludes bots (dependabot, github-actions, claude)", () => {
  const { count } = countAuthors(
    commits(
      "Lan|lan@company.com",
      "dependabot[bot]:dependabot[bot]|49699333+dependabot[bot]@users.noreply.github.com",
      "github-actions[bot]|41898282+github-actions[bot]@users.noreply.github.com",
      "claude[bot]|209825114+claude[bot]@users.noreply.github.com",
      "Claude|noreply@anthropic.com",
    ),
  );
  assert.equal(count, 1);
});

test("countAuthors: two people with different accounts, names, emails are two", () => {
  const result = countAuthors(commits("lan:Lan|lan@company.com", "Minh|minh@company.com", "lan:Lan|lan@company.com"));
  assert.deepEqual(result, { count: 2, names: ["@lan", "Minh"] });
});

test("writers: counts only people with write access, excludes bots and read-only users", () => {
  const logins = writers([
    { login: "lan", type: "User", permissions: { admin: true, push: true } },
    { login: "minh", type: "User", permissions: { push: true } },
    { login: "guest", type: "User", permissions: { pull: true } },
    { login: "renovate[bot]", type: "Bot", permissions: { push: true } },
  ]);
  assert.deepEqual(logins, ["lan", "minh"]);
});

test("openRequestRows: takes only in-progress REQ rows of docs/10", () => {
  const rows = openRequestRows(
    [
      "| Code | Date | … |",
      "| REQ-002 | 2026-12-01 | Filter | | feat/filter | in progress |",
      "| REQ-001 | x | y | | | done |",
    ].join("\n"),
  );
  assert.deepEqual(rows, ["| REQ-002 | 2026-12-01 | Filter | | feat/filter | in progress |"]);
});

test("issueBody: mentions the project owner, lists who was detected and rows to move to issues", () => {
  const body = issueBody({
    logins: ["lan", "minh"],
    authors: { count: 1, names: ["Lan"] },
    rows: ["| REQ-002 | … | in progress |"],
    owner: "lan",
  });
  assert.match(body, /^@lan /);
  assert.match(body, /@lan, @minh/);
  assert.doesNotMatch(body, /Commit authors/);
  assert.match(body, /\| REQ-002 \| … \| in progress \|/);
  assert.match(body, /"team": true/);
});
