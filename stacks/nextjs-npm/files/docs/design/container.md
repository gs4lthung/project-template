# C4 Container: {{PROJECT_NAME}}

> Theo khung của stack nextjs-npm. Có API backend thật, CMS hay dịch vụ ngoài (form, analytics) thì thêm khối và cập
> nhật tình trạng trong [README](./README.md).

```mermaid
flowchart LR
  user["Người dùng<br/><i>Trình duyệt</i>"]

  subgraph app["Ứng dụng Next.js"]
    next["Next.js app<br/><i>App Router, Node server hoặc xuất tĩnh</i><br/>Trang, metadata, route handler"]
    content["content/<br/><i>Dữ liệu trang + chữ hiển thị (TypeScript)</i>"]
  end

  api["API backend<br/><i>Hệ thống riêng, nếu có</i>"]

  user -->|"HTTPS"| next
  next -->|"import lúc build/render"| content
  next -.->|"fetch ở server (Zod kiểm dữ liệu trả về)"| api

  classDef person fill:#08427b,stroke:#052e56,color:#fff
  classDef internal fill:#1168bd,stroke:#0b4884,color:#fff
  classDef external fill:#8a8a8a,stroke:#5c5c5c,color:#fff
  class user person
  class next,content internal
  class api external
```

| Khối        | Công nghệ                 | Trách nhiệm                                                               |
| ----------- | ------------------------- | ------------------------------------------------------------------------- |
| Next.js app | Next.js, React, Tailwind  | Render trang ở server (prerender khi được), SEO, header bảo mật           |
| `content/`  | File TypeScript có kiểu   | Nguồn nội dung hôm nay; đổi sang CMS/API mà không sửa component           |
| API backend | Tùy dự án                 | Đường nét đứt: chưa có trong khung. Xóa nếu không dùng                     |

**Nguồn sự thật:** `next.config.ts`, `content/`, `lib/` (hàm gọi API), `.env.example`, `docs/stack/architecture.md`.
