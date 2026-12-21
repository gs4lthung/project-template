# Kiến trúc kỹ thuật (stack dotnet-postgres)

> Bổ sung cho `docs/06-coding-standards.md` (kiến trúc chung: Functional Core / Imperative Shell, chia theo tính năng).
> Tài liệu này ghi phần riêng của stack.

## 1. Nguyên tắc

1. **Một server, một database.** Không thêm dịch vụ, hàng đợi, cache khi chưa có số đo hay yêu cầu nghiệp vụ thật.
2. **Logic thuần ở `Core`**, dùng chung cho server và app Windows: quy tắc viết một lần, test một lần.
3. **Cấu hình đọc một lần khi khởi động**, thiếu thì dừng ngay với lỗi rõ ràng.
4. **Warning là lỗi.** `commands.check` xanh nghĩa là không còn warning nào.

## 2. Công nghệ

| Lớp         | Công nghệ                                  | Ghi chú                                                                   |
| ----------- | ------------------------------------------ | ------------------------------------------------------------------------- |
| Ngôn ngữ    | C# (bản mới nhất của SDK), .NET 10 (LTS)   | `global.json` ghim SDK 10.0.x                                             |
| Web         | ASP.NET Core minimal API                   | `ProblemDetails` cho lỗi, health check                                    |
| Database    | PostgreSQL 18                              | Chạy trong Docker Compose cùng server                                     |
| Truy cập DB | EF Core + Npgsql                           | Migration C# trong `src/Server/Migrations/`                               |
| App Windows | WPF (`net10.0-windows`)                    | Build được trên Linux nhờ `EnableWindowsTargeting`, chỉ chạy trên Windows |
| Kiểm thử    | xUnit v3 trên Microsoft Testing Platform   | `WebApplicationFactory` + Testcontainers (PostgreSQL thật)                |
| Phân tích   | Roslyn analyzers `latest-recommended`      | `.globalconfig` đặt mức của từng luật                                     |
| Triển khai  | Docker Compose trên Ubuntu, Caddy lo HTTPS | `deployment.md`                                                           |

## 3. Cấu trúc

```
<ten-ma>.slnx              # solution, tên theo tên mã của dự án
Directory.Build.props       # cấu hình chung mọi project (nullable, warning là lỗi, analyzer, audit gói)
Directory.Packages.props    # phiên bản gói, một chỗ duy nhất
.globalconfig               # mức của luật style/analyzer
src/
├─ Core/                    # logic thuần: không ASP.NET Core, EF Core, WPF, I/O, giờ hệ thống
│  └─ Orders/               # một thư mục mỗi tính năng: hàm thuần, kiểu giá trị
├─ Server/
│  ├─ Program.cs            # khởi động, đăng ký dịch vụ và endpoint, không chứa logic
│  ├─ Data/AppDbContext.cs  # DbContext duy nhất
│  ├─ Migrations/           # do dotnet ef sinh ra
│  └─ Features/Orders/      # endpoint, cấu hình EF, truy vấn, README.md của tính năng
└─ Desktop/                 # app WPF: chỉ hiển thị và gọi API; quyết định nằm ở Core
tests/
├─ Core.Tests/              # unit test cho Core
└─ Server.Tests/            # integration test qua HTTP thật + PostgreSQL thật
```

- Chiều phụ thuộc: `Server` → `Core`, `Desktop` → `Core`. `Core` không tham chiếu project nào khác.
- Kiểu chỉ dùng trong một tính năng để `internal`. Tính năng khác chỉ gọi phần `public` (thường là hàm `Map<TenTinhNang>` và vài kiểu dữ liệu). `scripts/check-boundaries.mjs` chỉ quét JS/TS, nên với C# ranh giới dựa vào `internal` và review.
- Thêm một API mới: kiểu và hàm thuần ở `Core/<TinhNang>/` có test → entity và cấu hình EF ở `Server/Features/<TinhNang>/` → migration → endpoint → đăng ký trong `Program.cs` → integration test.

## 4. Khởi động và tắt

Thứ tự trong `Program.cs`:

1. Đọc cấu hình (appsettings → biến môi trường); thiếu `ConnectionStrings:Default` thì dừng.
2. Đăng ký `AppDbContext`, health check, `ProblemDetails`, forwarded headers (Caddy), giới hạn body 64 KB.
3. Middleware: forwarded headers → exception handler → status code pages → security headers → endpoint.
4. `Database:MigrateOnStartup` (mặc định `true`, cho dev và test): chạy migration trước khi nhận request. Production tắt: lệnh `migrate` (`src/Server/Data/MigrateCommand.cs`) chạy trong container riêng bằng user chủ database, server dùng login giới hạn `<tên mã>_app` và chỉ kiểm schema lúc khởi động (`SchemaCheck`): thiếu migration thì dừng.
5. `RunAsync`: Docker gửi SIGTERM thì ASP.NET Core ngừng nhận request mới, chờ request đang chạy xong (mặc định 30 giây).

## 5. Cấu hình

| Khóa (biến môi trường)                                     | Mặc định                            | Ghi chú                                                                                                                           |
| ---------------------------------------------------------- | ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `ConnectionStrings:Default` (`ConnectionStrings__Default`) | dev: `appsettings.Development.json` | Production: server dùng login `<tên mã>_app` với `APP_DB_PASSWORD`; chỉ container `migrate` dùng user chủ với `POSTGRES_PASSWORD` |
| `Database:MigrateOnStartup`                                | `true`                              | Compose đặt `false` cho server: container `migrate` làm việc này                                                                  |
| `Database:AppPassword` (`APP_DB_PASSWORD` trong `.env`)    | trống                               | Chỉ container `migrate`: mật khẩu login `<tên mã>_app`, ít nhất 32 ký tự                                                          |
| `ASPNETCORE_HTTP_PORTS`                                    | `8080` (trong Docker)               | Cổng chỉ map ra `127.0.0.1`                                                                                                       |
| `ForwardedHeaders:KnownProxies`                            | Compose: `172.30.250.1`             | IP được tin header `X-Forwarded-*` (gateway của mạng Compose, tức Caddy); trống thì chỉ loopback                                  |
| `ASPNETCORE_ENVIRONMENT`                                   | `Production`                        | `Development` ở máy dev (`dotnet run` tự đặt)                                                                                     |
| `Logging:LogLevel:Default`                                 | `Information`                       | Không để `Debug` ở production                                                                                                     |

- Cấu hình mới: một lớp options có kiểu (`builder.Services.AddOptions<T>().BindConfiguration("...").ValidateOnStart()`), thêm vào `.env.example` cùng PR. Không đọc `IConfiguration` rải rác trong endpoint.

## 6. Health check

| Đường dẫn       | Kiểm gì                | Dùng cho                                     |
| --------------- | ---------------------- | -------------------------------------------- |
| `/health`       | Tiến trình còn trả lời | `HEALTHCHECK` của Docker, theo dõi từ ngoài  |
| `/health/ready` | Database trả lời được  | Kiểm sau deploy, cảnh báo khi DB mất kết nối |
