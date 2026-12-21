---
paths:
  - "apps/*/app/**"
  - "apps/*/components/**"
  - "apps/*/features/**/components/**"
  - "packages/theme/**"
---

# Khi sửa giao diện

Chi tiết: `docs/stack/frontend-standards.md`, `docs/stack/seo-standards.md`, `docs/stack/performance-standards.md`.

- Server Component là mặc định. `"use client"` chỉ đặt ở lá. File `"use client"` chỉ export component.
- Không fetch trong `useEffect`. Đọc ở Server Component, ghi qua server action.
- Bộ lọc, tìm kiếm, phân trang nằm trên URL. Không dùng thư viện state toàn cục.
- Phân tầng: `components/ui` (shadcn) → `components/` → `features/*/components` → `app/**/page.tsx`. Tầng dưới không import tầng trên.
- Component khoảng 200 dòng, khoảng 7 props. Biến thể dùng `cva`, không nhiều props boolean. Ưu tiên composition.
- Form: `useActionState` + server action + Zod, hiện lỗi từng ô, nút có trạng thái đang gửi. Thao tác nguy hiểm có hộp xác nhận.
- Chỉ dùng token màu (`bg-brand`, `text-ink-muted`…). ESLint chặn màu mặc định của Tailwind và mã hex.
- Mọi màn hình có đủ 4 trạng thái: đang tải, trống, lỗi, có dữ liệu.
- Chữ hiển thị nằm trong `apps/<app>/content/vi.ts` (`TEXT`). File client chỉ import nhóm chữ mình dùng, không import cả `TEXT`.
- Không `dangerouslySetInnerHTML` (trừ component JSON-LD đã escape).
