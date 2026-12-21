# Testing standards

> Tools, file locations and run commands for each kind of test: `docs/stack/testing.md`. Designing
> test cases for a change: the `test-design` skill, or by hand following section 8.

## 1. Principles

- Tests prove **correct behavior**, not coverage. Each case must name **the bug it catches**; if it cannot, drop it.
- Tests in `commands.check` are **fast, deterministic, independent**: no external network calls, no dependence on real time, run order or other tests' data.
- Check **observable behavior** (returned results, data written), not implementation details: a refactor that does not change behavior does not turn tests red.
- Mock only **the system's outer edges** (third-party APIs, email, payments). Do not mock project code; use a real temporary DB.

## 2. Three classification axes

Describe each case on all three axes, for example "unit · blackbox · regression".

| Axis        | Kinds                                                                                                           |
| ----------- | --------------------------------------------------------------------------------------------------------------- |
| Scope       | **Unit** (pure core functions) · **Integration** (shell + real temporary DB) · **E2E** (user flow on the build) |
| Case design | **Blackbox** (from the spec, section 3) · **Whitebox** (from the code, section 4)                               |
| Purpose     | Functional · **Regression** · **Smoke/Sanity** · **Security/Permissions** · **Performance/Load** (sections 5–7) |

Pyramid: many unit, a moderate number of integration, few E2E (main flows and money flows only). Put each case at the **lowest layer**
that can check it. Needing a DB or heavy mocking to test a business rule is a sign the logic is in the wrong place: extract it into a pure
function (`docs/06`).

## 3. Blackbox: cases from the spec

Sources: the REQ row in `docs/10`, API contracts, business rules. Can be written before the code exists. If the spec does not answer the
expected result, ask the project owner; do not guess.

| Technique           | How (example: orders ≥ 500,000 get 5% off, ≥ 2,000,000 get 10% off)                                                                           |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Equivalence classes | One case per class handled the same way, including invalid classes: < 0, 0–499,999, 500,000–1,999,999, ≥ 2,000,000                            |
| Boundary values     | Just below, exactly at, just above each boundary: 499,999 · 500,000 · 500,001 · 0 · -1                                                        |
| Decision table      | Several combined conditions (order total × discount code × VIP customer): one case per meaningful combination                                 |
| State transitions   | Every valid transition and **forbidden transitions** (a `delivered` order cannot go back to `pending confirmation`)                           |
| Error guessing      | Empty, null, whitespace, accented text, emoji, very long, duplicates, submitting twice in a row                                               |
| Property-based      | Laws that hold for **every** input (round-trips, non-negative results…): a tool generates hundreds of random inputs and shrinks failing cases |

## 4. Whitebox: cases from the code

Read the code for paths blackbox cases have not reached: each branch (`if`, `match`, `?:`, `&&`, `||`) both ways; each sub-condition
deciding the result on its own once; loops 0/1/many times; every error branch or early `return`; right at the constants and comparisons
the code uses (`<` or `<=`, rounding, overflow).

- **Coverage** is only for finding gaps: for an unexecuted line ask "is there a case worth testing", do not write tests to turn it green.
- **Mutation testing** measures whether tests really catch bugs: a tool deliberately changes the code (turns `<` into `<=`, removes a line) and runs
  the tests; any mutation that stays green is a gap. It is slow, so run it on a schedule in CI, not in `commands.check`.

## 5. Regression, smoke, sanity

- **Every fixed bug has a test reproducing exactly that bug**, seen **red** for the right reason before the fix. Its name or comment holds the REQ code
  or the `docs/09` code. CI blocks a PR with a `fix` commit that adds or changes no test (section 9).
- The whole suite is the regression suite: `commands.check` green before every "done" report. Big changes (refactor, library upgrade,
  schema change) also run `commands.e2e` even without UI changes.
- **Smoke:** a few shallow checks, under 1 minute, after every build and deploy (app up, health OK, home page 200). They are real tests
  in the repo, not a manual click list. If red, stop.
- **Sanity:** after a small fix, run only the related tests (filtered by name/file) to iterate fast, then run `commands.check`.

