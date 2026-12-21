---
name: diagram
description: Draw or update the project's design diagrams in Mermaid per docs/15 — C4 (context, container, component), deployment, use case, domain model, ERD, data flow + trust boundaries, state machine, sequence, activity — checked against the real code. Use when the user says "draw a diagram", "diagram", "architecture", "state machine", "sequence", "ERD", "flow", "vẽ sơ đồ", "kiến trúc", "luồng"; and use on your own when a change falls under the "when to update" table in docs/15 section 4. Not for presentation diagrams (for clients, slides, polished HTML/SVG/PNG): that is the diagram-design plugin's job, redrawn from Mermaid (docs/15 section 6).
---

# Draw and update diagrams

Standard: `docs/15-design-diagrams.md` (which kinds, when, where). Templates for each kind are at the end of this skill.

## 1. Set the scope

- The user names a diagram or feature: do exactly that.
- "Draw the project diagrams" / review: go through the table in `docs/15` section 2, list the diagrams that are **required but missing or still in status
  `template`** in `docs/design/README.md`, and do them one by one.
- In the middle of a code change: check the diff against `docs/15` section 4 and update only the affected diagrams.

## 2. Read the source of truth

Draw from the code, not from memory or guessed names. Sources by kind:

| Diagram               | Read                                                                                                           |
| --------------------- | -------------------------------------------------------------------------------------------------------------- |
| Context, data flow    | `.env.example`, code calling external APIs/SDKs, webhooks, `docs/13`                                           |
| Container, deployment | `stack.json`, deploy config (Dockerfile, compose, service, Workers config), CI                                 |
| Component             | Feature folder tree, imports between modules                                                                   |
| Use case              | Server-side permission checks (roles, middleware, guards), routes/actions                                      |
| Domain model, ERD     | Schema/migrations (ERD from the **latest migration**, with key columns, unique, foreign keys), business types  |
| State machine         | Status enums/columns and **every place that writes the status** (`UPDATE … SET status`), transition conditions |
| Sequence, activity    | Handler/action end to end: check permissions → validate → read → pure function → write → external calls        |

What the code cannot answer (e.g. who may approve, which transitions are valid for the business): ask the project owner,
record the answer in `docs/14` or as a note under the diagram. If code and intent differ: report it; do **not** draw the
intent as if the code were already correct.

## 3. Draw

- Follow the templates in section 5; keep the color classes `person` / `internal` / `external` / `store` for every flowchart-style diagram.
- Node ids in plain ASCII (`order_service`), labels in double quotes. Do not use ids that are Mermaid keywords
  (`end`, `graph`, `subgraph`, `class`, `style`, `node`).
- Split when over about 15 elements. Put `BR-…`/`ADR-…` codes on arrows or notes where they apply.
- No icons or emoji in labels. People: class `person` and a subtitle `<i>Person</i>` (or the specific role).
- Each file: one line of purpose (the question the diagram answers), the mermaid block, a table explaining the elements, a **Source of truth** line.
- A feature's diagrams: `README.md` in the feature's code folder. System-wide diagrams: `docs/design/`.
- Update the table in `docs/design/README.md` (status `matches code` with the REQ or commit).

## 4. Check and report

