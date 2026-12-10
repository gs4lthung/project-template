<!-- DOCS -->

| Kiến trúc app, nội dung, dữ liệu từ API, cache, triển khai | `docs/stack/kien-truc.md` |
| **TypeScript, ESLint, React (bắt buộc)** | `docs/stack/quy-chuan-typescript.md` |
| **Quy chuẩn frontend (bắt buộc khi làm giao diện)** | `docs/stack/quy-chuan-frontend.md` |
| **Quy chuẩn hiệu năng (bắt buộc khi tối ưu hoặc thêm trang/thư viện)** | `docs/stack/quy-chuan-hieu-nang.md` |
| **Quy chuẩn SEO và GEO (bắt buộc khi thêm/sửa trang công khai)** | `docs/stack/quy-chuan-seo.md` |
| Bảo mật khi triển khai: header, CSP, biến `NEXT_PUBLIC_*` | `docs/stack/bao-mat.md` |
| **Lỗi thường gặp của stack (đọc trước khi làm)** | `docs/stack/loi-thuong-gap.md` |
<!-- RULES -->

Stack: một app Next.js (App Router, bản mới), npm, TypeScript strict, Tailwind, Prettier, ESLint (typescript-eslint `strictTypeChecked` + `eslint-config-next`), Vitest cho logic thuần, Playwright e2e trên bản build. Deploy kiểu Next thông thường (Node server hoặc static). Không có database trong app: dữ liệu đến từ `content/` hoặc API backend riêng.

### Đọc docs của Next trước khi viết code Next

Bản Next mới có **thay đổi phá vỡ** (API, quy ước file, cache) so với những gì AI đã học. Trước khi viết hoặc sửa code dùng API của Next (route, metadata, cache, ảnh, font, proxy, server action), đọc hướng dẫn tương ứng trong `node_modules/next/dist/docs/` và để ý thông báo deprecated. Khối `<!-- BEGIN:nextjs-agent-rules -->` do `next dev` tự thêm vào `AGENTS.md`: giữ nguyên và commit cùng thay đổi.

### Lệnh

```bash
npm install             # cài đặt (CI dùng npm ci)
npm run dev             # dev server, mở bằng http://localhost:3000 (không dùng 127.0.0.1)
npm run build           # bản production
npm run start           # chạy bản build
npm run format          # Prettier ghi đè
npm run lint            # ESLint có kiểm tra kiểu
npm run typecheck       # next typegen + tsc --noEmit
npm run test            # Vitest
npm run check           # format:check + lint + typecheck + test. PHẢI xanh trước khi báo "xong"
npm run e2e             # Playwright trên bản build
```

### Cấu trúc

```
app/              Chỉ routing: page.tsx, layout.tsx, metadata, sitemap, robots. Mỏng, ghép component
components/ui/    Tầng 1. Khối dựng chung (Photo, Section, Breadcrumb…), không biết nội dung trang nào
components/<khu>/ Tầng 2. Khối theo khu vực (layout/, home/, post/…), nhận dữ liệu qua props
content/          Dữ liệu trang và MỌI chữ hiển thị (*.ts có kiểu), thay bằng CMS/API thì giữ nguyên props
lib/              Helper. Phần thuần (không DOM, không env, không đọc giờ bên trong) có test *.test.ts
types/            Kiểu của nội dung (dùng chung content/, lib/, components/)
styles/           CSS viết tay (token, phần không tiện viết bằng utility), import theo thứ tự trong globals.css
e2e/              Test Playwright
```

Phân tầng chỉ một chiều: `app → components/<khu> → components/ui`; mọi tầng được import `lib/`, `types/`, `content/`. Tầng dưới không import tầng trên.

### TypeScript

- `strict`, cấm `any` (dùng `unknown` rồi thu hẹp bằng Zod hoặc type guard). Không ép kiểu bằng `as` hay `!` để cho qua lỗi.
- Giá trị cố định dùng union literal hoặc `as const`. Nội dung trong `content/` khai báo kiểu từ `types/`.
- Dữ liệu từ API backend là `unknown` cho tới khi kiểm ở biên (Zod), không tin kiểu trả về.

### Giao diện (chi tiết ở `docs/stack/quy-chuan-frontend.md`)

- Server Component là mặc định. `"use client"` chỉ đặt ở lá, khi cần state, sự kiện hoặc API trình duyệt.
- **Chữ hiển thị nằm trong `content/`**, không viết thẳng trong JSX, `alt`, `aria-label`, `placeholder`. File client chỉ import đúng nhóm chữ mình dùng.
- Ảnh qua `next/image` (có `sizes`, ảnh LCP tải ưu tiên). Host ảnh ngoài khai báo trong `images.remotePatterns`.
- Chuyển động tôn trọng `prefers-reduced-motion`: chỉ `transform` và `opacity`, người chọn giảm chuyển động vẫn đọc được trọn trang. Thư viện chuyển động (nếu có) chạy ở client lá, dọn sạch khi unmount.
- Chỉ dùng token màu của bộ nhận diện, không mã hex hay màu mặc định của Tailwind.
- Giao diện phụ thuộc giờ (đang mở cửa, ngày hôm nay) render sau khi mount, để HTML prerender khớp lần render đầu ở trình duyệt.
- Mọi màn hình có đủ trạng thái: đang tải, trống, lỗi, có dữ liệu.

### SEO (chi tiết ở `docs/stack/quy-chuan-seo.md`)

- Mỗi trang công khai có `title`, `description`, `canonical`, đúng một `h1` qua Metadata API (`generateMetadata`).
- URL tuyệt đối (canonical, Open Graph, JSON-LD, sitemap) dựng từ **một** hằng `SITE_URL` đọc `NEXT_PUBLIC_SITE_URL` (đặt `metadataBase`). Không ghi cứng tên miền rải rác.
- JSON-LD xuất qua một component duy nhất có escape `<`.

### Secret

- Biến `NEXT_PUBLIC_*` được **nhúng vào JS gửi xuống trình duyệt**: là công khai. **Không bao giờ** đặt secret (khóa API, token) ở đó.
- Secret chỉ đọc ở server (`process.env.X` trong Server Component, route handler, server action), lưu ở `.env.local` (local) hoặc biến môi trường của nơi deploy. **Không bao giờ** trong code hay commit; `.env.example` chỉ chứa giá trị giả.
