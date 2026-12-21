# Instructions for AI agents: {{PROJECT_NAME}}

Rules for every agent (and person) working in this repo. This file only records what cannot be inferred from the code; details live in `docs/`. Anything a machine already blocks (lint, hook, CI, deny rule) gets one line.

## Read when needed

| When                                                | Read                                                           |
| --------------------------------------------------- | -------------------------------------------------------------- |
| Writing or changing code                            | `docs/06-coding-standards.md`                                  |
| Hitting an error (before fixing)                    | `docs/09-known-issues.md`, `docs/stack/known-issues.md`        |
| Writing tests                                       | `docs/12-testing-standards.md`, `docs/stack/testing.md`        |
| Touching permissions, input, personal data, secrets | `docs/13-security-standards.md`                                |
| Changing business logic (BR codes)                  | `docs/14-business-rules.md`                                    |
| Changing a feature                                  | `README.md` in the feature's folder                            |
| Branches, commits, PRs                              | `docs/11-git-workflow.md`                                      |
| Several people working (`team` in stack.json)       | `docs/17-teamwork.md`                                          |
| Diagrams, technical decisions (ADR), specs          | `docs/15-design-diagrams.md`, `docs/decisions/`, `docs/specs/` |
| New features, UI                                    | `docs/16-preferences.md` (the project owner's taste)           |

<!-- STACK:DOCS -->

## Commands

The real commands live in `stack.json` (`commands.install`, `dev`, `check`, `e2e`): read them there, do not guess. Git: `node scripts/git-flow.mjs start <type> <name>` (branch from `staging`), `ship` (push the branch, open a PR into `staging`), `release` (PR `staging` → `main`).

## How to work

- For each change request: add a line at the top of `docs/10-requirements-log.md` (status `in progress`) **before starting**, and update it when done. In team mode the request is an issue instead of `docs/10`, and before editing run `node scripts/git-flow.mjs who <file|function>`; if someone else is changing the same function, stop and tell the user (`docs/17`). For a non-trivial request or a project from scratch, write a spec first (`docs/specs/`): restate what you understood, ask multiple-choice questions with a recommended option, build the first slice, then stop for the project owner to review.
- If a request or answer from the project owner can be read several ways that lead to different results: ask back with concrete readings ("do you mean (a) … or (b) …?"); do not guess and proceed. If a question you asked is still unanswered, keep it and repeat it in your next message; do not choose for them.
- When the project owner corrects you with "I prefer X" and it will hold next time: record it in `docs/16-preferences.md`.
- Business rules are pure functions (no I/O, current time passed in) with unit tests. The outer shell, in order: check permissions → validate → read → pure function → write (transaction if several statements) → audit.
- A feature's code lives in one folder together with its tests and `README.md`. Before editing, read the feature map (`docs/design/README.md`) to find the right place. Other features are used only through their public API (the machine blocks imports into their internals); if you must touch another feature, say why.
- Fixing a bug: write a test that reproduces it, see it fail, then fix. Operations with permission checks get a security case.
- Old code that looks redundant or odd: find the reason first (BR/REQ/ADR code in comments, `git log -S`, `git blame`, `docs/09`). A proposed change must state the original reason; if you cannot find it, ask the project owner.
- Choose popular technology; anything less common needs an ADR. New dependency: give the reason, check the exact name, downloads, maintainers.
- Comments explain _why_. Non-obvious business rules get a code: `// BR-012: <why>`. Code, comments and docs in English. User-facing text in the project's language: declare it in this file.
- Stay within the scope of the request; choose the simplest solution.

## Do not

- Disable lint, force types through, delete or skip tests to go green (CI blocks this).
- `--no-verify`, reading env files or private keys, changing remotes. If a command is blocked, tell the user; do not work around it.
- Put secrets in code or commits. Edit a migration that has already run (create a new one). Build queries by string concatenation.
- Commit directly to `main`/`staging`, merge PRs yourself.
- Write files containing non-ASCII text (accented letters such as Vietnamese) with the shell (`sed`, heredoc, `node -e`, `echo >`): use Edit/Write (`docs/09` W1).

## Definition of done

1. `commands.check` is green and the affected flow has been run; for UI changes `commands.e2e` is green.
2. New logic has tests (edge cases, error branches); bugs have a regression test; operations with permission checks have a security case.
3. The security checklist has been followed (`docs/13` section 12).
4. Docs are up to date: business logic → `docs/14`, diagrams → `docs/design/` or the feature's `README.md`, hard-to-reverse decisions → ADR; `node scripts/check-docs.mjs` is green. A new error that cost over 10 minutes → add it to `docs/09`.
5. Update the status in `docs/10` (team mode: the PR has `Closes #<issue>`, `ship` adds it).
6. Finish on your own, without being told: commit → `node scripts/git-flow.mjs ship` → watch CI → report (`docs/11` section 5).

## Stack

<!-- STACK:RULES -->
