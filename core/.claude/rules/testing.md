---
paths:
  - "**/*.test.*"
  - "**/*.spec.*"
  - "tests/**"
  - "e2e/**"
---

# When writing or changing tests

Tools, file locations and run commands: `docs/stack/testing.md`. Full standard: `docs/12-testing-standards.md`. Design the case table before writing: `test-design` skill.

- Test cases cover both blackbox (partitioning, boundary values, decision tables, state transitions) and whitebox (every branch, error branches).
- Every bug gets a regression test, seen failing before the fix.
- Operations with permission checks or external input get security cases: permission matrix, access to other users' data, bad input.
- Put each case at the lowest layer that can test it (unit → integration → E2E). Mock only boundaries outside the system.
- Tests do not depend on real time or run order: pass the current time into pure functions.
- Do not delete, skip or loosen asserts to make tests green: CI compares case counts and blocks it (`docs/12` section 9).
