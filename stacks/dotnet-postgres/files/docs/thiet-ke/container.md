# C4 Container: {{TEN_DU_AN}}

> Theo khung của stack dotnet-postgres. Thêm worker, hàng đợi hay dịch vụ ngoài thì thêm khối và cập nhật tình trạng
> trong [README](./README.md). Không có app Windows thì xóa khối `desktop`.

```mermaid
flowchart LR
  browser["Trình duyệt<br/><i>Người dùng web</i>"]
  desktop["App Windows<br/><i>C#, WPF</i><br/>dùng chung logic Core"]

  subgraph vps["Máy chủ Ubuntu"]
    caddy["Caddy<br/><i>Reverse proxy, HTTPS, HSTS</i>"]
    server["Server {{SLUG}}<br/><i>C#, ASP.NET Core</i><br/>Endpoint, ProblemDetails, health check"]
    db[("PostgreSQL<br/><i>Docker volume</i>")]
  end

  browser -->|"HTTPS"| caddy
  desktop -->|"HTTPS JSON"| caddy
  caddy -->|"HTTP 127.0.0.1:8080"| server
  server -->|"EF Core, Npgsql, truy vấn có tham số"| db

  classDef external fill:#8a8a8a,stroke:#5c5c5c,color:#fff
  classDef internal fill:#1168bd,stroke:#0b4884,color:#fff
  classDef store fill:#2f7d4a,stroke:#1f5532,color:#fff
  class browser external
  class caddy,server,desktop internal
  class db store
```

| Khối        | Công nghệ                         | Trách nhiệm                                                                       |
| ----------- | --------------------------------- | --------------------------------------------------------------------------------- |
| Caddy       | Caddy                             | Mở 80/443, cấp chứng chỉ, HSTS, chuyển tiếp vào server                            |
| Server      | ASP.NET Core, EF Core             | Validate, kiểm quyền, gọi logic thuần ở `src/Core/`, lỗi `ProblemDetails`         |
| PostgreSQL  | PostgreSQL 18                     | Dữ liệu chính; migration EF Core chạy khi server khởi động                        |
| App Windows | WPF                               | Giao diện trên máy Windows, gọi API của server; quy tắc dùng chung nằm ở `Core`   |

**Nguồn sự thật:** `src/Server/Program.cs`, `src/Server/Data/`, `docker-compose.yml`, `deploy/Caddyfile`,
`docs/stack/kien-truc.md`.
