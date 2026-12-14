<!-- DOCS -->

| Kiến trúc app, nội dung, dữ liệu từ API, cache, triển khai | `docs/stack/kien-truc.md` |
| TypeScript, ESLint, React | `docs/stack/quy-chuan-typescript.md` |
| Làm giao diện | `docs/stack/quy-chuan-frontend.md` |
| Tối ưu, thêm trang hay thư viện | `docs/stack/quy-chuan-hieu-nang.md` |
| Thêm hay sửa trang công khai (SEO, GEO) | `docs/stack/quy-chuan-seo.md` |
| Header, CSP, biến `NEXT_PUBLIC_*` | `docs/stack/bao-mat.md` |
<!-- RULES -->

Next.js (App Router, bản mới), npm, TypeScript strict, Tailwind, ESLint `strictTypeChecked`, Vitest cho logic thuần, Playwright e2e trên bản build. Không có database: dữ liệu từ `content/` hoặc API backend riêng.

- **Đọc docs của Next trước khi viết code Next.** Bản mới có thay đổi phá vỡ so với những gì AI đã học. Trước khi dùng API của Next (route, metadata, cache, ảnh, font, proxy, server action), đọc hướng dẫn trong `node_modules/next/dist/docs/`. Khối `<!-- BEGIN:nextjs-agent-rules -->` do `next dev` thêm vào file này: giữ nguyên và commit.
- Dev server mở bằng `http://localhost:3000`, không dùng `127.0.0.1`.
- Phân tầng một chiều: `app/` (chỉ routing, mỏng) → `components/<khu>/` → `components/ui/`; mọi tầng được import `lib/`, `types/`, `content/`. Logic thuần ở `lib/`, có `*.test.ts` cạnh file.
- **Mọi chữ hiển thị nằm trong `content/`**, kể cả `alt`, `aria-label`, `placeholder`.
- Biến `NEXT_PUBLIC_*` được nhúng vào JS gửi xuống trình duyệt: không bao giờ đặt secret ở đó. Secret chỉ đọc ở server.
- Quy tắc chi tiết khi sửa giao diện, TypeScript, test nằm ở `.claude/rules/` (Claude tự nạp khi đụng file khớp) và `docs/stack/`.
