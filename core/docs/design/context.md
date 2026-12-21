# C4 Context: {{PROJECT_NAME}}

> **Template** from the project template: replace the users and external systems with the project's own, then change
> the status in the [README](./README.md). The question this diagram answers: who the system serves, which external
> systems it depends on.

```mermaid
flowchart LR
  customer["Customer<br/><i>User</i><br/>Browses and submits requests"]
  admin["Administrator<br/><i>Internal user</i><br/>Manages data"]
  system["{{PROJECT_NAME}}<br/><i>System being built</i>"]
  email["Email service<br/><i>External system</i>"]
  payment["Payment gateway<br/><i>External system</i>"]

  customer -->|"Uses via browser (HTTPS)"| system
  admin -->|"Administers (HTTPS, login)"| system
  system -->|"Sends notifications (API)"| email
  system -->|"Creates transactions, receives webhooks"| payment

  classDef person fill:#08427b,stroke:#052e56,color:#fff
  classDef internal fill:#1168bd,stroke:#0b4884,color:#fff
  classDef external fill:#8a8a8a,stroke:#5c5c5c,color:#fff
  class customer,admin person
  class system internal
  class email,payment external
```

| Element         | Role                      | Notes (BR rules, ADRs, sensitive data passing through) |
| --------------- | ------------------------- | ------------------------------------------------------ |
| Customer        | Public user               |                                                        |
| Administrator   | Internal user             |                                                        |
| Email service   | External system (example) | Delete if unused                                       |
| Payment gateway | External system (example) | Delete if unused                                       |

**Source of truth:** external service environment variables (`.env.example`), code calling external APIs, `docs/13`
(list of third-party services).
