---
paths:
  - "src/routes/**"
  - "src/error.rs"
  - "src/lib.rs"
  - "src/db.rs"
  - "migrations/**"
  - "tests/**"
---

# Khi sửa endpoint hay database

Chi tiết: `docs/stack/quy-chuan-api.md`, `docs/stack/quy-chuan-database.md`.

- Lỗi luôn trả JSON `{"error": "..."}` qua `AppError`; lỗi 500 không lộ chi tiết, nguyên nhân chỉ vào log.
- Mọi input (body, query, path) deserialize vào struct có kiểu rồi validate ở biên trước khi đụng DB.
- Giữ middleware giới hạn body và timeout cho mọi route. CORS chỉ liệt kê domain thật (`CORS_ORIGINS`), không `Any`. Server chỉ nghe `127.0.0.1`.
- Truy vấn luôn có tham số (`.bind(...)` hoặc `query!`). Không `format!` để ghép SQL.
- Mọi thay đổi schema là file mới `migrations/NNNN_ten.sql`. Không sửa migration đã chạy.
- Nhiều lệnh ghi thì `pool.begin()`; transaction ngắn, bên trong chỉ dùng `tx`, không gọi mạng.
- Chuyển trạng thái bằng `UPDATE ... WHERE id = ? AND status = ?` rồi kiểm `rows_affected()`. Bộ đếm tăng bằng SQL.
- Tiền là `i64` (đơn vị nhỏ nhất), không `f64`. Thời gian lưu UTC, thống nhất một kiểu.
- Mỗi endpoint có ca test: thiếu/sai xác thực, sai vai trò, id của người khác, body sai kiểu, body quá giới hạn.
