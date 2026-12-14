// Truy vết code ↔ tài liệu (docs/14): mã quy tắc, yêu cầu, quyết định nhắc trong code phải có trong sổ; quy tắc nghiệp
// vụ đang hiệu lực phải có test chứa mã của nó.
//   node scripts/check-docs.mjs
// Mã nhận diện: NV-<3+ chữ số> (docs/14), YC-<3+ chữ số> (docs/10), ADR-<4 chữ số> (file docs/quyet-dinh/<số>-*.md).
// Chỉ quét file code (bỏ docs/ và *.md: tài liệu có mã ví dụ). Test nhận diện theo stack.json → tests.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { readStack, ROOT } from "./lib/stack.mjs";

const RULES_FILE = "docs/14-quy-tac-nghiep-vu.md";
const REQUESTS_FILE = "docs/10-nhat-ky-yeu-cau.md";
const DECISIONS_DIR = "docs/quyet-dinh";
const ACTIVE_STATUS = "hiệu lực";
const REFERENCE = /\b(NV-\d{3,}|YC-\d{3,}|ADR-\d{4})\b/g;
const SKIPPED = (file) => file.startsWith("docs/") || file.endsWith(".md");

const readText = (file) => {
  const full = path.join(ROOT, file);
  return existsSync(full) ? readFileSync(full, "utf8") : "";
};

function listCodeFiles() {
  const git = (...args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8" });
  const files = [...git("ls-files").split("\n"), ...git("ls-files", "--others", "--exclude-standard").split("\n")];
  return [...new Set(files.filter(Boolean))].filter((file) => !SKIPPED(file) && existsSync(path.join(ROOT, file)));
}

/** Đọc file code; file nhị phân (có byte 0) trả về rỗng. */
function readCode(file) {
  const buffer = readFileSync(path.join(ROOT, file));
  return buffer.includes(0) ? "" : buffer.toString("utf8");
}

/** Hàng bảng markdown bắt đầu bằng mã: trả về Map mã → ô cuối (trạng thái). */
function tableIds(text, prefix) {
  const rows = text.split("\n").filter((line) => line.startsWith(`| ${prefix}-`));
  return new Map(
    rows.map((line) => {
      const cells = line.split("|").map((cell) => cell.trim()).filter(Boolean);
      return [cells[0], cells.at(-1) ?? ""];
    }),
  );
}

function decisionIds() {
  const dir = path.join(ROOT, DECISIONS_DIR);
  if (!existsSync(dir)) return new Set();
  return new Set(readdirSync(dir).flatMap((name) => (/^\d{4}-/.test(name) ? [`ADR-${name.slice(0, 4)}`] : [])));
}

function isTestFile({ file, text, tests }) {
  if (tests?.files && new RegExp(tests.files).test(file)) return true;
  return Boolean(tests?.markers) && new RegExp(tests.markers).test(text);
}

function main() {
  const rules = tableIds(readText(RULES_FILE), "NV");
  const known = new Set([...rules.keys(), ...tableIds(readText(REQUESTS_FILE), "YC").keys(), ...decisionIds()]);
  const tests = readStack()?.tests;
  const errors = [];
  const testedRules = new Set();

  for (const file of listCodeFiles()) {
    const text = readCode(file);
    const testFile = isTestFile({ file, text, tests });
    text.split("\n").forEach((line, index) => {
      for (const [id] of line.matchAll(REFERENCE)) {
        if (!known.has(id)) errors.push(`${file}:${index + 1}: ${id} không có trong sổ (docs/14, docs/10, docs/quyet-dinh)`);
        if (testFile) testedRules.add(id);
      }
    });
  }
  for (const [id, status] of rules) {
    if (status.startsWith(ACTIVE_STATUS) && !testedRules.has(id))
      errors.push(`${RULES_FILE}: ${id} đang hiệu lực nhưng không có test nào chứa mã này (tên test hoặc comment)`);
  }

  if (errors.length) {
    console.error(`✗ Truy vết code ↔ tài liệu: ${errors.length} lỗi\n  ${errors.join("\n  ")}`);
    process.exit(1);
  }
  console.log(`✓ Truy vết code ↔ tài liệu: ${rules.size} quy tắc NV, mã nhắc trong code đều có trong sổ.`);
}

main();
