# Deployment: {{PROJECT_NAME}}

> Theo khung của stack nextjs-cloudflare. Điền domain, nhà cung cấp Postgres, vùng (region) thật, rồi cập nhật tình
> trạng trong [README](./README.md).

```mermaid
flowchart LR
  dev["Lập trình viên<br/><i>Người</i>"]
  user["Người dùng<br/><i>Trình duyệt</i>"]

  subgraph gh["GitHub"]
    repo["Repo + Actions<br/><i>CI: check, e2e, quét secret</i>"]
  end

  subgraph edge["Cloudflare (mạng biên toàn cầu)"]
    dns["DNS + TLS<br/><i>example.com</i>"]
    worker["Worker apps/web<br/><i>bản build vinext</i>"]
    secrets["Secret của Worker<br/><i>wrangler secret</i>"]
    hd["Hyperdrive"]
  end

  subgraph dbhost["Nhà cung cấp Postgres (ví dụ Neon)"]
    pg[("PostgreSQL<br/><i>sao lưu tự động của nhà cung cấp</i>")]
  end

  dev -->|"git push, mở PR"| repo
  repo -->|"Deploy khi gộp vào main"| worker
  user -->|"HTTPS"| dns --> worker
  secrets -.->|"binding"| worker
  worker --> hd -->|"TLS"| pg

  classDef person fill:#08427b,stroke:#052e56,color:#fff
  classDef infra fill:#1168bd,stroke:#0b4884,color:#fff
  classDef store fill:#2f7d4a,stroke:#1f5532,color:#fff
  class dev,user person
  class repo,dns,worker,secrets,hd infra
  class pg store
```

| Môi trường | Nơi chạy                        | Ghi chú                                                     |
| ---------- | ------------------------------- | ----------------------------------------------------------- |
| Máy dev    | `pnpm dev` + Postgres trong Docker (`pnpm db:up`) | Secret ở `.dev.vars`                       |
| Production | Cloudflare Workers + Postgres   | Secret bằng `wrangler secret`; migration chạy trước khi deploy |

**Nguồn sự thật:** `apps/*/cloudflare.config.ts`, `.github/workflows/`, `docker-compose.yml`, `docs/stack/architecture.md`.
