# Quy chuẩn Rust (stack rust-axum)

> Bổ sung cho `docs/06-quy-chuan-code.md` (nguyên tắc chung về hàm, đặt tên, lỗi, comment). Tài liệu này ghi phần riêng của Rust. Những gì `rustfmt` và `clippy` bắt được thì để công cụ bắt.

## 1. Công cụ

- `cargo fmt` với cấu hình mặc định. CI chạy `cargo fmt --check`.
- `cargo clippy --all-targets --locked -- -D warnings`: mọi cảnh báo là lỗi, kể cả trong test.
- `--locked` ở CI và Docker: build đúng `Cargo.lock` đã commit. `Cargo.lock` luôn được commit (đây là ứng dụng, không phải thư viện).
- Lint khai báo trong `Cargo.toml` để áp dụng cho mọi target:

```toml
[lints.rust]
unsafe_code = "forbid"

[lints.clippy]
unwrap_used = "warn"
expect_used = "warn"
```

- Test và `main.rs` được phép `unwrap`/`expect`: đặt `#![allow(clippy::unwrap_used, clippy::expect_used)]` ở đầu file test, kèm comment lý do. Ngoài ra không dùng `#[allow(...)]` để cho qua.

## 2. Đặt tên

| Thành phần                 | Quy ước                                                                       | Ví dụ                              |
| -------------------------- | ----------------------------------------------------------------------------- | ---------------------------------- |
| Module, file, hàm, biến    | `snake_case`                                                                  | `routes/orders.rs`, `create_order` |
| Kiểu, trait, biến thể enum | `UpperCamelCase`                                                              | `OrderStatus::Paid`                |
| Hằng số                    | `UPPER_SNAKE_CASE`                                                            | `MAX_ITEMS_PER_ORDER`              |
| Trường JSON                | theo hợp đồng API (`quy-chuan-api.md`), đổi bằng `#[serde(rename_all = ...)]` |                                    |

File Rust dùng `snake_case` (bắt buộc của ngôn ngữ), thay cho `kebab-case` ở lõi.

## 3. Lỗi

- **Không `unwrap()`, `expect()`, `panic!`, chỉ số `[i]` có thể vượt** trong code chạy ở production. Ngoại lệ: `main.rs` lúc khởi động (cấu hình sai thì dừng ngay) và test. Cảnh báo: Bản release đặt `panic = "abort"`: một panic trong bất kỳ handler nào làm **cả tiến trình** dừng, mọi request đang chạy bị cắt.
- Hàm có thể lỗi trả `Result<T, E>` và dùng `?`. Mỗi module có lỗi riêng thì khai báo `enum` bằng `thiserror` (`ConfigError`, `AppError`), không dùng `String` hay `Box<dyn Error>` làm lỗi trong thư viện. `Box<dyn Error>` chỉ ở `main`.
- Handler trả `Result<_, AppError>`. Lỗi thư viện (ví dụ `sqlx::Error`) vào `AppError` qua `#[from]`; lỗi nghiệp vụ là biến thể riêng (`NotFound`, `BadRequest(String)`, `Conflict`…). Cách ánh xạ sang HTTP: `quy-chuan-api.md` mục 3.
- Không nuốt lỗi bằng `let _ = ...` hay `.ok()` khi lỗi có ý nghĩa. Bỏ qua có chủ đích thì comment lý do (ví dụ `.env` không bắt buộc).
- Hàm nghiệp vụ trả lỗi có kiểu (`Result<Change, RejectReason>`), handler chuyển sang `AppError`.

## 4. Kiểu dữ liệu

- **Newtype cho id và giá trị nghiệp vụ** để không truyền nhầm id này sang chỗ id kia:

```rust
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, sqlx::Type)]
#[sqlx(transparent)]
pub struct OrderId(pub i64);

/// Tiền tính bằng đồng (đơn vị nhỏ nhất), không dùng số thực.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize, sqlx::Type)]
#[sqlx(transparent)]
pub struct Money(pub i64);
```

- **Trạng thái là `enum`**, không chuỗi rời rạc. Lưu xuống DB dạng chuỗi bằng `#[derive(sqlx::Type)] #[sqlx(rename_all = "snake_case")]`, kèm `CHECK` trong bảng.
- Giá trị đã validate thì đổi sang kiểu đã kiểm (ví dụ `Phone`, `Email` có hàm `parse` trả `Result`). Bên trong chỉ nhận kiểu đã kiểm: "parse, don't validate".
- Cộng trừ tiền dùng `checked_add`/`checked_sub` hoặc kiểm giới hạn trước; tràn số là lỗi, không để quấn vòng.
- `Option` thay cho giá trị "rỗng" quy ước (`0`, `""`, `-1`).

## 5. Logic nghiệp vụ thuần

- Nằm trong module riêng của tính năng (`src/orders/`), không import `axum`, `sqlx`, `tokio`, không đọc env, không gọi `SystemTime::now()` hay `Utc::now()` bên trong: giờ hiện tại truyền vào làm tham số.
- Nhận tham chiếu hoặc kiểu hẹp (chỉ các trường cần dùng), trả giá trị mới; không sửa dữ liệu đầu vào trừ khi tên hàm nói rõ.
- Test ngay trong file:

```rust
#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_cancel_after_shipping() {
        assert_eq!(cancel(OrderStatus::Shipped), Err(RejectReason::AlreadyShipped));
    }
}
```

## 6. Async

- Không gọi hàm chặn (đọc file lớn, tính toán nặng, `std::thread::sleep`) trong handler. Cần thì `tokio::task::spawn_blocking`.
- Không giữ `std::sync::Mutex` qua `.await`. Tránh trạng thái dùng chung trong bộ nhớ khi DB làm được.
- Không `tokio::spawn` việc ghi dữ liệu quan trọng rồi bỏ mặc: tiến trình tắt là mất. Việc phải chắc chắn chạy thì ghi vào bảng rồi xử lý.

## 7. Log

- Dùng `tracing` (`info!`, `warn!`, `error!`) với trường có cấu trúc: `tracing::error!(error = %err, "database error")`. Không `println!`.
- Không log dữ liệu cá nhân, token, header `Authorization`, body request (xem `bao-mat.md` mục 5).

## 8. Phụ thuộc

- Crate mới phải nói lý do trong PR, kiểm tra số lượt tải, người duy trì, lần phát hành gần nhất. Tắt `default-features` và chỉ bật feature cần dùng (như cách khai báo `sqlx`, `tokio`, `tower-http`).
- Profile release ưu tiên file nhỏ cho VPS: `lto = "fat"`, `codegen-units = 1`, `panic = "abort"`, `strip = true`.
