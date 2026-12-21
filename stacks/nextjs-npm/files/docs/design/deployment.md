# Deployment: {{PROJECT_NAME}}

> Theo khung của stack nextjs-npm. Chọn **một** cách chạy (Node server hoặc xuất tĩnh), xóa nhánh còn lại, điền domain
> và nơi chạy thật, rồi cập nhật tình trạng trong [README](./README.md).

```mermaid
flowchart LR
  dev["Lập trình viên<br/><i>Người</i>"]
  user["Người dùng<br/><i>Trình duyệt</i>"]

  subgraph gh["GitHub"]
    repo["Repo + Actions<br/><i>CI: check, build, e2e, quét secret</i>"]
  end

  subgraph nodehost["Cách 1: Node server (VPS hoặc nền tảng chạy Node)"]
    proxy["Reverse proxy + TLS<br/><i>Caddy hoặc của nền tảng</i>"]
    server["next start<br/><i>chỉ nghe nội bộ</i>"]
  end

  subgraph statichost["Cách 2: Xuất tĩnh"]
    cdn["CDN / hosting tĩnh<br/><i>thư mục out/</i>"]
  end

  dev -->|"git push, mở PR"| repo
  repo -->|"Deploy khi gộp vào main"| server
  repo -.->|"hoặc"| cdn
  user -->|"HTTPS"| proxy --> server
  user -.->|"HTTPS"| cdn

  classDef person fill:#08427b,stroke:#052e56,color:#fff
  classDef infra fill:#1168bd,stroke:#0b4884,color:#fff
  class dev,user person
  class repo,proxy,server,cdn infra
```

| Môi trường | Nơi chạy                                   | Ghi chú                                                    |
| ---------- | ------------------------------------------ | ---------------------------------------------------------- |
| Máy dev    | `npm run dev` (http://localhost:3000)      | Secret ở `.env.local`                                      |
| Production | Node server sau reverse proxy, hoặc CDN tĩnh | `NEXT_PUBLIC_SITE_URL` là domain thật; secret chỉ ở server |

**Nguồn sự thật:** `next.config.ts` (`output`), `.github/workflows/`, `docs/stack/architecture.md` mục 6.
