# Kiến trúc kỹ thuật (stack rust-axum)

> Bổ sung cho `docs/06-coding-standards.md` (kiến trúc chung: Functional Core / Imperative Shell, chia theo tính năng). Tài liệu này ghi phần riêng của stack.

## 1. Nguyên tắc

1. **Một file chạy duy nhất.** Không cần cài server database hay runtime trên VPS. Chạy được trên máy cấu hình thấp.
2. **Ít thành phần.** Chỉ thêm crate, dịch vụ, hàng đợi khi có nhu cầu thật (số đo, yêu cầu nghiệp vụ).
3. **Ranh giới rõ:** handler lo I/O, module nghiệp vụ thuần lo quyết định.
4. **Cấu hình đọc một lần khi khởi động**, sai thì dừng ngay với lỗi rõ ràng, không chạy với giá trị nửa vời.

## 2. Công nghệ

| Lớp           | Công nghệ                                    | Ghi chú                                                                   |
| ------------- | -------------------------------------------- | ------------------------------------------------------------------------- |
| Ngôn ngữ      | Rust, edition 2024                           | Toolchain `stable`                                                        |
| Web framework | Axum 0.8 trên Tokio                          |                                                                           |
| Middleware    | tower-http                                   | CORS, timeout, giới hạn body, nén, request id, log request                |
| Database      | SQLite (chế độ WAL)                          | Một file trên đĩa. Khi nào chuyển Postgres: `database-standards.md` mục 8 |
| Truy cập DB   | SQLx (`sqlite`, `migrate`, `macros`)         | Migration SQL thuần trong `migrations/`                                   |
| Lỗi           | `thiserror`                                  | Một `AppError` cho mọi handler                                            |
| Log           | `tracing` + `tracing-subscriber`             | Chữ dễ đọc ở máy, JSON một dòng ở production                              |
| Cấu hình      | Biến môi trường, `dotenvy` đọc `.env` ở máy  |                                                                           |
| Kiểm thử      | `cargo test`, test tích hợp gọi thẳng router | `tower::ServiceExt::oneshot`, không mở cổng mạng                          |
| Triển khai    | Docker Compose hoặc systemd, Caddy lo HTTPS  | `deployment.md`                                                           |

## 3. Cấu trúc

```
src/
├─ main.rs              # khởi động, không chứa logic
├─ lib.rs               # AppState, app(state, &config) -> Router
├─ config.rs            # Config::from_env() -> Result<Config, ConfigError>
├─ db.rs                # connect(url) -> SqlitePool, chạy migration
├─ error.rs             # AppError + IntoResponse
├─ routes/
│  ├─ mod.rs            # router(): đăng ký mọi route
│  ├─ health.rs
│  └─ orders.rs         # handler của nhóm orders
└─ orders/              # nghiệp vụ thuần của orders (không axum, không sqlx)
   └─ mod.rs            # hàm + #[cfg(test)] mod tests
migrations/0001_orders.sql
tests/orders.rs         # test tích hợp qua router
```

- `main.rs` là crate nhị phân mỏng; mọi thứ khác nằm trong crate thư viện (`lib.rs`) để `tests/` dùng lại đúng `app()` như production.
- Module nghiệp vụ không import `axum`, `sqlx`, `tokio`, không đọc env, không gọi giờ hệ thống. Handler đọc dữ liệu, gọi hàm thuần, ghi kết quả.
- Truy vấn dùng lại ở nhiều handler thì đặt cạnh tính năng (ví dụ `src/orders/queries.rs`), hàm nhận `&SqlitePool` hoặc `&mut SqliteConnection` làm tham số đầu.
- Thêm một API mới: migration (nếu cần bảng) → module nghiệp vụ có test → handler trong `routes/<nhóm>.rs` trả `Result<_, AppError>` → đăng ký ở `routes/mod.rs` → test trong `tests/`.

## 4. Khởi động và tắt

Thứ tự trong `main.rs`:

1. `dotenvy::dotenv()` (bỏ qua nếu không có file; trên VPS biến đến từ systemd hoặc Docker).
2. `Config::from_env()?`: cấu hình sai thì thoát ngay.
3. Khởi tạo `tracing` theo `LOG_FORMAT` và `RUST_LOG`.
4. `db::connect()`: tạo thư mục chứa file DB nếu thiếu, mở pool, chạy migration.
5. Bind `TcpListener`, `axum::serve(...).with_graceful_shutdown(...)`.
6. Nhận Ctrl+C hoặc SIGTERM (systemd, Docker gửi khi dừng) thì ngừng nhận request mới, chờ request đang chạy xong, rồi `pool.close().await` để SQLite ghi WAL vào file chính.

