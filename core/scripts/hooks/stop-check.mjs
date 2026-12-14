// Hook Stop của Claude Code: trước khi agent dừng lượt, chạy kiểm tra nhanh (scripts/check-boundaries.mjs, rồi
// stack.json → commands.stopCheck, không có thì commands.check). Đỏ thì exit 2: Claude Code chặn việc dừng và đưa lỗi (stderr) lại cho agent sửa tiếp.
// Vì sao là hook chứ không chỉ là dòng "chạy check trước khi báo xong" trong CLAUDE.md: chỉ dẫn được làm theo phần lớn
// thời gian, không phải mọi lần; việc bắt buộc thì để máy thi hành (tài liệu Claude Code, Böckeler 2026).
// Bỏ qua khi: không có thay đổi chưa commit, chỉ đổi file .md, thay đổi y hệt lần đã xanh trước đó (lưu dấu trong .git),
// hoặc agent đang chạy tiếp do chính hook này chặn (stop_hook_active, tránh vòng lặp vô hạn).
// Tắt tạm cho một phiên: đặt biến môi trường CLAUDE_STOP_CHECK=0.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { readStack, ROOT } from "../lib/stack.mjs";

const MAX_OUTPUT_LINES = 80;

function readInput() {
  try {
    return JSON.parse(readFileSync(0, "utf8") || "{}");
  } catch {
    return {};
  }
}

function git(args) {
  const result = spawnSync("git", args, { cwd: ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  return result.status === 0 ? result.stdout : "";
}

/** Đường dẫn file trong một dòng `git status --porcelain` (lấy tên mới nếu là đổi tên). */
function statusPath(line) {
  const rest = line.slice(3);
  const arrow = rest.indexOf(" -> ");
  return (arrow === -1 ? rest : rest.slice(arrow + 4)).replace(/^"|"$/g, "");
}

/** Dấu của toàn bộ thay đổi hiện tại: đổi bất kỳ file nào thì dấu đổi. */
function changeFingerprint(statusLines) {
  const hash = createHash("sha256")
    .update(statusLines.join("\n"))
    .update(git(["diff", "HEAD"]));
  for (const line of statusLines) {
    if (!line.startsWith("??")) continue;
    const file = path.join(ROOT, statusPath(line));
    if (existsSync(file)) hash.update(readFileSync(file));
  }
  return hash.digest("hex");
}

const input = readInput();
const stack = readStack();
const stackCommand = stack?.commands.stopCheck ?? stack?.commands.check;
if (input.stop_hook_active || process.env.CLAUDE_STOP_CHECK === "0" || !stackCommand) process.exit(0);
// Ranh giới tính năng chạy trước: rẻ, và bắt sớm việc sửa lan sang tính năng khác (docs/06).
const command = `node scripts/check-boundaries.mjs && ${stackCommand}`;

const statusLines = git(["status", "--porcelain", "--untracked-files=all"]).split("\n").filter(Boolean);
const codeChanged = statusLines.some((line) => !statusPath(line).endsWith(".md"));
if (!codeChanged) process.exit(0);

const gitDir = git(["rev-parse", "--absolute-git-dir"]).trim();
const stampFile = gitDir ? path.join(gitDir, "claude-stop-check") : "";
const fingerprint = changeFingerprint(statusLines);
if (stampFile && existsSync(stampFile) && readFileSync(stampFile, "utf8") === fingerprint) process.exit(0);

const result = spawnSync(command, { cwd: ROOT, encoding: "utf8", shell: true, maxBuffer: 64 * 1024 * 1024 });
if (result.status === 0) {
  if (stampFile) writeFileSync(stampFile, fingerprint);
  process.exit(0);
}

const output = `${result.stdout ?? ""}${result.stderr ?? ""}`.trimEnd().split("\n");
const tail = output.slice(-MAX_OUTPUT_LINES).join("\n");
process.stderr.write(
  [
    `Kiểm tra nhanh trước khi dừng chưa xanh: \`${command}\` (exit ${result.status}).`,
    "Sửa đúng gốc lỗi rồi mới báo xong; không tắt lint, không bỏ qua test. Nếu lỗi không do thay đổi này gây ra thì nói rõ với người dùng.",
    output.length > MAX_OUTPUT_LINES ? `(${MAX_OUTPUT_LINES} dòng cuối của output)` : "",
    tail,
  ]
    .filter(Boolean)
    .join("\n"),
);
process.exit(2);
