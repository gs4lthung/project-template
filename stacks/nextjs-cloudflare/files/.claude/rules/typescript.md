---
paths:
  - "**/*.ts"
  - "**/*.tsx"
---

# Khi viết TypeScript

Chi tiết: `docs/stack/quy-chuan-typescript.md`.

- Cấm `any`: dùng `unknown` rồi thu hẹp bằng Zod hoặc type guard.
- Không ép kiểu bằng `as` hay `!` để cho qua lỗi. `as` chỉ ở biên, kèm lý do.
- Giá trị cố định dùng union literal hoặc `as const`, không chuỗi rời rạc.
- Không import đường dẫn sâu của package (`@app/db/src/...`): ESLint chặn import sai ranh giới.
- Hàm tối đa 3 tham số (ESLint chặn), không tham số cờ boolean, return sớm, số "ma thuật" phải đặt tên.
