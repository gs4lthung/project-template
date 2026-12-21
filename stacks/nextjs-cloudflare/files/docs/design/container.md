# C4 Container: {{PROJECT_NAME}}

> Theo khung của stack nextjs-cloudflare. Thêm app (`apps/admin`…), hàng đợi, bộ nhớ (R2, KV) hay dịch vụ ngoài thì
> thêm khối và cập nhật tình trạng trong [README](./README.md).

```mermaid
flowchart LR
  user["Người dùng<br/><i>Trình duyệt</i>"]

  subgraph cf["Cloudflare"]
    web["apps/web<br/><i>Worker: Next.js qua vinext</i><br/>Trang, server action, route"]
    hyperdrive["Hyperdrive<br/><i>Pool kết nối + cache truy vấn</i>"]
    cron["Cron Triggers<br/><i>Việc định kỳ</i>"]
  end

  db[("PostgreSQL<br/><i>Neon hoặc tương đương</i><br/>Dữ liệu chính")]

  user -->|"HTTPS"| web
  cron -->|"Gọi theo lịch"| web
  web -->|"SQL qua Drizzle (2 binding: có/không cache)"| hyperdrive
  hyperdrive -->|"TCP/TLS"| db

  classDef person fill:#08427b,stroke:#052e56,color:#fff
  classDef internal fill:#1168bd,stroke:#0b4884,color:#fff
  classDef store fill:#2f7d4a,stroke:#1f5532,color:#fff
  class user person
  class web,hyperdrive,cron internal
  class db store
```

| Khối          | Công nghệ                         | Trách nhiệm                                                            |
| ------------- | --------------------------------- | ---------------------------------------------------------------------- |
| `apps/web`    | Next.js (App Router), vinext, Workers | Render trang, server action, route; gọi `packages/core` (logic thuần) và `packages/db` (truy vấn) |
| Hyperdrive    | Cloudflare Hyperdrive             | Giữ kết nối tới Postgres, cache truy vấn đọc                           |
| Cron Triggers | Cloudflare                        | Việc định kỳ (dọn dữ liệu, gửi nhắc…); xóa nếu không dùng              |
| PostgreSQL    | Postgres                          | Nguồn dữ liệu duy nhất; schema qua migration Drizzle                   |

`packages/core`, `packages/db`, `packages/theme` là thư viện dùng chung, không phải khối chạy riêng: vẽ ở sơ đồ
component khi cần.

**Nguồn sự thật:** `apps/*/cloudflare.config.ts` (binding), `apps/*/package.json`, `packages/db/src/schema.ts`,
`docs/stack/architecture.md`.
