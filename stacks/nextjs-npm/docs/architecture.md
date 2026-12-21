# Kiến trúc kỹ thuật (stack nextjs-npm)

> Bổ sung cho `docs/06-coding-standards.md` (kiến trúc chung: Functional Core / Imperative Shell). Tài liệu này ghi phần riêng của stack: một app Next.js đơn lẻ, không database.

## 1. Nguyên tắc

1. **Gọn:** một app, một `package.json`. Chỉ thêm thành phần khi có nhu cầu thật.
2. **Trang công khai render ở server**, prerender được thì prerender, có dữ liệu có cấu trúc.
3. **Nội dung tách khỏi giao diện:** component nhận dữ liệu qua props; nguồn dữ liệu (file `content/` hôm nay, CMS/API ngày mai) đổi được mà không sửa component.
4. **Đọc docs của Next trong `node_modules/next/dist/docs/` trước khi dùng API của Next.** Bản mới có thay đổi phá vỡ.

## 2. Công nghệ

| Lớp          | Công nghệ                                                                      | Ghi chú                              |
| ------------ | ------------------------------------------------------------------------------ | ------------------------------------ |
| Framework    | Next.js (App Router, bản mới)                                                  | Cấu hình ở `next.config.ts`          |
| Ngôn ngữ     | TypeScript (strict)                                                            |                                      |
| Giao diện    | React 19, Tailwind CSS, CSS viết tay trong `styles/`                           | Mobile-first                         |
| Dữ liệu      | File `content/*.ts` có kiểu, hoặc API backend riêng                            | App không nối database               |
| Kiểm đầu vào | Zod (ở server: form, dữ liệu API trả về)                                       | Không đưa zod vào bundle trình duyệt |
| Kiểm thử     | Vitest (logic thuần ở `lib/`), Playwright (e2e trên bản build)                 |                                      |
| Công cụ      | Prettier, ESLint (`strictTypeChecked` + `eslint-config-next`)                  |                                      |
| Quản lý gói  | npm (`package-lock.json` luôn commit, CI dùng `npm ci`)                        |                                      |
| Triển khai   | `next build` + `next start` (Node server), hoặc xuất tĩnh nếu không cần server | Xem mục 6                            |

## 3. Cấu trúc thư mục

```
app/
├─ layout.tsx               # <html lang>, font, metadata gốc (metadataBase), CSS toàn cục
├─ (site)/layout.tsx        # khung chung của trang công khai: header, footer
├─ (site)/page.tsx          # trang chủ
├─ (site)/<muc>/[slug]/     # trang chi tiết, prerender từ danh sách trong lib/
├─ not-found.tsx, sitemap.ts, robots.ts
components/
├─ ui/                      # khối dựng chung, không biết nội dung trang nào
├─ layout/                  # header, footer, khung trang
└─ <khu>/                   # một file một khối của trang (home/, post/…)
content/                    # dữ liệu trang + chữ hiển thị: home.ts, posts/<slug>.ts…
types/                      # kiểu của nội dung
lib/                        # helper: định dạng, route, tra cứu nội dung, site (SITE_URL)
styles/                     # CSS viết tay: tokens.css, base.css, từng khu…
public/                     # ảnh, icon tĩnh
e2e/                        # Playwright
```

- `app/**/page.tsx` chỉ nhận params, lấy dữ liệu (từ `lib/` hoặc API), ghép component. Không chứa logic định dạng hay tra cứu.
- Route group `(site)` gom các trang dùng chung khung. Thư mục route đặt tên tiếng Việt không dấu.
- Component chỉ dùng ở một khu thì để trong khu đó; khu thứ hai cần đến mới chuyển xuống `components/ui/`.

### 3.1 Lõi thuần và vỏ

| Nơi                         | Chứa gì                                                                                          | Không được chứa                                         |
| --------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------- |
| `lib/*.ts` (thuần)          | Định dạng, dựng URL, tra cứu nội dung, dựng JSON-LD, kiểm dữ liệu. Giờ hiện tại nhận làm tham số | DOM, `process.env`, `fetch`, `new Date()` bên trong hàm |
| `lib/site.ts`               | Đọc `NEXT_PUBLIC_SITE_URL` một lần, xuất `SITE_URL` và `absUrl()`                                | Logic khác                                              |
| `lib/<api>.ts` (nếu có API) | Gọi API backend: `fetch` có thời hạn, kiểm kết quả bằng Zod, trả kiểu từ `types/`                | Giao diện                                               |
| `lib/use-*.ts`, helper DOM  | Hook, helper chạm trình duyệt (cuộn, đo kích thước)                                              | Được import từ Server Component                         |

Hàm thuần có test `*.test.ts` cạnh file. Helper chạm env, mạng hay DOM tách file riêng để phần thuần test được không cần giả lập.

### 3.2 Thêm một mục nội dung (ví dụ bài viết)

