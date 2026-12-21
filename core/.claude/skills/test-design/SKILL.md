---
name: test-design
description: Design and write tests for a feature, a bug fix or the branch diff — build a test case table by blackbox, whitebox, regression, smoke/sanity, security/authorization, performance (unit/integration/E2E), then write runnable tests and make commands.check green. Use when the user says "write tests", "design tests", "test case", "testing", "blackbox", "whitebox", "regression", "viết test", "thiết kế test", "kiểm thử"; and use on your own right after finishing new business logic or a bug fix that has no tests.
---

# Design and write tests

Base standard: `docs/12-testing-standards.md`; this skill is the steps of section 8 there. Read sections 1–2 first, the others when a step needs them (section numbers are in the table in step 2).
Test tools, file locations and run commands: `docs/stack/testing.md` and `stack.json`. Do not guess commands.

## 1. Set the scope

What to test, in priority order:

1. What the user points to (file, function, endpoint, screen, REQ code, error code).
2. If nothing: the current branch's diff against `origin/staging` (`git diff origin/staging...HEAD` plus uncommitted changes).
3. On `main`/`staging` with no diff: ask the user which part to test.

Read: the related REQ line in `docs/10`, related BRs in `docs/14`, the feature folder's `README.md` (state machine, sequence and use case diagrams are the source of test cases for transitions, flows, the permission matrix), related entries in `docs/09`, the code under test and its **existing tests** (to avoid duplicates and to follow the project's existing style: data factories, app/DB setup helpers).

Passes when you can write a list of **behaviors that must hold** (one behavior per line, with the expected result). If the spec cannot answer an expected result, ask the project owner; do not guess.

## 2. Build the test case table

Go through each source in turn; for each case record why it exists (the bug it catches):

| Step                   | Applies when                                                       | Technique (`docs/12`)                                                                                                 |
| ---------------------- | ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| Blackbox               | Always                                                             | Equivalence partitioning, boundary values, decision tables, state transitions, error guessing, properties (section 3) |
| Whitebox               | Code already exists                                                | Every branch/condition/loop/error branch no case reaches yet (section 4)                                              |
| Regression             | Bug fix                                                            | A case reproducing the exact bug, tagged with the REQ code or `docs/09` code (section 5)                              |
| Security/authorization | Permission checks, external input, personal data                   | Role × operation matrix, IDOR, malicious input, no data leaks, rate limit, audit (section 6)                          |
| Performance, a11y      | New queries, loops over data, new client-side libraries, new pages | Query counting (against N+1), size budget, a11y checks in E2E (section 7)                                             |
| Smoke/E2E              | Changes to the main flow, routes, app startup                      | Update that flow's smoke/E2E (sections 2, 5)                                                                          |

Then:

- For each case pick the **lowest layer** that can test it (unit first, integration when real permissions/DB are needed, E2E only for main flows).
- Merge duplicate cases, drop cases that cannot name the bug they catch.
- Cases that need to run outside `commands.check` (load tests, response time) go in a "Run separately" section, not in the regular test suite.

Present the table to the user using the template in `docs/12` section 8 (columns: #, Test case, Technique, Layer, Purpose, Expected result), grouped by what is tested.

- If the user only asked for a test plan ("design tests", "list test cases"): stop here and ask whether to write the test code.
- If the user asked for tests to be written, or you are in the middle of a change: continue right away.

## 3. Write the tests

- Place files and use tools per the stack's "Testing" section; imitate the nearest existing test.
- Per `docs/12` section 9: Arrange → Act → Assert; test names describe the behavior; a test that checks a business rule starts its name with the code (`"BR-012: …"`, so `scripts/check-docs.mjs` sees the rule has a test); one behavior per test; data via factories; time/randomness passed in; no `sleep`, no external network calls.
- Regression cases: run the test **before fixing** and confirm it fails for the bug's reason. If the bug is already fixed, temporarily revert the fix (or reason clearly from the diff) to be sure the test catches the bug, then restore it.
- Mock only boundaries outside the system (third-party APIs, email, payments). Do not mock project code, and do not mock the DB when the stack can spin up a temporary one.
- Do not change product code "to make it testable" beyond the request's scope. If business logic is tangled with I/O and cannot be unit tested: report it and suggest extracting a pure function; do it only when the user agrees (or when it is part of the current change).
- A test is red because the **code is wrong** (not the test): stop and tell the user which case exposes which bug. Fix the code only if it is within the current work's scope; if it is a new bug, record it in `docs/10` (new REQ) before fixing.

## 4. Run and check

1. Run only the new tests (sanity) with the test tool's filter for fast iteration.
2. Run `commands.check`. If there are E2E/smoke cases, also run `commands.e2e`.
3. Run the new tests once more: results must be identical (no flakiness).

Passes when `commands.check` (and `commands.e2e` if there are E2E cases) is green, with real output from the command.

## 5. Report

In the user's language, briefly:

- The final test case table, marking which cases have tests (with `file:line`), which do not and why.
- Real command results: number of tests, green/red, duration.
- Code bugs exposed (if any).
- "Run separately": load/performance cases needing a separate environment, with suggested scenarios and thresholds.

This table is reused in the PR description (`finish` skill).
