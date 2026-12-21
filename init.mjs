// Dựng dự án từ template: lõi (core/) + một stack (stacks/<tên>/). Xem README.md.
//
//   node init.mjs <stack> --name "Tên dự án"                    dựng ngay tại repo này (repo vừa tạo từ template)
//   node init.mjs <stack> --name "Tên dự án" --target <thư mục>  áp quy chuẩn lên một dự án có sẵn
//   node init.mjs --list                                         liệt kê các stack
//   Thêm --slug <ten-ma> để tự đặt tên mã (tên gói, image, file service); mặc định lấy từ --name.
//   Thêm --owner <tên GitHub hoặc @org/nhom> cho CODEOWNERS; mặc định lấy tài khoản đang đăng nhập gh.
//
// Áp lên dự án có sẵn thì KHÔNG ghi đè file đã có (trừ khi thêm --force): in danh sách file bị bỏ qua để tự gộp tay.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

const TEMPLATE_ROOT = import.meta.dirname;
const CORE_DIR = path.join(TEMPLATE_ROOT, "core");
const STACKS_DIR = path.join(TEMPLATE_ROOT, "stacks");
/**
 * Token trong nội dung file. Tên mã có ba dạng: `ten-ma` (gói, image, file), `ten_ma` (tên crate Rust, module) và
 * `TenMa` (namespace, assembly .NET).
 */
const TOKENS = {
  name: "{{PROJECT_NAME}}",
  slug: "{{SLUG}}",
  slugSnake: "{{SLUG_SNAKE}}",
  slugPascal: "{{SLUG_PASCAL}}",
  owner: "{{OWNER}}",
};
/** Chủ CODEOWNERS khi không có --owner và không hỏi được gh: giữ chỗ dễ thấy để sửa tay. */
const OWNER_PLACEHOLDER = "@ten-github-cua-ban";
/** Tên file chứa chuỗi này được đổi thành tên mã khi chép (ví dụ deploy/__SLUG__.service). */
const SLUG_IN_PATH = "__SLUG__";
/** Thư mục và file chỉ dùng để phát triển template, xóa khi dựng tại chỗ. */
const TEMPLATE_ONLY = [
  "core",
  "stacks",
  "tools",
  "init.mjs",
  "update.mjs",
  "renames.mjs",
  "TEMPLATE.md",
  ".github/workflows/template.yml",
  ".github/ISSUE_TEMPLATE",
  ".github/CONTRIBUTING.md",
  ".github/SECURITY.md",
  "LICENSE",
];
/** Dự án ghi lại đã dựng từ phiên bản template nào, để update.mjs biết gốc khi gộp ba bên. */
export const TEMPLATE_META_FILE = ".template.json";
const STACK_MARKERS = { docs: "<!-- STACK:DOCS -->", rules: "<!-- STACK:RULES -->" };
const STACK_SECTIONS = { docs: "<!-- DOCS -->", rules: "<!-- RULES -->" };
/**
 * File của stack được ghép vào file của lõi thay vì chép đè. `indent`: mảnh dependabot viết ở cột 0 (để formatter
 * không đẩy lệch), khi ghép phải nằm dưới khóa `updates:` của lõi nên thụt vào 2 dấu cách.
 */
const APPENDED_FILES = [
  { fragment: "dependabot.yml", destination: ".github/dependabot.yml", indent: "  " },
  { fragment: "gitignore", destination: ".gitignore", indent: "" },
];
export class InitError extends Error {}
const fail = (message) => {
  throw new InitError(message);
};

/** "Cửa hàng API" → "cua-hang-api"; bỏ dấu tiếng Việt. */
function slugify(text) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** "cua-hang-api" → "CuaHangApi"; phần bắt đầu bằng số giữ nguyên ("api-2" → "Api2"). */
export const pascalCase = (slug) =>
  slug
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");

const toDestination = (relative, slug) => relative.replaceAll(SLUG_IN_PATH, slug);

