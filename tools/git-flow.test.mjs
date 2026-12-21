// Test core/scripts/git-flow.mjs: hàm thuần, và lệnh ai-dang-lam trên repo git dựng tạm. Chạy: node --test tools/*.test.mjs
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

test("parseArgs: cờ có giá trị, cờ bật/tắt và tham số thường", () => {
  assert.deepEqual(parseArgs(["feat", "--issue", "42", "gio", "--nhan-lai"]), {
    positional: ["feat", "gio"],
    flags: { issue: "42", "nhan-lai": true },
  });
});

test("issueFromBranch: lấy số issue ở đầu tên nhánh, nhánh không gắn issue thì undefined", () => {
  assert.equal(issueFromBranch("feat/42-dang-nhap"), 42);
  assert.equal(issueFromBranch("feat/dang-nhap-2-buoc"), undefined);
  assert.equal(issueFromBranch("staging"), undefined);
});

test("requestId: đệm đủ 3 chữ số để khớp dạng mã YC của check-docs", () => {
  assert.equal(requestId(7), "YC-007");
  assert.equal(requestId(1234), "YC-1234");
});

const DIFF = [
  "diff --git a/src/gio-hang/tinh-tien.ts b/src/gio-hang/tinh-tien.ts",
  "--- a/src/gio-hang/tinh-tien.ts",
  "+++ b/src/gio-hang/tinh-tien.ts",
  "@@ -3 +3 @@ export function tinhTongTien(items: Item[]) {",
  "-  return 0;",
  "+  return sum(items);",
  "diff --git a/src/don-hang/tao.ts b/src/don-hang/tao.ts",
  "--- a/src/don-hang/tao.ts",
  "+++ b/src/don-hang/tao.ts",
  "@@ -1 +1 @@",
  "+const total = tinhTongTien(cart);",
  "diff --git a/README.md b/README.md",
  "+++ b/README.md",
  "+Không liên quan",
].join("\n");

test("matchDiff: khớp theo tên hàm trong tiêu đề hunk và dòng thêm/xóa", () => {
  assert.deepEqual(matchDiff(DIFF, "tinhTongTien"), [
    { file: "src/gio-hang/tinh-tien.ts", by: "code" },
    { file: "src/don-hang/tao.ts", by: "code" },
  ]);
});

test("matchDiff: khớp theo đường dẫn không phân biệt hoa thường, mỗi file một lần", () => {
  assert.deepEqual(matchDiff(DIFF, "SRC/GIO-HANG"), [{ file: "src/gio-hang/tinh-tien.ts", by: "đường dẫn" }]);
});

test("matchDiff: dòng tiêu đề file (+++/---) không tính là code", () => {
  assert.deepEqual(matchDiff(DIFF, "README"), [{ file: "README.md", by: "đường dẫn" }]);
  assert.deepEqual(matchDiff(DIFF, "b/src"), []);
});

/** origin trần + một bản clone có staging, và nhánh feat/42-tinh-tien đã đẩy lên sửa hàm tinhTongTien. */
function setupRepos() {
  const dir = mkdtempSync(path.join(tmpdir(), "git-flow-"));
  const origin = path.join(dir, "origin.git");
  const work = path.join(dir, "work");
  const git = (cwd, ...args) => execFileSync("git", args, { cwd, env: GIT_ENV, encoding: "utf8", stdio: "pipe" });
  git(dir, "init", "--bare", "--initial-branch=main", origin);
  git(dir, "clone", "--quiet", origin, work);
  writeFileSync(path.join(work, "tinh-tien.js"), "export function tinhTongTien() {\n  return 0;\n}\n");
  git(work, "add", ".");
  git(work, "commit", "--quiet", "-m", "khoi tao");
  git(work, "push", "--quiet", "origin", "HEAD:main", "HEAD:staging");
  git(work, "switch", "--quiet", "-c", "feat/42-tinh-tien");
  writeFileSync(path.join(work, "tinh-tien.js"), "export function tinhTongTien(items) {\n  return items.length;\n}\n");
  git(work, "commit", "--quiet", "-am", "feat: tinh tien");
  git(work, "push", "--quiet", "origin", "feat/42-tinh-tien");
  git(work, "switch", "--quiet", "-c", "feat/da-gop", "origin/staging");
  git(work, "push", "--quiet", "origin", "feat/da-gop");
  return { dir, work };
}

const whoIsWorking = (cwd, keyword) =>
  execFileSync("node", [SCRIPT, "ai-dang-lam", keyword], { cwd, env: GIT_ENV, encoding: "utf8" });

test("ai-dang-lam: tìm ra nhánh chưa gộp đang sửa hàm, kèm người làm; bỏ qua nhánh không có commit mới", () => {
  const { dir, work } = setupRepos();
  try {
    const output = whoIsWorking(work, "tinhTongTien");
    assert.match(output, /feat\/42-tinh-tien {2}Lan {2}chưa có PR {2}commit cuối hôm nay/);
    assert.match(output, /tinh-tien\.js {2}\(khớp code\)/);
    assert.doesNotMatch(output, /feat\/da-gop/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("ai-dang-lam: không ai đụng tới thì báo rõ", () => {
  const { dir, work } = setupRepos();
  try {
    assert.match(whoIsWorking(work, "khongAiDung"), /✓ Không có nhánh hay issue đang mở nào đụng tới "khongAiDung"/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
