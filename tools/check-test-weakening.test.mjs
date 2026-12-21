// Tests the diff analysis of core/scripts/check-test-weakening.mjs. Run: node --test tools/*.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { analyze } from "../core/scripts/check-test-weakening.mjs";

const TEST_CASE = [/\[(?:Fact|Theory)\b/];
const EF_PRAGMA = "#pragma warning disable 612, 618";

/** A diff with added lines only, in the shape diffByFile returns. */
const added = (entries) =>
  new Map(Object.entries(entries).map(([file, lines]) => [file, { added: lines, removed: [] }]));

test("EF-generated #pragma line in a migration's Designer and ModelSnapshot files: not reported", () => {
  const { errors } = analyze(
    added({
      "src/Server/Migrations/20261217020405_AddOrders.Designer.cs": [EF_PRAGMA],
      "src/Server/Migrations/AppDbContextModelSnapshot.cs": [EF_PRAGMA],
    }),
    TEST_CASE,
  );

  assert.deepEqual(errors, []);
});

test("same EF #pragma line in a hand-written file: still reported", () => {
  const { errors } = analyze(
    added({
      "src/Server/Features/Orders/OrderEndpoints.cs": [EF_PRAGMA],
      "src/Server/Migrations/20261217020405_AddOrders.cs": [EF_PRAGMA],
    }),
    TEST_CASE,
  );

  assert.equal(errors.length, 2);
});

test("other #pragma in a migration's Designer file: still reported", () => {
  const { errors } = analyze(
    added({ "src/Server/Migrations/20261217020405_AddOrders.Designer.cs": ["#pragma warning disable CA1861"] }),
    TEST_CASE,
  );

  assert.equal(errors.length, 1);
});

test("file named like Designer but outside a Migrations folder: still reported", () => {
  const { errors } = analyze(added({ "src/Server/Features/Orders/Form.Designer.cs": [EF_PRAGMA] }), TEST_CASE);

  assert.equal(errors.length, 1);
});

test("removed test case: still reports the total decrease", () => {
  const files = new Map([["tests/OrderTests.cs", { added: [], removed: ["    [Fact]"] }]]);

  const { errors } = analyze(files, TEST_CASE);

  assert.match(errors[0].message, /total test cases decreased by 1/);
});
