# Quy chuẩn database (stack dotnet-postgres)

## 1. Schema và migration

- Một `AppDbContext` cho cả server. Mỗi tính năng có lớp `IEntityTypeConfiguration<T>` trong `Server/Features/<TinhNang>/`; `ApplyConfigurationsFromAssembly` tự nạp.
- Thêm migration: `dotnet ef migrations add <TenMoTa> --project src/Server`. Đọc file sinh ra trước khi commit (EF có thể sinh lệnh xóa cột khi đổi tên).
- Không sửa hay xóa migration đã vào `staging`: tạo migration mới. Đổi tên cột, đổi kiểu theo kiểu expand → contract: thêm cột mới, chép dữ liệu, bản sau mới bỏ cột cũ.
- Tên bảng, cột: `snake_case` trong PostgreSQL (`UseSnakeCaseNamingConvention()` của `EFCore.NamingConventions` nếu cần truy vấn SQL tay nhiều); khóa chính `id`.

## 2. Kiểu dữ liệu

| Dữ liệu           | Kiểu C#                   | Kiểu PostgreSQL                                               |
| ----------------- | ------------------------- | ------------------------------------------------------------- |
| Thời điểm         | `DateTimeOffset` UTC      | `timestamp with time zone`                                    |
| Ngày              | `DateOnly`                | `date`                                                        |
| Tiền              | `long` (xu)               | `bigint`                                                      |
| Trạng thái        | `enum`                    | `text` (`HasConversion<string>()`), đọc được khi truy vấn tay |
| Chuỗi có giới hạn | `string` + `HasMaxLength` | `varchar(n)`                                                  |

## 3. Truy vấn

- LINQ của EF Core hoặc `FromSql($"... {thamSo}")` (tự thành tham số). Không `FromSqlRaw` với chuỗi ghép.
- Đọc không sửa: `AsNoTracking()`. Chỉ lấy cột cần (`Select` sang record). Danh sách luôn có `Take`.
- Tránh N+1: `Include` hoặc một truy vấn `Select` lồng; kiểm số truy vấn trong integration test khi thêm danh sách lớn.
- Index cho cột lọc và sắp xếp thường dùng (`HasIndex`), khai báo trong cấu hình EF để vào migration.

## 4. Ghi và đồng thời

- Một thao tác nghiệp vụ = một `SaveChangesAsync` (EF bọc transaction). Nhiều bước cần transaction thì `BeginTransactionAsync`, ngắn, không gọi mạng bên trong.
- Hai người sửa cùng bản ghi: dùng concurrency token (`xmin` của PostgreSQL: `UseXminAsConcurrencyToken()`), bắt `DbUpdateConcurrencyException` và trả 409.
- Chuyển trạng thái bằng `ExecuteUpdateAsync` có điều kiện trạng thái cũ, rồi kiểm số dòng bị ảnh hưởng.

## 5. Sao lưu và khôi phục

- `pg_dump` theo lịch, chép ra ngoài máy chủ (`deployment.md` mục 5). Không chép thẳng thư mục dữ liệu khi PostgreSQL đang chạy.
- Thử khôi phục định kỳ vào một database tạm rồi chạy server trỏ vào đó.
