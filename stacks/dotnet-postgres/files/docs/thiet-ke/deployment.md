# Deployment: {{TEN_DU_AN}}

> Theo khung của stack dotnet-postgres (`docs/stack/trien-khai.md`). Điền domain, máy chủ và nơi sao lưu thật, rồi cập
> nhật tình trạng trong [README](./README.md).

```mermaid
flowchart LR
  dev["Lập trình viên<br/><i>Người</i>"]
  users["Người dùng<br/><i>Trình duyệt, app Windows</i>"]

  subgraph gh["GitHub"]
    repo["Repo + Actions<br/><i>CI: format, build, test, docker build, audit</i>"]
  end

  subgraph vps["Máy chủ Ubuntu"]
    caddy["Caddy :443<br/><i>app.example.com</i>"]
    subgraph compose["Docker Compose"]
      server["server<br/><i>user không phải root, giới hạn 512 MB RAM</i><br/>nghe 127.0.0.1:8080"]
      db[("db<br/><i>PostgreSQL 18, volume db-data</i>")]
    end
    env[".env<br/><i>quyền 600, secret</i>"]
  end

  backup[("Nơi sao lưu<br/><i>ngoài máy chủ</i>")]

  dev -->|"git push, mở PR"| repo
  repo -.->|"git pull trên máy chủ rồi build lại"| server
  users -->|"HTTPS"| caddy -->|"HTTP nội bộ"| server
  server --> db
  env -.->|"env_file"| server
  db -.->|"pg_dump định kỳ"| backup

  classDef person fill:#08427b,stroke:#052e56,color:#fff
  classDef infra fill:#1168bd,stroke:#0b4884,color:#fff
  classDef store fill:#2f7d4a,stroke:#1f5532,color:#fff
  class dev,users person
  class repo,caddy,server,env infra
  class db,backup store
```

| Môi trường | Nơi chạy                                                            | Ghi chú                                                   |
| ---------- | ------------------------------------------------------------------- | --------------------------------------------------------- |
| Máy dev    | `docker compose up -d db` + `dotnet run --project src/Server`       | Chuỗi kết nối dev trong `appsettings.Development.json`    |
| Production | Ubuntu: Caddy + Docker Compose (`server`, `db`)                     | Migration chạy khi khởi động; `pg_dump` ra ngoài máy chủ |

**Nguồn sự thật:** `docker-compose.yml`, `Dockerfile`, `deploy/Caddyfile`, `.env.example`, `docs/stack/trien-khai.md`.
