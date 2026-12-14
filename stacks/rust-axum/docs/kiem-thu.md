# Kiểm thử của stack

> Quy chuẩn chung (thiết kế ca, tầng test, ca bảo mật): `docs/12-quy-chuan-kiem-thu.md`. File này chỉ ghi công cụ, chỗ đặt
> file và lệnh chạy của stack. Skill `thiet-ke-test` đọc file này trước khi viết test.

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
