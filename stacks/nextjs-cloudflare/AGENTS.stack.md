<!-- DOCS -->

| Kiến trúc monorepo, Workers, Hyperdrive, cache, secret | `docs/stack/kien-truc.md` |
| TypeScript, ESLint, React | `docs/stack/quy-chuan-typescript.md` |
| Làm giao diện | `docs/stack/quy-chuan-frontend.md` |
| Đụng tới database | `docs/stack/quy-chuan-database.md` |
| Tối ưu, thêm truy vấn hay thư viện | `docs/stack/quy-chuan-hieu-nang.md` |
| Thêm hay sửa trang công khai (SEO, GEO) | `docs/stack/quy-chuan-seo.md` |
| CSP, header, rate limit, secret Workers | `docs/stack/bao-mat.md` |
<!-- RULES -->

Next.js (App Router) chạy qua **vinext** trên **Cloudflare Workers**, pnpm monorepo, TypeScript strict, Tailwind v4 + shadcn/ui, Drizzle + Postgres (qua Hyperdrive), Vitest, Playwright.

- Phụ thuộc một chiều: `apps/<app>` → `packages/db` → `packages/core`. `packages/core` là logic nghiệp vụ thuần (không DB, mạng, env, `new Date()` bên trong). Các app không import lẫn nhau; chỉ import phần được export của package.
- Code của một tính năng ở `apps/<app>/features/<tên>/` (`queries.ts`, `actions.ts`, `schemas.ts`, `components/`). `app/**/page.tsx` chỉ nhận params, gọi queries, ghép component.
- Server action theo thứ tự: kiểm quyền → Zod → đọc DB → hàm thuần ở core → ghi trong transaction → `audit()` → `revalidatePath`.
- Schema đổi qua `pnpm db:generate`, đọc kỹ SQL sinh ra. Mỗi request tạo một client DB mới (Hyperdrive), không pool toàn cục.
- **Mọi chữ hiển thị nằm trong `apps/<app>/content/vi.ts`**. File client chỉ import nhóm chữ mình dùng.
- Secret chỉ ở `.dev.vars` (local) hoặc `wrangler secret`, khai báo bằng `bindings.secret()`.
- Quy tắc chi tiết khi sửa giao diện, database, TypeScript, test nằm ở `.claude/rules/` (Claude tự nạp khi đụng file khớp) và `docs/stack/`.
