---
paths:
  - "**/*.cs"
  - "**/*.csproj"
  - "**/*.xaml"
---

# Khi viết C#

Chi tiết: `docs/stack/csharp-standards.md`.

- Nullable bật, warning là lỗi. Không `!` (null-forgiving) để cho qua: kiểm null hoặc đổi kiểu. Không `#pragma warning disable`, `[SuppressMessage]`, thêm vào `<NoWarn>`; buộc phải dùng thì ghi lý do ngay cạnh.
- `Core` không tham chiếu ASP.NET Core, EF Core, WPF; không gọi `DateTime.Now`/`UtcNow` (nhận `DateTimeOffset now` hoặc `TimeProvider`). Thời gian là `DateTimeOffset` UTC.
- Kiểu chỉ dùng trong một tính năng để `internal`; chỉ phần tính năng khác được dùng mới `public`. Lớp không kế thừa thì `sealed`.
- Kiểu mạnh: id và giá trị nghiệp vụ là `readonly record struct` (`OrderId`, `Money`), trạng thái là `enum`. Tiền là `long` xu hoặc `decimal`, không `double`.
- Hàm async nhận và truyền `CancellationToken`. Không `.Result`, `.Wait()`, `async void` (trừ event handler WPF).
- Lỗi nghiệp vụ dự đoán được trả về kết quả có kiểu, không ném exception để điều khiển luồng.
- Test xUnit v3: tên phương thức đọc như câu (`Split_needs_at_least_one_part`). Test kiểm một quy tắc BR đặt mã vào `DisplayName`: `[Fact(DisplayName = "BR-012: ...")]`.
