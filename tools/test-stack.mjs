// Kiểm một stack như người dùng thật: chép template ra thư mục tạm, dựng dự án, rồi chạy install → format → check
// lấy từ stack.json. CI của template (.github/workflows/template.yml) chạy script này cho mọi stack.
//
//   node tools/test-stack.mjs <stack> [--e2e]
//
// Stack chỉ áp lên dự án có sẵn (nextjs-npm) thì trước hết tạo một app bằng công cụ chính chủ (SCAFFOLDS), rồi init
// với --target, đúng như hướng dẫn ở README.
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const TEMPLATE_ROOT = path.resolve(import.meta.dirname, "..");
const PROJECT_NAME = "Dự án thử";
/** Không chép vào bản thử: lịch sử git và thư mục cài đặt/build của chính template. */
const SKIPPED_ENTRIES = new Set([".git", "node_modules", "target", ".next"]);
/**
 * Tạo app trống cho stack áp lên dự án có sẵn. Ghim phiên bản để kết quả không đổi theo ngày chạy. `stockFiles`: file
 * cấu hình mặc định của công cụ tạo app, xóa trước khi init để dùng bản của stack (README hướng dẫn y như vậy).
 */
const SCAFFOLDS = {
  "nextjs-npm": {
    command:
      'npx --yes create-next-app@16.4.6 . --ts --eslint --tailwind --app --no-src-dir --import-alias "@/*" --use-npm --yes --disable-git',
    stockFiles: ["eslint.config.mjs", "next.config.ts", "README.md"],
  },
};

function run(command, cwd) {
  console.log(`\n$ ${command}`);
  const result = spawnSync(command, { cwd, stdio: "inherit", shell: true });
  if (result.status !== 0) {
    console.error(`✗ Lệnh lỗi (mã ${result.status ?? "?"}): ${command}`);
    process.exit(1);
  }
}

function copyTemplate(destination) {
  cpSync(TEMPLATE_ROOT, destination, {
    recursive: true,
    filter: (source) => !SKIPPED_ENTRIES.has(path.basename(source)),
  });
}

function createProject(stack) {
  const workspace = mkdtempSync(path.join(os.tmpdir(), `template-${stack}-`));
  const project = path.join(workspace, "du-an-thu");
  mkdirSync(project);
  const scaffold = SCAFFOLDS[stack];
  if (scaffold) {
    run(scaffold.command, project);
    for (const file of scaffold.stockFiles) rmSync(path.join(project, file));
    run("git init -q", project);
    run(`node "${path.join(TEMPLATE_ROOT, "init.mjs")}" ${stack} --name "${PROJECT_NAME}" --target .`, project);
  } else {
    copyTemplate(project);
    run("git init -q", project);
    run(`node init.mjs ${stack} --name "${PROJECT_NAME}"`, project);
  }
  return project;
}

const stack = process.argv[2];
if (!stack) {
  console.error("Cách dùng: node tools/test-stack.mjs <stack>");
  process.exit(1);
}

const project = createProject(stack);
const { commands } = JSON.parse(readFileSync(path.join(project, "stack.json"), "utf8"));
// --e2e: chạy cả test e2e (cần Chrome; stack có e2e không cần dịch vụ ngoài như DB).
// stopCheck: lệnh hook Stop của Claude Code chạy; kiểm ở đây để lệnh khai báo sai không làm agent kẹt.
const steps = [commands.install, commands.format, commands.check, commands.stopCheck];
if (process.argv.includes("--e2e")) steps.push(commands.e2e);
for (const step of steps.filter(Boolean)) run(step, project);
console.log(`\n✓ Stack ${stack}: dựng, format và check đều xanh (${project})`);
