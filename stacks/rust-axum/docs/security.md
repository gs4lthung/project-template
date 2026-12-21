# Bảo mật khi triển khai (stack rust-axum)

> Nguyên tắc chung (không tin client, mặc định từ chối, quyền tối thiểu, thất bại thì đóng, dữ liệu cá nhân, ứng phó sự cố) ở `docs/13-security-standards.md`. Tài liệu này ghi cách làm cụ thể trên Axum + SQLx + VPS.

## 1. Kiểm quyền

- Kiểm quyền bằng **extractor** (`AuthUser`, `AdminUser` implement `FromRequestParts`): handler có tham số này thì không thể chạy khi chưa đăng nhập. Extractor đặt trước `Json<...>` trong danh sách tham số để không đọc body của request chưa xác thực.
- Không dựa vào việc route "không ai biết": mọi route ghi hoặc đọc dữ liệu riêng đều có extractor quyền.
- **Quyền sở hữu nằm trong câu SQL** (`WHERE id = ? AND owner_id = ?`), kiểm số dòng; không thấy thì trả 404 thay vì 403 để không lộ bản ghi tồn tại.
- Token, session: so sánh giá trị bí mật bằng so sánh thời gian hằng (crate `subtle` hoặc tương đương), không dùng `==`. Lưu băm của token trong DB, không lưu token thô.

## 2. Đầu vào

- Mọi input qua struct có kiểu + validate (`api-standards.md` mục 4). Chuỗi có giới hạn độ dài bằng hằng số có tên.
- `RequestBodyLimitLayer` cho mọi route; body quá lớn bị chặn trước khi deserialize.
- `TimeoutLayer` cho mọi route; request treo không giữ tài nguyên mãi.
- Không ghép SQL bằng `format!` (`database-standards.md` mục 5).
- Tệp tải lên (nếu có): giới hạn cỡ riêng cho route đó, kiểm loại thật theo byte đầu, lưu với tên ngẫu nhiên ngoài thư mục code, không phục vụ lại với `Content-Type` do người dùng khai báo.

## 3. CORS và header

- CORS chỉ liệt kê domain thật (`CORS_ORIGINS`), không `Any`, không phản chiếu `Origin`. Bật `allow_credentials` chỉ khi dùng cookie, và khi đó tuyệt đối không mở rộng danh sách origin.
- API trả JSON nên header bảo mật tối thiểu (đặt ở Caddy hoặc bằng `SetResponseHeaderLayer` của tower-http):

| Header                      | Giá trị                                  |
| --------------------------- | ---------------------------------------- |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains`    |
| `X-Content-Type-Options`    | `nosniff`                                |
| `Referrer-Policy`           | `no-referrer`                            |
| `Cache-Control`             | `no-store` cho phản hồi có dữ liệu riêng |

- Ẩn thông tin phiên bản không cần thiết: `/health` chỉ trả `status` và `version` của ứng dụng, không trả thông tin máy chủ, đường dẫn, biến môi trường.

## 4. Chống lạm dụng và rate limit

- Endpoint công khai có ghi dữ liệu (form liên hệ, đăng ký `leads`…) phải có giới hạn số lần.
- **IP thật**: sau Caddy, IP client nằm ở header `X-Forwarded-For` do **Caddy đặt**. Chỉ tin header này khi kết nối đến từ `127.0.0.1` (proxy của mình); ứng dụng không nghe cổng công khai nên điều kiện này đúng khi triển khai như `deployment.md`. Không tin header này nếu server mở thẳng ra Internet.
- Một tiến trình duy nhất nên bộ đếm trong bộ nhớ (ví dụ `tower_governor`) dùng được cho chặn dồn dập ngắn hạn; mất khi khởi động lại. Giới hạn theo giờ, theo ngày thì đếm dòng trong DB (theo IP đã băm, có index `(ip_hash, created_at)`).
- IP lưu dạng **HMAC-SHA256 có salt bí mật**, không lưu IP thô. IPv6 giới hạn theo dải /64.
- Thông báo khi bị chặn chung chung (429), không nói trúng luật nào.

## 5. Log

- **Không bao giờ ghi vào log**: dữ liệu cá nhân, IP thô, token, cookie, header `Authorization`, body request, secret.
- `TraceLayer` mặc định log method, đường dẫn, mã trạng thái, thời gian. Không bật log header hay body. Query string có thể chứa dữ liệu nhạy cảm: không đưa token, email vào query.
- Lỗi DB chỉ log trong `AppError::into_response` (`tracing::error!(error = %err, ...)`); client chỉ nhận `"internal error"`. `sqlx::Error` không chứa giá trị bind, nhưng thông điệp ràng buộc (`UNIQUE constraint failed: leads.email`) lộ tên bảng, cột: không bao giờ trả cho client.
- Mỗi request có `x-request-id` (trả cho client, có trong log) để đối chiếu mà không cần log dữ liệu cá nhân.

## 6. Secret

- Secret chỉ ở biến môi trường: `.env` ở máy, `EnvironmentFile` (systemd) hoặc `env_file` (Docker Compose) trên VPS. File `.env` trên VPS quyền `600`, chủ là user chạy dịch vụ.
- `.gitignore` và `.dockerignore` chặn `.env`. `.env.example` chỉ chứa giá trị giả; thêm secret mới thì thêm dòng giả vào `.env.example` cùng PR.
- Đọc secret một lần trong `Config::from_env()`. Kiểu chứa secret không `derive(Debug)` in ra giá trị (tự viết `Debug` che đi, hoặc dùng crate `secrecy`), để `tracing` hay `{:?}` không lỡ in ra.
- Tạo khóa bằng `openssl rand -base64 32`. Lộ secret: thay giá trị mới trên VPS, khởi động lại dịch vụ. Lộ trong commit thì bắt buộc thay; xóa khỏi lịch sử Git không thay thế được.

## 7. Máy chủ và phụ thuộc

- Ứng dụng nghe `127.0.0.1`; chỉ 22, 80, 443 mở ra ngoài. SSH bằng khóa, tắt đăng nhập mật khẩu và root.
- Chạy bằng user không phải root, hạn chế quyền ghi (systemd `ProtectSystem=strict`, `ReadWritePaths`; Docker `USER app`).
- Cập nhật bản vá hệ điều hành và image cơ sở định kỳ (build lại image để lấy `debian:stable-slim` mới).
- `cargo audit` (hoặc `cargo deny check advisories`) chạy trong CI để bắt crate có lỗ hổng đã công bố. `Cargo.lock` được commit, build bằng `--locked`.
- GitHub Actions: action ghim theo commit SHA kèm chú thích phiên bản, workflow khai báo `permissions: contents: read`. Quét secret (ví dụ gitleaks) trên mỗi PR.

## 8. Checklist mỗi PR (phần riêng của stack)

- [ ] Handler mới có extractor quyền, hoặc kiểm chủ sở hữu trong SQL?
- [ ] Input qua struct có kiểu, chuỗi có giới hạn độ dài, giá trị lạ không gây 500?
- [ ] Không `format!` ghép SQL, không `unwrap` trong handler?
- [ ] Lỗi 500 không lộ chi tiết; log không có dữ liệu cá nhân, token, body?
- [ ] Endpoint công khai mới có rate limit?
- [ ] Origin mới trong CORS là domain thật?
- [ ] Secret mới đọc qua `Config`, có dòng giả trong `.env.example`, không in ra bằng `Debug`?
