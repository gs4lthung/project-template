// Quy trình nhánh (xem docs/11-quy-trinh-git.md, làm nhóm: docs/17-lam-viec-nhom.md):
//   node scripts/git-flow.mjs start feat ten-tinh-nang   → tạo nhánh feat/ten-tinh-nang từ staging mới nhất
//   node scripts/git-flow.mjs start feat --issue 42      → nhận issue #42 (assign cho mình; người khác đã nhận thì
//                                                          dừng, thêm --nhan-lai để nhận thay), nhánh feat/42-<tiêu-đề>
//   node scripts/git-flow.mjs ship [--draft]             → gộp staging mới nhất vào nhánh, chạy commands.check nếu có gộp,
//                                                          đẩy nhánh hiện tại lên origin và mở PR vào staging
//   node scripts/git-flow.mjs ai-dang-lam <từ khóa>      → nhánh, PR, issue đang mở có sửa file/hàm khớp từ khóa
//   node scripts/git-flow.mjs release                    → mở PR staging → main để phát hành
// Stack có thể đặt lệnh tắt (ví dụ pnpm git:start) gọi tới file này.
import { execFileSync, spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { readStack, ROOT } from "./lib/stack.mjs";

const BRANCH_TYPES = ["feat", "fix", "chore", "docs", "refactor"];
const INTEGRATION_BRANCH = "staging";
const PRODUCTION_BRANCH = "main";
const PROTECTED = [INTEGRATION_BRANCH, PRODUCTION_BRANCH];
/** Nhánh không có commit mới quá số ngày này coi là bỏ dở: người khác được nhận lại việc (docs/17 mục 1). */
const STALE_DAYS = 7;
const DAY_SECONDS = 86_400;
const MAX_SLUG_LENGTH = 40;
/** Cờ dạng `--ten giá-trị`; các cờ còn lại là bật/tắt. */
const VALUE_FLAGS = ["issue"];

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

/** `["feat", "--issue", "42", "--nhan-lai"]` → `{ positional: ["feat"], flags: { issue: "42", "nhan-lai": true } }` */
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

/** Số issue nằm đầu tên nhánh: `feat/42-dang-nhap` → 42. Nhánh không gắn issue → undefined. */
export function issueFromBranch(branch) {
  const match = /^[a-z]+\/(\d+)-/.exec(branch);
  return match ? Number(match[1]) : undefined;
}

/**
 * Mã yêu cầu của issue, chế độ làm nhóm (docs/17 mục 2): "YC-" + số issue đệm đủ 3 chữ số. Không ghi mã mẫu có số
 * ở đây: check-docs quét cả file này và sẽ đòi mã đó có trong docs/10.
 */
export function requestId(issue) {
  return `YC-${String(issue).padStart(3, "0")}`;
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
  if (!Number.isInteger(issue) || issue <= 0) fail(`--issue cần số issue, ví dụ --issue 42 (nhận được "${value}").`);
  return issue;
}

/**
 * Nhận issue: assign cho mình để cả nhóm thấy ai đang làm. Người khác đã nhận thì dừng, trừ khi có --nhan-lai (đã hỏi
 * họ trong issue, hoặc nhánh của họ quá STALE_DAYS ngày không có commit). Trả về tiêu đề issue (để đặt tên nhánh).
 */
function claimIssue(issue, takeOver) {
  if (!hasGh()) {
    console.log(`! Chưa cài GitHub CLI (gh): tự assign issue #${issue} cho mình trên GitHub.`);
    return "";
  }
  const data = ghJson(["issue", "view", String(issue), "--json", "state,title,assignees"]);
  if (!data) fail(`Không đọc được issue #${issue} (sai số, hoặc chưa gh auth login).`);
  if (data.state !== "OPEN") fail(`Issue #${issue} đã đóng.`);
  const me = capture("gh", ["api", "user", "--jq", ".login"]);
  const others = data.assignees.map((assignee) => assignee.login).filter((login) => login !== me);
  if (others.length && !takeOver) {
    fail(
      `Issue #${issue} đang do ${others.map((login) => `@${login}`).join(", ")} nhận. Xem họ làm tới đâu: ` +
        `node scripts/git-flow.mjs ai-dang-lam ${issue}-. Hỏi họ trong issue trước; đã thống nhất, hoặc nhánh của ` +
        `họ quá ${STALE_DAYS} ngày không có commit, thì chạy lại kèm --nhan-lai (docs/17 mục 1).`,
    );
  }
  const removed = others.flatMap((login) => ["--remove-assignee", login]);
  capture("gh", ["issue", "edit", String(issue), "--add-assignee", "@me", ...removed]);
  if (others.length) {
    const mentions = others.map((login) => `@${login}`).join(", ");
    capture("gh", ["issue", "comment", String(issue), "--body", `@${me} nhận lại việc này từ ${mentions}.`]);
  }
  console.log(`✓ Đã nhận issue #${issue}: ${data.title}`);
  return data.title;
}

function start(args) {
  const {
    positional: [type, ...words],
    flags,
  } = parseArgs(args);
  if (!BRANCH_TYPES.includes(type)) fail(`Loại nhánh phải là một trong: ${BRANCH_TYPES.join(", ")}`);
  const issue = flags.issue === undefined ? undefined : parseIssue(flags.issue);
  if (!issue && readStack()?.lamNhom) {
    console.log("! Dự án làm nhóm: nên nhận việc qua issue (--issue <số>) để người khác biết (docs/17 mục 1).");
  }
  const named = slugify(words.join(" "));
  if (!named && !issue) fail("Thiếu tên nhánh. Ví dụ: node scripts/git-flow.mjs start feat dang-nhap-google");
  if (named) {
    const early = `${type}/${issue ? `${issue}-` : ""}${named}`;
    if (branchExists(early)) fail(`Nhánh ${early} đã có. Chuyển sang bằng: git switch ${early}`);
  }

  const title = issue ? claimIssue(issue, Boolean(flags["nhan-lai"])) : "";
  const slug = named || slugify(title).slice(0, MAX_SLUG_LENGTH).replace(/-+$/, "");
  if (!slug) fail("Thiếu tên nhánh (không lấy được tiêu đề issue). Thêm tên sau loại nhánh.");
  const branch = `${type}/${issue ? `${issue}-` : ""}${slug}`;
  if (branchExists(branch)) fail(`Nhánh ${branch} đã có. Chuyển sang bằng: git switch ${branch}`);

  if (hasRemote()) {
    git("fetch", "origin", INTEGRATION_BRANCH);
    run("git", ["switch", "-c", branch, `origin/${INTEGRATION_BRANCH}`]);
  } else {
    run("git", ["switch", "-c", branch, INTEGRATION_BRANCH]);
  }
  console.log(`✓ Đang ở nhánh ${branch} (tách từ ${INTEGRATION_BRANCH})`);
  if (issue) {
    console.log(
      `  Mã yêu cầu: ${requestId(issue)}. Có commit đầu tiên thì chạy "ship --draft" để cả nhóm thấy bạn đang sửa gì.`,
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

function ship(args) {
  const { flags } = parseArgs(args);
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
  run("gh", ["pr", "create", "--base", INTEGRATION_BRANCH, "--fill", ...(flags.draft ? ["--draft"] : [])]);
  linkIssue(branch);
  if (flags.draft) console.log(`  PR nháp: xong việc thì chạy "gh pr ready" để nhờ review.`);
}

/** Nhánh gắn issue (feat/42-…): thêm "Closes #42" vào PR để issue tự đóng khi gộp và hiện PR trong issue. */
function linkIssue(branch) {
  const issue = issueFromBranch(branch);
  if (!issue) return;
  const body = capture("gh", ["pr", "view", "--json", "body", "--jq", ".body"]);
  const closing = `Closes #${issue}`;
  if (body.includes(closing)) return;
  capture("gh", ["pr", "edit", "--body", `${body}\n\n${closing}`.trim()]);
}

/**
 * File khớp từ khóa trong một diff (`git diff -U0`): khớp theo đường dẫn (không phân biệt hoa thường), hoặc theo dòng
 * code thêm/xóa và tiêu đề hunk (tên hàm bao quanh) có chứa từ khóa (phân biệt hoa thường, như tên hàm trong code).
 * @returns {{ file: string, by: "đường dẫn" | "code" }[]}
 */
export function matchDiff(diff, keyword) {
  const needle = keyword.toLowerCase();
  const found = new Map();
  let file = "";
  for (const line of diff.split("\n")) {
    const header = /^diff --git a\/.+ b\/(.+)$/.exec(line);
    if (header) {
      file = header[1];
      if (file.toLowerCase().includes(needle)) found.set(file, "đường dẫn");
      continue;
    }
    if (!file || found.has(file) || line.startsWith("+++") || line.startsWith("---")) continue;
    if (/^[+\-@]/.test(line) && line.includes(keyword)) found.set(file, "code");
  }
  return [...found].map(([path, by]) => ({ file: path, by }));
}

/** Nhánh trên origin chưa gộp vào staging, kèm người và lúc commit cuối. */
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
  const age = days === 0 ? "hôm nay" : `${days} ngày trước`;
  return days > STALE_DAYS ? `${age}, quá ${STALE_DAYS} ngày: có thể đã bỏ dở` : age;
}

/** Ai đang sửa chỗ khớp từ khóa: nhánh chưa gộp (kèm PR nếu có), và issue đã có người nhận có tiêu đề khớp. */
function whoIsWorking(args) {
  const keyword = args.join(" ").trim();
  if (!keyword)
    fail('Thiếu từ khóa. Ví dụ: ai-dang-lam src/features/gio-hang, ai-dang-lam tinhTien, ai-dang-lam "42-"');
  if (!hasRemote()) fail("Chưa có remote origin: không có nhánh của người khác để xem.");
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
    console.log(`✓ Không có nhánh hay issue đang mở nào đụng tới "${keyword}".`);
    return;
  }
  for (const hit of hits) {
    const pr = prs.get(hit.name);
    const owner = pr ? `@${pr.author.login}` : hit.author;
    const prText = pr ? `PR #${pr.number}${pr.isDraft ? " (nháp)" : ""}` : "chưa có PR";
    console.log(`• ${hit.name}  ${owner}  ${prText}  commit cuối ${describeAge(hit.time)}`);
    for (const { file, by } of hit.files) console.log(`    ${file}  (khớp ${by})`);
  }
  for (const issue of issues) {
    const owners = issue.assignees.map((assignee) => `@${assignee.login}`).join(", ");
    console.log(`• Issue #${issue.number} ${issue.title}  do ${owners} nhận`);
  }
  console.log("Trùng chỗ bạn định sửa: hỏi người đó trước, rồi chia việc hoặc chờ họ gộp (docs/17 mục 3).");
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

const COMMANDS = { start, ship, release, "ai-dang-lam": whoIsWorking };

function main() {
  const [command, ...rest] = process.argv.slice(2);
  try {
    const handler = COMMANDS[command];
    if (!handler) {
      fail("Lệnh: start <loại> <tên> [--issue <số>] | ship [--draft] | ai-dang-lam <từ khóa> | release");
    }
    handler(rest);
  } catch (error) {
    if (!(error instanceof FlowError)) throw error;
    console.error(`✗ ${error.message}`);
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
