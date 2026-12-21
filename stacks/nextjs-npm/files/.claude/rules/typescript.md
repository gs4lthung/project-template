---
paths:
  - "**/*.ts"
  - "**/*.tsx"
---

# Khi viết TypeScript

Chi tiết: `docs/stack/typescript-standards.md`.

- Cấm `any`: dùng `unknown` rồi thu hẹp bằng Zod hoặc type guard. Không ép kiểu bằng `as` hay `!` để cho qua lỗi.
- Giá trị cố định dùng union literal hoặc `as const`. Nội dung trong `content/` khai báo kiểu từ `types/`.
- Dữ liệu từ API backend là `unknown` cho tới khi kiểm ở biên (Zod). Hàm gọi API nhận `fetch` làm tham số để test được.
- Hàm tối đa 3 tham số (ESLint chặn), không tham số cờ boolean, return sớm, số "ma thuật" phải đặt tên.
