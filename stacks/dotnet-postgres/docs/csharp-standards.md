# Quy chuẩn C# (stack dotnet-postgres)

> Bổ sung cho `docs/06-coding-standards.md`. Máy đã chặn phần lớn (analyzer, `.globalconfig`, `dotnet format`); file này
> ghi điều máy không chặn được và lý do của luật.

## 1. Kiểu và null

- Nullable bật cho mọi project. `string?` nghĩa là có thể thiếu; không dùng `!` để tắt cảnh báo, kiểm null hoặc đổi kiểu.
- Id và giá trị nghiệp vụ dùng `readonly record struct` có kiểm tra trong constructor (`OrderId`, `Money`, `ContainerNumber`): không truyền nhầm id này vào chỗ id kia.
- Trạng thái là `enum`; `switch` expression trên enum phải xử lý đủ mọi giá trị (analyzer CS8509 báo thiếu).
- Tiền: `long` xu (như `Money`) hoặc `decimal`. Không `double`, `float`.
- Thời gian: `DateTimeOffset` lưu UTC, chỉ đổi múi giờ khi hiển thị. Ngày không có giờ: `DateOnly`.

## 2. Hàm và lớp

- Lớp không thiết kế để kế thừa thì `sealed`. Kiểu chỉ dùng trong tính năng thì `internal`.
- Constructor chính (`class X(IDep dep)`) cho dịch vụ nhận phụ thuộc qua DI.
- Hàm thuần ở `Core` là `static` hoặc phương thức của kiểu giá trị; không nhận `DbContext`, `HttpContext`, `ILogger`.
- Lỗi nghiệp vụ dự đoán được (hết chỗ, sai trạng thái) trả về kết quả có kiểu (ví dụ `record Rejected(string Reason)`); exception dành cho lỗi lập trình và lỗi hạ tầng.

## 3. Async

- Mọi hàm I/O là `async Task`/`ValueTask`, nhận `CancellationToken` và truyền tiếp (CA2016 là lỗi).
- Không `.Result`, `.Wait()`, `async void` (trừ event handler WPF). Không `Task.Run` trong ASP.NET Core để "chạy nền": dùng `BackgroundService`.

## 4. Ứng dụng WPF

- Code trong `*.xaml.cs` chỉ gán dữ liệu và chuyển sự kiện; quyết định (khi nào báo động, tính giờ) gọi hàm ở `Core`.
- Lớp sinh từ XAML là `public` (WPF sinh phần `partial` là `public`).
- Gọi API bằng một `HttpClient` dùng chung; không chặn luồng giao diện (`await`, không `.Result`).

## 5. Không được

- `#pragma warning disable`, `[SuppressMessage]`, thêm mã vào `<NoWarn>` để cho qua. Luật sai cho cả dự án thì sửa `.globalconfig` kèm lý do trong PR.
- `dynamic`, reflection để gọi code của chính dự án, `unsafe`.
- Đọc `Environment.GetEnvironmentVariable` hay `IConfiguration` ngoài `Program.cs` và lớp options.
