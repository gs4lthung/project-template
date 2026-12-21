# Deployment: {{PROJECT_NAME}}

> Theo khung của stack dotnet-postgres (`docs/stack/deployment.md`). Điền domain, máy chủ và nơi sao lưu thật, rồi cập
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
      migrate["migrate<br/><i>chạy một lần trước server: migration, tạo login {{SLUG_SNAKE}}_app</i>"]
      server["server<br/><i>user không phải root, giới hạn 512 MB RAM</i><br/>nghe 127.0.0.1:8080"]
      db[("db<br/><i>PostgreSQL 18, volume db-data</i>")]
    end
    env[".env<br/><i>quyền 600, secret</i>"]
  end

  backup[("Nơi sao lưu<br/><i>ngoài máy chủ</i>")]

  dev -->|"git push, mở PR"| repo
  repo -.->|"git pull trên máy chủ rồi deploy/deploy.sh"| server
  users -->|"HTTPS"| caddy -->|"HTTP nội bộ"| server
  migrate -->|"user chủ database (POSTGRES_PASSWORD)"| db
  migrate -.->|"xong thì server mới chạy"| server
  server -->|"login {{SLUG_SNAKE}}_app (APP_DB_PASSWORD)"| db
  env -.->|"POSTGRES_PASSWORD, APP_DB_PASSWORD"| migrate
  env -.->|"env_file, đã xóa POSTGRES_PASSWORD"| server
  db -.->|"pg_dump định kỳ (user chủ)"| backup

  classDef person fill:#08427b,stroke:#052e56,color:#fff
  classDef infra fill:#1168bd,stroke:#0b4884,color:#fff
  classDef store fill:#2f7d4a,stroke:#1f5532,color:#fff
  class dev,users person
  class repo,caddy,migrate,server,env infra
  class db,backup store
```

| Môi trường | Nơi chạy                                                      | Ghi chú                                                                                                                                    |
| ---------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Máy dev    | `docker compose up -d db` + `dotnet run --project src/Server` | Chuỗi kết nối dev trong `appsettings.Development.json`                                                                                     |
| Production | Ubuntu: Caddy + Docker Compose (`migrate`, `server`, `db`)    | Container `migrate` chạy migration bằng user chủ trước server; server dùng login giới hạn `{{SLUG_SNAKE}}_app`; `pg_dump` ra ngoài máy chủ |

**Nguồn sự thật:** `docker-compose.yml`, `Dockerfile`, `deploy/Caddyfile`, `deploy/deploy.sh`, `.env.example`, `docs/stack/deployment.md`.
