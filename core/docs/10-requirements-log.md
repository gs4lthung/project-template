# Requirements log

Record every change request from the project owner: features, UI, business logic, branding, process. Purpose: know **who wants what, why, whether it is done, and on which branch**, even after switching AI agents or opening a new chat.

> **Team projects** (`"team": true` in `stack.json`): do not use this table. Each requirement is a GitHub issue, and the
> REQ code is the issue number (issue #42 → `REQ-042`), see [docs/17 section 2](./17-teamwork.md).

## Logging rules (mandatory for AI agents)

1. When the user asks for a change, **add a row at the top of the table** before starting, status `in progress`.
2. When finished, set the status to `done`, fill in the branch (if any) and the main result. If abandoned or the user changes their mind, set `cancelled` or `deferred`, with the reason.
3. Keep the "Request" column close to the user's words (short summary). The "Decision / result" column records what was settled, including the user's answers to clarifying questions.
4. Do not log plain questions or trivial tasks that change nothing.
5. Non-trivial requests (many files, changes to business logic, data or permissions) have a spec `docs/specs/REQ-<n>-<name>.md` written before coding (Goal, Context, Constraints, Done when). The "Decision / result" column links to it.
6. Requirement codes `REQ-<n>` increase, starting at `REQ-001`. Use the code in branch names and commits when possible (see [11-git-workflow.md](./11-git-workflow.md)).

Statuses: `in progress` · `done` · `deferred` · `cancelled`.

## Requirements table

| Code | Date | Request | Decision / result | Branch | Status |
| ---- | ---- | ------- | ----------------- | ------ | ------ |
