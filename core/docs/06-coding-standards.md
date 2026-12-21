# Coding standards: {{PROJECT_NAME}}

> Applies to all code in the repo, including code written by AI.
> What machines can check, let machines check (formatter, linter, type checker, tests, CI). This document covers what machines cannot catch.
> This is the **language-independent** part. Rules specific to a language, framework, linter or database live in the stack docs (see the "Read when needed" table in `AGENTS.md`).

## 1. Principles

1. **Simple first.** The solution with the fewest parts that is still correct. Do not build it until it is needed. Do not write ahead for "might need it later".
2. **Respect boundaries.** Each module has one clear responsibility; dependencies go in one direction only (section 2).
3. **Validate at the edge, trust the inside.** Data coming in from outside (forms, URLs, webhooks, files, JSON read from the DB) must be validated. Once inside, types are correct.
4. **Security and permissions by default.** Every operation checks permissions **on the server**, even when the UI already hides the button.
5. **Code is read more than written.** Clear names, short functions, little nesting. Prefer readable over terse.
6. **Leave code cleaner than you found it** (the Boy Scout rule), but only clean within the scope you are changing.

## 2. Architecture and boundaries

### 2.1 Which architecture

**Choice: Modular Monolith + Functional Core / Imperative Shell, split by feature.**

| Part                 | Meaning                                                                                                                                                                                                                                                   | Why                                                                                                                                                                  |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Modular Monolith** | One repo, split into modules with clear boundaries                                                                                                                                                                                                        | Few people, need speed. At small scale microservices only add complexity. With clear boundaries, splitting later is still easy                                       |
| **Functional Core**  | Business rules are **pure functions**: take data, return a decision. No DB, no network, no environment variables, no real time (current time is passed in as a parameter)                                                                                 | Tests are very fast and deterministic. Many apps share one set of rules without drifting apart                                                                       |
| **Imperative Shell** | The shell (handler, action, route, job) does the I/O: check permissions → validate → read data → call the pure function to decide → write in a transaction → write audit                                                                                  | All side effects in one place, easy to read, easy to control security                                                                                                |
| **Split by feature** | A feature's code lives together (`features/<name>/`) instead of grouped by file type. Other features use only its public part (`stack.json` → `boundaries.public`, default `index`), never import inner files; `scripts/check-boundaries.mjs` blocks this | Changing a feature does not mean opening many folders. As the project grows code is still easy to find; changing a feature's internals does not break other features |

**Example flow (pseudocode):**

```
// CORE: pure, testable
function approve(item, now) -> Change
  check status, compute deadline, return the change to write

// SHELL: I/O
function approveAction(id)
  user   = requireRole(...)          // permission
  item   = loadItem(db, id)          // read
  change = approve(item, now())      // decide (pure)
  transaction:
    updateItem(tx, id, change)       // write
    audit(tx, user, "approve", id)
```

**Do not use (until there is a real need):** repository classes, use-case classes, DI containers, event buses, CQRS. Consider them only when a real need appears (many data sources, many teams).

### 2.2 How SOLID applies

When writing mostly functions, apply the **spirit** of each principle:

| Principle                      | Application                                                                                                                                                                                                                                                       |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **S** – Single responsibility  | Each function does one thing. Each module is one feature. The shell only orchestrates, it holds no business rules                                                                                                                                                 |
| **O** – Open for extension     | Rules that change often are **data-driven** (config tables, catalogs). Adding a rule does not require changing code                                                                                                                                               |
| **L** – Substitutable          | Functions take narrow types (only the fields they use) instead of whole objects, so they can be reused in many places. Use inheritance sparingly                                                                                                                  |
| **I** – Small interfaces       | Parameters contain only the fields used. A module exports only what the outside needs                                                                                                                                                                             |
| **D** – Depend on abstractions | Dependencies are **passed in** instead of imported: query functions take the DB connection as a parameter; current time is passed in; the core knows nothing about infrastructure. This keeps it testable and infrastructure changes do not affect business logic |

Beyond SOLID:

- **DRY, at the right time:** only merge duplicated code when it is duplicated **in business meaning**. Two pieces that look alike by coincidence stay separate.
- **YAGNI:** do not write ahead for imagined needs.
- **Duplication is better than the wrong abstraction.** Abstract after seeing the pattern repeat 3 times.

### 2.3 Module boundaries

- Dependencies go **one way**: app → data layer → business core. The core imports nothing from the project.
- Apps **do not import each other**. Shared code moves down into a shared module.
- Do not import deep paths inside another module. Use only what is exported.
- A feature does not import another feature's I/O part (actions, queries) directly. Shared code moves down into the core or the data layer.
- Pages or entry points only take parameters, call into features and compose results. No logic.
- Prefer a tool (linter) that blocks wrong-boundary imports over a written rule only.

## 3. Naming

