// Quy trình nhánh (xem docs/11-quy-trinh-git.md):
//   node scripts/git-flow.mjs start feat ten-tinh-nang   → tạo nhánh feat/ten-tinh-nang từ staging mới nhất
//   node scripts/git-flow.mjs ship                       → gộp staging mới nhất vào nhánh, chạy commands.check nếu có gộp,
//                                                          đẩy nhánh hiện tại lên origin và mở PR vào staging
//   node scripts/git-flow.mjs release                    → mở PR staging → main để phát hành
// Stack có thể đặt lệnh tắt (ví dụ pnpm git:start) gọi tới file này.
import { execFileSync, spawnSync } from "node:child_process";
import { readStack, ROOT } from "./lib/stack.mjs";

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
 * Gộp staging mới nhất vào nhánh trước khi đẩy, để xung đột lộ ra (và được giải quyết) ở máy chứ không nằm chờ trên
 * PR. Dùng merge, không rebase: rebase buộc phải đẩy ép, mà đẩy ép bị chặn (docs/11 mục 5).
 * Xung đột thì dừng, liệt kê file; agent giải quyết theo docs/11 mục 5, commit, rồi chạy lại ship.
 */
function mergeIntegration() {
  const target = `origin/${INTEGRATION_BRANCH}`;
  git("fetch", "origin", INTEGRATION_BRANCH);
  if (isAncestor(target, "HEAD")) return;
  try {
    execFileSync("git", ["merge", "--no-edit", target], { stdio: "inherit" });
  } catch {
    const conflicted = git("diff", "--name-only", "--diff-filter=U");
    if (!conflicted) fail(`Gộp ${target} lỗi (xem thông báo ở trên).`);
    fail(
      `Gộp ${target} có xung đột ở:\n  ${conflicted.split("\n").join("\n  ")}\n` +
        `Giải quyết theo docs/11 mục 5 (giữ ý của cả hai bên), "git add" từng file, "git commit --no-edit", ` +
        `rồi chạy lại ship: ship tự chạy commands.check trước khi đẩy. Muốn bỏ lần gộp này: git merge --abort.`,
    );
  }
}

/**
 * Commit sắp đẩy có commit gộp (gộp staging sạch, hoặc vừa giải quyết xung đột): code của hai bên chưa từng chạy
 * chung, nên chạy commands.check trước khi đẩy. Không có gộp thì không chạy lại (hook Stop và CI đã kiểm).
 */
function checkMergedCode(branch) {
  const base = refExists(`origin/${branch}`) ? `origin/${branch}` : `origin/${INTEGRATION_BRANCH}`;
  if (!git("rev-list", "--merges", `${base}..HEAD`)) return;
  const check = readStack()?.commands?.check;
  if (!check) return;
  console.log(`Nhánh có commit gộp từ ${INTEGRATION_BRANCH}: chạy commands.check trước khi đẩy (${check})`);
  // Lệnh lấy từ stack.json của chính repo (không phải input ngoài) và là một dòng lệnh shell (có &&), nên chạy qua
  // shell như hook Stop (scripts/hooks/stop-check.mjs).
  const result = spawnSync(check, { cwd: ROOT, stdio: "inherit", shell: true });
  if (result.status !== 0) {
    fail(
      `commands.check đỏ sau khi gộp ${INTEGRATION_BRANCH}. Sửa gốc lỗi (gộp có thể đem theo dependency mới: chạy ` +
        `commands.install), commit, rồi chạy lại ship. Chưa đẩy gì.`,
    );
  }
}

function ship() {
  const branch = git("branch", "--show-current");
  if (!branch) fail("Đang ở trạng thái detached HEAD. Chuyển về một nhánh tính năng trước.");
  if (PROTECTED.includes(branch))
    fail(`Không đẩy thẳng lên ${branch}. Tạo nhánh bằng node scripts/git-flow.mjs start trước.`);
  if (refExists("MERGE_HEAD"))
    fail(`Đang gộp dở (còn xung đột). Giải quyết, "git add", "git commit --no-edit" rồi chạy lại ship.`);
  if (git("status", "--porcelain")) fail("Còn thay đổi chưa commit. Commit xong rồi chạy lại.");
  if (!hasRemote()) fail("Chưa có remote origin. Chạy: git remote add origin <url-repo>");

  mergeIntegration();
  checkMergedCode(branch);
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
