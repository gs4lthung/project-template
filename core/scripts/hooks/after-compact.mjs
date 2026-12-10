// Hook SessionStart (sau khi auto-compact): nhắc lại bối cảnh cho Claude để không mất mạch làm việc.
import { spawnSync } from "node:child_process";
import { readStack, ROOT } from "../lib/stack.mjs";

const MAX_FILES = 40;
const checkCommand = readStack()?.commands.check ?? "lệnh check trong stack.json";
const git = spawnSync("git", ["status", "--short"], { cwd: ROOT, encoding: "utf8" });
const changed = (git.stdout || "").split("\n").filter(Boolean);
const fileList = changed.length
  ? changed.slice(0, MAX_FILES).join("\n") +
    (changed.length > MAX_FILES ? `\n… và ${changed.length - MAX_FILES} file khác` : "")
  : "(không có file thay đổi chưa commit)";

const context = [
  "Hội thoại vừa được nén (auto-compact). Trước khi làm tiếp:",
  "1. Đọc lại AGENTS.md (quy tắc bắt buộc) và tài liệu docs/ liên quan đến việc đang làm.",
  "2. Trả lời người dùng bằng tiếng Việt.",
  "3. Không bịa lại nội dung file từ trí nhớ: đọc lại file trước khi sửa.",
  "4. Gặp lỗi: tra docs/09-loi-thuong-gap.md (và docs/stack/loi-thuong-gap.md); lỗi mới thì ghi thêm vào đó.",
  `5. Trước khi báo xong: chạy \`${checkCommand}\` và báo kết quả thật.`,
  "6. Yêu cầu thay đổi đang làm phải có dòng trong docs/10-nhat-ky-yeu-cau.md; xong thì cập nhật trạng thái.",
  "",
  "File đang thay đổi (git status):",
  fileList,
].join("\n");

process.stdout.write(
  JSON.stringify({ hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: context } }),
);
