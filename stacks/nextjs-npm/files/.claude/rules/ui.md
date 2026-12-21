---
paths:
  - "app/**"
  - "components/**"
  - "styles/**"
---

# Khi sửa giao diện

Chi tiết: `docs/stack/frontend-standards.md`, `docs/stack/seo-standards.md`, `docs/stack/performance-standards.md`.

- Server Component là mặc định. `"use client"` chỉ đặt ở lá, khi cần state, sự kiện hoặc API trình duyệt.
- Chữ hiển thị nằm trong `content/`, không viết thẳng trong JSX, `alt`, `aria-label`, `placeholder`. File client chỉ import đúng nhóm chữ mình dùng.
- Ảnh qua `next/image` (có `sizes`, ảnh LCP tải ưu tiên). Host ảnh ngoài khai báo trong `images.remotePatterns`.
- Chuyển động tôn trọng `prefers-reduced-motion`: chỉ `transform` và `opacity`. Thư viện chuyển động chạy ở client lá, dọn sạch khi unmount.
- Chỉ dùng token màu của bộ nhận diện, không mã hex hay màu mặc định của Tailwind.
- Giao diện phụ thuộc giờ (đang mở cửa, ngày hôm nay) render sau khi mount, để HTML prerender khớp lần render đầu.
- Mọi màn hình có đủ trạng thái: đang tải, trống, lỗi, có dữ liệu.
- Trang công khai có `title`, `description`, `canonical`, đúng một `h1` qua `generateMetadata`. URL tuyệt đối dựng từ một hằng `SITE_URL` (đọc `NEXT_PUBLIC_SITE_URL`). JSON-LD qua một component duy nhất có escape `<`.
- Component không unit test với DOM giả: giao diện và các trạng thái kiểm bằng Playwright; logic tách ra `lib/` rồi unit test.
