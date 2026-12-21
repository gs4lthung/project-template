# Git and branch workflow

## 1. Branches

```
main      ← production. Only accepts PRs from staging. Each merge = one release.
  ▲
staging   ← testing build. Accepts PRs from feature branches. Always runs.
  ▲
feat/…  fix/…  chore/…  docs/…  refactor/…   ← one branch per feature or bug, split from staging
```

| Branch        | Who can push                               | CI         | Deploy (when enabled)                   |
| ------------- | ------------------------------------------ | ---------- | --------------------------------------- |
| `main`        | Nobody pushes directly; merge PRs only     | Yes        | Production                              |
| `staging`     | Nobody pushes directly; merge PRs only     | Yes        | Staging (separate environment and data) |
| `feat/…` etc. | Whoever works on the feature (human or AI) | Yes, on PR | No                                      |

## 2. Working on a feature

```bash
node scripts/git-flow.mjs start feat feature-name   # create feat/feature-name from the latest staging
# … edit code, run commands.check (and commands.e2e if any) from stack.json …
git add <path> && git commit -m "feat(<scope>): <description> (REQ-001)"
node scripts/git-flow.mjs ship                       # push the branch to GitHub and open a PR into staging
```

- One branch handles **one** request in the [requirements log](./10-requirements-log.md). Write the branch name in the "Branch" column.
- **Teamwork**: claim work through an issue (`start <type> --issue <n>`), open a draft PR early (`ship --draft`), and before editing check who is working on that spot (`who <file|function>`). Details: [docs/17](./17-teamwork.md).
- Branch names are ASCII `kebab-case`. The script strips accents: `node scripts/git-flow.mjs start fix "Café filter bug"` → `fix/cafe-filter-bug`.
- Small PRs: roughly under 400 lines of code, touching at most 3 features. Larger ones: split by spec slice. CI warns when exceeded (`scripts/check-pr-size.mjs`, thresholds in `stack.json` → `prSize`), it does not block.
- A PR may be merged only when CI is green. Merge with **squash** so each request is one commit on staging.
- **Exception: stacked PR chains** (each branch split from the previous one). Merge from the bottom up with a **merge commit**: change the next PR's base to `staging` (`gh pr edit <n> --base staging`) then `gh pr merge <n> --merge`. Squashing each PR makes the next PR carry the previous PR's commits, causing conflicts. After merging, cancel old CI runs on `staging` and keep only the run of the last merge. Avoid long chains: merge after a few PRs.
- Delete the branch after merging (enable "Automatically delete head branches" on GitHub).

## 3. Release

```bash
node scripts/git-flow.mjs release   # open a PR staging → main
```

Verify on staging first, then merge the PR (with a **merge commit**, not squash, so staging and main histories do not diverge).

## 4. Commits

Format `<type>(<scope>): <description>`, plus the requirement code if any:

```
feat(<scope>): <new feature> (REQ-012)
fix(<scope>): <bug fixed>
docs: update git workflow
```

Types: `feat`, `fix`, `chore`, `docs`, `refactor`, `test`. Scope: the module or app affected (for example `core`, `db`, `ci`).

## 5. Rules for AI agents

- **Finish automatically**: once a change meets the "Definition of done" (`AGENTS.md`), the agent **itself** commits, runs `node scripts/git-flow.mjs ship` (push the branch, open or update the PR into `staging`), watches CI, then reports (with improvement suggestions if the work revealed any; broad reviews only when the project owner asks). No need to wait for the user to say so. For Claude Code: the `finish` skill (`.claude/skills/finish/SKILL.md`).
- Always work on a dedicated branch created with `node scripts/git-flow.mjs start`. `main` and `staging` only accept PRs; `ship` blocks direct pushes.
- **Three layers blocking direct pushes to `main`/`staging`:**
  1. GitHub-side ruleset (`node scripts/protect-branches.mjs`, section 6): the only layer that cannot be bypassed, including by agents running in the cloud or on a schedule. Private repos on GitHub Free do not have it (the API returns 403 "Upgrade to GitHub Pro"); for public repos or Pro/Team plans it is **mandatory**.
  2. The `pre-push` hook (`.githooks/pre-push`) rejects every `git push` to `main` or `staging`, including branch deletion. It only works on machines with the hook installed (`commands.install`).
  3. Deny rules in `.claude/settings.json`: Claude Code cannot run `git push --force`, push directly to `main`/`staging`, `--no-verify` (skip hooks), `git remote add`, `gh pr merge`.