function listStacks() {
  return readdirSync(STACKS_DIR).filter(
    (name) => !name.startsWith("_") && existsSync(path.join(STACKS_DIR, name, "stack.json")),
  );
}

/** Mọi file (đường dẫn tương đối) trong một thư mục, kể cả file ẩn. Thư mục không có thì rỗng: files/, docs/ của stack là tùy chọn. */
export function walk(dir, prefix = "") {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const relative = path.join(prefix, name);
    return statSync(path.join(dir, name)).isDirectory() ? walk(path.join(dir, name), relative) : [relative];
  });
}

const PROJECT_NOTES_HEADING = "## Ghi chú riêng của dự án (có từ trước khi áp quy chuẩn)";

/** "/node_modules", "node_modules/" và "node_modules" cùng nghĩa với thư mục ở gốc: so sánh sau khi bỏ "/" hai đầu. */
const normalizeIgnoreLine = (line) => line.trim().replace(/^\/|\/$/g, "");

/**
 * Nối các dòng của `incoming` mà `existing` chưa có (gitignore, gitattributes): giữ nguyên dòng cũ và thứ tự.
 * Dòng phủ định (`!.env.example`) đã có sẵn vẫn được nối lại nếu một dòng đứng trước nó trong `incoming` được nối:
 * gitignore lấy dòng khớp cuối cùng, nên `.env*` nối vào sau `!.env.example` cũ sẽ ignore luôn file mẫu.
 */
export function appendMissingLines(existing, incoming) {
  const present = new Set(existing.split(/\r?\n/).map(normalizeIgnoreLine));
  let appendedBefore = false;
  const missing = incoming.split(/\r?\n/).filter((line) => {
    if (!line.trim()) return false;
    const isMissing = !present.has(normalizeIgnoreLine(line));
    const reapplyNegation = line.trim().startsWith("!") && appendedBefore;
    if (isMissing && !line.trim().startsWith("#")) appendedBefore = true;
    return isMissing || reapplyNegation;
  });
  // Chỉ còn thiếu comment (tiêu đề nhóm) thì thôi: nối vào chỉ để lại một tiêu đề rỗng.
  const hasRealLine = missing.some((line) => !line.trim().startsWith("#"));
  return hasRealLine ? `${existing.trimEnd()}\n\n${missing.join("\n")}\n` : existing;
}

/**
 * File đã có ở dự án đích nhưng gộp được thay vì bỏ qua. AGENTS.md: quy chuẩn đứng đầu, nội dung cũ giữ nguyên ở
 * cuối (có thể là khối do công cụ tự sinh, ví dụ của `next dev`, xóa đi thì công cụ lại thêm vào).
 */
const MERGERS = {
  "AGENTS.md": (existing, incoming) =>
    existing.includes(PROJECT_NOTES_HEADING)
      ? existing
      : `${incoming.trimEnd()}\n\n${PROJECT_NOTES_HEADING}\n\n${existing.trim()}\n`,
  ".gitignore": appendMissingLines,
  ".gitattributes": appendMissingLines,
};

/** Chép từng file; file đã có ở đích thì gộp (nếu có cách gộp) hoặc bỏ qua (ghi vào skipped), trừ khi force. */
function copyTree({ from, to, force, skipped, slug }) {
  for (const relative of walk(from)) {
    const destination = path.join(to, toDestination(relative, slug));
    if (existsSync(destination) && !force) {
      const merge = MERGERS[relative];
      if (merge) {
        const incoming = readFileSync(path.join(from, relative), "utf8");
        writeFileSync(destination, merge(readFileSync(destination, "utf8"), incoming));
      } else {
        skipped.push(path.relative(process.cwd(), destination));
      }
      continue;
    }
    mkdirSync(path.dirname(destination), { recursive: true });
    cpSync(path.join(from, relative), destination);
  }
}

