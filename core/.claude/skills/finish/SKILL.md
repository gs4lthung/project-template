---
name: finish
description: Finish a change — commit, push the branch, open a PR into staging, watch CI, report. Use as soon as a change meets the "Definition of done" (AGENTS.md), without waiting to be told; also use when the user says "push it", "open a PR", "ship", "đẩy lên", "mở PR".
---

# Finish a change

The project owner wants this last stretch to run automatically (rules in `docs/11` section 5). Merging PRs and releasing remain the project owner's call: stop at the report step.

Read the project's commands from `stack.json` (`commands.check`, `commands.e2e`). Do not guess commands.

Every check and every subagent costs time and tokens: check the final product once, and do not rerun what a machine already checked (the Stop hook already ran `commands.check`, CI reruns everything).

## 1. Gate

Passes when all of these hold, on the code state **after the last edit**:

- You are on a feature branch (`feat/…`, `fix/…`…). If on `main`/`staging`, first create a branch with `node scripts/git-flow.mjs start <type> <name>` (uncommitted changes move to the new branch).
- There are tests per `docs/12` section 10 for what changed (new logic, fixed bugs, operations with permission checks). If missing, run the `test-design` skill first. CI blocks PRs that lack tests or weaken tests (`check-tests`, `check-test-weakening`); no need to rerun them locally.
- Docs go with the code (`docs/15` section 4, `docs/14`): added/changed business rules are in `docs/14`; affected diagrams are updated (`diagram` skill); hard-to-reverse decisions have an ADR. `node scripts/check-docs.mjs` is green (it also runs in CI).
- `commands.check` is green on the current state (if the Stop hook ran and did not block, treat it as green; do not rerun).
- `commands.e2e` is green if the UI changed and the project declares this command.
- Every request worked on in this branch has a final status in `docs/10-requirements-log.md`, including the REQ line of this finish itself. Team mode (`team` in `stack.json`): skip this; the request is the issue in the branch name, and `ship` adds `Closes #<issue>` to the PR (`docs/17`).
- Independent review by risk tier (tiers are defined in `.github/pull_request_template.md`; a diff touching paths in `.github/CODEOWNERS` is High). Subagents have a clean context, so they catch what the author missed, but each call costs nearly as much as a working session, so only call them when the risk is worth it:
  - **Low** (UI, text, docs, refactors covered by tests): no subagent.
  - **Medium** (business logic, APIs, queries): call `reviewer` (give the path of a `git diff origin/staging` file in the scratchpad, the REQ code, the spec in `docs/specs/` if any).
  - **High**: call `reviewer` and `verifier` in parallel (give the change description, the spec, the flow to run).
  - If there is a `blocking` finding or a "Done when" condition fails: fix it, then call **only** the subagent that reported it again, **at most once**. If it is still there, do not loop: record it in the PR's "Needs careful review" section. Findings you disagree with go there too, with the reason.

If it does not pass, fix it until it does; do not go further.

## 2. Commit

- One commit per REQ code when the changes split cleanly by file; otherwise one commit listing all codes.
- Message per `docs/11` section 4, with the co-author attribution line the session requires.
- `git add` specific paths one by one. Before committing, `git diff --cached --name-only` must show no secret files (real env files, keys, tokens).

Passes when `git status --porcelain` is empty.

## 3. Push and open the PR

1. `node scripts/git-flow.mjs ship`: merges the latest `origin/staging` into the branch, runs `commands.check` if anything was merged, pushes the branch, opens a PR into `staging` or updates the open PR.
   - **Conflicts:** `ship` stops and lists the files. Resolve them yourself per `docs/11` section 5 (keep the intent of both sides; regenerate migrations, do not hand-edit them; keep both sides' lines in `docs/10`, `docs/14`), `git add` each file, `git commit --no-edit`, rerun `ship`. Only stop to ask the project owner when both sides change the same business rule, permission or data in different ways.
   - `commands.check` red after the merge: fix the root cause, commit, rerun `ship`. If the merge changed significant code (not just docs), call the subagents again by the risk tier from step 1 for the merged part.
2. Rewrite the PR title and body with `gh pr edit <url> --title … --body-file <file in scratchpad>`:
   - Title in commit format, with the REQ codes.
   - Body following the sections of `.github/pull_request_template.md`: what changed and why (one paragraph per REQ); risk tier (per step 1; if `reviewer` ran, use its tier); evidence (commands and real results of `commands.check`, e2e, the `verifier` report if any); test case table (`docs/12` section 8); alternatives considered and rejected; what could **not** be verified; what needs careful review (including unresolved `reviewer` findings, and conflicts you resolved: which files, what was kept from each side); the attribution line at the end of the PR that the session requires. Remove the template's guidance comments.

Passes when there is a PR link and the PR body matches the commits.

## 4. Watch CI

Run `gh pr checks <url> --watch` in the background and wait for the notification when it finishes (do not poll).

- Red: read the log (`gh run view <id> --log-failed`), fix the root cause, go back to step 1. New errors go in `docs/09`.
- Passes when all checks are green, or the failure lies outside this branch (e.g. a missing secret on GitHub) and is clearly stated in the report.

## 5. Suggest improvements

By default only record what **this working session** exposed, without scanning the rest of the repo: broken tools, repeated manual steps, docs out of sync with code, errors that cost over 10 minutes (are they in `docs/09` yet?). If there is nothing, skip this section.

Review broadly only when the project owner asks ("review the project", "suggest improvements"); extra sources: the setup checklist in `docs/13` section 13, [Remember] items in `docs/09` (can be promoted to [Automated] via lint/test/hook), unfinished items in the stack docs.

Check each suggestion against the current code (docs may be outdated; drop items already done). When suggesting to change or remove old code, first state **why the previous author did it** (look it up per the `docs/14` section "Before deleting or changing code that looks redundant or odd"), then why it no longer holds; if you cannot find the reason, say so and let the project owner decide. When suggesting new technology, prefer popular choices (`AGENTS.md` section "How to work"). At most **5** suggestions with the biggest impact, ordered by risk reduced. Each suggestion has: the problem with evidence (`file:line` or doc section), why it is worth doing, how to do it, effort (small / medium / large).

These are suggestions: only act on them when the project owner picks them.

## 6. Report

In the user's language, briefly: PR link, CI status, what could not be verified, then a numbered list of suggestions (if any) for the project owner to choose from.
