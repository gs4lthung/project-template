// Chặn việc làm yếu kiểm tra để cho qua (docs/12 mục 9): agent (và người) dưới áp lực "cho xanh" hay xóa hoặc skip
// test, thêm comment tắt lint, tắt lỗi kiểu, hạ ngưỡng. Đây là chiều ngược lại của check-tests.mjs.
//   node scripts/check-test-weakening.mjs [nhánh gốc]     mặc định origin/staging; CI truyền nhánh đích của PR
// Lỗi (chặn PR):  tổng số ca test giảm; thêm skip/only/ignore; thêm comment tắt lint hoặc tắt kiểm tra kiểu.
// Cảnh báo (không chặn, hiện trên PR để người review xem kỹ): sửa file cấu hình test, lint, kiểu, mutation, CI.
// Có chủ đích (xóa test trùng, tắt một luật có lý do): ghi "[nới kiểm tra]" kèm lý do trong mô tả PR (biến PR_BODY).
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { readStack, ROOT } from "./lib/stack.mjs";

const DEFAULT_BASE = "origin/staging";
const SKIP_MARKER = "[nới kiểm tra]";
const SELF = "scripts/check-test-weakening.mjs";
const IGNORED_FILE = /(?:\.md$|^docs\/|(?:^|\/)(?:package-lock\.json|pnpm-lock\.yaml|Cargo\.lock|packages\.lock\.json)$)/;
// Dòng tắt cảnh báo do công cụ sinh code tự viết, không phải người thêm vào: chỉ bỏ qua đúng dòng đó, trong đúng loại
// file đó. `dotnet ef migrations add` viết dòng này vào mọi file Designer và ModelSnapshot (stack dotnet-postgres).
const GENERATED_SUPPRESSIONS = [
  {
    file: /(?:^|\/)Migrations\/[^/]+(?:\.Designer|ModelSnapshot)\.cs$/,
    line: /^\s*#pragma warning disable 612, 618\s*$/,
  },
];
const isGeneratedSuppression = (file, line) =>
  GENERATED_SUPPRESSIONS.some((generated) => generated.file.test(file) && generated.line.test(line));