/** Tách AGENTS.stack.md thành phần DOCS (hàng bảng) và RULES (quy tắc). */
function readStackAgents(stackDir) {
  const text = readFileSync(path.join(stackDir, "AGENTS.stack.md"), "utf8");
  const docsAt = text.indexOf(STACK_SECTIONS.docs);
  const rulesAt = text.indexOf(STACK_SECTIONS.rules);
  if (docsAt < 0 || rulesAt < docsAt) fail("AGENTS.stack.md phải có <!-- DOCS --> rồi tới <!-- RULES -->.");
  return {
    docs: text.slice(docsAt + STACK_SECTIONS.docs.length, rulesAt).trim(),
    rules: text.slice(rulesAt + STACK_SECTIONS.rules.length).trim(),
  };
}

function mergeAgents({ target, stackDir }) {
  const file = path.join(target, "AGENTS.md");
  if (!existsSync(file)) return;
  const sections = readStackAgents(stackDir);
  // Hàng của stack phải dính liền hàng cuối bảng của lõi: formatter hay chèn dòng trống trước comment, còn một dòng
  // trống ở giữa thì markdown tách thành bảng thứ hai không có tiêu đề.
  const merged = readFileSync(file, "utf8")
    .replace(new RegExp(`\\n\\s*${STACK_MARKERS.docs}`), `\n${sections.docs}`)
    .replace(STACK_MARKERS.rules, sections.rules);
  writeFileSync(file, merged);
}

function appendStackFragments({ target, stackDir }) {
  for (const { fragment, destination, indent } of APPENDED_FILES) {
    const source = path.join(stackDir, fragment);
    if (!existsSync(source)) continue;
    const file = path.join(target, destination);
    const lines = readFileSync(source, "utf8").trimEnd().split("\n");
    const indented = lines.map((line) => (line ? indent + line : line)).join("\n");
    if (!existsSync(file)) {
      writeFileSync(file, `${indented}\n`);
      continue;
    }
    const current = readFileSync(file, "utf8");
    // gitignore: chỉ nối dòng còn thiếu (dự án có sẵn thường đã có node_modules/…). dependabot: nối cả khối một lần.
    if (fragment === "gitignore") writeFileSync(file, appendMissingLines(current, indented));
    else if (!current.includes(indented.trim())) writeFileSync(file, `${current.trimEnd()}\n\n${indented}\n`);
  }
}

/**
 * Gộp package.json có sẵn với yêu cầu của stack:
 * - `wanted` (stack.json → packageJson): thêm khóa còn thiếu. Khóa đã có mà khác giá trị thì giữ (dự án có thể có lý
 *   do riêng) và trả về trong `conflicts` để gộp tay.
 * - `required` (stack.json → packageJsonRequired): luôn đặt, vì công cụ của stack không chạy được với giá trị cũ
 *   (ví dụ Vitest đòi @types/node mới hơn bản create-next-app tạo sẵn). Thay đổi trả về trong `changed`.
 */
function mergePackageJson({ target, wanted, required }) {
  const file = path.join(target, "package.json");
  const result = { conflicts: [], changed: [] };
  if (!existsSync(file) || !(wanted || required)) return result;
  const pkg = JSON.parse(readFileSync(file, "utf8"));
  for (const [section, entries] of Object.entries(wanted ?? {})) {
    pkg[section] ??= {};
    for (const [key, value] of Object.entries(entries)) {
      if (!(key in pkg[section])) pkg[section][key] = value;
      else if (pkg[section][key] !== value) {
        result.conflicts.push(`${section}.${key}: đang "${pkg[section][key]}", chuẩn "${value}"`);
      }
    }
  }
  for (const [section, entries] of Object.entries(required ?? {})) {
    pkg[section] ??= {};
    for (const [key, value] of Object.entries(entries)) {
      if (pkg[section][key] === value) continue;
      result.changed.push(`${section}.${key}: "${pkg[section][key] ?? "(chưa có)"}" → "${value}"`);
      pkg[section][key] = value;
    }
  }
  writeFileSync(file, `${JSON.stringify(pkg, null, 2)}\n`);
  return result;
}

