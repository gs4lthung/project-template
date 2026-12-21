# Kiến trúc kỹ thuật (stack nextjs-cloudflare)

> Bổ sung cho `docs/06-coding-standards.md` (kiến trúc chung: Functional Core / Imperative Shell, chia theo tính năng). Tài liệu này ghi phần riêng của stack.

## 1. Nguyên tắc

1. **Gọn:** chỉ thêm thành phần khi có nhu cầu thật.
2. **Trang công khai render ở server**, có dữ liệu có cấu trúc và được cache.
3. **Làm đúng phần nền móng:** schema, migration, kiểu dữ liệu, kiểm tra đầu vào, CI.
4. **Dữ liệu nằm trong PostgreSQL chuẩn**, không phụ thuộc một nhà cung cấp.

## 2. Công nghệ

| Lớp              | Công nghệ                                                 | Ghi chú                                    |
| ---------------- | --------------------------------------------------------- | ------------------------------------------ |
| Framework        | **Next.js (App Router) chạy qua vinext**                  | vinext chạy Next.js trên Vite và Workers   |
| Ngôn ngữ         | TypeScript (strict)                                       |                                            |
| Giao diện        | React 19, Tailwind CSS v4, shadcn/ui                      | Mobile-first                               |
| Runtime          | Cloudflare Workers                                        |                                            |
| Database         | PostgreSQL (ví dụ Neon)                                   |                                            |
| Kết nối DB       | **Cloudflare Hyperdrive**                                 | 2 binding: có cache và không cache (mục 5) |
| ORM và migration | Drizzle ORM, drizzle-kit, driver `postgres` (postgres.js) |                                            |
| Kiểm tra đầu vào | Zod                                                       |                                            |
| Chống bot        | Workers Rate Limiting, dịch vụ chống bot khi cần          | Xem `docs/stack/security.md`               |
| Định kỳ          | Cron Triggers                                             |                                            |
| Kiểm thử         | Vitest (unit, tích hợp), Playwright (e2e)                 |                                            |
| Quản lý gói      | pnpm workspace                                            |                                            |

## 3. Cấu trúc monorepo

```
apps/<app>/             Mỗi app là một Worker riêng (ví dụ apps/web, apps/admin)
packages/core/          Logic nghiệp vụ THUẦN
packages/db/            Schema Drizzle, migration, seed, createDb, truy vấn dùng chung
packages/theme/         Token CSS của bộ nhận diện, dùng chung
e2e/                    Test Playwright
```

```
apps/* ──┬──► packages/db ──► packages/core
         └──────────────────► packages/core
```

| Package         | Chứa gì                                                                                              | Không được chứa                                                                 |
| --------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `packages/core` | Hàm thuần chia theo tính năng: nhận dữ liệu, trả quyết định. Giờ hiện tại truyền vào làm tham số     | DB, mạng, env, `new Date()` bên trong hàm, React, `cloudflare:*`, `drizzle-orm` |
| `packages/db`   | Schema, migration, seed, `createDb`, hàm truy vấn dùng chung (`queries/`), nhận `db` làm tham số đầu | Quy tắc nghiệp vụ, React, `cloudflare:*`                                        |
| `apps/*`        | Trang, server action, route, giao diện, kết nối DB, đăng nhập. Chia theo `features/`                 | Quy tắc nghiệp vụ dùng chung được (chuyển xuống `core`)                         |

- `core` không import gì của dự án. `db` chỉ import `core`. App import `db` và `core`. Các app không import lẫn nhau.
- Chỉ import phần được export (`@app/core`, `@app/db`; tên scope tùy dự án), không import `@app/db/src/...`.
- ESLint (`no-restricted-imports`) chặn mọi import sai ranh giới, kể cả `cloudflare:*`, `react`, `drizzle-orm` trong `core`.

### 3.1 Bên trong một app

```
apps/<app>/
├─ app/                      # chỉ routing: page.tsx, layout.tsx mỏng, gọi vào features/
├─ features/
│  └─ orders/
│     ├─ queries.ts          # đọc DB cho tính năng này (nhận db)
│     ├─ actions.ts          # server action: quyền → Zod → core → ghi → audit → revalidate
│     ├─ schemas.ts          # Zod cho form
│     └─ components/         # giao diện riêng của tính năng
├─ components/ui/            # shadcn/ui, không biết nghiệp vụ
├─ components/               # component dùng chung có hiểu nghiệp vụ
├─ content/vi.ts             # mọi chữ hiển thị (TEXT)
├─ lib/                      # hạ tầng: db, auth, session, audit
├─ cloudflare.config.ts      # binding, secret, cron
└─ vite.config.ts
```

- Một feature không import thẳng `actions` hay `queries` của feature khác. Cần dùng chung thì chuyển xuống `core` hoặc `packages/db/queries`.
- Truy vấn dùng chung giữa các app thì đặt ở `packages/db/src/queries`.

### 3.2 Ví dụ luồng server action

```ts
// packages/core/src/orders/transitions.ts  — LÕI: thuần, test được
export function approve(order: OrderState, now: Date): OrderChange {
  /* kiểm tra trạng thái, tính thời hạn */
}

// apps/admin/features/orders/actions.ts  — VỎ: I/O
export async function approveOrderAction(orderId: string) {
  const admin = await requireAdmin(); // quyền
  const db = getDb();
  const order = await findOrderForReview(db, orderId); // đọc
  const change = approve(order, new Date()); // quyết định (thuần)
  await db.transaction(async (tx) => {
    await updateOrder(tx, orderId, change); // ghi
    await audit(tx, { actorId: admin.id, entityType: "order", entityId: orderId, action: "approve" });
  });
  revalidatePath("/don-hang");
}
```

