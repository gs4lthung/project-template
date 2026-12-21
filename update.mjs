// Cập nhật quy chuẩn cho dự án đã dựng từ template, giữ phần dự án đã tùy biến. Xem README.md.
//
//   node ../project-template/update.mjs --target <dự án>               từ phiên bản ghi trong .template.json
//   node ../project-template/update.mjs --target <dự án> --from <sha>  tự chỉ phiên bản gốc
//
// Cách làm: dựng template ở phiên bản cũ và phiên bản hiện tại vào hai thư mục tạm (bằng chính init.mjs của từng
// phiên bản), rồi gộp ba bên từng file vào dự án bằng `git merge-file`:
//   - dự án chưa sửa file đó        → nhận bản mới
//   - dự án đã sửa, template cũng đổi → gộp; đụng cùng chỗ thì để dấu xung đột <<<<<<< và báo ra
//   - template thêm file mới          → chép vào
// Không đụng: file của dự án có từ trước (ownFiles), README.md. Dự án phải sạch (đã commit) để xem diff sau khi chạy.
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { appendMissingLines, InitError, TEMPLATE_META_FILE, walk } from "./init.mjs";
import { renamePath, renameProjectText, renameStatuses, renameTemplateText } from "./renames.mjs";

const TEMPLATE_ROOT = import.meta.dirname;
/** Không bao giờ gộp: README là của dự án; .template.json ghi lại sau cùng. */
const NEVER_MERGED = new Set(["README.md", TEMPLATE_META_FILE]);
/** Gộp bằng cách thêm dòng còn thiếu: dự án có sẵn thường có dòng riêng xen kẽ, gộp ba bên dễ xung đột vô ích. */
const LINE_MERGED = new Set([".gitignore", ".gitattributes"]);
/**
 * Sổ ghi chép (yêu cầu, quy tắc nghiệp vụ, ADR): phần chữ là của template, dòng trong bảng là của dự án. Gộp ba bên
 * hay xung đột vì dòng của dự án nằm sát tiêu đề bảng mà template vừa đổi; nên lấy bản mới rồi chèn lại các dòng.
 */
const REGISTERS = new Set(["docs/10-requirements-log.md", "docs/14-business-rules.md", "docs/decisions/README.md"]);
const REGISTER_ROW = /^\|\s*(REQ|BR|ADR)-\d/;

/** Bản mới của template, với các dòng sổ của dự án chèn ngay dưới dòng kẻ của bảng cuối (giữ thứ tự của dự án). */
export function mergeRegister(mine, next) {
  const lines = next.replace(/\n+$/, "").split("\n");
  const templateRows = new Set(lines.filter((line) => REGISTER_ROW.test(line)));
  const rows = mine.split("\n").filter((line) => REGISTER_ROW.test(line) && !templateRows.has(line));
  if (!rows.length) return next;
  const separator = lines.findLastIndex((line) => /^\|\s*:?-{3,}/.test(line));
  if (separator === -1) return `${lines.join("\n")}\n\n${rows.join("\n")}\n`;
  lines.splice(separator + 1, 0, ...rows);
  return `${lines.join("\n")}\n`;
}

const fail = (message) => {
  throw new InitError(message);
};

const git = (args, cwd = TEMPLATE_ROOT, env = process.env) =>
  execFileSync("git", args, { cwd, encoding: "utf8", env }).trim();
const toPosix = (file) => file.replaceAll("\\", "/");

function readMeta(project) {
  const file = path.join(project, TEMPLATE_META_FILE);
  if (!existsSync(file))
    fail(`${project} chưa có ${TEMPLATE_META_FILE}: tạo tay (stack, name, slug, ownFiles) rồi chạy với --from.`);
  return JSON.parse(readFileSync(file, "utf8"));
}

