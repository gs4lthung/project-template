// Truy vết code ↔ tài liệu (docs/14): mã quy tắc, yêu cầu, quyết định nhắc trong code phải có trong sổ; quy tắc nghiệp
// vụ đang hiệu lực phải có test chứa mã của nó.
//   node scripts/check-docs.mjs
// Mã nhận diện: NV-<3+ chữ số> (docs/14), YC-<3+ chữ số> (docs/10), ADR-<4 chữ số> (file docs/quyet-dinh/<số>-*.md).
// Chỉ quét file code (bỏ docs/ và *.md: tài liệu có mã ví dụ). Test nhận diện theo stack.json → tests.
// Bản đồ tính năng (docs/15 mục 2): mỗi thư mục `features/<x>/` có README.md và có một dòng trong bảng tính năng của
// docs/thiet-ke/README.md, để agent đọc bản đồ là biết sửa ở đâu thay vì lục cả repo.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { featureOf, listProjectFiles, readStack, ROOT } from "./lib/stack.mjs";

const RULES_FILE = "docs/14-quy-tac-nghiep-vu.md";
const REQUESTS_FILE = "docs/10-nhat-ky-yeu-cau.md";
const DECISIONS_DIR = "docs/quyet-dinh";
const ACTIVE_STATUS = "hiệu lực";
const REFERENCE = /\b(NV-\d{3,}|YC-\d{3,}|ADR-\d{4})\b/g;
const SKIPPED = (file) => file.startsWith("docs/") || file.endsWith(".md");
const FEATURE_MAP = "docs/thiet-ke/README.md";

const readText = (file) => {
  const full = path.join(ROOT, file);
  return existsSync(full) ? readFileSync(full, "utf8") : "";
};

/** Lỗi bản đồ tính năng: thư mục tính năng thiếu README.md hoặc chưa có trong bảng của docs/thiet-ke/README.md. */
function featureMapErrors(files) {
  const features = [...new Set(files.map(featureOf).filter(Boolean))];
  const map = readText(FEATURE_MAP);
  return features.flatMap((feature) => [
    ...(files.includes(`${feature}/README.md`)
      ? []
      : [`${feature}/: thiếu README.md (mô tả, NV áp dụng, sơ đồ; docs/15)`]),
    ...(!map || map.includes(feature) ? [] : [`${FEATURE_MAP}: bảng tính năng chưa có dòng cho \`${feature}\``]),
  ]);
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
      const cells = line
        .split("|")
        .map((cell) => cell.trim())
        .filter(Boolean);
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
  const stack = readStack();
  // Làm nhóm (docs/17): mã YC là số issue GitHub, không nằm trong docs/10; kiểm offline được thì chỉ còn dạng mã.
  const isKnown = (id) => known.has(id) || (Boolean(stack?.lamNhom) && id.startsWith("YC-"));
  const tests = stack?.tests;
  const files = listProjectFiles();
  const errors = featureMapErrors(files);
  const testedRules = new Set();

  for (const file of files.filter((item) => !SKIPPED(item))) {
    const text = readCode(file);
    const testFile = isTestFile({ file, text, tests });
    text.split("\n").forEach((line, index) => {
      for (const [id] of line.matchAll(REFERENCE)) {
        if (!isKnown(id))
          errors.push(`${file}:${index + 1}: ${id} không có trong sổ (docs/14, docs/10, docs/quyet-dinh)`);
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
