// Test phần phân tích diff của core/scripts/check-test-weakening.mjs. Chạy: node --test tools/*.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { analyze } from "../core/scripts/check-test-weakening.mjs";

const TEST_CASE = [/\[(?:Fact|Theory)\b/];
const EF_PRAGMA = "#pragma warning disable 612, 618";

/** Một diff chỉ có dòng thêm, theo dạng diffByFile trả về. */
const added = (entries) => new Map(Object.entries(entries).map(([file, lines]) => [file, { added: lines, removed: [] }]));

test("dòng #pragma do EF sinh trong file Designer và ModelSnapshot của migration: không báo", () => {
  const { errors } = analyze(
    added({
      "src/Server/Migrations/20261217020405_AddOrders.Designer.cs": [EF_PRAGMA],
      "src/Server/Migrations/AppDbContextModelSnapshot.cs": [EF_PRAGMA],
    }),
    TEST_CASE,
  );

  assert.deepEqual(errors, []);
});

test("cùng dòng #pragma của EF trong file viết tay: vẫn báo", () => {
  const { errors } = analyze(
    added({
      "src/Server/Features/Orders/OrderEndpoints.cs": [EF_PRAGMA],
      "src/Server/Migrations/20261217020405_AddOrders.cs": [EF_PRAGMA],
    }),
    TEST_CASE,
  );

  assert.equal(errors.length, 2);
});

test("#pragma khác trong file Designer của migration: vẫn báo", () => {
  const { errors } = analyze(
    added({ "src/Server/Migrations/20261217020405_AddOrders.Designer.cs": ["#pragma warning disable CA1861"] }),
    TEST_CASE,
  );

  assert.equal(errors.length, 1);
});

test("file tên giống Designer nhưng không nằm trong thư mục Migrations: vẫn báo", () => {
  const { errors } = analyze(added({ "src/Server/Features/Orders/Form.Designer.cs": [EF_PRAGMA] }), TEST_CASE);

  assert.equal(errors.length, 1);
});

test("bớt ca test: vẫn báo tổng số ca giảm", () => {
  const files = new Map([["tests/OrderTests.cs", { added: [], removed: ["    [Fact]"] }]]);

  const { errors } = analyze(files, TEST_CASE);

  assert.match(errors[0].message, /tổng số ca test giảm 1/);
});
