// Chặn icon và emoji trong code, tài liệu, commit và mô tả PR (docs/06 mục 7).
//   node scripts/check-no-icons.mjs [nhánh gốc]     mặc định origin/staging; CI truyền nhánh đích của PR
// Quét: dòng thêm mới trong diff so với nhánh gốc, commit message của nhánh, mô tả PR (biến PR_BODY).
// Vì sao: quy tắc chỉ ghi trong tài liệu thì agent hay quên khi viết nhanh (mẫu chữ ký mặc định của công cụ AI có
// emoji); máy chặn thì không lọt. Chỉ quét dòng thêm mới để dòng cũ không chặn PR không liên quan.
// Ký tự không chặn: mũi tên (→ ↔), ký hiệu chữ (© ×), ô kẻ bảng, glyph font icon viết dạng mã (`&#xE8BF;`, `\uE8BF`).
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { ROOT } from "./lib/stack.mjs";

const DEFAULT_BASE = "origin/staging";
// Emoji và ký hiệu hình: khối emoji (cờ, mặt cười, đồ vật), ký hiệu khác và dingbat (dấu tích U+2713, dấu nhân U+2717,
// U+2705, U+274C, cảnh báo U+26A0, ngôi sao U+2605), mũi tên và hình khối emoji (U+2B06, U+2B50), đồng hồ và nút phát
// (U+231A, U+23F0), bộ chọn kiểu emoji (U+FE0F), phím số emoji (U+20E3). Viết dạng mã để file này không tự chặn mình.
// Hai ký tự cuối là ký tự ghép: đặt ngoài lớp ký tự (ESLint no-misleading-character-class).
const ICONS = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{231A}\u{231B}\u{23E9}-\u{23FA}]|\u{FE0F}|\u{20E3}/gu;
// File nhị phân hay tự sinh: không phải chữ người viết.
const IGNORED_FILE = /(?:^|\/)(?:package-lock\.json|pnpm-lock\.yaml|yarn\.lock|Cargo\.lock|packages\.lock\.json)$/;

/** Mỗi dòng có icon: số dòng (tính từ 1), các icon tìm thấy và đoạn chữ quanh đó. */
export function findIcons(text) {
  return text
    .split("\n")
    .map((line, index) => ({ line: index + 1, icons: line.match(ICONS) ?? [], text: line.trim() }))
    .filter((found) => found.icons.length);
}

/** Dòng thêm mới theo file, kèm số dòng trong file mới (để chú thích đúng chỗ trên PR). */
export function addedLines(diff) {
  const added = [];
  let file;
  let lineNumber = 0;
  for (const line of diff.split("\n")) {
    if (line.startsWith("+++ ")) {
      file = line.startsWith("+++ b/") ? line.slice(6) : undefined;
    } else if (line.startsWith("@@")) {
      lineNumber = Number(/\+(\d+)/.exec(line)?.[1] ?? 0);
    } else if (file && line.startsWith("+")) {
      added.push({ file, line: lineNumber, text: line.slice(1) });
      lineNumber++;
    } else if (file && !line.startsWith("-") && !line.startsWith("\\")) {
      lineNumber++;
    }
  }
  return added.filter(({ file }) => !IGNORED_FILE.test(file));
}

function git(args) {
  return execFileSync("git", args, { cwd: ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
}

const show = (icons) => icons.map((icon) => `U+${icon.codePointAt(0).toString(16).toUpperCase()}`).join(" ");

function main() {
  const base = process.argv[2] ?? DEFAULT_BASE;
  const annotate = process.env.GITHUB_ACTIONS === "true";
  const errors = [];

  for (const { file, line, text } of addedLines(git(["diff", "--unified=0", "--no-color", `${base}...HEAD`]))) {
    const icons = text.match(ICONS);
    if (!icons) continue;
    const message = `icon ${show(icons)}: ${text.trim().slice(0, 120)}`;
    errors.push(annotate ? `::error file=${file},line=${line}::${message}` : `${file}:${line}: ${message}`);
  }
  for (const commit of git(["log", "--format=%H", `${base}..HEAD`]).split("\n").filter(Boolean)) {
    for (const found of findIcons(git(["log", "-1", "--format=%B", commit]))) {
      errors.push(`commit ${commit.slice(0, 7)}: icon ${show(found.icons)}: ${found.text.slice(0, 120)}`);
    }
  }
  for (const found of findIcons(process.env.PR_BODY ?? "")) {
    errors.push(`mô tả PR, dòng ${found.line}: icon ${show(found.icons)}: ${found.text.slice(0, 120)}`);
  }

  if (!errors.length) {
    console.log("Không có icon hay emoji trong dòng mới, commit và mô tả PR.");
    return;
  }
  console.error(errors.join("\n"));
  console.error(
    `${errors.length} chỗ có icon hay emoji (docs/06 mục 7). Viết bằng chữ: "Sai:"/"Đúng:" thay cho dấu, bỏ emoji ở chữ ký.`,
  );
  process.exitCode = 1;
}

// Chạy khi gọi trực tiếp; import từ test thì chỉ lấy hàm.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