- **Names in code are in English. User-facing text is in the project's language (declared in `AGENTS.md`).**
- Business terms with no English equivalent keep the project's language, without diacritics.
- Files and folders: `kebab-case`. Public URLs: ASCII, no diacritics.
- Constants: `UPPER_SNAKE_CASE`. Other conventions (functions, variables, types, DB columns) follow the stack docs.
- Function names start with a verb (`approveItem`, `parsePhone`).
- Names must reveal side effects: a function that reads and writes is not named `getX` (for example `getOrCreateX`).
- Name length matches scope: a short loop variable can be `i`; a file-wide variable must be full.

## 4. Functions

- **At most 3 parameters.** More than that: group them into one typed object.
- **No boolean flag parameters** that change behavior (`save(item, true)`). Split into two functions, or use a clearly named option (`{ publish: true }`).
- **Each function does one thing**, at one level of abstraction. Over about 40 lines: consider splitting.
- Use **early return** instead of nested `if`.
- Do not mutate input parameters. Return a new value.
- "Magic" numbers must have names: `const MAX_OPEN_ITEMS = 10`, not `10` scattered around.
- A pure function takes the data it needs as parameters; it does not fill in fake values internally.

## 5. Error handling

- **Errors users can hit** (invalid data, duplicates, expired): return a typed result, for example `{ ok: false, error: "..." }`, and show it in the user's language.
- **System errors** (DB down, bugs): throw, let the monitoring tool catch them.
- **Do not swallow errors.** Empty `catch` blocks are forbidden. Once caught, either handle it or log and rethrow.
- Error messages for users do not reveal technical details or other people's data.
- Error logs do not include personal data or secrets (see `docs/13`).

## 6. Data

- **Every schema change goes through a migration.** Review the migration before committing. Do not edit a migration that has run; create a new one.
- Make changes **backward compatible** (expand → contract): add the column first, move code to the new column, drop the old column in a later deploy.
- Operations with multiple writes must use a **transaction**. Keep transactions short, no network calls inside.
- Change state with a conditional write (write only when the state is as expected), then check the number of affected rows. Do not read then write.
- Increment counters inside the write statement; do not read, add, and write back.
- Avoid N+1 queries.
- Do not build queries by string concatenation. Use parameterized queries.
- Store money as integers (smallest unit). Store time with a time zone.

## 7. Comments

- Comments explain **why**, not **what** (the code already says that).
- Do not leave commented-out code (Git has it). Do not put author names or dates in comments.
- A comment that disagrees with the code: fix or delete it immediately.
- Use comments for: non-obvious decisions, external constraints (library or platform limits), warnings (start with `WARNING:`). No icons or emoji in code, comments or docs.

## 8. Security (checklist for every change)

> Detailed standards in [13-security-standards.md](./13-security-standards.md). The checklist below is the short version.

- [ ] Does the new operation or endpoint check permissions (and ownership, if the data belongs to someone) on the server?
- [ ] Is every input validated?
- [ ] Is personal data returned anywhere it is not needed?
- [ ] Do sensitive operations write an audit record?
- [ ] Are secrets only in the environment's secret store, **never** in code or commits?
- [ ] No raw HTML rendered from user input?

## 9. Testing

> Full standards (unit/integration/E2E, blackbox/whitebox, regression, smoke, security, performance; how to design test cases) in [12-testing-standards.md](./12-testing-standards.md). Below is the short version.

- The business core must have **unit tests** for every function with branching logic.
- **Every fixed bug must have a test** so it does not come back.
- Tests must be fast and not depend on the network.
- Test edge cases: empty strings, negative numbers, null, upper and lower limits.
- For filters or anti-abuse rules, test **the workarounds too**.
- Main flows have end-to-end (E2E) tests, run in CI before deploy.

## 10. Git and review

- **Branches:** `main` is always deployable. Work on `feat/...`, `fix/...`, `chore/...` branches (details in `docs/11`).
- **Commits** follow Conventional Commits: `feat(<scope>): <description>`. Description in English.
- **Pull requests** are small, one purpose per PR. The description covers: what, why, how to verify.
- CI must be green before merging.

## 11. Definition of "done"

A change is **done** when:

1. `commands.check` (in `stack.json`) passes: format, lint, type check, tests.
2. You have run the affected flow locally.
3. There are tests for the new logic or for the bug just fixed.
4. The security checklist (section 8) has been reviewed.
5. Docs in `docs/` are updated if behavior or an architectural decision changed.

## 12. Automation

- **Check command:** `commands.check` in `stack.json` runs format, lint, type check and tests. Use it before committing and in CI.
- **Git hooks:** before each commit, format and lint changed files; before each push, block pushing straight to `main`/`staging` (`docs/11`).
- **CI:** every pull request runs `commands.check`, the build and secret scanning.
- Specific lint rules and why they are on live in the stack docs.
