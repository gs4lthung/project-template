<!-- DOCS -->

| Kiến trúc: router, middleware, AppState, cấu hình, luồng request | `docs/stack/kien-truc.md` |
| **Quy chuẩn Rust (bắt buộc)** | `docs/stack/quy-chuan-rust.md` |
| **Quy chuẩn API: route, lỗi JSON, validate, CORS (bắt buộc khi thêm/sửa endpoint)** | `docs/stack/quy-chuan-api.md` |
| **Quy chuẩn database: SQLite, SQLx, migration (bắt buộc khi đụng tới DB)** | `docs/stack/quy-chuan-database.md` |
| Triển khai: Docker Compose, systemd, Caddy, sao lưu | `docs/stack/trien-khai.md` |
| Bảo mật khi triển khai: header, rate limit, secret, log | `docs/stack/bao-mat.md` |
| **Lỗi thường gặp của stack (đọc trước khi làm)** | `docs/stack/loi-thuong-gap.md` |
<!-- RULES -->

Stack: **Rust 2024** + **Axum 0.8** (Tokio), **SQLx** + **SQLite** (WAL), tower-http (CORS, timeout, giới hạn body, nén, request id, log), `tracing`, `thiserror`. Một file chạy duy nhất, hợp với VPS cấu hình thấp, sau reverse proxy (Caddy) lo HTTPS.

### Lệnh

```bash
cp .env.example .env    # lần đầu
cargo run               # chạy ở máy (http://127.0.0.1:8080/health)
cargo test              # unit test + test gọi thẳng router
cargo fmt               # format (CI: cargo fmt --check)
cargo clippy --all-targets --locked -- -D warnings   # lint, cảnh báo là lỗi
cargo build --release   # bản chạy thật
```

`commands.check` = `cargo fmt --check` + `cargo clippy --all-targets --locked -- -D warnings` + `cargo test --locked`. PHẢI xanh trước khi báo "xong".

Windows chưa cài Visual Studio Build Tools (workload "Desktop development with C++") thì không link được (`docs/stack/loi-thuong-gap.md` W1). Chạy qua Docker thay thế:

```bash
docker run --rm -v "$PWD:/app" -v cargo-registry:/usr/local/cargo/registry -w /app rust:1-slim cargo test
```

### Cấu trúc

```
src/main.rs          Khởi động: đọc cấu hình, mở DB, init tracing, chạy server, tắt êm khi nhận SIGTERM/Ctrl+C
src/lib.rs           AppState + hàm app(): router + middleware (test dùng chung hàm này)
src/config.rs        Đọc biến môi trường một lần, lỗi cấu hình có kiểu
src/db.rs            Pool SQLite (WAL, busy timeout, foreign keys), chạy migration khi khởi động
src/error.rs         AppError (thiserror) → JSON { "error": "..." }
src/routes/mod.rs    Đăng ký mọi route
src/routes/<nhóm>.rs Handler của một nhóm (orders.rs, leads.rs…)
src/<tính năng>/     Logic nghiệp vụ thuần của tính năng (không I/O), có unit test
migrations/NNNN_ten.sql   Migration SQL, chạy theo thứ tự, mỗi file một lần
tests/               Test tích hợp: gọi thẳng router, mỗi test một DB riêng
deploy/              systemd service, Caddyfile
```

Module Rust đặt tên `snake_case` (quy ước của ngôn ngữ, thay cho `kebab-case` ở lõi). Handler chỉ điều phối; quy tắc nghiệp vụ nằm ở module thuần, không import `axum`, `sqlx`, `tokio`.

### Rust (chi tiết ở `docs/stack/quy-chuan-rust.md`)

- Không `unwrap()`/`expect()` ngoài `main.rs` (lúc khởi động) và test. Dùng `?` và lỗi có kiểu.
- Lỗi của handler là `AppError` (khai báo bằng `thiserror`); lỗi thư viện chuyển vào bằng `#[from]`. Không trả `String` làm lỗi.
- `cargo clippy -D warnings` phải sạch. Không `#[allow(...)]` để cho qua; buộc phải dùng thì ghi lý do ngay cạnh.
- Không `unsafe` (`unsafe_code = "forbid"` trong `[lints.rust]` của `Cargo.toml`).
- Kiểu mạnh: id và giá trị nghiệp vụ dùng newtype (`OrderId(i64)`, `Money(i64)`), trạng thái dùng `enum`, không dùng chuỗi rời rạc.
- Logic nghiệp vụ là hàm thuần (giờ hiện tại truyền vào), có `#[cfg(test)] mod tests` ngay trong file.

### Dữ liệu (chi tiết ở `docs/stack/quy-chuan-database.md`)

