@AGENTS.md

## Claude Code specifics

- Reply in the language the user writes in. If the project has users who speak other languages, state in `AGENTS.md` which language is used for code, user-facing text and docs.
- Hooks in `.claude/settings.json` format and lint the file you just edited, using the commands declared in `stack.json`. Fix errors right away; do not skip them.
- When reporting a code change as done, include the real result of `commands.check` (command and output, not just "passed"). If there is already a green result for the exact current code state (yours or the Stop hook's), do not rerun it.
- The Stop hook runs `commands.stopCheck` when you are about to stop with uncommitted changes; if it is red, you are held back to fix it. Fix the root cause; do not delete or skip tests or disable lint (CI blocks this too, `docs/12` section 9).
- Some commands are blocked outright by deny rules in `.claude/settings.json` (force push, pushing directly to `main`/`staging`, `--no-verify`, merging PRs, reading env files). If blocked, stop and tell the user; do not look for a workaround (`docs/13` section 14).
- For a non-trivial request (from scratch, many files, changes to business logic, data or permissions, still ambiguous), use the `spec` skill before coding: restate what you understood, ask with the multiple-choice question tool (recommended option first), write `docs/specs/REQ-<n>-*.md` with a testable "Done when" section.
- Detailed rules per file area live in `.claude/rules/` (UI, database, language, tests) and load automatically when you read or edit files matching `paths:`. A new rule that only applies to one file area goes there, not in `AGENTS.md`.
- Subagents `reviewer` (read-only, checks the diff against the spec, BRs, security) and `verifier` (runs checks and the real flow, collects evidence) live in `.claude/agents/`; the `finish` skill calls them by risk tier (Low: none; Medium: `reviewer`; High: both). Do not add self-check loops or subagents beyond that: it costs tokens without improving correctness.
- When writing or designing tests (new feature, bug fix, the user asks about test cases), use the `test-design` skill: build a table of blackbox, whitebox, regression, security and performance cases, then write tests per `docs/12`.
- When drawing or updating diagrams (the user asks, or the change falls under the table in `docs/15` section 4), use the `diagram` skill: check against the real code, Mermaid, no icons.
- When a change meets the "Definition of done", run the `finish` skill right away (commit, push, open a PR, watch CI, report).
