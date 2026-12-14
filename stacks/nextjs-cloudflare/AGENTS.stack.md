<!-- DOCS -->

| Kiến trúc monorepo, Workers, Hyperdrive, cache, secret | `docs/stack/kien-truc.md` |
| **TypeScript, ESLint, React (bắt buộc)** | `docs/stack/quy-chuan-typescript.md` |
| **Quy chuẩn frontend (bắt buộc khi làm giao diện)** | `docs/stack/quy-chuan-frontend.md` |
| **Quy chuẩn database (bắt buộc khi đụng tới DB)** | `docs/stack/quy-chuan-database.md` |
| **Quy chuẩn hiệu năng (bắt buộc khi tối ưu hoặc thêm truy vấn/thư viện)** | `docs/stack/quy-chuan-hieu-nang.md` |
| **Quy chuẩn SEO và GEO (bắt buộc khi thêm/sửa trang công khai)** | `docs/stack/quy-chuan-seo.md` |
| Bảo mật khi triển khai: CSP, header, rate limit, secret Workers | `docs/stack/bao-mat.md` |
| **Lỗi thường gặp của stack (đọc trước khi làm)** | `docs/stack/loi-thuong-gap.md` |
<!-- RULES -->

Stack: Next.js (App Router) chạy qua **vinext** trên **Cloudflare Workers**, pnpm monorepo, TypeScript strict, Tailwind v4 + shadcn/ui, Drizzle + Postgres (qua Hyperdrive), Vitest, Playwright.

### Lệnh

```bash
pnpm install            # cài đặt
pnpm db:up              # bật Postgres local (Docker)
pnpm db:generate        # tạo migration từ schema (phải review file SQL)
pnpm db:migrate         # chạy migration
pnpm dev                # chạy app (thêm app thì thêm lệnh <app>:dev, mỗi app một cổng riêng)
pnpm check              # format + typegen + lint + typecheck + test. PHẢI xanh trước khi báo "xong"
pnpm e2e                # Playwright (cần DB đã migrate)
```

Khi có test chỉ đúng trên bản build (ngân sách JS, cache ISR), tách thành `e2e:build` (bản build) và `e2e:dev-server` (test gắn thẻ `@dev-server`), CI chạy cả hai (`docs/stack/loi-thuong-gap.md` R18).

### Cấu trúc

```
apps/<app>      Mỗi app là một Worker (Next.js qua vinext). Chia theo features/
packages/core   Logic nghiệp vụ THUẦN: không DB, không mạng, không env, không new Date() bên trong
packages/db     Schema Drizzle, migration, seed, createDb, truy vấn dùng chung (nhận db làm tham số)
packages/theme  Token CSS của bộ nhận diện, dùng chung cho các app
```

Phụ thuộc chỉ một chiều: `apps → db → core`, `apps → core`. Các app không import lẫn nhau. Chỉ import phần được export của package, không import đường dẫn sâu (`@app/db/src/...`). ESLint chặn import sai ranh giới.

### Kiến trúc trong app

- Code của một tính năng nằm trong `apps/<app>/features/<tên>/` (`queries.ts`, `actions.ts`, `schemas.ts`, `components/`). `app/**/page.tsx` chỉ nhận params, gọi queries, ghép component.
- Server action theo đúng thứ tự: kiểm quyền (`requireAdmin()` hoặc tương đương) → Zod → đọc DB → hàm thuần ở core → ghi trong transaction → `audit()` → `revalidatePath`.
- File `"use server"` chỉ export `async function` khai báo trực tiếp. File `"use client"` chỉ export component.

### TypeScript

- `strict`, cấm `any` (dùng `unknown` rồi thu hẹp bằng Zod hoặc type guard).
- Không ép kiểu bằng `as` hay `!` để cho qua lỗi. `as` chỉ ở biên, kèm lý do.
- Giá trị cố định dùng union literal hoặc `as const`, không chuỗi rời rạc.
- Kiểu từ DB lấy bằng `typeof table.$inferSelect`, không định nghĩa lại bằng tay.

### Dữ liệu (chi tiết ở `docs/stack/quy-chuan-database.md`)

- Mọi thay đổi schema qua migration (`pnpm db:generate`), đọc kỹ SQL sinh ra. Migration an toàn theo kiểu expand → contract.
- Khóa ngoại phải có index và `ON DELETE` rõ ràng.
- Chuyển trạng thái bằng `UPDATE ... WHERE status = <trạng thái mong đợi>` rồi kiểm tra số dòng (không đọc rồi mới ghi). Bộ đếm tăng bằng SQL.
- Transaction ngắn, bên trong chỉ dùng `tx`, không gọi mạng.
- Tránh N+1: dùng `JOIN` hoặc `inArray`.
- Tiền lưu `integer`. Thời gian lưu `timestamptz`.
- Không SQL nối chuỗi, không `sql.raw()` với dữ liệu ngoài.
- Mỗi request tạo một client DB mới (qua Hyperdrive), không pool toàn cục.