1. Chép một file mẫu trong `content/posts/`, điền nội dung đúng kiểu ở `types/post.ts`.
2. Thêm vào danh sách trong `lib/posts.ts`. Route chi tiết dùng danh sách này trong `generateStaticParams`, sitemap cũng đọc từ đây.
3. Chạy `npm run check` và mở trang ở dev server.

## 4. Dữ liệu

### 4.1 Từ `content/`

- Mỗi file `content/*.ts` export hằng có kiểu (`satisfies` hoặc chú thích kiểu từ `types/`). Không logic, không import component.
- Văn bản nội dung giàu định dạng: giới hạn cú pháp (ví dụ chỉ `**đậm**` và `[link](/duong-dan)`), parse bằng hàm thuần ở `lib/` có test. Không nhận HTML thô.

### 4.2 Từ API backend

- Gọi ở server (Server Component, route handler, server action). Không gọi API có khóa bí mật từ trình duyệt.
- Mọi `fetch` có thời hạn (`AbortSignal.timeout(...)`) và kiểm kết quả bằng Zod ở biên. Lỗi thì hiện trạng thái lỗi thân thiện, không lộ chi tiết.
- Cache theo cơ chế của bản Next đang dùng (mục 5). Đọc docs cache trong `node_modules/next/dist/docs/` trước khi cấu hình.
- Ghi (form) qua server action hoặc route handler: validate bằng Zod → gọi API backend. Kiểm quyền thuộc về backend, nhưng app vẫn không gửi thứ người dùng không được gửi.

## 5. Render và cache

| Trang                                    | Cách render                                                           |
| ---------------------------------------- | --------------------------------------------------------------------- |
| Trang nội dung tĩnh (chủ, giới thiệu)    | Prerender lúc build                                                   |
| Trang chi tiết từ danh sách trong `lib/` | `generateStaticParams` trả mọi slug, prerender lúc build              |
| Trang đọc API thay đổi thường xuyên      | Cache có thời hạn theo cơ chế của Next, hoặc động khi cần dữ liệu mới |
| Trang đọc cookie, header, `searchParams` | Động; phần đọc dữ liệu request bọc trong `<Suspense>` (mục 5.1)       |

### 5.1 Khi bật `cacheComponents`

- `params`, `searchParams`, `cookies()`, `headers()` là **dữ liệu request**: phần đọc chúng phải nằm trong `<Suspense>` (fallback cùng bố cục), hoặc trong hàm/component có `"use cache"`. Khung trang ngoài Suspense được prerender dùng chung.
- `"use cache"` luôn đi kèm `cacheLife(...)`; cần làm mới theo sự kiện thì `cacheTag(...)` + `revalidateTag(...)`.
- Không gọi `new Date()`, `Math.random()` trong phần prerender; giờ hiện tại đọc trong phần động hoặc sau khi mount.
- Đây là API thay đổi nhanh giữa các bản: tra `node_modules/next/dist/docs/01-app/01-getting-started/08-caching.md` trước khi dùng.

## 6. Cấu hình và triển khai

- `next.config.ts`: ảnh (`images.remotePatterns`, `formats`), header bảo mật (`docs/stack/security.md`), `htmlLimitedBots` (`docs/stack/seo-standards.md`). Đổi file này phải khởi động lại dev server.
- Biến môi trường: `NEXT_PUBLIC_*` là công khai và được **nhúng lúc build** (đổi giá trị phải build lại). Secret chỉ đọc ở server. Danh sách biến ở `.env.example` với giá trị giả.
- `NEXT_PUBLIC_SITE_URL` đặt riêng cho từng môi trường (staging, production), để link chia sẻ và canonical trỏ đúng nơi.

| Môi trường | Cách chạy                                                   |
| ---------- | ----------------------------------------------------------- |
| Local      | `npm run dev`, mở bằng `localhost` (không `127.0.0.1`)      |
| Preview    | Bản build của mỗi PR (nếu nơi deploy hỗ trợ)                |
| Production | `npm run build` → `npm run start` sau proxy, hoặc xuất tĩnh |

- **Các bước CI:** `npm ci` → `npm run check` → `npm run build` → `npm run e2e` (trên bản build).
- Xuất tĩnh (`output: 'export'`) mất server action, route handler động, tối ưu ảnh mặc định và header từ `next.config.ts`; chỉ chọn khi trang hoàn toàn tĩnh, header đặt ở máy chủ tĩnh.

## 7. Rủi ro kỹ thuật

| Rủi ro                                         | Cách xử lý                                                                      |
| ---------------------------------------------- | ------------------------------------------------------------------------------- |
| Bản Next mới đổi API so với kiến thức của AI   | Đọc `node_modules/next/dist/docs/` trước; để ý cảnh báo deprecated khi build    |
| Chuyển từ `content/` sang CMS/API              | Giữ nguyên kiểu ở `types/` và props của component; chỉ thay module trong `lib/` |
| API backend chậm hoặc chết làm trang chết theo | `fetch` có thời hạn, trạng thái lỗi riêng từng khối, cache có thời hạn          |
