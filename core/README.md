# {{PROJECT_NAME}}

A project built from the standards template. Working rules (for people and AI agents) are in `AGENTS.md`; docs are in `docs/`.

## Getting started

The project's commands are in `stack.json` → `commands`:

| Task                              | Command                                                |
| --------------------------------- | ------------------------------------------------------ |
| Install (also enables git hooks)  | `commands.install`                                     |
| Run in development                | `commands.dev`                                         |
| Check before reporting "done"     | `commands.check`                                       |
| Real UI tests                     | `commands.e2e`                                         |
| Create branch / open PR / release | `node scripts/git-flow.mjs start …`, `ship`, `release` |

## Workflow

1. Record the request in `docs/10-requirements-log.md`.
2. `node scripts/git-flow.mjs start feat <name>` → work → `commands.check` green.
3. `node scripts/git-flow.mjs ship` opens a PR into `staging`; CI (checks + secret scan) must be green.
4. Release: `node scripts/git-flow.mjs release` (PR `staging` → `main`).

Git hooks (`.githooks/`) block pushing directly to `main` and `staging`. The stack's install command enables the hooks;
if not: `git config core.hooksPath .githooks`.