## 6. Security and permissions

Mandatory for operations with permission checks, external input or personal data (`docs/13`). These are integration tests that go through
the real permission layer, run in `commands.check`.

- **Permission matrix:** roles (guest, user, owner, admin) × operations; forbidden cells must be blocked with the right code (401/403/404)
  and data unchanged.
- **Other people's data (IDOR):** A changes the id to B's → blocked. The most often forgotten case.
- **Malicious input:** SQL injection, `<script>`, `../`, wrong types, extra fields, oversized bodies, negative/huge numbers in money and
  quantities → rejected at the edge, no 500 error.
- **No data leaks:** responses contain no sensitive fields; 500 errors reveal no details. Rate limits and filters work
  (test the workarounds too). Sensitive operations write an audit record.
- Outside `commands.check`: scan the running app (DAST) on a schedule, on a test environment, not on production.

## 7. Performance and load

- **In `commands.check`** check only what is **countable**: the number of queries for an operation does not grow with the number of records (N+1),
  JS/response size budgets. No `assert time < X`: CI machines vary in speed (`docs/09` C3).
- **Load testing** runs separately, on a production-like build: record the scenario, concurrent users, duration, environment,
  p50/p95/p99, error rate. Set thresholds **before** measuring. Do not load-test production or third-party services without
  the project owner's consent.
- **Accessibility** (a11y) is checked automatically in E2E on the main pages: no critical violations.

## 8. Designing test cases for a change

1. List the behaviors that must be correct, from the REQ, the spec and the branch diff.
2. Blackbox (section 3), then whitebox on the written code (section 4).
3. Bug → regression; permissions/external input → security; new queries → query count; main flow change → smoke/E2E.
4. Build the table, pick the lowest layer for each case, drop duplicates. Write the test, see red, make it green, `commands.check` green.

Test case table (paste into the PR description):

| #   | Test case                       | Technique               | Layer       | Purpose    | Expected result          |
| --- | ------------------------------- | ----------------------- | ----------- | ---------- | ------------------------ |
| 1   | Order total 500,000             | Blackbox · boundary     | Unit        | Functional | 5% off (25,000)          |
| 2   | A edits B's order               | Blackbox · permission   | Integration | Security   | 404, B's order unchanged |
| 3   | Expired discount code (REQ-012) | Whitebox · error branch | Unit        | Regression | Rejected, "code expired" |

## 9. Writing good tests

- Arrange → Act → Assert, separated by blank lines. Test names describe the behavior ("rejects negative quantity").
- One behavior per test. Build data with factory functions that have valid defaults; each test sets only what differs.
- Time, random numbers and ids are passed in or fixed. No `sleep`: wait on a condition.
- A flaky test is a bug: fix the root cause, or quarantine it and record it in `docs/09`. Do not delete or loosen a red test to get it through.
- A PR with a `fix(...)` commit that touches no test file turns CI (`.github/workflows/tests.yml`) red. A fix that truly cannot be tested
  (text, config) gets `[no test needed]` with the reason in the PR description.
- The opposite direction is blocked too (`scripts/check-test-weakening.mjs`): the total number of test cases drops, `skip`/`only`/
  `#[ignore]` is added, or a comment disabling lint or type checking is added (`eslint-disable`, `@ts-ignore`, `#[allow]`…) → CI is red. Changing
  test, lint, mutation or CI config files makes CI warn so the reviewer checks whether thresholds were lowered. If intentional (removing duplicate tests,
  an unfit rule), write `[relax checks]` with the reason in the PR description. Reviewers read test changes more carefully than code
  changes: an agent under pressure to "make it green" tends to edit tests instead of code.

## 10. Definition of "done" for testing

1. New logic has unit tests, including edge cases and error branches.
2. Fixed bugs have a regression test, seen red before the fix.
3. Operations with permission checks or external input have security cases.
4. Main flow or UI changes: E2E/smoke updated, `commands.e2e` green.
5. The PR description has the test case table (section 8) and states clearly what was **not** tested.
