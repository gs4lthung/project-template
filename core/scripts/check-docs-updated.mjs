// Tài liệu đi cùng code (AGENTS.md "Cách làm" và "Định nghĩa xong"):
//   node scripts/check-docs-updated.mjs [nhánh gốc]     mặc định origin/staging; CI truyền nhánh đích của PR
// Lỗi (chặn PR): đổi code mà docs/10-nhat-ky-yeu-cau.md không đổi (mỗi yêu cầu một dòng, cập nhật trạng thái).
//   Bỏ qua: nhánh của Dependabot (biến HEAD_REF), dự án làm nhóm (stack.json → lamNhom: yêu cầu là issue).
//   Việc vặt không cần dòng (docs/10 quy tắc 4): ghi "[không ghi docs/10]" kèm lý do trong mô tả PR (biến PR_BODY).
// Cảnh báo (không chặn): đổi code trong một tính năng có README.md mà README không đổi; xem README còn đúng không.
// Vì sao: hai việc này agent hay quên khi tập trung vào code, và chủ dự án chỉ thấy khi đọc lại tài liệu đã lệch.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { featureOf, readStack, ROOT } from "./lib/stack.mjs";

const DEFAULT_BASE = "origin/staging";
export const REQUEST_LOG = "docs/10-nhat-ky-yeu-cau.md";
export const SKIP_MARKER = "[không ghi docs/10]";
// Không phải code: tài liệu, file khóa phụ thuộc, cấu hình Dependabot.
const NOT_CODE = /(?:\.md$|^docs\/|(?:^|\/)(?:package-lock\.json|pnpm-lock\.yaml|yarn\.lock|Cargo\.lock|packages\.lock\.json)$|^\.github\/dependabot\.yml$)/;

/**
 * @param {{ files: string[], lamNhom?: boolean, body?: string, headRef?: string, hasReadme: (feature: string) => boolean }} input
 * @returns {{ errors: string[], warnings: { file: string, message: string }[] }}
 */
export function analyze({ files, lamNhom = false, body = "", headRef = "", hasReadme }) {
  const changed = new Set(files);
  const code = files.filter((file) => !NOT_CODE.test(file));
  const errors = [];
  const skipLog = lamNhom || headRef.startsWith("dependabot/") || body.includes(SKIP_MARKER);
  if (code.length && !changed.has(REQUEST_LOG) && !skipLog) {
    errors.push(
      `đổi ${code.length} file code mà ${REQUEST_LOG} không đổi: thêm hay cập nhật dòng YC của yêu cầu này` +
        ` (việc vặt không cần dòng: ghi "${SKIP_MARKER}" kèm lý do trong mô tả PR)`,
    );
  }
  const warnings = [];
  const features = new Set(code.map(featureOf).filter(Boolean));
  for (const feature of features) {
    const readme = `${feature}/README.md`;
    if (hasReadme(feature) && !changed.has(readme)) {
      warnings.push({ file: readme, message: "code của tính năng đổi mà README không đổi: README còn đúng không?" });
    }
  }
  return { errors, warnings };
}

function changedFiles(base) {
  return execFileSync("git", ["diff", "--name-only", "--diff-filter=ACMRD", `${base}...HEAD`], {
    cwd: ROOT,
    encoding: "utf8",
  })
    .split("\n")
    .filter(Boolean);
}

function main() {
  const base = process.argv[2] ?? DEFAULT_BASE;
  const annotate = process.env.GITHUB_ACTIONS === "true";
  const result = analyze({
    files: changedFiles(base),
    lamNhom: Boolean(readStack()?.lamNhom),
    // Bỏ comment HTML của mẫu PR: hướng dẫn trong đó có nhắc dấu cho qua, không được tính.
    body: (process.env.PR_BODY ?? "").replace(/<!--[\s\S]*?-->/g, ""),
    headRef: process.env.HEAD_REF ?? "",
    hasReadme: (feature) => existsSync(path.join(ROOT, feature, "README.md")),
  });
  for (const { file, message } of result.warnings) {
    console.log(annotate ? `::warning file=${file}::${message}` : `! ${file}: ${message}`);
  }
  if (!result.errors.length) {
    console.log("Tài liệu đi cùng code: docs/10 đã cập nhật (hoặc không cần).");
    return;
  }
  for (const error of result.errors) console.error(annotate ? `::error::${error}` : error);
  process.exitCode = 1;
}

// Chạy khi gọi trực tiếp; import từ test thì chỉ lấy hàm.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
