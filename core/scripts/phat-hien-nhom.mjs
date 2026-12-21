// Phát hiện dự án đã có người thứ 2 (docs/17): từ 2 người có quyền ghi trên GitHub, hoặc từ 2 tác giả commit khác nhau
// (bỏ bot) trong DAYS ngày. Có mà stack.json chưa bật "lamNhom" thì mở MỘT issue nhắc chủ dự án chuyển sang chế độ
// nhóm, kèm checklist. Đã có issue nhãn LABEL (kể cả đã đóng: chủ dự án đã quyết) thì không mở nữa.
//   node scripts/phat-hien-nhom.mjs          kiểm và mở issue nếu cần (CI: .github/workflows/nhom.yml)
//   node scripts/phat-hien-nhom.mjs --xem    chỉ in kết quả, không mở issue
// Cần gh đã đăng nhập (CI dùng GITHUB_TOKEN). Không đọc được cộng tác viên thì chỉ dựa vào commit.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { readStack, ROOT } from "./lib/stack.mjs";

const DAYS = 90;
const LABEL = "che-do-nhom";
// Không lọc theo tên "Claude" trơn: người thật có thể tên vậy. Commit của Claude nhận ra qua email hoặc đuôi [bot].
const BOT = /\[bot\]|^dependabot|^github-actions|noreply@anthropic\.com/i;
const REQUEST_LOG = "docs/10-nhat-ky-yeu-cau.md";

/**
 * Số người thật trong danh sách commit `{ login?, name, email }`. Một người hay commit dưới nhiều tên và email (máy
 * công ty, máy nhà, web GitHub): commit nào trùng tài khoản GitHub, tên hoặc email với nhau thì gộp chung một người
 * (thành phần liên thông). `login` lấy từ API GitHub, nối được cả hai danh tính không chung tên lẫn email.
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

/** Commit trong DAYS ngày: qua API GitHub (có tài khoản của tác giả) nếu được, không thì git log (chỉ tên, email). */
function recentCommits(repo) {
  const since = new Date(Date.now() - DAYS * 86_400_000).toISOString();
  const head = execFileSync("git", ["rev-parse", "HEAD"], { cwd: ROOT, encoding: "utf8" }).trim();
  // Mỗi commit một dòng JSON: --paginate chạy --jq trên từng trang (gh không cho --slurp đi cùng --jq).
  const jq = ".[] | {login: .author.login, name: .commit.author.name, email: .commit.author.email} | tojson";
  const url = `repos/${repo}/commits?sha=${head}&since=${since}&per_page=100`;
  const api = repo ? tryGh(["api", "--paginate", url, "--jq", jq]) : undefined;
  if (api !== undefined) {
    return api
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line));
  }
  console.log("! Không đọc được commit qua API GitHub: đếm theo tên và email trong git log (có thể đếm dư).");
  const log = execFileSync("git", ["log", `--since=${DAYS}.days`, "--format=%an|%ae"], { cwd: ROOT, encoding: "utf8" });
  return log
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [name, email] = line.split("|");
      return { name, email };
    });
}

/** Người có quyền ghi, bỏ bot. */
export function writers(collaborators) {
  return collaborators
    .filter((user) => user.type !== "Bot" && !BOT.test(user.login))
    .filter((user) => user.permissions?.push || user.permissions?.admin || user.permissions?.maintain)
    .map((user) => user.login);
}

/** Dòng "đang làm" trong docs/10: cần chuyển sang issue khi bật chế độ nhóm. */
export function openRequestRows(text) {
  return text.split("\n").filter((line) => /^\|\s*YC-\d+/.test(line) && /\|\s*đang làm\s*\|\s*$/.test(line));
}

export function issueBody({ logins, authors, rows, owner }) {
  const who = [
    logins.length >= 2 ? `- Người có quyền ghi trên GitHub: ${logins.map((login) => `@${login}`).join(", ")}` : "",
    authors.count >= 2 ? `- Tác giả commit trong ${DAYS} ngày: ${authors.names.join(", ")}` : "",
  ].filter(Boolean);
  const moved = rows.length
    ? ["  Các dòng đang làm hiện có:", "", ...rows.map((row) => `  ${row}`), ""]
    : ["  (Hiện không có dòng nào đang làm.)"];
  return [
    `${owner ? `@${owner} ` : ""}Dự án đã có từ 2 người tham gia. Nên chuyển sang chế độ làm nhóm (docs/17-lam-viec-nhom.md).`,
    "",
    "**Phát hiện:**",
    ...who,
    "",
    "**Checklist** (có thể bảo agent làm, mỗi bước một commit trên một nhánh):",
    "",
    '- [ ] Thêm `"lamNhom": true` vào `stack.json`.',
    "- [ ] Chuyển mỗi dòng `đang làm` trong `docs/10-nhat-ky-yeu-cau.md` thành một issue (ghi lại mã YC cũ trong issue), gán cho người đang làm.",
    ...moved,
    "- [ ] Thêm người mới vào `.github/CODEOWNERS` cho vùng họ phụ trách.",
    '- [ ] Bắt buộc người phụ trách duyệt PR: `node scripts/bao-ve-nhanh.mjs --code-owners --checks "<job CI>"`.',
    "- [ ] Người mới: đọc `docs/17`, chạy `commands.install` (cài hook git), nhận việc bằng `git-flow.mjs start <loại> --issue <số>`.",
    "",
    "Không muốn chuyển: đóng issue này, sẽ không được nhắc lại.",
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
  if (readStack()?.lamNhom) {
    console.log("✓ stack.json đã bật lamNhom: không cần kiểm.");
    return;
  }
  const repo = tryGh(["repo", "view", "--json", "nameWithOwner", "--jq", ".nameWithOwner"]);
  const authors = countAuthors(recentCommits(repo));
  const collaborators = repo ? tryGh(["api", `repos/${repo}/collaborators?per_page=100`]) : undefined;
  const logins = collaborators ? writers(JSON.parse(collaborators)) : [];
  if (!collaborators) console.log("! Không đọc được cộng tác viên trên GitHub: chỉ dựa vào tác giả commit.");

  console.log(`Người có quyền ghi: ${logins.length}. Tác giả commit trong ${DAYS} ngày: ${authors.count}.`);
  if (logins.length < 2 && authors.count < 2) {
    console.log("✓ Dự án một người: giữ chế độ hiện tại.");
    return;
  }
  if (process.argv.includes("--xem") || !repo) {
    console.log("! Đã có từ 2 người: nên bật lamNhom (docs/17).");
    return;
  }
  if (tryGh(["issue", "list", "--state", "all", "--label", LABEL, "--json", "number", "--jq", ".[0].number"])) {
    console.log(`✓ Đã có issue nhãn ${LABEL} (mở hoặc đã đóng): không mở thêm.`);
    return;
  }
  tryGh(["label", "create", LABEL, "--color", "5319E7", "--description", "Chuyển dự án sang chế độ làm nhóm"]);
  const owner = repo.split("/")[0];
  const logFile = path.join(ROOT, REQUEST_LOG);
  const rows = existsSync(logFile) ? openRequestRows(readFileSync(logFile, "utf8")) : [];
  const url = gh([
    "issue",
    "create",
    "--title",
    "Dự án đã có người thứ 2: chuyển sang chế độ làm nhóm",
    "--label",
    LABEL,
    "--body",
    issueBody({ logins, authors, rows, owner }),
  ]);
  console.log(`✓ Đã mở issue: ${url}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