## 5. AppState và middleware

- `AppState` chỉ chứa thứ dùng chung, rẻ khi clone (`SqlitePool` vốn đếm tham chiếu). Không để `Mutex<HashMap>` làm cache hay bộ đếm khi chưa có lý do; dữ liệu cần bền thì để trong DB.
- Thứ tự layer: trong Axum, layer thêm **sau** bọc **ngoài**. Thứ tự hiện tại, từ ngoài vào trong:

| Layer (ngoài → trong)       | Vì sao ở vị trí này                                                                                                                                                |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `SetRequestIdLayer`         | Gắn `x-request-id` trước khi log, để mọi dòng log có id (client gửi sẵn thì giữ nguyên)                                                                            |
| `TraceLayer`                | Log mọi request ở mức INFO, kể cả request bị chặn bởi CORS, timeout, giới hạn. Span `middleware::request_span` chỉ ghi method, đường dẫn (không query), request id |
| `PropagateRequestIdLayer`   | Trả `x-request-id` cho client để đối chiếu log                                                                                                                     |
| `SetResponseHeaderLayer` ×3 | `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store` (chỉ khi route chưa tự đặt). HSTS đặt ở Caddy                         |
| `CorsLayer`                 | Trả lời preflight trước khi tốn công xử lý                                                                                                                         |
| `CompressionLayer`          | Nén phản hồi                                                                                                                                                       |
| `map_response(json_errors)` | Lỗi sinh ngoài handler (404 route, 405, 408, 413, JSON sai dạng) thành `{"error"}`. Đặt ngoài `TimeoutLayer` để bắt được 408                                       |
| `CatchPanicLayer`           | Handler panic thì trả 500 cho riêng request đó, nội dung panic chỉ vào log. Cần `panic` mặc định (unwind) ở `[profile.release]`, không `abort`                     |
| `TimeoutLayer` (408)        | Cắt request chạy quá `REQUEST_TIMEOUT_SECS`                                                                                                                        |
| `RequestBodyLimitLayer`     | Từ chối body quá `BODY_LIMIT_BYTES` trước khi handler đọc                                                                                                          |

- **Kiểm quyền (guard)** không phải layer mà là extractor (`AuthUser`, `AdminUser`), xem `security.md` mục 1: route nào cần quyền thì handler có tham số đó. Chưa có vì chưa có endpoint cần đăng nhập.

- Thêm middleware mới thì ghi vào bảng này và có test chứng minh nó chạy (ví dụ test kiểm header).

## 6. Cấu hình

| Biến                   | Mặc định trong mẫu                | Ghi chú                                                  |
| ---------------------- | --------------------------------- | -------------------------------------------------------- |
| `HOST`, `PORT`         | `127.0.0.1`, `8080`               | Trong Docker là `0.0.0.0`, cổng map ra `127.0.0.1`       |
| `DATABASE_URL`         | `sqlite://data/<app>.db`          | File được tạo nếu chưa có                                |
| `CORS_ORIGINS`         | Các `http://localhost:<cổng>` dev | Danh sách cách nhau dấu phẩy; production chỉ domain thật |
| `REQUEST_TIMEOUT_SECS` | `15`                              |                                                          |
| `BODY_LIMIT_BYTES`     | `65536`                           |                                                          |
| `LOG_FORMAT`           | `text`                            | `json` ở production                                      |
| `RUST_LOG`             | `<crate>=info,tower_http=info`    | Bộ lọc của `tracing-subscriber`                          |

- Biến mới: thêm vào `Config`, đọc và parse trong `from_env()`, thêm vào `.env.example` cùng PR. Không gọi `std::env::var` rải rác trong handler.

## 7. Kiểm thử

| Loại           | Ở đâu                                           | Dùng cho                                                                 |
| -------------- | ----------------------------------------------- | ------------------------------------------------------------------------ |
| Unit           | `#[cfg(test)] mod tests` trong module nghiệp vụ | Mọi nhánh logic của hàm thuần                                            |
| Tích hợp (API) | `tests/*.rs`                                    | Gọi `app(...)` bằng `oneshot`: mã trạng thái, JSON, header, CORS, ghi DB |

- Mỗi test tích hợp tạo **một file DB riêng** trong thư mục tạm (đã migrate). Không dùng `sqlite::memory:` với pool: mỗi kết nối trong pool sẽ có một DB trống riêng.
- Test không gọi mạng, không phụ thuộc thứ tự chạy.
