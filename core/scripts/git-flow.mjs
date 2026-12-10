// Quy trình nhánh (xem docs/11-quy-trinh-git.md):
//   node scripts/git-flow.mjs start feat ten-tinh-nang   → tạo nhánh feat/ten-tinh-nang từ staging mới nhất
//   node scripts/git-flow.mjs ship                       → đẩy nhánh hiện tại lên origin và mở PR vào staging
//   node scripts/git-flow.mjs release                    → mở PR staging → main để phát hành
// Stack có thể đặt lệnh tắt (ví dụ pnpm git:start) gọi tới file này.
import { execFileSync } from "node:child_process";

const BRANCH_TYPES = ["feat", "fix", "chore", "docs", "refactor"];
const INTEGRATION_BRANCH = "staging";
const PRODUCTION_BRANCH = "main";
const PROTECTED = [INTEGRATION_BRANCH, PRODUCTION_BRANCH];

class FlowError extends Error {}

function fail(message) {
  throw new FlowError(message);
}

/** Chạy lệnh và trả stdout. Lỗi thì đổi thành thông báo ngắn gọn thay vì stack trace. */
function capture(cmd, args) {
  try {
    return execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  } catch (error) {
    const stderr = error instanceof Error && "stderr" in error ? String(error.stderr).trim() : "";
    return fail(`Lệnh "${cmd} ${args.join(" ")}" lỗi${stderr ? `:\n${stderr}` : "."}`);
  }
}

function run(cmd, args) {
  try {
    execFileSync(cmd, args, { stdio: "inherit" });
  } catch {
    fail(`Lệnh "${cmd} ${args.join(" ")}" lỗi (xem thông báo ở trên).`);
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

/** "Đăng nhập Google" → "dang-nhap-google" */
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

/** Ngày theo giờ Việt Nam (trước 7h sáng, ngày UTC vẫn là hôm qua). */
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

function start([type, ...words]) {
  if (!BRANCH_TYPES.includes(type)) fail(`Loại nhánh phải là một trong: ${BRANCH_TYPES.join(", ")}`);
  const slug = slugify(words.join(" "));
  if (!slug) fail("Thiếu tên nhánh. Ví dụ: node scripts/git-flow.mjs start feat dang-nhap-google");
  const branch = `${type}/${slug}`;
  if (branchExists(branch)) fail(`Nhánh ${branch} đã có. Chuyển sang bằng: git switch ${branch}`);

  if (hasRemote()) {
    git("fetch", "origin", INTEGRATION_BRANCH);
    run("git", ["switch", "-c", branch, `origin/${INTEGRATION_BRANCH}`]);
  } else {
    run("git", ["switch", "-c", branch, INTEGRATION_BRANCH]);
  }
  console.log(`✓ Đang ở nhánh ${branch} (tách từ ${INTEGRATION_BRANCH})`);
}

function ship() {
  const branch = git("branch", "--show-current");
  if (!branch) fail("Đang ở trạng thái detached HEAD. Chuyển về một nhánh tính năng trước.");
  if (PROTECTED.includes(branch))
    fail(`Không đẩy thẳng lên ${branch}. Tạo nhánh bằng node scripts/git-flow.mjs start trước.`);
  if (git("status", "--porcelain")) fail("Còn thay đổi chưa commit. Commit xong rồi chạy lại.");
  if (!hasRemote()) fail("Chưa có remote origin. Chạy: git remote add origin <url-repo>");

  run("git", ["push", "-u", "origin", "HEAD"]);
  if (!hasGh()) {
    console.log(`Chưa cài GitHub CLI (gh): tự mở PR vào ${INTEGRATION_BRANCH} trên GitHub.`);
    return;
  }
  const existing = openPrUrl({ head: branch, base: INTEGRATION_BRANCH });
  if (existing) {
    console.log(`✓ Đã cập nhật PR: ${existing}`);
    return;
  }
  git("fetch", "origin", INTEGRATION_BRANCH);
  if (!git("rev-list", `origin/${INTEGRATION_BRANCH}..HEAD`)) {
    fail(`Nhánh ${branch} chưa có commit nào mới so với ${INTEGRATION_BRANCH}.`);
  }
  run("gh", ["pr", "create", "--base", INTEGRATION_BRANCH, "--fill"]);
}

function release() {
  if (!hasRemote()) fail("Chưa có remote origin.");
  if (!hasGh()) fail("Cần GitHub CLI (gh) để mở PR phát hành.");
  const existing = openPrUrl({ head: INTEGRATION_BRANCH, base: PRODUCTION_BRANCH });
  if (existing) {
    console.log(`✓ Đã có PR phát hành đang mở: ${existing}`);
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
    `Phát hành ${todayInVietnam()}`,
    "--body",
    "Đưa các thay đổi đã thử trên staging lên production. Xem docs/10-nhat-ky-yeu-cau.md để biết các yêu cầu đi kèm.",
  ]);
}

const COMMANDS = { start, ship, release };
const [command, ...rest] = process.argv.slice(2);
try {
  const handler = COMMANDS[command];
  if (!handler) fail("Lệnh: start <loại> <tên> | ship | release");
  handler(rest);
} catch (error) {
  if (!(error instanceof FlowError)) throw error;
  console.error(`✗ ${error.message}`);
  process.exit(1);
}