/** Thay token trong các file vừa chép. File nhị phân (có byte 0, ví dụ font) bỏ qua. */
function fillTokens({ target, files, values }) {
  for (const relative of files) {
    const file = path.join(target, relative);
    if (!existsSync(file)) continue;
    const buffer = readFileSync(file);
    if (buffer.includes(0)) continue;
    const text = buffer.toString("utf8");
    const filled = Object.entries(TOKENS).reduce((result, [key, token]) => result.replaceAll(token, values[key]), text);
    if (filled !== text) writeFileSync(file, filled);
  }
}

/** Bật hook git của lõi (.githooks): không phụ thuộc husky nên stack nào cũng dùng được. */
function enableGitHooks(target) {
  if (!existsSync(path.join(target, ".git"))) return false;
  execFileSync("git", ["config", "core.hooksPath", ".githooks"], { cwd: target });
  return true;
}

const toPosix = (file) => file.replaceAll("\\", "/");
const git = (args) =>
  execFileSync("git", args, { cwd: TEMPLATE_ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

/**
 * Phiên bản template đang dùng: commit và cây thư mục (tree). Repo tạo bằng "Use this template" có commit khác hẳn
 * template nhưng cùng tree, nên update.mjs tìm lại được commit gốc theo tree. `ownFiles`: file của dự án có từ trước
 * (init bỏ qua), update không bao giờ gộp vào.
 */
function writeTemplateMeta({ target, stack, name, slug, owner, ownFiles }) {
  let version = null;
  let tree = null;
  try {
    version = git(["rev-parse", "HEAD"]);
    tree = git(["rev-parse", "HEAD^{tree}"]);
    if (git(["status", "--porcelain"]))
      console.log("! Template có thay đổi chưa commit: update sau này sẽ lấy gốc là commit HEAD.");
  } catch {
    console.log("! Template không phải repo git: không ghi được phiên bản, update phải truyền --from.");
  }
  const meta = { version, tree, stack, name, slug, owner, ownFiles };
  writeFileSync(
    path.join(target, TEMPLATE_META_FILE),
    `${JSON.stringify(meta, null, 2)}
`,
  );
}

function removeTemplateFiles() {
  for (const entry of TEMPLATE_ONLY) {
    rmSync(path.join(TEMPLATE_ROOT, entry), { recursive: true, force: true });
  }
}

/** Chủ CODEOWNERS: --owner, không có thì tài khoản gh đang đăng nhập, không có nữa thì để giữ chỗ. */
function resolveOwner(option) {
  if (option) return option.startsWith("@") ? option : `@${option}`;
  try {
    const login = execFileSync("gh", ["api", "user", "--jq", ".login"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    if (login) return `@${login}`;
  } catch {
    // Không có gh hoặc chưa đăng nhập: rơi xuống giữ chỗ.
  }
  return OWNER_PLACEHOLDER;
}

function init({ stack, name, slug: slugOption, owner: ownerOption, target, force }) {
  if (!listStacks().includes(stack)) fail(`Không có stack "${stack}". Có: ${listStacks().join(", ")}`);
  if (!name) fail('Thiếu --name "Tên dự án".');
  const slug = slugOption ?? slugify(name);
  if (!/^[a-z][a-z0-9-]*$/.test(slug))
    fail(`Tên mã "${slug}" không hợp lệ: chữ thường, số, gạch nối, bắt đầu bằng chữ.`);
  const owner = resolveOwner(ownerOption);
  const inPlace = path.resolve(target) === TEMPLATE_ROOT;
  if (existsSync(path.join(target, "stack.json")) && !force) fail(`${target} đã có stack.json (đã init rồi).`);

  const stackDir = path.join(STACKS_DIR, stack);
  const skipped = [];
  // Dựng tại chỗ: README của template bị thay bằng README của dự án, nên luôn ghi đè.
  copyTree({ from: CORE_DIR, to: target, force: force || inPlace, skipped, slug });
  copyTree({ from: path.join(stackDir, "files"), to: target, force: force || inPlace, skipped, slug });
  copyTree({ from: path.join(stackDir, "docs"), to: path.join(target, "docs", "stack"), force, skipped, slug });
  cpSync(path.join(stackDir, "stack.json"), path.join(target, "stack.json"));
  mergeAgents({ target, stackDir });
  appendStackFragments({ target, stackDir });
  const stackConfig = JSON.parse(readFileSync(path.join(stackDir, "stack.json"), "utf8"));
  const packageResult = mergePackageJson({
    target,
    wanted: stackConfig.packageJson,
    required: stackConfig.packageJsonRequired,
  });

  // Chỉ thay token trong file vừa chép (file bị bỏ qua là của dự án, giữ nguyên).
  const written = [...walk(CORE_DIR), ...walk(path.join(stackDir, "files"))]
    .map((relative) => toDestination(relative, slug))
    .filter((relative) => !skipped.includes(path.relative(process.cwd(), path.join(target, relative))));
  fillTokens({
    target,
    files: [...written, "AGENTS.md", "README.md"],
    values: { name, slug, slugSnake: slug.replaceAll("-", "_"), slugPascal: pascalCase(slug), owner },
  });
  writeTemplateMeta({
    target,
    stack,
    name,
    slug,
    owner,
    ownFiles: skipped.map((file) => toPosix(path.relative(target, path.resolve(file)))),
  });
  const hooksOn = enableGitHooks(target);
  if (inPlace) removeTemplateFiles();

  const { commands } = stackConfig;
  console.log(`✓ Đã dựng "${name}" với stack ${stack} tại ${target}`);
  if (skipped.length) console.log(`! Bỏ qua ${skipped.length} file đã có (gộp tay):\n  ${skipped.join("\n  ")}`);
  const { conflicts, changed } = packageResult;
  if (changed.length) console.log(`✓ package.json đã nâng (stack bắt buộc):\n  ${changed.join("\n  ")}`);
  if (conflicts.length)
    console.log(`! package.json khác chuẩn ở ${conflicts.length} chỗ (gộp tay):\n  ${conflicts.join("\n  ")}`);
  if (owner === OWNER_PLACEHOLDER)
    console.log(
      `! CODEOWNERS đang để ${OWNER_PLACEHOLDER}: sửa tay trong .github/CODEOWNERS (hoặc chạy lại với --owner).`,
    );
  if (!hooksOn) console.log("! Chưa phải repo git: sau git init, chạy git config core.hooksPath .githooks");
  // Format một lần sau khi cài: AGENTS.md vừa được ghép thêm hàng của stack nên bảng chưa thẳng hàng.
  const steps = [commands.install, commands.format, commands.check, "commit đầu tiên"].filter(Boolean);
  console.log(`Tiếp theo: ${steps.join("  →  ")}`);
}

function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      name: { type: "string" },
      slug: { type: "string" },
      owner: { type: "string" },
      target: { type: "string", default: TEMPLATE_ROOT },
      force: { type: "boolean", default: false },
      list: { type: "boolean", default: false },
    },
  });

  try {
    if (values.list) {
      console.log(listStacks().join("\n"));
    } else {
      init({
        stack: positionals[0],
        name: values.name,
        slug: values.slug,
        owner: values.owner,
        target: path.resolve(values.target),
        force: values.force,
      });
    }
  } catch (error) {
    if (!(error instanceof InitError)) throw error;
    console.error(`✗ ${error.message}`);
    process.exit(1);
  }
}

// Chỉ chạy CLI khi gọi trực tiếp; update.mjs import các hàm ở trên.
if (import.meta.main) main();
