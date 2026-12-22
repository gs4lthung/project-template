// Hook SessionStart (đầu phiên, sau /clear và sau khi nén hội thoại):
// - Mọi lần: quy tắc của chủ dự án trong docs/16. CLAUDE.md và AGENTS.md được Claude Code tự nạp nên không in lại,
//   nhưng docs/16 thì không, và quy tắc chỉ nằm ở đó hay bị quên (scripts/lib/so-thich.mjs).
// - Sau khi nén: thêm *trạng thái việc đang làm* (nhánh, yêu cầu đang làm, file đang sửa, commit vừa làm), phần mà
//   bản nén hay làm mất.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { issueFromBranch, requestId } from "../git-flow.mjs";
import { readOwnerRules } from "../lib/so-thich.mjs";
import { readStack, ROOT } from "../lib/stack.mjs";

const MAX_FILES = 40;
const RECENT_COMMITS = 5;
const REQUEST_LOG = path.join(ROOT, "docs", "10-nhat-ky-yeu-cau.md");

function git(args) {
  return (spawnSync("git", args, { cwd: ROOT, encoding: "utf8" }).stdout || "").trim();
}

function list(lines, limit, empty) {
  if (!lines.length) return empty;
  const extra = lines.length > limit ? `\n… và ${lines.length - limit} dòng khác` : "";
  return lines.slice(0, limit).join("\n") + extra;
}

/** Các dòng yêu cầu đang làm trong docs/10. */
function openRequests() {
  if (!existsSync(REQUEST_LOG)) return [];
  return readFileSync(REQUEST_LOG, "utf8")
    .split("\n")
    .filter((line) => /^\|\s*YC-\d+/.test(line) && /\|\s*đang làm\s*\|\s*$/.test(line));
}

/** Làm nhóm (docs/17): yêu cầu đang làm là issue gắn ở tên nhánh, không nằm trong docs/10. */
function currentRequests(branch) {
  if (!readStack()?.lamNhom) return list(openRequests(), 10, "(không có dòng nào ở trạng thái đang làm)");
  const issue = issueFromBranch(branch);
  return issue
    ? `Issue #${issue} (${requestId(issue)}): đọc lại bằng gh issue view ${issue}`
    : "(nhánh không gắn issue; xem: gh issue list --assignee @me)";
}

const branch = git(["branch", "--show-current"]);
const changed = git(["status", "--short"]).split("\n").filter(Boolean);
const commits = git(["log", `-${RECENT_COMMITS}`, "--format=%h %s"])
  .split("\n")
  .filter(Boolean);

/** Nguồn của sự kiện SessionStart (startup, clear, compact, resume), Claude Code gửi qua stdin dạng JSON. */
function source() {
  try {
    return JSON.parse(readFileSync(0, "utf8")).source;
  } catch {
    return undefined;
  }
}

const rules = readOwnerRules();
const ownerRules = rules.length
  ? [
      "Quy tắc của chủ dự án (docs/16), áp dụng cho mọi việc trong phiên này, kể cả chữ trong commit, PR và câu trả lời:",
      ...rules.map((rule) => `- ${rule}`),
    ]
  : [];

const state = [
  "Hội thoại vừa được nén. Trạng thái hiện tại (đọc lại file trước khi sửa, không dựa vào trí nhớ):",
  "",
  `Nhánh: ${branch || "(HEAD rời)"}`,
  "",
  "Yêu cầu đang làm:",
  currentRequests(branch),
  "",
  "File đang thay đổi (git status):",
  list(changed, MAX_FILES, "(không có thay đổi chưa commit)"),
  "",
  "Commit gần nhất:",
  list(commits, RECENT_COMMITS, "(chưa có commit)"),
];

const context = [...(source() === "compact" ? [...state, ""] : []), ...ownerRules].join("\n");
if (!context) process.exit(0);

process.stdout.write(
  JSON.stringify({ hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: context } }),
);