- Every node, arrow, state and column maps to a place in the code (or to the project owner's answer).
- Syntax: paste the block into https://mermaid.live or view the preview on GitHub/VS Code. A diagram that does not render is a bug.
- New or changed state machine: list for the `test-design` skill the valid transitions (each arrow) and forbidden ones (pairs
  without an arrow that the code could be called with).
- Report: diagrams drawn/updated (paths), places where code differs from intent, open questions for the project owner.

## 5. Templates

### C4 Component (inside one container)

```mermaid
flowchart TB
  route["Route / action<br/><i>Outer shell</i>"]
  subgraph orders["Feature orders"]
    handler["orders/handler<br/><i>check permissions, validate</i>"]
    rules["orders/rules<br/><i>pure functions</i>"]
    queries["orders/queries<br/><i>DB read/write</i>"]
  end
  db[("DB")]
  route --> handler
  handler --> rules
  handler --> queries --> db
  classDef internal fill:#1168bd,stroke:#0b4884,color:#fff
  classDef store fill:#2f7d4a,stroke:#1f5532,color:#fff
  class route,handler,rules,queries internal
  class db store
```

### Use case (Mermaid has no use case type yet: use a flowchart, roles on the left)

```mermaid
flowchart LR
  guest["Guest<br/><i>Person</i>"]
  member["Member<br/><i>Person</i>"]
  admin["Admin<br/><i>Person</i>"]
  subgraph sys["System"]
    uc_view(["View products"])
    uc_order(["Place order"])
    uc_cancel(["Cancel own order"])
    uc_manage(["Approve and cancel any order"])
  end
  guest --> uc_view
  member --> uc_view & uc_order & uc_cancel
  admin --> uc_manage
  classDef person fill:#08427b,stroke:#052e56,color:#fff
  class guest,member,admin person
```

Each role → action arrow is an "allowed" cell of the permission matrix; no arrow means "blocked" (`docs/12` section 6).

### Domain model (class)

```mermaid
classDiagram
  class Customer {
    +CustomerId id
    +string name
  }
  class Order {
    +OrderId id
    +OrderStatus status
    +Money total()
  }
  class OrderLine {
    +int quantity
    +Money unitPrice
  }
  Customer "1" --> "0..*" Order : places
  Order "1" *-- "1..*" OrderLine : contains
  note for Order "BR-012: orders from 2 million get 10% off"
```

### ERD (from the latest migration)

```mermaid
erDiagram
  customers ||--o{ orders : "places"
  orders ||--|{ order_lines : "contains"
  customers {
    bigint id PK
    text email UK
    timestamptz created_at
  }
  orders {
    bigint id PK
    bigint customer_id FK
    text status
    bigint total_vnd
  }
  order_lines {
    bigint id PK
    bigint order_id FK
    int quantity
    bigint unit_price_vnd
  }
```

### Data flow + trust boundaries (for STRIDE review)

```mermaid
flowchart LR
  user["User<br/><i>Person</i>"]
  subgraph internet["Internet: untrusted"]
    browser["Browser"]
  end
  subgraph app["Boundary: system server"]
    api["API<br/><i>permission check + validate here</i>"]
    db[("DB<br/><i>personal data</i>")]
  end
  subgraph thirdparty["Third party"]
    pay["Payment gateway"]
  end
  user --> browser -->|"order form: name, phone, address"| api
  api -->|"write order"| db
  api -->|"amount, order id (no card data)"| pay
  pay -->|"webhook: verify signature"| api
  classDef person fill:#08427b,stroke:#052e56,color:#fff
  classDef internal fill:#1168bd,stroke:#0b4884,color:#fff
  classDef external fill:#8a8a8a,stroke:#5c5c5c,color:#fff
  classDef store fill:#2f7d4a,stroke:#1f5532,color:#fff
  class user person
  class api internal
  class browser,pay external
  class db store
```

Under the diagram: a STRIDE table for each arrow crossing a boundary (spoofing, tampering, repudiation, information disclosure, denial of service,
elevation of privilege) → existing measures (`file:line`) or what is missing.

### State machine

```mermaid
stateDiagram-v2
  [*] --> pending : customer places order
  pending --> confirmed : admin confirms
  pending --> cancelled : customer or admin cancels
  confirmed --> shipping : handed to carrier
  shipping --> delivered : delivered
  shipping --> confirmed : delivery failed, redeliver
  delivered --> [*]
  cancelled --> [*]
  note right of confirmed : BR-020 cannot cancel after confirmation
```

Under the diagram: a transition table (from → to, event, who may do it, condition, `file:line` that writes the status).

### Sequence

```mermaid
sequenceDiagram
  autonumber
  actor U as User
  participant W as Web
  participant A as API
  participant D as DB
  participant P as Payment gateway
  U->>W: Click "Pay"
  W->>A: POST /orders/{id}/pay
  A->>A: Check permissions, validate
  A->>D: Read order (status = confirmed)
  A->>P: Create transaction
  alt Gateway error or timeout
    P-->>A: Error
    A-->>W: 502, order unchanged
  else Success
    P-->>A: Payment URL
    A-->>W: 200 + URL
  end
  P--)A: Result webhook (verify signature, dedupe)
  A->>D: UPDATE status WHERE status = confirmed
```

### Activity (multi-role process: one subgraph per role)

```mermaid
flowchart TB
  subgraph customer["Customer"]
    a1["Submit refund request"]
  end
  subgraph staff["Staff"]
    a2{"Within 7 days?<br/>BR-031"}
    a3["Reject, give reason"]
    a4["Approve"]
  end
  subgraph system["System"]
    a5["Call payment gateway refund"]
    a6["Write audit, send email"]
  end
  a1 --> a2
  a2 -->|"No"| a3
  a2 -->|"Yes"| a4 --> a5 --> a6
```
