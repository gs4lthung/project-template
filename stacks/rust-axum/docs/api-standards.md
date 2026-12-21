# Quy chuẩn API (stack rust-axum)

> Áp dụng khi thêm hoặc sửa endpoint. Nguyên tắc chung về quyền và input ở `docs/06-coding-standards.md` và `docs/13-security-standards.md`.

## 1. Route

- Mỗi nhóm tài nguyên một file `src/routes/<nhóm>.rs`, đăng ký ở `src/routes/mod.rs`. Không khai báo route rải rác.
- Đường dẫn danh từ số nhiều, chữ thường, gạch nối: `/orders`, `/orders/{id}`, `/leads`. Axum 0.8 dùng cú pháp `{id}` (không còn `:id`).
- Method đúng ngữ nghĩa: `GET` đọc (không ghi), `POST` tạo, `PATCH` sửa một phần, `DELETE` xóa. Hành động nghiệp vụ không khớp CRUD thì dùng `POST /orders/{id}/cancel`.
- `GET /health` trả 200 khi server và DB đều trả lời. Dùng cho healthcheck của Docker và theo dõi uptime; không cần đăng nhập, không trả thông tin nhạy cảm.
- Đổi hợp đồng API làm hỏng client cũ thì thêm route mới hoặc trường mới (expand → contract), không đổi ngầm.

## 2. Handler

Thứ tự cố định:

```rust
pub async fn cancel_order(
    State(state): State<AppState>,
    user: AuthUser,                    // 1. kiểm quyền (extractor), lỗi thì dừng trước mọi thứ
    Path(id): Path<OrderId>,           // 2. input có kiểu (extractor trả 400 nếu sai dạng)
) -> Result<Json<OrderView>, AppError> {
    let order = queries::find_owned(&state.db, id, user.id).await?   // 3. đọc
        .ok_or(AppError::NotFound)?;
    let change = orders::cancel(order.status)?;                       // 4. quyết định (thuần)
    let mut tx = state.db.begin().await?;                             // 5. ghi trong transaction
    queries::apply_change(&mut tx, id, order.status, change).await?;
    audit::record(&mut tx, user.id, "order.cancel", id).await?;       // 6. audit
    tx.commit().await?;
    Ok(Json(OrderView::from(change)))
}
```

- Handler chỉ điều phối, khoảng 40 dòng. Quy tắc nghiệp vụ nằm ở module thuần.
- Kiểu trả về là struct `Serialize` riêng cho phản hồi (`OrderView`), không trả thẳng struct dòng DB: tránh lộ cột mới thêm sau này.

## 3. Lỗi

Mọi lỗi trả JSON cùng một dạng:

```json
{ "error": "không tìm thấy đơn hàng" }
```

| Biến thể `AppError`                | HTTP | Thông điệp cho client                                                     | Log                               |
| ---------------------------------- | ---- | ------------------------------------------------------------------------- | --------------------------------- |
| `BadRequest(msg)`                  | 400  | `msg` (nói rõ ô nào sai, không lộ chi tiết kỹ thuật)                      | Không cần                         |
| `Unauthorized`                     | 401  | Chung chung                                                               | Không cần                         |
| `NotFound`                         | 404  | Chung chung. Không có quyền xem cũng trả 404, để không lộ bản ghi tồn tại | Không cần                         |
| `Conflict(msg)`                    | 409  | `msg` (ví dụ trạng thái đã đổi, trùng)                                    | Không cần                         |
| `Database(_)` và lỗi hệ thống khác | 500  | `"internal error"`                                                        | `tracing::error!` kèm nguyên nhân |

- Thêm loại lỗi mới: thêm biến thể vào `AppError` và một dòng vào `match` trong `into_response`, kèm test mã trạng thái.
- Lỗi do extractor của Axum (JSON sai dạng, thiếu `Content-Type`, path sai kiểu) mặc định trả chữ thuần. Muốn mọi lỗi đều là `{"error"}` thì bọc extractor (ví dụ tự viết `ValidJson<T>` dùng `JsonRejection` rồi đổi sang `AppError::BadRequest`).
- Route không tồn tại trả 404 (có test).

## 4. Input

- Body, query, path đều deserialize vào struct có kiểu (`Json<CreateLead>`, `Query<ListParams>`, `Path<OrderId>`). Không đọc `serde_json::Value` rồi lấy trường bằng tay.
- `#[serde(deny_unknown_fields)]` cho body ghi dữ liệu, để client gửi nhầm trường thì biết ngay.
- Validate ngay ở biên, trước khi đụng tới DB: chuỗi có giới hạn độ dài (hằng số có tên), số có khoảng hợp lệ, email/số điện thoại parse sang kiểu đã kiểm. Viết hàm `validate(self) -> Result<Checked, AppError>` thuần, có unit test, hoặc dùng crate validate nếu đã thống nhất thêm.
- Không tin trường "ẩn" từ client: giá, trạng thái, chủ sở hữu luôn đọc lại từ DB.
- Phân trang: `limit` có giá trị tối đa (ví dụ `MAX_PAGE_SIZE`), giá trị lạ thì về mặc định hoặc 400, không bao giờ 500.

## 5. Giới hạn, timeout, CORS

- `RequestBodyLimitLayer` và `TimeoutLayer` áp cho **mọi** route (đặt ở `app()`). Route cần body lớn hơn (tải tệp) thì đặt giới hạn riêng cho route đó, không nâng giới hạn chung.
- Timeout trả 408. Truy vấn có thể lâu thì sửa truy vấn hoặc thêm index, không nâng timeout chung.
- CORS (`CorsLayer`): `allow_origin` là danh sách domain thật lấy từ `CORS_ORIGINS`, **không** `Any` hay phản chiếu `Origin`. Chỉ cho các method và header thực sự dùng.
- CORS không phải lớp bảo mật cho API: nó chỉ ràng trình duyệt. Mọi endpoint vẫn phải tự kiểm quyền.

## 6. Kiểm thử API

Mỗi endpoint mới có test trong `tests/` gọi thẳng router bằng `oneshot`:

- [ ] Trường hợp đúng: mã trạng thái, dạng JSON, dữ liệu đã ghi vào DB.
- [ ] Input sai: 400 với `{"error"}`.
- [ ] Không đủ quyền hoặc không phải chủ: 401/404.
- [ ] Chuyển trạng thái đua nhau: lần thứ hai trả 409.
- [ ] Header cần có (`x-request-id`, CORS cho domain đúng, không có CORS cho domain lạ).