/** Commit gốc: --from, hoặc commit trong .template.json, hoặc commit của template có cùng tree (repo "Use this template"). */
function resolveBase({ from, meta }) {
  const candidate = from ?? meta.version;
  if (candidate && spawnSync("git", ["cat-file", "-e", `${candidate}^{commit}`], { cwd: TEMPLATE_ROOT }).status === 0) {
    return git(["rev-parse", candidate]);
  }
  if (meta.tree) {
    const match = git(["log", "--format=%H %T"])
      .split("\n")
      .find((line) => line.endsWith(` ${meta.tree}`));
    if (match) return match.split(" ")[0];
  }
  return fail("Không tìm được phiên bản gốc trong lịch sử template. Truyền --from <sha> (commit gần ngày dựng dự án).");
}

/** Xuất template ở một commit ra thư mục, qua index tạm: không đụng index hay thư mục làm việc của template. */
function exportVersion({ commit, destination, work }) {
  const env = { ...process.env, GIT_INDEX_FILE: path.join(work, "index") };
  git(["read-tree", commit], TEMPLATE_ROOT, env);
  git(["checkout-index", "-a", `--prefix=${toPosix(destination)}/`], TEMPLATE_ROOT, env);
}

/** Dựng template vào `output` bằng init.mjs của chính phiên bản đó. package.json của dự án đi kèm để init gộp scripts. */
function render({ templateDir, meta, output, project }) {
  mkdirSync(output, { recursive: true });
  const packageJson = path.join(project, "package.json");
  if (existsSync(packageJson)) cpSync(packageJson, path.join(output, "package.json"));
  const initFile = path.join(templateDir, "init.mjs");
  const args = [initFile, meta.stack, "--name", meta.name, "--target", output];
  // Bản template cũ chưa có --slug thì truyền vào sẽ lỗi.
  const initSource = readFileSync(initFile, "utf8");
  if (meta.slug && initSource.includes("slug: {")) args.push("--slug", meta.slug);
  // Không có owner trong meta (dự án dựng trước khi có CODEOWNERS) thì init tự hỏi gh như lần dựng mới.
  if (meta.owner && initSource.includes("owner: {")) args.push("--owner", meta.owner);
  execFileSync(process.execPath, args, { cwd: output, stdio: "pipe" });
}

const read = (file) => (existsSync(file) ? readFileSync(file) : null);

/** Gộp một file; trả về loại kết quả để báo cáo. */
function mergeFile({ relative, project, baseOut, newOut }) {
  const target = path.join(project, relative);
  const [mine, base, next] = [target, path.join(baseOut, relative), path.join(newOut, relative)].map(read);
  if (!next) return base && mine ? "removed" : "same";
  if (!mine) {
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, next);
    return "added";
  }
  if (mine.equals(next)) return "same";
  // Template không đổi file này giữa hai phiên bản: phần khác là tùy biến của dự án, giữ nguyên.
  if (base?.equals(next)) return "same";
  if (REGISTERS.has(relative)) {
    const merged = mergeRegister(mine.toString("utf8"), next.toString("utf8"));
    if (merged === mine.toString("utf8")) return "same";
    writeFileSync(target, merged);
    return "updated";
  }
  if (LINE_MERGED.has(relative)) {
    const merged = appendMissingLines(mine.toString("utf8"), next.toString("utf8"));
    if (merged === mine.toString("utf8")) return "same";
    writeFileSync(target, merged);
    return "updated";
  }
  if (base && mine.equals(base)) {
    writeFileSync(target, next);
    return "updated";
  }
  if (next.includes(0) || mine.includes(0)) return "conflict";
  // Không có bản gốc (file template mới mà dự án đã có sẵn) thì gộp với gốc rỗng: mọi khác biệt đều là xung đột.
  const baseFile = base ? path.join(baseOut, relative) : path.join(baseOut, ".empty");
  if (!base) writeFileSync(baseFile, "");
  const result = spawnSync("git", [
    "merge-file",
    "-L",
    "dự án",
    "-L",
    "template cũ",
    "-L",
    "template mới",
    target,
    baseFile,
    path.join(newOut, relative),
  ]);
  if (result.status === null || result.status < 0) fail(`git merge-file lỗi ở ${relative}`);
  return result.status === 0 ? "merged" : "conflict";
}

/** Ghi lại file văn bản qua `transform`; trả về true nếu nội dung đổi. File nhị phân bỏ qua. */
function rewrite(file, transform) {
  const buffer = readFileSync(file);
  if (buffer.includes(0)) return false;
  const text = buffer.toString("utf8");
  const next = transform(text);
  if (next === text) return false;
  writeFileSync(file, next);
  return true;
}

