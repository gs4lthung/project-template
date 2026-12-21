# Design diagrams

> The project's actual diagrams live in [design/](./design/README.md). To draw or update a diagram: the `diagram` skill
> (has a template for each type), or by hand following this document.

## 1. Principles

- **Diagrams are code:** write them in [Mermaid](https://mermaid.js.org) inside markdown files. GitHub renders them when
  viewing the file; edit and review them by diff in the PR like code. No image files or external drawing tools (nobody
  updates them, they cannot be diffed).
- **Each diagram answers one question.** Over about 15 elements, split it (by feature, by container) or move up one
  level of abstraction.
- **Match the code, not memory or wishes.** Each file records a "Source of truth": the code paths the diagram reflects
  (schema, migrations, status enums, router, deploy config), so later readers can re-check it.
- Element names use the exact terms in the code and the business rules register; display labels are in the project's
  language. No icons or emoji in labels: element type is shown by color (classes `person`, `internal`, `external`,
  `store`) and an italic subline (_Person_, _External system_…), following C4 conventions.
- Write rule codes (`BR-…`) and decision codes (`ADR-…`) directly on the arrow or note where they apply.

## 2. Diagram types

Three C4 levels (context → container → component) for architecture, plus UML diagrams for behavior and data.

| Type                             | Answers                                                                  | Required when                                   | File in `docs/design/`            |
| -------------------------------- | ------------------------------------------------------------------------ | ----------------------------------------------- | --------------------------------- |
| **C4 Context**                   | Who the system serves, which external systems it talks to                | Always                                          | `context.md`                      |
| **C4 Container**                 | Which separately running blocks (web, API, DB, worker), how they connect | Always                                          | `container.md`                    |
| **C4 Component**                 | How one container is split into modules/features                         | A container has more than about 5 features      | `component-<container>.md`        |
| **Deployment**                   | Where it runs (VPS, Cloudflare, DB), over which network, how backed up   | There is a real environment                     | `deployment.md`                   |
| **Use case**                     | What each role can do                                                    | 2 or more user roles                            | `use-case.md`                     |
| **Domain model** (class)         | Business concepts and their relations, multiplicity                      | 3 or more related business concepts             | `domain.md`                       |
| **ERD**                          | Tables, keys, relations in the DB                                        | There is a DB                                   | `erd.md`                          |
| **Data flow** + trust boundaries | Where sensitive data travels, where it crosses a trust boundary          | Personal data, money, authentication            | `data-flow.md`                    |
| **State machine**                | Which states an entity goes through, which transitions are forbidden     | The entity has a status column/enum             | `README.md` of the feature folder |
| **Sequence**                     | In what order a flow calls the parties, where errors are handled and how | Money, auth, external system calls, async flows | `README.md` of the feature folder |
| **Activity**                     | Business process with branching, several roles, waiting for approval     | A process with several steps or people          | `README.md` of the feature folder |

**A feature's diagrams live next to its code:** `README.md` in the feature folder (e.g. `features/orders/README.md`,
`src/orders/README.md`) holds a short description, the BRs that apply, and the feature's state/sequence/activity
diagrams. Whoever (person or AI) changes the feature reads this file first, and only needs to read inside that folder,
not dig through `docs/`. `docs/design/` only holds system-wide diagrams (context, container, component, deployment, use
case, domain, ERD, data flow).

## 3. How diagrams connect to the rest

| Diagram          | Used for                                                                                                                                |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| State machine    | State transition test cases (`docs/12` section 3): each arrow is a valid case; each state pair **without** an arrow is a forbidden case |
| Use case         | Permission matrix (`docs/12` section 6): each role × action is an allowed/blocked test case                                             |
| Data flow        | STRIDE security review (`docs/13`): every trust boundary crossing must have a permission check and validation                           |
| Sequence         | E2E flows and error cases: every external party can be slow, fail, or return the wrong shape                                            |
| ERD              | Migrations (`docs/06`): the diagram changes in the same PR as the migration                                                             |
| Domain model, BR | Business rules register (`docs/14`): constraints on the diagram carry the BR code                                                       |

## 4. When to update

Update **in the same PR** as the code change (the `finish` skill checks this when reviewing the diff):

| Change                                                                    | Diagram                                     |
| ------------------------------------------------------------------------- | ------------------------------------------- |
| Add/remove an external system, service, partner API, service env variable | Context, container, data flow               |
| Add/remove an app, worker, DB, queue                                      | Container, deployment                       |
| Change where it runs, domain, reverse proxy, backups                      | Deployment                                  |
| Migration, schema change                                                  | ERD (and domain model if a concept changes) |
| Add/change a state or state transition                                    | State machine                               |
| Add a role, change permissions                                            | Use case                                    |
| Change money flow, authentication, external integration                   | Sequence, data flow                         |

## 5. Viewing and checking

- GitHub renders Mermaid directly when opening a `.md` file. In VS Code: the "Markdown Preview Mermaid Support"
  extension. To try a snippet quickly: [mermaid.live](https://mermaid.live).
- If a diagram cannot render (syntax error), GitHub shows an error in its place: check the preview on the PR before
  merging.

## 6. Presentation diagrams

Diagrams for people outside the technical team (clients, slides, introduction docs, onboarding) need to look better
than Mermaid. Use the Claude Code plugin **diagram-design** (declared in `.claude/settings.json`, pinned to a reviewed
commit): it draws an HTML file with SVG, and can export SVG or PNG.

| Need                                                          | Use                                  |
| ------------------------------------------------------------- | ------------------------------------ |
| Design diagrams that go with code (sections 2, 4)             | Mermaid, `diagram` skill             |
| A polished version to present, send to clients, put in slides | diagram-design, redrawn from Mermaid |

- **Mermaid stays the source of truth.** The presentation version is redrawn from the Mermaid file in `docs/design/`
  (diagram-design can import Mermaid), never from memory. When code changes, update the Mermaid first (section 4), then
  redraw the presentation version if needed.
- Put it in `docs/design/presentation/<name>.html` (and `.svg`/`.png` if exported). Do not hand-edit generated files:
  edit the source and redraw. The top of the HTML file has a source comment: the Mermaid file used and the date drawn.
- Deliberate exception to section 1 ("no image files"): the presentation version does not replace the diagram in
  `docs/design/`; CI and review rely only on the Mermaid version.
- Labels in the project's language, using the exact terms in the code as in section 1. On first use, the plugin asks
  about the brand identity (colors, fonts): choose once and record the choice in `docs/16-preferences.md`.
- **Install once per clone:** `claude plugin install diagram-design@diagram-design --scope project`. Settings only
  enable the plugin; they do not download it to each person's machine. Pinning by commit needs Claude Code v2.1.324 or
  later.
- Requires: Python 3.9+; PNG export also needs Playwright and Chromium. By default fonts load from Google Fonts; if the
  project must not call external networks, enable the plugin's system font option.
- **Upgrade the plugin** like a dependency: read the changes in the plugin repo (it has Python scripts, an MCP server),
  then change the pinned commit (`extraKnownMarketplaces` → `ref`, full 40-character SHA) in `.claude/settings.json` in
  a separate PR. Do not enable `autoUpdate` for this marketplace: pinning is so that only reviewed versions run.
- **Do not file plugin bug reports on the user's behalf.** The plugin has `report_issue.py --submit`: it opens a
  **public** issue on the plugin author's repo with the user's GitHub account. The agent may only draft the report
  (without `--submit`) and show it to the user; for private projects do not send file names, paths or diagram content
  outside. Currently pinned: commit `95425dd` (version 2.6.275, dated 2026-12-19).
