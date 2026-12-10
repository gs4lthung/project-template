// Hook PostToolUse của Claude Code: chạy công cụ của stack (format, lint…) lên file vừa sửa.
// Danh sách công cụ nằm ở stack.json → fileHooks: { match: regex, run: [lệnh, …tham số, "{file}"], blocking }.
// Hook có blocking: true mà lỗi thì thoát mã 2 để Claude nhận lỗi và sửa ngay.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { readStack, ROOT } from "../lib/stack.mjs";

const BLOCKING_EXIT_CODE = 2;
const ALWAYS_IGNORED = ["node_modules", ".git"];

const stack = readStack();
if (!stack?.fileHooks?.length) process.exit(0);

const input = JSON.parse(readFileSync(0, "utf8") || "{}");
const filePath = input.tool_input?.file_path ?? input.tool_response?.filePath;
if (!filePath) process.exit(0);

const relative = path.relative(ROOT, path.resolve(filePath));
const outsideRepo = relative.startsWith("..") || path.isAbsolute(relative);
const ignoredSegments = [...ALWAYS_IGNORED, ...(stack.ignoreSegments ?? [])];
const ignored = relative.split(/[\\/]/).some((segment) => ignoredSegments.includes(segment));
if (outsideRepo || ignored) process.exit(0);

// Trên Windows lệnh như pnpm là file .cmd nên phải chạy qua shell. Node nối tham số bằng dấu cách mà không escape,
// nên bọc từng tham số trong nháy kép để đường dẫn có dấu cách hay "&" không bị tách. Tên lệnh KHÔNG bọc nháy:
// cmd.exe /s bỏ nháy đầu và cuối của cả dòng, `"pnpm" "exec" …` sẽ hỏng (docs/09).
const isWindows = process.platform === "win32";
const quote = (arg) => `"${arg.replace(/"/g, '""')}"`;
function run([command, ...args]) {
  if (!isWindows) return spawnSync(command, args, { cwd: ROOT, encoding: "utf8" });
  return spawnSync([command, ...args.map(quote)].join(" "), { cwd: ROOT, encoding: "utf8", shell: true });
}

for (const hook of stack.fileHooks) {
  if (!new RegExp(hook.match).test(relative)) continue;
  const result = run(hook.run.map((part) => part.replaceAll("{file}", relative)));
  if (hook.blocking && result.status !== 0) {
    process.stderr.write(`${hook.run[0]} báo lỗi ở ${relative}:\n${result.stdout}${result.stderr}`);
    process.exit(BLOCKING_EXIT_CODE);
  }
}