### Giao diện (chi tiết ở `docs/stack/quy-chuan-frontend.md`)

- Server Component là mặc định. `"use client"` chỉ đặt ở lá.
- Không fetch trong `useEffect`. Đọc ở Server Component, ghi qua server action.
- Bộ lọc, tìm kiếm, phân trang nằm trên URL. Không dùng thư viện state toàn cục.
- Phân tầng: `components/ui` (shadcn) → `components/` → `features/*/components` → `app/**/page.tsx`. Tầng dưới không import tầng trên.
- Component khoảng 200 dòng, khoảng 7 props. Biến thể dùng `cva`, không dùng nhiều props boolean. Ưu tiên composition.
- Form: `useActionState` + server action + Zod, hiện lỗi từng ô, nút có trạng thái đang gửi. Thao tác nguy hiểm có hộp xác nhận.
- Chỉ dùng token màu (`bg-brand`, `text-ink-muted`…). ESLint chặn màu mặc định của Tailwind và mã hex.
- Mọi màn hình có đủ 4 trạng thái: đang tải, trống, lỗi, có dữ liệu.
- **Không hardcode chữ hiển thị**: mọi chữ nằm trong `apps/<app>/content/vi.ts` (`TEXT`). File client chỉ import **nhóm chữ** mình dùng, không import cả `TEXT` (kéo cả file chữ vào JS mọi trang).
- Không `dangerouslySetInnerHTML` (trừ component JSON-LD đã escape).

### Kiểm thử (quy chuẩn chung ở `docs/12`)

| Loại                                 | Đặt ở                                                            | Công cụ, lệnh                                                                                                                                                                              |
| ------------------------------------ | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Unit (lõi thuần)                     | `packages/core/src/<tên>.test.ts`, cạnh file nguồn               | Vitest; `pnpm test` (nằm trong `pnpm check`)                                                                                                                                               |
| Integration (action/query + DB thật) | `*.test.ts` cạnh `features/<tên>/` hoặc trong `packages/db`      | Vitest + Postgres local (`pnpm db:up`, đã migrate); mỗi test chạy trong transaction rồi rollback, hoặc dữ liệu riêng không đụng nhau. Khung chưa có sẵn: thêm khi có action/query đầu tiên |
| E2E                                  | `e2e/*.spec.ts`                                                  | Playwright trên bản build; `pnpm e2e` (cần DB đã migrate)                                                                                                                                  |
| Smoke                                | `e2e/*.spec.ts`, tên test có `@smoke` (ví dụ `e2e/home.spec.ts`) | `pnpm e2e --grep @smoke`                                                                                                                                                                   |
| Sanity (lọc nhanh)                   |                                                                  | `pnpm --filter <gói> exec vitest run <tên file>`; `pnpm e2e -g "<tên test>"`                                                                                                               |
| Thuộc tính (property)                | Trong file unit test (ví dụ `packages/core/src/money.test.ts`)   | fast-check (`fc.assert(fc.property(...))`), chạy cùng Vitest                                                                                                                               |
| Khả năng tiếp cận                    | `e2e/a11y.spec.ts` (thêm trang chính vào `PAGES`)                | `@axe-core/playwright`, chạy trong `pnpm e2e`                                                                                                                                              |
| Mutation                             | `packages/core/stryker.config.json`                              | Stryker; `pnpm test:mutation`. CI chạy hằng tuần (`.github/workflows/mutation.yml`), báo cáo HTML ở artifact                                                                               |
| Tải                                  | Ngoài repo test, ghi kết quả vào PR hoặc `docs/`                 | k6 hoặc `oha` vào bản build (`pnpm build` rồi `pnpm --filter web start`), không vào production                                                                                             |

- Ca bảo mật của server action là integration test: gọi action với từng vai trò (khách, người dùng, chủ sở hữu, admin), kiểm cả dữ liệu trong DB không đổi khi bị chặn.
- Hiệu năng trong `pnpm check`: đếm truy vấn của một thao tác qua logger của Drizzle (chống N+1); ngân sách JS kiểm trên bản build (`docs/stack/quy-chuan-hieu-nang.md`).
- Hàm thuần nhận giờ hiện tại làm tham số nên không cần `vi.useFakeTimers()`; dùng fake timer là dấu hiệu logic đang đọc giờ bên trong.
- **Lặp nhanh khi đang sửa** (chỉ chạy `pnpm check` một lần ở cuối): `pnpm --filter <gói> exec vitest` (chế độ theo dõi, chạy lại đúng test bị ảnh hưởng khi lưu file); `pnpm e2e --last-failed` (chỉ chạy lại test vừa hỏng) hoặc `pnpm e2e --ui`; e2e không build lại: bật sẵn bản build ở một terminal (lệnh `webServer` trong `e2e/playwright.config.ts`) rồi `E2E_REUSE_SERVER=1 pnpm e2e`.

### Secret

Secret chỉ ở `.dev.vars` (local) hoặc `wrangler secret` (production), khai báo bằng `bindings.secret()`. **Không bao giờ** trong code hay commit.
