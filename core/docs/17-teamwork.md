# Teamwork

Applies when 2 or more people (or several people's agents) work on the repo. Three goals: **know who is doing what**,
**few conflicts**, **resolve conflicts the way both sides intended**. The branch, commit and PR process still follows
[docs/11](./11-git-workflow.md).

Enable team mode: add `"team": true` to `stack.json`. Then requirement codes come from issue numbers (section 2),
`check-docs` no longer requires REQ codes to exist in `docs/10`, and `start` reminds you to link an issue.

**Auto-detection:** the workflow `.github/workflows/team.yml` (`scripts/detect-team.mjs`) runs when someone is added to
the repo, on push to `staging`, and weekly. If the repo has 2 or more people with write access, or 2 or more distinct
commit authors (excluding bots) in 90 days, and `team` is not enabled, it opens **one** issue labeled `team-mode`
assigned to the project owner, with a switch-over checklist (enable `team`, move `in progress` rows of `docs/10` to
issues, CODEOWNERS, required reviews). The project owner decides; closing the issue stops the reminders. To check
locally without opening an issue: `node scripts/detect-team.mjs --dry-run`.

## 1. Claiming work

Each piece of work is a **GitHub issue**. The issue is the only place that answers "who is working on this".

```bash
node scripts/git-flow.mjs start feat --issue 42        # assign #42 to yourself, create branch feat/42-<issue-title>
node scripts/git-flow.mjs start fix cart --issue 42    # or name it yourself: fix/42-cart
```

- **Claim first, then work.** `start --issue` assigns the issue to you. If someone already claimed it, the command stops
  and shows their name.
- **Open a draft PR at the first commit**: `node scripts/git-flow.mjs ship --draft`. The draft PR shows others which
  files you are changing, and `who` (section 3) finds you. When done, `gh pr ready` to request review.
- **Push at least once per working day** (`ship --draft` again), even if not done. Code that only lives on your machine
  means others do not know what you are changing.
- **One person, one piece of work in progress**, two at most. Claiming many at once is holding a spot and makes others
  wait.
- **Say when you drop work**: unassign, comment the reason and how far you got, so the next person can pick it up.
- **Take over someone else's work** only when: they agree in the issue, or their branch has had no commit for **7 days**
  and they have not answered a comment within 2 working days. Then: `start ... --issue 42 --take-over` (the command
  comments to notify them). Continue on their branch if usable; do not rewrite from scratch.

## 2. Requirement codes

Working alone, REQ codes come from the `docs/10` table. In a team that table becomes the biggest conflict spot
(everyone inserts at the top of one table) and two people easily take the same number. So:

- REQ code = issue number, zero-padded to 3 digits: issue #42 → `REQ-042`. GitHub assigns the numbers, so they never
  collide.
- What `docs/10` records (who wants what, decisions, status) lives in the issue: description, comments, labels,
  open/closed state. Do not write it into `docs/10` anymore.
- The spec is still `docs/specs/REQ-042-<name>.md`, commits still carry `(REQ-042)`. The PR has `Closes #42` (`ship`
  adds it) so the issue closes on merge.

## 3. Before editing: who is working here?

```bash
node scripts/git-flow.mjs who src/features/cart   # by file or folder
node scripts/git-flow.mjs who calcTotal           # by function, class, constant name
node scripts/git-flow.mjs who 42-                 # branches of issue #42
```

The command lists branches not yet merged into `staging` that touch matching places (paths, added/removed lines, the
function enclosing the change), with author, PR and last commit; and claimed issues whose title matches. It only sees
code that has been **pushed** (which is why section 1 requires daily pushes) and branches in this repo (PRs from forks
are not included).

When you overlap:

| Situation                                             | What to do                                                                            |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Same file, different function or part                 | Work normally, mention it in your issue. Git can merge it.                            |
| Same function, same purpose                           | One person does it. The later claimant talks to the other, merge the two issues.      |
| Same function, different purpose                      | Agree on order: one merges first, the other branches off after that merge.            |
| Your work needs a change that is in someone else's PR | Wait for that PR to merge, then `ship` (merges `staging` in). Do not copy their code. |

## 4. Avoiding conflicts

- **Small PRs, merged fast.** The longer a branch lives, the further it drifts from `staging`. Target: merge within 1–3
  days. Split large work into slices per the spec, one PR per slice. Unfinished parts that must be merged go behind a
  feature flag; do not keep a long-lived branch.
- **Merge `staging` into your branch often**: every `ship` already does it. If a branch has not been pushed for a while,
  run `ship` every morning.
- **Do not mix bulk changes with features.** Formatting a whole folder, bulk renames, moving files, upgrading
  dependencies: a separate PR, **tell the team first**, merge fast, everyone merges `staging` right after.
- **"Hot" files** (many people edit them): say so in the issue when you plan to edit, keep changes there as small as
  possible.

  | File                                          | Why it is hot                     | How to reduce                                                         |
  | --------------------------------------------- | --------------------------------- | --------------------------------------------------------------------- |
  | Migrations, ORM snapshot                      | Sequence numbers, shared snapshot | Only one PR with an unmerged migration at a time; say so in the issue |
  | Lockfile, dependency manifest                 | Every package addition changes it | Do not hand-edit; on conflict regenerate it (docs/11 section 5)       |
  | `.env.example`, shared config, CI             | Affects everyone's machine        | Separate PR, tell the team on merge (others must update `.env`)       |
  | Registration lists (routes, enums, DI, menus) | Every new feature appends         | Append at the end or alphabetically; do not re-sort                   |
  | `docs/14`, `docs/09`                          | Append-only tables                | Append rows; do not edit others' rows unless needed                   |

- **Feature boundaries** (`check-boundaries`): each feature in its own folder, used by others only through its public
  API. People working on different features rarely touch the same file.
- **Code owners** (`.github/CODEOWNERS`): a PR touching someone's area invites them to review. Teams of 2 or more enable
  `--code-owners` to require their approval (docs/11 section 6).

## 5. Resolving conflicts

`ship` merges `staging` into the branch and stops on conflict. How to resolve each file type (migrations, lockfiles,
append-only tables, code) is in [docs/11 section 5](./11-git-workflow.md), for both people and agents. Additionally for
teams:

- **Whoever merges later resolves the conflict.** A PR already merged into `staging` is canonical; do not reopen it to
  fit your branch.
- **Keep both sides' intent.** The other side is in `staging`, so it has been reviewed: do not delete or overwrite their
  code just to get the merge done. Before resolving, read their PR (`git log origin/staging -- <file>` to find it, then
  read the PR and issue).
- **Ask the other author** (comment on their PR, mention them) when:
  - you do not understand why they changed it that way;
  - keeping both sides makes one of them wrong (same condition, two different handlings);
  - you must remove or change behavior they added.
- **Business rules, permissions or data changed in two different ways**: do not choose yourself; ask the project owner
  (as docs/11 section 5 step 4).
- **When resolved**: run `commands.check` (`ship` runs it), and in the PR's "Needs careful review" section note which
  files conflicted, what you kept from each side, and whom you asked. For large conflicts (many files, logic involved),
  ask the other author to review your PR.
- **Conflicts recurring in the same place** signal that the code needs splitting: record it in `docs/09` and create an
  issue to split the file or function.

## 6. Agents in a team

- Before editing code: read the issue being worked on, run `who` on the files or functions you plan to change. If
  someone else is changing the same function, stop and tell the user; do not edit on top of them.
- Agents do not claim issues on someone's behalf (`start --issue` only when the user says to work on that issue), do not
  `--take-over`, and do not unassign others.
- Asking the other author or the project owner per section 5: the agent drafts the question, the user sends it.