/**
 * Dự án dựng từ bản template còn tên tiếng Việt (docs/10-nhat-ky-yeu-cau.md, skill dac-ta, mã YC/NV…): đổi sang tên
 * mới theo renames.mjs, ở cả dự án lẫn bản template cũ đã dựng (baseOut), để gộp ba bên so cùng đường dẫn và cùng
 * nội dung. File do template cung cấp đổi mọi tên; file riêng của dự án chỉ đổi đường dẫn đầy đủ và mã có số (tên ngắn
 * như "bao-mat" có thể là route của app). Bản template cũ đã dùng tên mới thì không làm gì.
 * @returns {{ moved: string[], edited: string[] }}
 */
export function migrateNames({ project, baseOut, meta }) {
  const baseFiles = walk(baseOut).map(toPosix);
  if (!baseFiles.some((file) => renamePath(file) !== file)) return migrateStatuses(project);

  const templateOwned = new Set();
  for (const file of baseFiles) {
    const next = renamePath(file);
    templateOwned.add(next);
    if (next !== file) {
      mkdirSync(path.dirname(path.join(baseOut, next)), { recursive: true });
      renameSync(path.join(baseOut, file), path.join(baseOut, next));
    }
    rewrite(path.join(baseOut, next), renameTemplateText);
  }

  const tracked = () => git(["ls-files"], project).split("\n").filter(Boolean);
  const moved = [];
  for (const file of tracked()) {
    const next = renamePath(file);
    if (next === file || existsSync(path.join(project, next))) continue;
    mkdirSync(path.dirname(path.join(project, next)), { recursive: true });
    git(["mv", file, next], project);
    moved.push(`${file} → ${next}`);
  }
  const edited = tracked().filter((file) =>
    rewrite(path.join(project, file), templateOwned.has(file) ? renameTemplateText : renameProjectText),
  );
  if (meta.ownFiles) meta.ownFiles = meta.ownFiles.map(renamePath);
  const statuses = migrateStatuses(project);
  return { moved, edited: [...new Set([...edited, ...statuses.edited])] };
}

/**
 * Trạng thái tiếng Việt trong bảng của dự án (docs/10, docs/14, bảng ADR) sang tiếng Anh. Chạy cả khi tên file đã mới:
 * dự án cập nhật lên bản đã đổi tên nhưng chưa dịch vẫn còn trạng thái cũ. Không có trạng thái cũ thì không đổi gì.
 */
function migrateStatuses(project) {
  const files = git(["ls-files"], project).split("\n").filter(Boolean);
  const edited = files.filter((file) => rewrite(path.join(project, file), (text) => renameStatuses(file, text)));
  return { moved: [], edited };
}

function printMigration({ moved, edited }) {
  if (!moved.length && !edited.length) return;
  console.log(
    `\nĐổi sang tên tiếng Anh (renames.mjs): ${moved.length} file đổi tên, ${edited.length} file sửa chỗ nhắc tên cũ.`,
  );
  for (const line of moved) console.log(`  ${line}`);
  console.log("  Mã YC-/NV- trong code đã thành REQ-/BR-. Chạy lại scripts/protect-branches.mjs để đổi tên ruleset.");
}

