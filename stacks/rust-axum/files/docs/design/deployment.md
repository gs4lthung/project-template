# Deployment: {{PROJECT_NAME}}

> Theo khung của stack rust-axum (`docs/stack/deployment.md`). Chọn Docker Compose **hoặc** systemd, xóa cách còn lại,
> điền domain và nơi sao lưu thật, rồi cập nhật tình trạng trong [README](./README.md).

```mermaid
flowchart LR
  dev["Lập trình viên<br/><i>Người</i>"]
  client["Website / ứng dụng gọi API"]

  subgraph gh["GitHub"]
    repo["Repo + Actions<br/><i>CI: fmt, clippy, test, docker build, audit</i>"]
  end

  subgraph vps["VPS Linux"]
    caddy["Caddy :443<br/><i>api.example.com</i>"]
    subgraph run["Docker Compose hoặc systemd"]
      app["{{SLUG}}<br/><i>user không phải root, giới hạn 256 MB RAM</i><br/>nghe 127.0.0.1:8080"]
    end
    data[("data/app.db<br/><i>SQLite, ngoài container</i>")]
    env[".env<br/><i>quyền 600, secret</i>"]
  end

  backup[("Nơi sao lưu<br/><i>ngoài VPS</i>")]

  dev -->|"git push, mở PR"| repo
  repo -.->|"git pull trên VPS rồi build lại"| app
  client -->|"HTTPS"| caddy -->|"HTTP nội bộ"| app
  app --> data
  env -.->|"EnvironmentFile / env_file"| app
  data -.->|"sao lưu định kỳ"| backup

  classDef person fill:#08427b,stroke:#052e56,color:#fff
  classDef infra fill:#1168bd,stroke:#0b4884,color:#fff
  classDef store fill:#2f7d4a,stroke:#1f5532,color:#fff
  class dev,client person
  class repo,caddy,app,env infra
  class data,backup store
```

| Môi trường | Nơi chạy                                    | Ghi chú                                                    |
| ---------- | ------------------------------------------- | ---------------------------------------------------------- |
| Máy dev    | `cargo run` (http://127.0.0.1:8080/health)  | `.env` từ `.env.example`                                   |
| Production | VPS: Caddy + Docker Compose hoặc systemd    | Migration chạy khi khởi động; sao lưu `data/` ra ngoài VPS |

**Nguồn sự thật:** `docker-compose.yml`, `Dockerfile`, `deploy/__SLUG__.service`, `deploy/Caddyfile`,
`docs/stack/deployment.md`.
