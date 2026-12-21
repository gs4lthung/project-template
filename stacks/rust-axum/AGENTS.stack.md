<!-- DOCS -->

| Router, middleware, AppState, cấu hình, luồng request | `docs/stack/architecture.md` |
| Viết Rust | `docs/stack/rust-standards.md` |
| Thêm hay sửa endpoint (lỗi JSON, validate, CORS) | `docs/stack/api-standards.md` |
| Đụng tới database (SQLite, SQLx, migration) | `docs/stack/database-standards.md` |
| Triển khai: Docker Compose, systemd, Caddy, sao lưu | `docs/stack/deployment.md` |
| Header, rate limit, secret, log | `docs/stack/security.md` |
<!-- RULES -->

Rust 2024 + Axum 0.8 (Tokio), SQLx + SQLite (WAL), tower-http, `tracing`, `thiserror`. Một file chạy duy nhất sau reverse proxy (Caddy lo HTTPS).

- Handler ở `src/routes/` chỉ điều phối; logic nghiệp vụ ở `src/<tính năng>/`, thuần (không import `axum`, `sqlx`, `tokio`), có `#[cfg(test)] mod tests`. Module đặt tên `snake_case`.
- Không `unwrap()`/`expect()` ngoài `main.rs` và test. Lỗi handler là `AppError` → JSON `{"error": "..."}`; lỗi 500 không lộ chi tiết.
- Migration là file mới `migrations/NNNN_ten.sql`. Sửa file đã chạy làm app khởi động lỗi (SQLx lưu checksum).
- Windows chưa có Visual Studio Build Tools thì cargo không link được: chạy qua Docker (`docs/stack/known-issues.md` W1).
- Secret chỉ qua biến môi trường (`.env` ở máy, `EnvironmentFile`/`env_file` trên VPS).
- Quy tắc chi tiết khi viết Rust, API, database, test nằm ở `.claude/rules/` (Claude tự nạp khi đụng file khớp) và `docs/stack/`.