function update({ target, from }) {
  const project = path.resolve(target);
  if (git(["status", "--porcelain"], project))
    fail("Dự án còn thay đổi chưa commit. Commit trước để xem diff sau khi cập nhật.");
  const meta = readMeta(project);
  const baseCommit = resolveBase({ from, meta });
  const newCommit = git(["rev-parse", "HEAD"]);
  if (git(["status", "--porcelain"]))
    console.log("! Template có thay đổi chưa commit: dùng bản trong thư mục làm việc.");

  const work = mkdtempSync(path.join(os.tmpdir(), "template-update-"));
  try {
    const baseTemplate = path.join(work, "base-template");
    exportVersion({ commit: baseCommit, destination: baseTemplate, work });
    const baseOut = path.join(work, "base");
    const newOut = path.join(work, "new");
    render({ templateDir: baseTemplate, meta, output: baseOut, project });
    render({ templateDir: TEMPLATE_ROOT, meta, output: newOut, project });
    const migration = migrateNames({ project, baseOut, meta });

    const ownFiles = new Set(meta.ownFiles ?? []);
    const files = new Set([...walk(baseOut), ...walk(newOut)].map(toPosix));
    const report = { added: [], updated: [], merged: [], conflict: [], removed: [] };
    for (const relative of [...files].sort()) {
      if (NEVER_MERGED.has(relative) || ownFiles.has(relative) || relative === ".empty") continue;
      const kind = mergeFile({ relative, project, baseOut, newOut });
      if (kind !== "same") report[kind].push(relative);
    }

    const newMeta = { ...meta, version: newCommit, tree: git(["rev-parse", "HEAD^{tree}"]) };
    // Giữ thứ tự khóa như init ghi, để diff chỉ thấy đúng giá trị đổi.
    const ordered = { version: newMeta.version, tree: newMeta.tree, ...newMeta };
    writeFileSync(path.join(project, TEMPLATE_META_FILE), `${JSON.stringify(ordered, null, 2)}\n`);
    printMigration(migration);
    printReport({ report, baseCommit, newCommit });
    printProjectChecks(project);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

/** Kiểm tra lõi chạy trong CI của dự án (tests.yml). Bản mới có thể thêm luật mà code cũ chưa đạt: báo ngay ở đây
 *  để sửa trong cùng lần cập nhật, thay vì bất ngờ thấy CI đỏ ở PR tính năng kế tiếp. */
const PROJECT_CHECKS = ["scripts/check-docs.mjs", "scripts/check-boundaries.mjs"];
const CHECK_TIMEOUT_MS = 60_000;

function printProjectChecks(project) {
  const results = PROJECT_CHECKS.filter((script) => existsSync(path.join(project, script))).map((script) => {
    const result = spawnSync(process.execPath, [script], { cwd: project, encoding: "utf8", timeout: CHECK_TIMEOUT_MS });
    // Không chạy được (quá giờ, lỗi spawn) thì nói rõ, để không lẫn với lỗi luật.
    const output = result.error
      ? `Không chạy được: ${result.error.message}`
      : `${result.stdout ?? ""}${result.stderr ?? ""}`.trim();
    return { script, ok: result.status === 0, output };
  });
  if (!results.length) return;
  console.log("\nKiểm tra của dự án với luật mới (CI chạy các kiểm tra này trên mọi PR):");
  for (const { script, ok, output } of results)
    console.log(`  ${ok ? "✓" : "✗"} ${script}\n    ${output.replaceAll("\n", "\n    ")}`);
  if (results.some(({ ok }) => !ok))
    console.log(
      "  Sửa các lỗi trên trong cùng lần cập nhật (thường là thêm README.md và dòng bản đồ cho thư mục tính năng).",
    );
}

function printReport({ report, baseCommit, newCommit }) {
  const labels = {
    added: "Thêm mới",
    updated: "Nhận bản mới (dự án chưa sửa)",
    merged: "Gộp ba bên, không xung đột",
    conflict: "XUNG ĐỘT: sửa tay chỗ <<<<<<< … >>>>>>>",
    removed: "Template đã bỏ (xem có nên xóa ở dự án)",
  };
  console.log(`Cập nhật template ${baseCommit.slice(0, 7)} → ${newCommit.slice(0, 7)}`);
  for (const [kind, label] of Object.entries(labels)) {
    if (report[kind].length) console.log(`\n${label} (${report[kind].length}):\n  ${report[kind].join("\n  ")}`);
  }
  console.log("\nTiếp theo: git diff → sửa xung đột → format → commands.check → commit.");
}

function main() {
  const { values } = parseArgs({ options: { target: { type: "string" }, from: { type: "string" } } });
  try {
    if (!values.target) fail("Thiếu --target <thư mục dự án>.");
    update({ target: values.target, from: values.from });
  } catch (error) {
    if (!(error instanceof InitError)) throw error;
    console.error(`✗ ${error.message}`);
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
