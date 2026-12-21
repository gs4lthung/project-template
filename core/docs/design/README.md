# Design diagrams: {{PROJECT_NAME}}

The project's diagrams, written in Mermaid (GitHub renders them when opening the file). Standard:
[15-design-diagrams.md](../15-design-diagrams.md). To draw or update: the `diagram` skill.

Read in order: context → container → deployment → the other diagrams when needed. Status: `template` (does not reflect
the project yet) · `matches code` (with the commit or REQ of the last check).

## System-wide diagrams

| Diagram      | File                             | Status                                                         |
| ------------ | -------------------------------- | -------------------------------------------------------------- |
| C4 Context   | [context.md](./context.md)       | Template: replace with the real users and external systems     |
| C4 Container | [container.md](./container.md)   | From the stack's skeleton: update when adding blocks           |
| Deployment   | [deployment.md](./deployment.md) | From the stack's skeleton: fill in the real domain and hosting |

When adding a new system-wide diagram (component, use case, domain, ERD, data flow), add a row to this table.

## Feature map

Read this table before editing to know where a feature lives and what it touches, instead of searching the whole repo.
Details (applicable BRs, state, sequence, activity diagrams) are in the `README.md` in each feature's folder, next to the
code.

When adding or renaming a `features/<name>/` folder, add or fix its row here in the same PR: `node scripts/check-docs.mjs`
fails when a feature folder has no row or no `README.md`. The "Uses features" column lists other features it calls
(only through their public API, `docs/06`).

| Feature | Folder | What it does | Uses features | Diagrams in README |
| ------- | ------ | ------------ | ------------- | ------------------ |
