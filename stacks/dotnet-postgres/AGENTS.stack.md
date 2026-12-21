<!-- DOCS -->

| Cấu trúc project, Program.cs, cấu hình, luồng request | `docs/stack/architecture.md` |
| Viết C# | `docs/stack/csharp-standards.md` |
| Đụng tới database (EF Core, migration, PostgreSQL) | `docs/stack/database-standards.md` |
| Triển khai: Docker Compose, Caddy, Ubuntu, sao lưu | `docs/stack/deployment.md` |
| Header, secret, đăng nhập, log | `docs/stack/security.md` |
<!-- RULES -->

C# .NET 10: ASP.NET Core (minimal API) + EF Core + PostgreSQL, app Windows WPF, xUnit v3 + Testcontainers. Server chạy trong Docker Compose sau Caddy trên Ubuntu.

- Chiều phụ thuộc: `Server` → `Core`, `Desktop` → `Core`. `Core` là logic thuần: không tham chiếu ASP.NET Core, EF Core, WPF, không đọc giờ hệ thống (nhận `DateTimeOffset now` hoặc `TimeProvider`). Quy tắc dùng chung cho server và app Windows đặt ở `Core`, viết một lần.
- Tính năng đặt ở `src/Server/Features/<TenTinhNang>/` (endpoint, cấu hình EF, `README.md`), logic thuần của nó ở `src/Core/<TenTinhNang>/`. Kiểu chỉ dùng trong tính năng để `internal`.
- Warning là lỗi build (`TreatWarningsAsErrors`). Không `#pragma warning disable`, không `[SuppressMessage]`, không thêm mã vào `<NoWarn>` để cho qua; buộc phải dùng thì ghi lý do ngay cạnh.
- Mọi thay đổi schema là migration mới: `dotnet ef migrations add <Ten> --project src/Server`. Không sửa migration đã có trong `staging`.
- Test server cần Docker đang chạy (Testcontainers dựng PostgreSQL thật). Chỉ sửa `Core`: `dotnet test --project tests/Core.Tests` cho nhanh.
- Secret chỉ qua biến môi trường (`.env` trên máy chủ) hoặc `dotnet user-secrets` ở máy dev. `appsettings*.json` không chứa secret thật.
- Quy tắc chi tiết khi viết C#, endpoint, database nằm ở `.claude/rules/` (Claude tự nạp khi đụng file khớp) và `docs/stack/`.
