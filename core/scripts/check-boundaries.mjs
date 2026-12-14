// Ranh giới giữa các tính năng (docs/06 "Chia theo tính năng"): file trong `features/<a>/` chỉ được import phần công khai
// của `features/<b>/`, không import file bên trong của nó.
//   node scripts/check-boundaries.mjs
// Vì sao: ở dự án lớn, agent (và người) chỉ đọc được một phần code. Import thẳng vào ruột tính năng khác tạo phụ thuộc
// ngầm, sửa chỗ này vỡ chỗ kia mà không ai thấy. Lời dặn trong AGENTS.md không đủ, nên để máy chặn.
// Phần công khai: file ở ngay thư mục tính năng có tên trong stack.json → boundaries.public (mặc định ["index"]),
// hoặc import chính thư mục (nghĩa là index). Cần dùng thứ khác thì export nó qua phần công khai, hoặc chuyển xuống chỗ dùng
// chung (lib/, components/, packages/). Quét import của file JS/TS (tương đối và alias kiểu `@/features/...`).
// Rust không cần script này: khai báo `mod` riêng tư trong features/<x>/mod.rs và chỉ `pub use` phần công khai, compiler chặn.
import { readFileSync } from "node:fs";
import path from "node:path";
import { featureOf, listProjectFiles, readStack, ROOT } from "./lib/stack.mjs";

const CODE_FILE = /\.(m|c)?(j|t)sx?$/;
const IMPORT = /(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)["']([^"']+)["']/g;
const EXTENSION = /\.(m|c)?(j|t)sx?$/;

/** Đường dẫn (tính từ gốc repo) mà import trỏ tới; undefined nếu là package ngoài không chứa `features/`. */
function importTarget(file, spec) {
  if (spec.startsWith(".")) return path.posix.normalize(path.posix.join(path.posix.dirname(file), spec));
  const index = spec.indexOf("features/");
  if (index === -1) return undefined;
  // Alias (`@/features/x`, `~/features/x`): coi như cùng gốc với thư mục features của file đang import.
  const ownRoot = file.slice(0, file.indexOf("features/"));
  return ownRoot + spec.slice(index);
}

function violation({ file, spec, publicNames }) {
  const own = featureOf(file);
  const target = importTarget(file, spec);
  if (!own || !target) return undefined;
  const targetFeature = featureOf(`${target}/`);
  if (!targetFeature || targetFeature === own) return undefined;
  const inner = target.slice(targetFeature.length + 1).replace(EXTENSION, "");
  if (inner === "" || publicNames.includes(inner)) return undefined;
  return `import "${spec}" vào bên trong ${targetFeature} (công khai: ${publicNames.join(", ")})`;
}

function main() {
  const publicNames = readStack()?.boundaries?.public ?? ["index"];
  const errors = [];
  for (const file of listProjectFiles()) {
    if (!CODE_FILE.test(file) || !featureOf(file)) continue;
    const lines = readFileSync(path.join(ROOT, file), "utf8").split("\n");
    lines.forEach((line, index) => {
      for (const [, spec] of line.matchAll(IMPORT)) {
        const problem = violation({ file, spec, publicNames });
        if (problem) errors.push(`${file}:${index + 1}: ${problem}`);
      }
    });
  }
  if (errors.length) {
    console.error(
      `✗ Ranh giới tính năng: ${errors.length} lỗi. Export thứ cần dùng qua phần công khai của tính năng kia, hoặc chuyển nó xuống chỗ dùng chung (docs/06).\n  ${errors.join("\n  ")}`,
    );
    process.exit(1);
  }
  console.log("✓ Ranh giới tính năng: không có import vào bên trong tính năng khác.");
}

main();
