# Bảo mật (stack dotnet-postgres)

> Nguyên tắc chung: `docs/13-security-standards.md`. File này ghi cách làm trên ASP.NET Core.

## 1. Đăng nhập và phân quyền

- Chưa có endpoint cần đăng nhập trong khung. Khi thêm: dùng thư viện chính chủ (`Microsoft.Identity.Web` cho tài khoản Microsoft/Entra ID, hoặc ASP.NET Core Identity), không tự viết.
- Mặc định từ chối: `builder.Services.AddAuthorizationBuilder().SetFallbackPolicy(...RequireAuthenticatedUser())`; endpoint công khai (health) ghi rõ `.AllowAnonymous()`.
- Quyền theo vai trò dùng policy có tên (`.RequireAuthorization("Manager")`), không kiểm chuỗi vai trò rải rác trong endpoint.
- Kiểm quyền theo dữ liệu (bản ghi này có thuộc người này không) nằm trong endpoint, trước khi đọc chi tiết.

## 2. Input và lỗi

- Body tối đa 64 KB (`MaxRequestBodySize` trong `Program.cs`); endpoint upload cần hơn thì đặt riêng cho endpoint đó.
- Bind vào record có kiểu, validate ở biên, trả `Results.ValidationProblem`.
- Lỗi 500 qua `UseExceptionHandler` + `ProblemDetails`: không trả stack trace hay thông báo của exception cho client.

## 3. Header

- Server đặt `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store` (`SecurityHeaders.cs`). HSTS đặt ở Caddy.
- Sau Caddy: `UseForwardedHeaders` để server biết IP và scheme thật. Chỉ tin header từ gateway của mạng Compose (`ForwardedHeaders__KnownProxies`, `docker-compose.yml` cố định subnet `172.30.250.0/24`, gateway `.1`): request của Caddy qua cổng `127.0.0.1:8080` đi vào container từ địa chỉ đó. Container khác (`db`) có địa chỉ khác nên không giả được IP hay `https`. Không đặt biến này (máy dev, test) thì chỉ tin loopback. Đổi subnet thì đổi cả gateway và biến (`ForwardedHeadersSetup.cs`, `ForwardedHeadersTests.cs`).
- Có giao diện web: thêm `Content-Security-Policy` phù hợp, chống CSRF (antiforgery) cho form dùng cookie.

## 4. Secret

- Không secret trong `appsettings*.json`, code hay image. Production: `.env` (quyền 600) qua `env_file`. Máy dev: `dotnet user-secrets` (project Server đã có `UserSecretsId`).
- Mật khẩu PostgreSQL trong `appsettings.Development.json` chỉ dùng cho container dev trên `127.0.0.1`, không phải secret.
- Khóa API của dịch vụ ngoài (Microsoft Graph, nhà cung cấp khác): biến môi trường, đọc qua lớp options, không ghi vào log.

## 5. Log

- Không log mật khẩu, token, nội dung email, dữ liệu cá nhân. Log id, không log cả đối tượng.
- `Microsoft.EntityFrameworkCore.Database.Command` để mức `Warning` ở production (mặc định trong `appsettings.json`) để không lộ tham số truy vấn; không bật `EnableSensitiveDataLogging` ngoài máy dev.

## 6. Phụ thuộc

- `NuGetAudit` (trong `Directory.Build.props`) làm `dotnet restore` đỏ khi có gói, kể cả gói gián tiếp, có lỗ hổng từ mức moderate.
- `.github/workflows/audit.yml` kiểm lại hằng tuần dù code không đổi. Dependabot mở PR nâng gói vào `staging`.
