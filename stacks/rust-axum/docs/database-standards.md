# Quy chuẩn database (stack rust-axum)

> SQLite (chế độ WAL) qua SQLx. Bổ sung cho `docs/06-coding-standards.md` mục dữ liệu.

## 1. Nguyên tắc

1. **Database là nơi bảo vệ dữ liệu cuối cùng.** Ràng buộc nào khai báo được (`NOT NULL`, `UNIQUE`, `FOREIGN KEY`, `CHECK`) thì khai báo trong bảng.
2. **Mọi thay đổi schema qua migration**, chạy thử trên DB sạch (test tích hợp làm việc này mỗi lần chạy).
3. **SQLite chỉ có một người ghi tại một thời điểm.** Transaction ghi phải ngắn; không giữ transaction qua lệnh gọi mạng.
4. **Viết truy vấn an toàn khi có nhiều request cùng lúc.** Mặc định coi như luôn có hai request song song.

## 2. Kết nối

Cấu hình trong `src/db.rs`:

| Tùy chọn                  | Giá trị trong mẫu | Vì sao                                                                                              |
| ------------------------- | ----------------- | --------------------------------------------------------------------------------------------------- |
| `journal_mode(Wal)`       | WAL               | Người đọc không bị chặn khi có người đang ghi                                                       |
| `synchronous(Normal)`     | NORMAL            | An toàn khi dùng WAL và nhanh hơn `FULL` nhiều; mất điện có thể mất giao dịch cuối, không hỏng file |
| `foreign_keys(true)`      | bật               | SQLite **mặc định tắt** khóa ngoại, phải bật ở mỗi kết nối                                          |
| `busy_timeout`            | 5 giây            | Chờ người ghi khác xong thay vì báo `database is locked` ngay                                       |
| `create_if_missing(true)` | bật               | Tạo file khi chạy lần đầu (thư mục chứa file được tạo trong `connect`)                              |
| `max_connections`         | 5                 | Chỉ một người ghi; nhiều kết nối không nhanh hơn mà tốn RAM                                         |
| `acquire_timeout`         | 5 giây            | Pool cạn thì lỗi rõ ràng thay vì treo                                                               |

- Đóng pool khi tắt (`pool.close().await`) để checkpoint WAL vào file chính.
- File `*.db`, `*.db-wal`, `*.db-shm` nằm trong thư mục `data/`, đã gitignore. **Không** chép riêng file `.db` khi còn `.db-wal` (xem mục 6).

## 3. Migration

- File `migrations/NNNN_ten.sql` (`0001_orders.sql`, `0002_leads_add_source.sql`), chạy theo thứ tự số, mỗi file một lần. `sqlx::migrate!("./migrations")` nhúng migration vào file chạy lúc build và chạy khi khởi động.
- **Không sửa file migration đã chạy** ở bất kỳ môi trường nào: SQLx lưu checksum, file bị sửa làm server không khởi động được. Cần đổi thì tạo file mới.
- Thêm file migration mới mà `cargo build` không thấy thì chạm lại file Rust (macro `migrate!` chỉ đọc thư mục lúc biên dịch). Có thể thêm `build.rs` gọi `println!("cargo:rerun-if-changed=migrations")`.
- `ALTER TABLE` của SQLite hạn chế (không đổi kiểu cột, không thêm ràng buộc vào cột có sẵn). Thay đổi lớn làm theo cách: tạo bảng mới → chép dữ liệu → xóa bảng cũ → đổi tên, trong một migration, có `PRAGMA foreign_key_check` sau đó.
- Theo expand → contract: thêm cột có giá trị mặc định trước, code mới dùng cột mới, lần deploy sau mới xóa cột cũ.

## 4. Đặt tên và kiểu dữ liệu

| Thành phần | Quy ước                                             | Ví dụ                                                               |
| ---------- | --------------------------------------------------- | ------------------------------------------------------------------- |
| Bảng       | `snake_case`, số nhiều                              | `orders`, `leads`                                                   |
| Cột        | `snake_case`                                        | `created_at`, `total_amount`                                        |
| Khóa chính | `id INTEGER PRIMARY KEY`                            | Trong Rust bọc newtype `OrderId(i64)`                               |
| Khóa ngoại | `<bảng số ít>_id`, có index, có `ON DELETE` rõ ràng | `order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE` |
| Index      | `<bảng>_<cột>_idx`                                  | `orders_status_created_at_idx`                                      |

| Loại dữ liệu | Kiểu SQLite                                       | Kiểu Rust                     | Ghi chú                              |
| ------------ | ------------------------------------------------- | ----------------------------- | ------------------------------------ |
| Tiền         | `INTEGER`                                         | `Money(i64)`                  | Đồng (đơn vị nhỏ nhất). Không `REAL` |
| Trạng thái   | `TEXT` + `CHECK (status IN (...))`                | `enum` + `sqlx::Type`         |                                      |
| Thời gian    | `TEXT` (ISO 8601, UTC) hoặc `INTEGER` (Unix giây) | Thống nhất một kiểu cho cả DB | SQLite không có kiểu thời gian riêng |
| Đúng/sai     | `INTEGER` + `CHECK (x IN (0, 1))`                 | `bool`                        |                                      |