## 4. Workers

- Mỗi app là một Worker. Binding (Hyperdrive, rate limit, R2, cron…) khai báo trong `apps/<app>/cloudflare.config.ts`. Kiểu của `env` sinh tự động (`cf workers types`, chạy qua `pnpm typegen`), không ép kiểu `env as ...`.
- `cloudflare.config.ts` chỉ chứa hằng số và cấu hình. Không import code của app vào đây (`docs/stack/known-issues.md` W11).
- **Nhiều Worker thì cache tách nhau:** app A gọi `revalidatePath` chỉ làm mới cache của chính nó. App công khai vì vậy dựa vào cache ngắn; cần cập nhật tức thì thì thêm route nội bộ có khóa bí mật để app kia gọi sang.
- Mỗi request có thể chạy ở isolate khác: bộ đếm, giới hạn, session **không** lưu trong bộ nhớ.
- Việc phụ (thông báo, email, webhook) chạy sau phản hồi qua `ctx.waitUntil()` / `after()`, không `await` trước khi trả phản hồi.
- Việc định kỳ dùng Cron Trigger với handler `scheduled` ở entry riêng (`worker/index.ts`). Dev server của vinext không đi qua entry này: thử cron trên bản build.

## 5. Truy cập dữ liệu và cache

| Binding             | Cache                | Dùng cho                                                      |
| ------------------- | -------------------- | ------------------------------------------------------------- |
| `HYPERDRIVE_CACHED` | Bật (khoảng 60 giây) | Đọc dữ liệu công khai: danh sách, danh mục, trang SEO         |
| `HYPERDRIVE`        | Tắt                  | Mọi thao tác ghi, admin, xác thực, đọc ngay trước/sau khi ghi |

- Mỗi request tạo client mới từ `env.HYPERDRIVE.connectionString`. **Không** dùng pool toàn cục.
- Tham số truy vấn qua binding có cache phải ổn định (ví dụ làm tròn thời điểm theo phút), nếu không cache không bao giờ trúng (`docs/stack/performance-standards.md` mục 4.5).

| Trang                                                 | Cách render                                         | Làm mới khi                                                            |
| ----------------------------------------------------- | --------------------------------------------------- | ---------------------------------------------------------------------- |
| Trang công khai (chủ, danh sách, chi tiết, trang SEO) | ISR khoảng 60 giây (`export const revalidate = 60`) | Hết hạn cache, hoặc `revalidateTag`/`revalidatePath` trong cùng Worker |
| Trang có bộ lọc hoặc từ khóa                          | Dynamic, đọc qua binding có cache                   |                                                                        |
| Khu vực đăng nhập, admin, API                         | Dynamic, không cache                                |                                                                        |

- vinext chỉ cache route động (`[slug]`) khi có `generateStaticParams` (trả `[]` là đủ); đọc `searchParams` làm trang thành động (`docs/stack/known-issues.md` R7).
- **Không** bật `cacheComponents` hay PPR khi vinext chưa hỗ trợ đầy đủ.
- Mặc định vinext lưu cache ISR trong bộ nhớ isolate; muốn dùng chung giữa isolate thì cấu hình adapter KV/CDN, chỉ khi có số đo TTFB thật.

## 6. Secret và cấu hình

- Secret **chỉ** ở `.dev.vars` (local) hoặc `wrangler secret put <TÊN>` (production). Khai báo trong `cloudflare.config.ts` bằng `bindings.secret()`, đọc qua `env` của `cloudflare:workers`. Giá trị không bí mật dùng `bindings.text(...)`.
- `.gitignore` chặn `.env*` và `.dev.vars*` (trừ `.env.example`, `.dev.vars.example` chỉ chứa giá trị giả).
- CI tạo secret dùng một lần cho mỗi job (`openssl rand -base64 32`), không lưu ở đâu.
- Chi tiết: `docs/stack/security.md` mục 5.

## 7. Môi trường và triển khai

| Môi trường       | Worker                                     | Database                                                      |
| ---------------- | ------------------------------------------ | ------------------------------------------------------------- |
| Local            | Dev server của vinext (chạy trong workerd) | Postgres bằng Docker. Hyperdrive dùng `localConnectionString` |
| Preview (mỗi PR) | Bản preview của Worker                     | Branch DB riêng (nếu nhà cung cấp hỗ trợ)                     |
| Production       | Worker theo tên miền                       | DB chính                                                      |

- **Các bước CI:** cài (`--frozen-lockfile`) → `pnpm check` → build → migrate → deploy. Migration chạy **trước** khi deploy code mới.
- Docker Postgres local dùng cổng khác 5432 (tránh trùng Postgres cài sẵn) và chỉ nghe `127.0.0.1`.
- Mỗi app một cổng dev và một `inspectorPort` riêng trong `vite.config.ts`.

## 8. Rủi ro kỹ thuật

| Rủi ro                                   | Cách xử lý                                                                                                                |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| vinext chưa tương thích 100%             | Kiểm tra sớm ISR, server action, route handler, thư viện auth. Vướng thì chuyển sang OpenNext (code vẫn là Next.js chuẩn) |
| Cache Hyperdrive trả dữ liệu cũ          | Tách 2 binding. Mọi lần đọc sau khi ghi dùng binding không cache                                                          |
| Thư viện auth chạy không ổn trên Workers | Kiểm tra sớm, có phương án dự phòng                                                                                       |