- Merging PRs and releasing (`release`) belong to the project owner: the agent only reports the PR link and CI status.
- Before committing: `commands.check` green, and `commands.e2e` green if the UI changed.
- **Conflicts with `staging`: the agent resolves them.** `ship` merges the latest `origin/staging` into the branch before pushing (merge, not rebase: rebase requires a force push, and force push is blocked). On a clean merge, `ship` runs `commands.check` before pushing. On conflicts, `ship` stops and lists the files; the agent:
  1. Reads both sides of each conflict (`git diff`, `git log -p origin/staging -- <file>`) to understand what each side wants, then keeps **the intent of both sides**, not just picking one side to be done.
  2. By file type:
     - **Migrations and ORM snapshots:** do not hand-edit the conflict. Take `staging`'s version, drop the branch's migration, regenerate the migration from the merged model (a migration already in `staging` is never edited).
     - **Lockfiles:** take `staging`'s version, run `commands.install` to regenerate.
     - **Append-only tables and lists** (`docs/10`, `docs/14`, `docs/09`, lists of constants or enums): keep the rows from both sides. If both sides took the same code (REQ, BR, W, migration number), renumber the branch's code to the next number and update every place that mentions it.
     - **Code:** merge both changes, then reread the whole function for consistency, not just the conflicted part.
  3. `git add` each file, `git commit --no-edit`, run `ship` again (it runs `commands.check` before pushing). If red, fix the root cause as usual.
  4. **Stop and ask the project owner** only when both sides change the same business rule, permission or data in different ways: choosing a side is a business change. Ask with concrete options; while waiting, `git merge --abort` so the branch is not left mid-merge.
  5. Note in the PR (section "Needs careful review"): which files conflicted and what was kept from each side.
- **Dependabot PRs:**
  - Review like a normal PR (CI green, read the changelog for major versions).
  - A PR red due to lockfile mismatch (Dependabot did not generate the right lockfile): **do not merge**. Collect the upgrades into a branch of your own, reinstall, test, open a PR as usual; the Dependabot PR closes itself once `staging` has the new version (`docs/09` D1).
  - A security patch PR targeting `main` (the default branch): re-apply the patch on a branch split from `staging`, and let the Dependabot PR close itself on release.
  - Configure Dependabot to group one package across all folders into one PR, so there are no mismatched PRs for the same package.

## 6. One-time GitHub setup

1. Create a private repo on GitHub, then: `git remote add origin <url>` → `git push -u origin main staging`.
2. Server-side branch protection: `node scripts/protect-branches.mjs --checks "<CI job name>,…"` creates a ruleset for `main` and `staging` (PR required, no force push, no deletion, the listed CI jobs must be green, nobody can bypass). On the Free plan with a private repo the script reports it is unsupported; then rely on the `pre-push` hook and deny rules (section 5).
3. **Code owners for risky areas** (`.github/CODEOWNERS`, init fills in your GitHub account): list the areas that need careful review (enforcement layer, business logic, migrations, authentication, payments, dependencies, infrastructure). GitHub automatically requests a review from the code owner when a PR touches them; the `reviewer` subagent uses this file to place a PR in the High risk tier. Teams of 2 or more: rerun step 2 with `--code-owners` so PRs touching those areas **require** code owner approval before merging. Do not enable it when working alone (GitHub does not let authors approve their own PRs, so nothing could be merged). Add project-specific areas at the end of the file.
4. **Settings → General**: enable "Automatically delete head branches", keep only "Squash merge" and "Merge commit".
5. Enable Dependabot alerts and security updates.

## 7. CI

- Every PR and every push runs `commands.check` and the build; E2E if the project has it.
- Every PR also runs: feature boundaries (`check-boundaries`, blocking), docs traceability (`check-docs`, blocking), PR size (`check-pr-size`, warning only).
- **Secret scanning with gitleaks**: a separate CI job scans the full git history on every PR and every push. GitHub secret scanning needs a paid plan for private repos, so gitleaks is the main scanning layer.
- **Team detection** (`team.yml`): when the repo has a second person but `team` is not enabled, open an issue reminding the project owner ([docs/17](./17-teamwork.md)).
- Automatic deploy (when enabled): push to `staging` → run migrations then deploy staging; push to `main` → deploy production. Deploy tokens live in GitHub Secrets, never in code. Details per stack.

## 8. Claude on GitHub (no API cost)

The `.github/workflows/claude.yml` workflow runs Claude with the project owner's **Claude subscription** (Pro/Max), not the pay-per-token API. It runs only when someone calls it, so it does not use up the plan's quota:

- Add the `claude-review` label to a PR: Claude reviews in the role `.claude/agents/reviewer.md` (spec, BR, security, tests, CODEOWNERS), with inline comments and one summary comment. Remove and re-add the label to review again after fixes.
- Write `@claude <request>` in a PR or issue comment: Claude replies, or edits and pushes to the PR's branch. Only the repo owner and collaborators can call it. Claude still does not merge PRs.

Enable once:

1. Locally: `claude setup-token` (opens the browser, prints a token valid for one year, not saved automatically).
2. GitHub → Settings → Secrets and variables → Actions → add `CLAUDE_CODE_OAUTH_TOKEN`.
3. Install the Claude GitHub App for the repo: https://github.com/apps/claude (or `/install-github-app` in Claude Code).
4. Create the `claude-review` label in the repo.

Without the secret the job is skipped and does not go red. The action only runs when `claude.yml` is already on the default branch (`main`) and identical to the version in the PR: a PR that adds or edits this file is skipped (a safety rule, so a PR cannot edit the workflow and then use the token). Projects set up with `init` have the file in the first commit, so this does not apply. The token is tied to the plan of **the person who created it**: use it for your own repo or a small team. For products serving end users, or teams that need a shared secret not tied to one person, use an API key (`anthropic_api_key`) under Anthropic's terms. It expires after one year: create a new token and replace the secret.

If it cannot be enabled (no subscription): review still runs locally before opening a PR through the `reviewer` subagent in the `finish` skill, on the same Claude Code plan in use.
