// Test phần đếm người của core/scripts/phat-hien-nhom.mjs. Chạy: node --test tools/*.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { countAuthors, issueBody, openRequestRows, writers } from "../core/scripts/phat-hien-nhom.mjs";

/** `"Tên|email"` hoặc `"login:Tên|email"` → commit như recentCommits trả về. */
const commits = (...lines) =>
  lines.map((line) => {
    const [who, email] = line.split("|");
    const [login, name] = who.includes(":") ? who.split(":") : [null, who];
    return { login, name, email };
  });

test("countAuthors: chung tên hoặc chung email là một người", () => {
  const { count } = countAuthors(
    commits("Lan|lan@congty.vn", "Lan|123+lan@users.noreply.github.com", "Nguyen Lan|lan@congty.vn"),
  );
  assert.equal(count, 1);
});

test("countAuthors: khác cả tên lẫn email nhưng cùng tài khoản GitHub là một người", () => {
  // Tái hiện: một người commit dưới 3 danh tính, git log thấy 2 người, API GitHub gắn cả ba về một tài khoản.
  const result = countAuthors(
    commits(
      "hung:King Felix|hung@truong.edu.vn",
      "hung:Lam Tien Hung|hung@truong.edu.vn",
      "hung:Tien Hung|hung93@gmail.com",
    ),
  );
  assert.deepEqual(result, { count: 1, names: ["@hung"] });
});

test("countAuthors: bỏ bot (dependabot, github-actions, claude)", () => {
  const { count } = countAuthors(
    commits(
      "Lan|lan@congty.vn",
      "dependabot[bot]:dependabot[bot]|49699333+dependabot[bot]@users.noreply.github.com",
      "github-actions[bot]|41898282+github-actions[bot]@users.noreply.github.com",
      "claude[bot]|209825114+claude[bot]@users.noreply.github.com",
      "Claude|noreply@anthropic.com",
    ),
  );
  assert.equal(count, 1);
});

test("countAuthors: hai người khác tài khoản, tên, email là hai", () => {
  const result = countAuthors(commits("lan:Lan|lan@congty.vn", "Minh|minh@congty.vn", "lan:Lan|lan@congty.vn"));
  assert.deepEqual(result, { count: 2, names: ["@lan", "Minh"] });
});

test("writers: chỉ tính người có quyền ghi, bỏ bot và người chỉ đọc", () => {
  const logins = writers([
    { login: "lan", type: "User", permissions: { admin: true, push: true } },
    { login: "minh", type: "User", permissions: { push: true } },
    { login: "khach", type: "User", permissions: { pull: true } },
    { login: "renovate[bot]", type: "Bot", permissions: { push: true } },
  ]);
  assert.deepEqual(logins, ["lan", "minh"]);
});

test("openRequestRows: chỉ lấy dòng YC đang làm của docs/10", () => {
  const rows = openRequestRows(
    [
      "| Mã | Ngày | … |",
      "| YC-002 | 2026-12-01 | Lọc | | feat/loc | đang làm |",
      "| YC-001 | x | y | | | xong |",
    ].join("\n"),
  );
  assert.deepEqual(rows, ["| YC-002 | 2026-12-01 | Lọc | | feat/loc | đang làm |"]);
});

test("issueBody: nhắc chủ dự án, liệt kê người phát hiện và dòng cần chuyển sang issue", () => {
  const body = issueBody({
    logins: ["lan", "minh"],
    authors: { count: 1, names: ["Lan"] },
    rows: ["| YC-002 | … | đang làm |"],
    owner: "lan",
  });
  assert.match(body, /^@lan /);
  assert.match(body, /@lan, @minh/);
  assert.doesNotMatch(body, /Tác giả commit/);
  assert.match(body, /\| YC-002 \| … \| đang làm \|/);
  assert.match(body, /"lamNhom": true/);
});
