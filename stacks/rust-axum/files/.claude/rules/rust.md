---
paths:
  - "**/*.rs"
---

# Khi viết Rust

Chi tiết: `docs/stack/quy-chuan-rust.md`.

- Không `unwrap()`/`expect()` ngoài `main.rs` (lúc khởi động) và test. Dùng `?` và lỗi có kiểu.
- Lỗi của handler là `AppError` (`thiserror`); lỗi thư viện chuyển vào bằng `#[from]`. Không trả `String` làm lỗi.
- `cargo clippy -D warnings` phải sạch. Không `#[allow(...)]` để cho qua; buộc phải dùng thì ghi lý do ngay cạnh.
- Không `unsafe` (`unsafe_code = "forbid"`).
- Ranh giới module: module con của một tính năng khai báo `mod` (riêng tư), chỉ `pub use` phần tính năng khác được dùng. Không mở `pub mod` cho tiện: compiler là thứ chặn sửa lan giữa các tính năng (`docs/06`).
- Kiểu mạnh: id và giá trị nghiệp vụ dùng newtype (`OrderId(i64)`, `Money(i64)`), trạng thái dùng `enum`.
- Logic nghiệp vụ là hàm thuần (giờ hiện tại truyền vào), có `#[cfg(test)] mod tests` ngay trong file.
- Test được `unwrap()`/`expect()` (đặt `#![allow(clippy::unwrap_used, clippy::expect_used)]` đầu file test, như `tests/health.rs`).