- Truy vấn luôn có tham số (`sqlx::query(...).bind(...)` hoặc `query!`/`query_as!`). Không `format!` để ghép SQL.
- Mọi thay đổi schema là một file mới `migrations/NNNN_ten.sql`. Không sửa migration đã chạy (SQLx lưu checksum, sửa là khởi động lỗi).
- Nhiều lệnh ghi thì `pool.begin()`; transaction ngắn, bên trong chỉ dùng `tx`, không gọi mạng, không `await` việc khác.
- Chuyển trạng thái bằng `UPDATE ... WHERE id = ? AND status = ?` rồi kiểm `rows_affected()`. Bộ đếm tăng bằng SQL.
- Tiền là `i64` (đồng, đơn vị nhỏ nhất), không `f64`. Thời gian lưu UTC (chuỗi ISO 8601 hoặc Unix giây), thống nhất một kiểu trong cả DB.

### API (chi tiết ở `docs/stack/quy-chuan-api.md`)

- Lỗi luôn trả JSON thống nhất `{"error": "..."}` qua `AppError`; lỗi 500 không lộ chi tiết, nguyên nhân chỉ vào log.
- Mọi input (body, query, path) deserialize vào struct có kiểu rồi validate ở biên trước khi đụng tới DB.
- Giữ tầng middleware giới hạn body và timeout cho mọi route. CORS chỉ liệt kê domain thật của website (biến `CORS_ORIGINS`), không `Any`.
- Server chỉ nghe `127.0.0.1`; HTTPS do reverse proxy lo.

### Kiểm thử (quy chuẩn chung ở `docs/12`)

| Loại                          | Đặt ở                                                              | Công cụ, lệnh                                                                                                                                                                   |
| ----------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit (logic thuần)            | `#[cfg(test)] mod tests` cuối file của `src/<tính năng>/`          | `cargo test` (nằm trong `commands.check`)                                                                                                                                       |
| Integration (route + DB thật) | `tests/<nhóm>.rs`                                                  | Gọi thẳng router bằng `tower::ServiceExt::oneshot`, mỗi test một file SQLite mới đã migrate (theo `tests/health.rs`); cấu hình qua `Config::from_lookup`, không đọc env của máy |
| Smoke                         | `tests/health.rs`; sau deploy: `curl -fsS https://<domain>/health` | `cargo test --test health`                                                                                                                                                      |
| Sanity (lọc nhanh)            |                                                                    | `cargo test <tên test hoặc một phần tên>`                                                                                                                                       |
| Thuộc tính (property)         | Trong `mod tests` của module thuần                                 | `proptest` (thêm vào `[dev-dependencies]` khi có logic nghiệp vụ đầu tiên: `cargo add --dev proptest`), macro `proptest! { … }`                                                 |
| Mutation                      | `.cargo/mutants.toml`                                              | cargo-mutants; `cargo mutants`. CI chạy hằng tuần (`.github/workflows/mutation.yml`), danh sách bản sửa lọt ở artifact                                                          |
| Tải                           | Ngoài repo test, ghi kết quả vào PR hoặc `docs/`                   | `oha` hoặc k6 vào bản `cargo build --release`, không vào production                                                                                                             |

- Ca bảo mật là integration test: mỗi endpoint có ca thiếu/sai xác thực, sai vai trò, truy cập id của người khác, body sai kiểu, body quá giới hạn; lỗi phải là JSON `{"error": …}` đúng mã, không lộ chi tiết.
- Hiệu năng trong `cargo test`: đếm truy vấn hoặc kiểm `EXPLAIN QUERY PLAN` dùng index cho truy vấn mới trên bảng lớn.
- Test được `unwrap()`/`expect()` (đặt `#![allow(clippy::unwrap_used, clippy::expect_used)]` đầu file test, như `tests/health.rs`).
- Code thuần nhận giờ hiện tại làm tham số; test không phụ thuộc giờ thật hay thứ tự chạy (cargo chạy test song song).
- **Lặp nhanh khi đang sửa** (chỉ chạy `commands.check` một lần ở cuối): `bacon test` hoặc `cargo watch -x test` (chạy lại khi lưu file; cài bằng `cargo install bacon`), lọc bằng `cargo test <tên>`. Windows: cài Visual Studio Build Tools để cargo chạy thẳng trên máy, nhanh hơn nhiều so với chạy trong Docker (`docs/stack/loi-thuong-gap.md` W1).

### Secret

Secret và cấu hình chỉ qua biến môi trường: `.env` ở máy (đã gitignore), `EnvironmentFile` của systemd hoặc `env_file` của Docker Compose trên VPS. `.env.example` chỉ chứa giá trị giả. **Không bao giờ** trong code hay commit.
