---
paths:
  - "src/Server/**"
  - "tests/Server.Tests/**"
---

# Khi sửa endpoint hay database

Chi tiết: `docs/stack/architecture.md`, `docs/stack/database-standards.md`, `docs/stack/security.md`.

- Endpoint là minimal API trong `src/Server/Features/<TenTinhNang>/`, đăng ký qua một hàm `Map<TenTinhNang>(this IEndpointRouteBuilder)`. Endpoint chỉ điều phối: kiểm quyền → validate → đọc → gọi hàm thuần ở `Core` → ghi → audit.
- Lỗi trả `ProblemDetails` (`Results.Problem`, `Results.ValidationProblem`); lỗi 500 không lộ chi tiết, nguyên nhân chỉ vào log.
- Input bind vào record có kiểu rồi validate ở biên, trước khi đụng DB. Không bind thẳng vào entity EF.
- Truy vấn qua EF Core LINQ hoặc `FromSql` có tham số. Không ghép chuỗi SQL (`FromSqlRaw` với chuỗi nối).
- Mọi thay đổi schema là migration mới (`dotnet ef migrations add <Ten> --project src/Server`). Không sửa migration đã vào `staging`.
- Nhiều lệnh ghi cùng một ý thì một `SaveChangesAsync` hoặc transaction ngắn; trong transaction không gọi mạng.
- Đọc không cần sửa thì `AsNoTracking()`. Danh sách luôn có giới hạn (`Take`), không trả cả bảng.
- Mỗi endpoint có ca test: thiếu/sai xác thực, sai vai trò, id của người khác, body sai kiểu, body quá giới hạn.
