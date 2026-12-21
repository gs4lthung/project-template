# C4 Container: {{PROJECT_NAME}}

> Theo khung của stack rust-axum. Thêm worker, hàng đợi hay dịch vụ ngoài thì thêm khối và cập nhật tình trạng trong
> [README](./README.md).

```mermaid
flowchart LR
  client["Website / ứng dụng gọi API<br/><i>Domain trong CORS_ORIGINS</i>"]

  subgraph vps["Máy chủ"]
    caddy["Caddy<br/><i>Reverse proxy, HTTPS, HSTS</i>"]
    api["API {{SLUG}}<br/><i>Rust, Axum, Tokio</i><br/>Route, middleware, AppError"]
    db[("SQLite<br/><i>WAL, file trong data/</i>")]
  end

  client -->|"HTTPS JSON"| caddy
  caddy -->|"HTTP 127.0.0.1:8080"| api
  api -->|"SQLx, truy vấn có tham số"| db

  classDef external fill:#8a8a8a,stroke:#5c5c5c,color:#fff
  classDef internal fill:#1168bd,stroke:#0b4884,color:#fff
  classDef store fill:#2f7d4a,stroke:#1f5532,color:#fff
  class client external
  class caddy,api internal
  class db store
```

| Khối   | Công nghệ                     | Trách nhiệm                                                                     |
| ------ | ----------------------------- | ------------------------------------------------------------------------------- |
| Caddy  | Caddy                         | Mở 80/443, cấp chứng chỉ, HSTS, chuyển tiếp vào API                             |
| API    | Axum, tower-http, SQLx        | Validate, kiểm quyền, gọi logic thuần `src/<tính năng>/`, lỗi JSON thống nhất  |
| SQLite | SQLite (WAL)                  | Dữ liệu chính; migration trong `migrations/` chạy khi khởi động                 |

**Nguồn sự thật:** `src/lib.rs` (router, middleware), `src/config.rs`, `migrations/`, `deploy/Caddyfile`,
`docs/stack/architecture.md`.
