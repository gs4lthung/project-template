// Test các hàm gộp file của init.mjs. Chạy: node --test tools/
import assert from "node:assert/strict";
import { test } from "node:test";
import { appendMissingLines } from "../init.mjs";

/** Giả lập gitignore cho file ở gốc: dòng khớp cuối cùng quyết định (dòng `!` bỏ ignore); `*` khớp mọi ký tự trừ `/`. */
function isIgnored(gitignore, file) {
  let ignored = false;
  for (const raw of gitignore.split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const negated = line.startsWith("!");
    const pattern = (negated ? line.slice(1) : line).replace(/^\//, "");
    const regex = new RegExp(`^${pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replaceAll("*", "[^/]*")}$`);
    if (regex.test(file)) ignored = !negated;
  }
  return ignored;
}

const CORE = "# Mọi biến thể file môi trường đều không commit, trừ file mẫu.\n.env*\n!.env.example\n*.log\n";

test("dự án đã có !.env.example nhưng chưa có .env*: .env.example vẫn được commit", () => {
  const merged = appendMissingLines("bin/\n!.env.example\n", CORE);

  assert.equal(isIgnored(merged, ".env"), true);
  assert.equal(isIgnored(merged, ".env.local"), true);
  assert.equal(isIgnored(merged, ".env.example"), false);
});

test("dự án chưa có dòng nào về env: nối đủ theo thứ tự của lõi", () => {
  const merged = appendMissingLines("bin/\n", CORE);

  assert.equal(isIgnored(merged, ".env"), true);
  assert.equal(isIgnored(merged, ".env.example"), false);
  assert.equal(isIgnored(merged, "app.log"), true);
});

test("dự án đã có đủ dòng: không đổi gì", () => {
  const existing = "bin/\n.env*\n!.env.example\n*.log\n";

  assert.equal(appendMissingLines(existing, CORE), existing);
});

test("dòng ! của lõi không bị nối lại khi không có dòng nào đứng trước nó được nối", () => {
  const merged = appendMissingLines(".env*\n!.env.example\n", CORE);

  assert.equal(merged.match(/!\.env\.example/g).length, 1);
  assert.equal(isIgnored(merged, "app.log"), true);
});

test("/node_modules và node_modules/ coi là một", () => {
  assert.equal(appendMissingLines("/node_modules\n", "node_modules/\n"), "/node_modules\n");
});
