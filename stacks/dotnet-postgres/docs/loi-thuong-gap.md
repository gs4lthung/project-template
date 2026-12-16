# Lỗi thường gặp (stack dotnet-postgres)

> Lỗi chung của mọi stack: `docs/09-loi-thuong-gap.md`. Gặp lỗi mới mất trên 10 phút thì thêm vào đây.

## T1. `dotnet test` báo "Testing with VSTest target is no longer supported"

xUnit v3 chạy trên Microsoft Testing Platform. Với .NET 10 SDK, `dotnet test` phải bật chế độ này trong `global.json`
(`"test": { "runner": "Microsoft.Testing.Platform" }`, khung đã có). Không thêm lại `Microsoft.NET.Test.Sdk` hay
`xunit.runner.visualstudio`. Cú pháp lệnh cũng đổi: `dotnet test --project <đường dẫn>`, lọc bằng `--filter-method`.

## T2. Test server lỗi "Docker is either not running or misconfigured"

Testcontainers cần Docker đang chạy. Windows: mở Docker Desktop rồi chạy lại. Chỉ sửa `Core` thì chạy
`dotnet test --project tests/Core.Tests` (không cần Docker).

## T3. `CS0262: Partial declarations ... have conflicting accessibility modifiers` ở app WPF

WPF sinh phần `partial` của lớp trong XAML là `public`. Lớp trong `*.xaml.cs` (`App`, cửa sổ) cũng phải `public`.

## T4. `dotnet format --verify-no-changes` đỏ trên CI nhưng xanh ở máy

Thường do xuống dòng CRLF. `.gitattributes` của lõi ép LF; file tạo trước khi có `.gitattributes` vẫn CRLF trong
index: `git add --renormalize .` rồi commit.

## T5. Server không khởi động: "ConnectionStrings:Default is missing"

Ở máy dev, `dotnet run --project src/Server` tự đặt môi trường `Development` và đọc `appsettings.Development.json`.
Chạy file `.dll` trực tiếp thì không: đặt `ASPNETCORE_ENVIRONMENT=Development` hoặc biến `ConnectionStrings__Default`.

## T6. Build app WPF lỗi `NETSDK1100` trên Linux

Thiếu `EnableWindowsTargeting` (có trong `Directory.Build.props` của khung). Build được nhưng không chạy được app WPF
trên Linux; test logic của app đặt ở `Core.Tests`.
