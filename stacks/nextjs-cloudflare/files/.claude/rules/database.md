---
paths:
  - "packages/db/**"
  - "apps/*/features/**/queries.ts"
  - "apps/*/features/**/actions.ts"
---

# Khi đụng tới database

Chi tiết: `docs/stack/quy-chuan-database.md`.

- Mọi thay đổi schema qua migration (`pnpm db:generate`), đọc kỹ SQL sinh ra. Migration an toàn theo kiểu expand → contract. Không sửa migration đã chạy.
- Khóa ngoại phải có index và `ON DELETE` rõ ràng.
- Chuyển trạng thái bằng `UPDATE ... WHERE status = <trạng thái mong đợi>` rồi kiểm số dòng (không đọc rồi mới ghi). Bộ đếm tăng bằng SQL.
- Transaction ngắn, bên trong chỉ dùng `tx`, không gọi mạng.
- Tránh N+1: dùng `JOIN` hoặc `inArray`. Test đếm truy vấn qua logger của Drizzle.
- Tiền lưu `integer`. Thời gian lưu `timestamptz`.
- Không SQL nối chuỗi, không `sql.raw()` với dữ liệu ngoài.
- Kiểu từ DB lấy bằng `typeof table.$inferSelect`, không định nghĩa lại bằng tay.
- File `"use server"` chỉ export `async function` khai báo trực tiếp.
- Ca bảo mật của server action là integration test: gọi với từng vai trò, kiểm dữ liệu trong DB không đổi khi bị chặn.
