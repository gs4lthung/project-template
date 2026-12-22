// Test core/scripts/check-no-icons.mjs. Chạy: node --test tools/*.test.mjs
// Icon trong test viết dạng mã (\u{...}) để chính file test không bị kiểm tra chặn.
import assert from "node:assert/strict";
import { test } from "node:test";
import { addedLines, findIcons } from "../core/scripts/check-no-icons.mjs";

const ROBOT = "\u{1F916}";

test("chữ ký PR có emoji robot: báo đúng dòng", () => {
  const body = `## Summary\n\nDone.\n\n${ROBOT} Generated with [Claude Code](https://claude.com/claude-code)`;

  const found = findIcons(body);

  assert.equal(found.length, 1);
  assert.equal(found[0].line, 5);
  assert.deepEqual(found[0].icons, [ROBOT]);
});

test("dấu tích, dấu nhân, cảnh báo kèm bộ chọn emoji, ngôi sao, đồng hồ: đều báo", () => {
  for (const icon of ["\u2713", "\u2717", "\u2705", "\u274C", "\u26A0\uFE0F", "\u2B50", "\u23F0", "\u{1F680}"]) {
    assert.equal(findIcons(`x ${icon} y`).length, 1, `U+${icon.codePointAt(0).toString(16)}`);
  }
});

test("chữ thường, tiếng Việt, mũi tên, ký hiệu chữ, ô kẻ bảng, glyph font icon dạng mã: không báo", () => {
  const text = [
    "Kiểm quyền → validate → đọc; truy vết code ↔ tài liệu",
    "© 2026 × 3 ≤ 4 — “trích dẫn” • mục",
    "┌─┐ │ └─┘",
    '<TextBlock Text="&#xE8BF;" FontFamily="Segoe Fluent Icons" />',
    'const glyph = "\\uE8BF";',
  ].join("\n");

  assert.deepEqual(findIcons(text), []);
});

test("diff: chỉ lấy dòng thêm mới, đúng số dòng trong file mới", () => {
  const diff = [
    "diff --git a/docs/a.md b/docs/a.md",
    "--- a/docs/a.md",
    "+++ b/docs/a.md",
    "@@ -3,1 +3,2 @@",
    "-cũ \u2713",
    "+mới",
    `+thêm ${ROBOT}`,
    "@@ -10,0 +11,1 @@",
    "+cuối",
  ].join("\n");

  assert.deepEqual(addedLines(diff), [
    { file: "docs/a.md", line: 3, text: "mới" },
    { file: "docs/a.md", line: 4, text: `thêm ${ROBOT}` },
    { file: "docs/a.md", line: 11, text: "cuối" },
  ]);
});

test("diff: file bị xóa và file khóa phụ thuộc không tính", () => {
  const diff = [
    "--- a/old.md",
    "+++ /dev/null",
    "@@ -1,1 +0,0 @@",
    `-${ROBOT}`,
    "--- a/package-lock.json",
    "+++ b/package-lock.json",
    "@@ -1,0 +1,1 @@",
    `+"name": "${ROBOT}"`,
  ].join("\n");

  assert.deepEqual(addedLines(diff), []);
});
