# Business rules register

The project's **currently active** business rules: who wants them, why, which code implements them, which test checks
them. Unlike [10-requirements-log.md](./10-requirements-log.md) (chronological: who asked for what, when), this register
records the **current state**: a newcomer reading it knows which rules the system must follow, including the ones that
look unreasonable.

## Recording rules (mandatory for AI agents)

1. A change request that adds, changes or removes a business rule (price, discount, permission, quota, status, deadline,
   formula, exception for a specific customer…) updates this register **in the same PR** as the code.
2. Each rule gets an increasing `BR-<n>` code, never reused. Record the **reason** in the project owner's words (law,
   contract, past incident, partner request…). If the reason is unknown, ask; if still unclear, write "reason unknown,
   project owner confirmed to keep".
3. Code implementing the rule has a `// BR-<n>: <one-line why>` comment where it is not obvious. Test names checking the
   rule contain the `BR-<n>` code (e.g. `"BR-012: orders from 2 million get 10% off"`): changing the rule by mistake turns
   the test red with the reason.
4. Replaced or removed rules: **do not delete the row**. Change the status to `replaced by BR-<n>` or `dropped (REQ-<n>)`,
   so later readers see the history. Do delete the code and tests of a dropped rule.
5. `node scripts/check-docs.mjs` (runs in CI) checks: BR/REQ/ADR codes mentioned in code exist in the registers; every
   `active` rule has at least one test containing its code.

Status: `active` · `replaced by BR-<n>` · `dropped (REQ-<n>)`.

## Before deleting or changing code that looks redundant or odd

Code that looks unreasonable is often a rule or an old bug the author forgot to record. Before touching it:

1. Look for codes in comments (`BR-`, `REQ-`, `ADR-`, `docs/09` issue codes) and look them up in the matching register.
2. `git log -S "<distinctive code snippet>" --oneline` and `git blame <file>`: read the commit and PR that added it.
3. Find the test that checks it (try removing the code and see which test goes red).
4. Still unclear: **ask the project owner, do not delete it yourself**. Once you find the reason, record it here (or in a
   `why` comment) so the next person does not have to dig again.

## Rules table

| Code | Rule | Reason / source | Code | Test | Status |
| ---- | ---- | --------------- | ---- | ---- | ------ |
