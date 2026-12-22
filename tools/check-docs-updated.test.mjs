// Test core/scripts/check-docs-updated.mjs và phần đọc docs/16 (core/scripts/lib/so-thich.mjs).
// Chạy: node --test tools/*.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { analyze, REQUEST_LOG, SKIP_MARKER } from "../core/scripts/check-docs-updated.mjs";
import { ownerRules } from "../core/scripts/lib/so-thich.mjs";

const noReadme = () => false;
const ORDERS = "apps/web/features/orders";

test("đổi code mà docs/10 không đổi: chặn", () => {
  const { errors } = analyze({ files: ["src/a.ts"], hasReadme: noReadme });

  assert.equal(errors.length, 1);
  assert.match(errors[0], /docs\/10-nhat-ky-yeu-cau\.md không đổi/);
});

test("đổi code kèm docs/10: qua", () => {
  assert.deepEqual(analyze({ files: ["src/a.ts", REQUEST_LOG], hasReadme: noReadme }).errors, []);
});

test("chỉ đổi tài liệu hay file khóa: không cần docs/10", () => {
  const files = ["README.md", "docs/06-quy-chuan-code.md", "pnpm-lock.yaml", ".github/dependabot.yml"];

  assert.deepEqual(analyze({ files, hasReadme: noReadme }).errors, []);
});

test("nhánh Dependabot, làm nhóm, hay mô tả PR có dấu cho qua: không chặn", () => {
  const files = ["src/a.ts"];

  assert.deepEqual(analyze({ files, headRef: "dependabot/npm_and_yarn/x", hasReadme: noReadme }).errors, []);
  assert.deepEqual(analyze({ files, lamNhom: true, hasReadme: noReadme }).errors, []);
  assert.deepEqual(analyze({ files, body: `${SKIP_MARKER}: đổi tên biến`, hasReadme: noReadme }).errors, []);
});

test("code tính năng đổi mà README của nó không đổi: cảnh báo đúng README", () => {
  const { warnings } = analyze({
    files: [`${ORDERS}/actions.ts`, REQUEST_LOG],
    hasReadme: (feature) => feature === ORDERS,
  });

  assert.deepEqual(
    warnings.map((warning) => warning.file),
    [`${ORDERS}/README.md`],
  );
});

test("README cùng đổi, hay tính năng chưa có README: không cảnh báo", () => {
  const withReadme = analyze({
    files: [`${ORDERS}/actions.ts`, `${ORDERS}/README.md`, REQUEST_LOG],
    hasReadme: () => true,
  });
  const noFile = analyze({ files: [`${ORDERS}/actions.ts`, REQUEST_LOG], hasReadme: noReadme });

  assert.deepEqual(withReadme.warnings, []);
  assert.deepEqual(noFile.warnings, []);
});

test("docs/16: lấy dòng quy tắc theo nhóm, bỏ mục Cách dùng và dòng ví dụ", () => {
  const text = [
    "# Sở thích",
    "## Cách dùng",
    "- Đọc file này trước khi làm.",
    "## Giao diện",
    "- <ví dụ: tối giản>",
    "- App Windows theo phong cách WinUI.",
    "## Cách làm việc với chủ dự án",
    "- Việc tiếp theo đã rõ thì tự làm, không hỏi.",
  ].join("\n");

  assert.deepEqual(ownerRules(text), [
    "[Giao diện] App Windows theo phong cách WinUI.",
    "[Cách làm việc với chủ dự án] Việc tiếp theo đã rõ thì tự làm, không hỏi.",
  ]);
});
