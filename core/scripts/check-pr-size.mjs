// Cảnh báo PR quá lớn: nhiều dòng code đổi, hoặc chạm nhiều tính năng cùng lúc. Chỉ cảnh báo, không chặn.
//   node scripts/check-pr-size.mjs <nhánh-gốc>      ví dụ: node scripts/check-pr-size.mjs origin/staging
// Vì sao: PR lớn là chỗ lỗi dễ lọt nhất, với cả agent viết lẫn người review; tách nhỏ theo lát cắt (skill dac-ta).
// Ngưỡng: stack.json → prSize ({ "lines": 400, "features": 3 }). Không tính file khóa phụ thuộc, tài liệu (.md),
// thư mục tự sinh (stack.json → ignoreSegments).
import { execFileSync } from "node:child_process";
import { featureOf, readStack, ROOT } from "./lib/stack.mjs";

const LOCK_FILES = /(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|Cargo\.lock|bun\.lockb?)$/;

/** @returns {{ file: string, lines: number }[] | undefined} undefined khi không so được với nhánh gốc. */
function changedFiles(base) {
  let output;
  try {
    output = execFileSync("git", ["diff", "--numstat", `${base}...HEAD`], {
      cwd: ROOT,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
  } catch {
    return undefined;
  }
  return output
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [added, deleted, file] = line.split("\t");
      // File nhị phân: numstat ghi "-".
      return { file, lines: (Number(added) || 0) + (Number(deleted) || 0) };
    });
}

function main() {
  const base = process.argv[2];
  if (!base) {
    console.error("Cách dùng: node scripts/check-pr-size.mjs <nhánh-gốc>");
    process.exit(1);
  }
  const changed = changedFiles(base);
  if (!changed) {
    // Chỉ là cảnh báo: không so được (nhánh gốc chưa fetch, lịch sử nông) thì báo rồi thôi, không làm đỏ CI.
    console.log(`! Kích thước PR: không so được với ${base}, bỏ qua.`);
    return;
  }
  const stack = readStack();
  const maxLines = stack?.prSize?.lines ?? 400;
  const maxFeatures = stack?.prSize?.features ?? 3;
  const ignored = stack?.ignoreSegments ?? [];
  const counted = changed.filter(
    ({ file }) =>
      !LOCK_FILES.test(file) && !file.endsWith(".md") && !file.split("/").some((part) => ignored.includes(part)),
  );
  const lines = counted.reduce((sum, item) => sum + item.lines, 0);
  const features = [...new Set(counted.map(({ file }) => featureOf(file)).filter(Boolean))];

  const warnings = [];
  if (lines > maxLines) warnings.push(`${lines} dòng code thay đổi (ngưỡng ${maxLines})`);
  if (features.length > maxFeatures)
    warnings.push(`chạm ${features.length} tính năng (ngưỡng ${maxFeatures}): ${features.join(", ")}`);
  if (!warnings.length) {
    console.log(`✓ Kích thước PR: ${lines} dòng code, ${features.length} tính năng.`);
    return;
  }
  const message = `PR lớn: ${warnings.join("; ")}. Nên tách theo lát cắt hoặc theo tính năng để review được kỹ (docs/11 mục 2).`;
  // Trên GitHub Actions: hiện thành cảnh báo trong trang PR.
  console.log(process.env.GITHUB_ACTIONS ? `::warning title=PR lớn::${message}` : `! ${message}`);
}

main();