const TEST_CASE = [
  /^\s*(?:it|test)(?:\.(?:each|concurrent)\b[^(]*)?\s*\(/,
  /#\[(?:tokio::)?test\]/,
  /^\s*(?:async\s+)?def test_/,
  /\[(?:Fact|Theory)\b/,
];
const SKIPPED_TEST = [
  /\b(?:it|test|describe)\.(?:skip|only|fixme)\b/,
  /\b(?:xit|xtest|xdescribe|fit|fdescribe)\s*\(/,
  /#\[ignore\b/,
  /@pytest\.mark\.(?:skip|xfail)|@unittest\.skip/,
  /\[(?:Fact|Theory)\s*\([^)]*\bSkip(?:When|Unless)?\s*=|\bAssert\.Skip(?:When|Unless)?\s*\(/,
];
const SUPPRESSION = [
  /eslint-disable/,
  /@ts-(?:ignore|nocheck|expect-error)/,
  /#!?\[allow\(/,
  /#\s*(?:noqa|type:\s*ignore)/,
  /\b(?:istanbul|c8|v8) ignore\b/,
  /biome-ignore/,
  /#pragma\s+warning\s+disable/,
  /\[(?:assembly:\s*)?SuppressMessage\(/,
  /<NoWarn>/,
];
const CHECK_CONFIG =
  /(?:^|\/)(?:(?:stryker|vitest|playwright|eslint|jest)\.config\.[a-z]+|\.eslintrc[^/]*|tsconfig[^/]*\.json|\.?clippy\.toml|rustfmt\.toml|mutants\.toml|\.prettierrc[^/]*|\.gitleaks\.toml|pyproject\.toml|stack\.json|\.editorconfig|\.globalconfig|Directory\.Build\.(?:props|targets)|stryker-config\.json|global\.json)$|^\.github\/workflows\//;

const git = (...args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });

/** Dòng thêm và bớt theo từng file, so điểm tách nhánh với cây làm việc (gồm cả thay đổi chưa commit ở máy). */
function diffByFile(base) {
  const mergeBase = git("merge-base", base, "HEAD").trim();
  const files = new Map();
  let current;
  for (const line of git("diff", "--unified=0", "--no-color", "-M", mergeBase).split("\n")) {
    const header = /^diff --git a\/(.+) b\/(.+)$/.exec(line);
    if (header) {
      current = { added: [], removed: [] };
      files.set(header[2], current);
    } else if (current && line.startsWith("+") && !line.startsWith("+++")) current.added.push(line.slice(1));
    else if (current && line.startsWith("-") && !line.startsWith("---")) current.removed.push(line.slice(1));
  }
  return files;
}

const matchesAny = (patterns) => (line) => patterns.some((pattern) => pattern.test(line));

export function analyze(files, testCasePatterns) {
  const isTestCase = matchesAny(testCasePatterns);
  const errors = [];
  const warnings = [];
  let netCases = 0;
  for (const [file, { added, removed }] of files) {
    if (file === SELF || IGNORED_FILE.test(file)) continue;
    netCases += added.filter(isTestCase).length - removed.filter(isTestCase).length;
    for (const line of added.filter(matchesAny(SKIPPED_TEST)))
      errors.push({ file, message: `thêm skip/only: ${line.trim()}` });
    for (const line of added.filter(matchesAny(SUPPRESSION)).filter((line) => !isGeneratedSuppression(file, line)))
      errors.push({ file, message: `thêm comment tắt kiểm tra: ${line.trim()}` });
    if (CHECK_CONFIG.test(file))
      warnings.push({ file, message: "sửa cấu hình kiểm tra: xem kỹ có hạ ngưỡng hay tắt luật không" });
  }
  if (netCases < 0) errors.unshift({ file: "", message: `tổng số ca test giảm ${-netCases} so với nhánh gốc` });
  return { errors, warnings };
}

function report({ errors, warnings }) {
  const annotate = process.env.GITHUB_ACTIONS === "true";
  for (const { file, message } of warnings) {
    console.log(annotate ? `::warning file=${file}::${message}` : `! ${file}: ${message}`);
  }
  for (const { file, message } of errors) {
    const where = file ? `${file}: ` : "";
    console.error(annotate && file ? `::error file=${file}::${message}` : `✗ ${where}${message}`);
  }
}

/** Mô tả PR bỏ phần comment HTML (hướng dẫn của mẫu PR có nhắc dấu cho qua, không được tính). */
const prBody = () => (process.env.PR_BODY ?? "").replace(/<!--[\s\S]*?-->/g, "");

function main() {
  const base = process.argv[2] ?? DEFAULT_BASE;
  const markers = readStack()?.tests?.markers;
  const result = analyze(diffByFile(base), markers ? [...TEST_CASE, new RegExp(markers)] : TEST_CASE);
  report(result);
  if (!result.errors.length) {
    console.log("✓ Không thấy test bị xóa, bị skip hay kiểm tra bị tắt.");
    return;
  }
  if (prBody().includes(SKIP_MARKER)) {
    console.log(`! Có ${result.errors.length} chỗ nới kiểm tra, mô tả PR ghi ${SKIP_MARKER}: cho qua.`);
    return;
  }
  console.error(
    [
      `✗ ${result.errors.length} chỗ làm yếu kiểm tra so với ${base}. Sửa đúng gốc lỗi thay vì xóa, skip hay tắt kiểm tra.`,
      `Nếu có chủ đích (test trùng, luật không hợp), ghi "${SKIP_MARKER}" kèm lý do trong mô tả PR.`,
    ].join("\n"),
  );
  process.exitCode = 1;
}

// Chạy khi gọi trực tiếp; import từ test thì chỉ lấy hàm.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