- Bảng mới nên khai báo `STRICT` để SQLite từ chối giá trị sai kiểu (SQLite mặc định nhận gần như mọi kiểu vào mọi cột).

## 5. Truy vấn

- Luôn có tham số: `sqlx::query("... WHERE id = ?").bind(id)` hoặc macro `query!`/`query_as!`. **Không** `format!` để ghép SQL với dữ liệu ngoài. Tên cột/hướng sắp xếp động thì chọn từ `enum` có sẵn, không lấy chuỗi từ client.
- Macro `query!` kiểm SQL lúc biên dịch nhưng cần DB hoặc dữ liệu offline (`cargo sqlx prepare`, thư mục `.sqlx/` commit vào repo, CI đặt `SQLX_OFFLINE=true`). Chưa thiết lập thì dùng `query`/`query_as` thường và dựa vào test tích hợp.
- **Chuyển trạng thái** bằng một lệnh ghi có điều kiện, rồi kiểm số dòng:

```rust
let done = sqlx::query("UPDATE orders SET status = ?, updated_at = ? WHERE id = ? AND status = ?")
    .bind(OrderStatus::Cancelled)
    .bind(now)
    .bind(id)
    .bind(OrderStatus::Pending)
    .execute(&mut *tx)
    .await?
    .rows_affected();
if done == 0 {
    return Err(AppError::Conflict("đơn hàng đã đổi trạng thái".into()));
}
```

- Bộ đếm tăng trong SQL: `UPDATE leads SET view_count = view_count + 1 WHERE id = ?`.
- Tránh N+1: dùng `JOIN` hoặc `WHERE id IN (...)` (dựng danh sách `?` theo số phần tử, vẫn bind từng giá trị).
- Lấy id vừa tạo bằng `RETURNING id` hoặc `last_insert_rowid()` của kết quả.

## 6. Transaction

- Nhiều lệnh ghi thì `let mut tx = pool.begin().await?; ... tx.commit().await?;`. Bỏ qua `commit` (lỗi `?` giữa chừng) thì SQLx tự rollback khi `tx` bị drop.
- Bên trong chỉ dùng `&mut *tx`, không dùng `pool` (sẽ lấy kết nối khác và có thể chờ chính transaction đang giữ khóa ghi).
- Không gọi mạng, không `await` việc không liên quan DB bên trong transaction.
- Transaction đọc rồi mới ghi có thể gặp `database is locked` dù đã có `busy_timeout` (SQLite không nâng khóa đọc lên khóa ghi khi người khác đang ghi). Ưu tiên một lệnh ghi có điều kiện như mục 5; cần đọc trong transaction ghi thì bắt đầu bằng một lệnh ghi.

## 7. Sao lưu

- **Không chép thẳng file `.db`** khi server đang chạy: dữ liệu mới có thể còn trong `.db-wal`, bản chép sẽ thiếu hoặc hỏng.
- Dùng lệnh `.backup` của `sqlite3`, an toàn khi server đang chạy:

```bash
sqlite3 data/app.db ".backup 'backup/app-$(date +%F).db'"
```

- Hoặc `VACUUM INTO 'backup/app.db'` (tạo bản sao gọn, cũng an toàn khi đang chạy).
- Lịch, giữ bao nhiêu bản, chép ra ngoài VPS: `deployment.md` mục 6. Sao lưu chưa từng thử khôi phục thì coi như chưa có.

## 8. Khi nào chuyển sang Postgres

SQLite đủ cho một server, tải ghi vừa phải. Cân nhắc chuyển khi có **một** trong các dấu hiệu sau (đo được, không theo cảm giác):

- Cần chạy **nhiều hơn một máy chủ** ứng dụng cùng ghi vào một DB.
- Lỗi `database is locked` hoặc thời gian chờ ghi tăng rõ trong log dù transaction đã ngắn.
- Cần tính năng SQLite không có: quyền theo vai trò trong DB, tìm kiếm toàn văn tiếng Việt tốt, kiểu `jsonb`/mảng có index, sao chép (replication) có sẵn.
- Dữ liệu và yêu cầu khôi phục vượt quá cách sao lưu bằng file.

Chuẩn bị từ đầu để chuyển dễ: truy vấn gom trong hàm `queries`, SQL theo chuẩn (tránh hàm chỉ SQLite có), tiền là số nguyên, thời gian UTC. SQLx hỗ trợ Postgres với cùng cách viết; phần phải sửa là kiểu dữ liệu, placeholder (`?` → `$1`) và migration.
