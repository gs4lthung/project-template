// Chặn sửa lỗi mà không có test regression (docs/12 mục 5): nhánh có commit `fix(...)` thì phải thêm hoặc sửa test.
//   node scripts/check-tests.mjs [nhánh gốc]     mặc định origin/staging; CI truyền nhánh đích của PR
// Nhận diện test theo stack.json → tests: { files: regex đường dẫn file test, markers: regex dòng thêm vào là test
// (cho ngôn ngữ đặt test ngay trong file nguồn, như #[test] của Rust) }.
// Bỏ qua có chủ đích: mô tả PR (biến môi trường PR_BODY) chứa "[không cần test]" kèm lý do.
import { execFileSync } from "node:child_process";
import { readStack, ROOT } from "./lib/stack.mjs";

const DEFAULT_BASE = "origin/staging";
const FIX_COMMIT = /^fix(\([^)]*\))?!?:/;
const SKIP_MARKER = "[không cần test]";

const git = (...args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8" }).trim();
const lines = (text) => text.split("\n").filter(Boolean);

/** File đổi so với nhánh gốc, kể cả thay đổi chưa commit (chạy ở máy trước khi ship). */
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

/** Mô tả PR bỏ phần comment HTML (hướng dẫn của mẫu PR có nhắc dấu cho qua, không được tính). */
const prBody = () => (process.env.PR_BODY ?? "").replace(/<!--[\s\S]*?-->/g, "");

function main() {
  const base = process.argv[2] ?? DEFAULT_BASE;
  const tests = readStack()?.tests;
  if (!tests) {
    console.log("stack.json chưa khai báo tests: bỏ qua kiểm tra.");
    return;
  }
  const fixes = lines(git("log", "--format=%s", `${base}..HEAD`)).filter((subject) => FIX_COMMIT.test(subject));
  if (!fixes.length) {
    console.log("✓ Không có commit fix: không bắt buộc test regression.");
    return;
  }
  if (touchesTests({ base, tests })) {
    console.log(`✓ ${fixes.length} commit fix, có thêm/sửa test.`);
    return;
  }
  if (prBody().includes(SKIP_MARKER)) {
    console.log(`! ${fixes.length} commit fix không có test, mô tả PR ghi ${SKIP_MARKER}: cho qua.`);
    return;
  }
  console.error(
    [
      `✗ Có commit fix nhưng không thêm/sửa test nào so với ${base}:`,
      ...fixes.map((subject) => `  - ${subject}`),
      "Thêm test tái hiện lỗi (docs/12 mục 5). Bản sửa không test được (sửa chữ, cấu hình) thì ghi",
      `"${SKIP_MARKER}" kèm lý do trong mô tả PR.`,
    ].join("\n"),
  );
  process.exit(1);
}

main();
