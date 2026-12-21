# Kiểm thử của stack

> Quy chuẩn chung (thiết kế ca, tầng test, ca bảo mật): `docs/12-testing-standards.md`. File này chỉ ghi công cụ, chỗ đặt
> file và lệnh chạy của stack. Skill `test-design` đọc file này trước khi viết test.

| Loại                         | Đặt ở                                                                                      | Công cụ, lệnh                                                                                                                                    |
| ---------------------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Unit (logic thuần)           | `tests/Core.Tests/<TinhNang>/`                                                             | xUnit v3; `dotnet test --project tests/Core.Tests` (nhanh, không cần Docker)                                                                     |
| Integration (HTTP + DB thật) | `tests/Server.Tests/<TinhNang>/`                                                           | `WebApplicationFactory<Program>` + Testcontainers PostgreSQL (`PostgresFixture`): mỗi test gọi `postgres.CreateApp()` để có database trống riêng |
| Smoke                        | `tests/Server.Tests/HealthTests.cs`; sau deploy: `curl -fsS https://<domain>/health/ready` | `dotnet test --project tests/Server.Tests --filter-method "*Health*"`                                                                            |
| Sanity (lọc nhanh)           |                                                                                            | `dotnet test --project <project> --filter-method "*<một phần tên>*"`                                                                             |
| Thuộc tính (property)        | Cạnh unit test của module thuần                                                            | FsCheck (`FsCheck.Xunit.v3`, thêm khi có logic nghiệp vụ đầu tiên)                                                                               |
| Mutation                     | `tests/Core.Tests/stryker-config.json`                                                     | Stryker.NET; `cd tests/Core.Tests && dotnet stryker` (runner `mtp`). CI chạy hằng tuần (`.github/workflows/mutation.yml`)                        |
| Tải                          | Ngoài repo test, ghi kết quả vào PR hoặc `docs/`                                           | k6 hoặc `bombardier` vào bản `dotnet run -c Release`, không vào production                                                                       |

- **Cần Docker đang chạy** cho `tests/Server.Tests` (và vì thế cho `commands.check`). Hook Stop chỉ chạy `Core.Tests` nên không cần Docker.
- Test kiểm một quy tắc nghiệp vụ ghi mã BR vào `DisplayName` để `scripts/check-docs.mjs` thấy: `[Fact(DisplayName = "BR-012: đơn từ 2 triệu giảm 10%")]`.
- Ca bảo mật là integration test: mỗi endpoint có ca thiếu/sai xác thực, sai vai trò, truy cập id của người khác, body sai kiểu, body quá 64 KB; lỗi phải là `application/problem+json` đúng mã, không lộ chi tiết.
- Code thuần nhận giờ hiện tại làm tham số (`DateTimeOffset now` hoặc `TimeProvider`; test dùng `FakeTimeProvider`). Test không phụ thuộc giờ thật hay thứ tự chạy (xUnit chạy các lớp test song song).
- Hủy test đang chạy: truyền `TestContext.Current.CancellationToken` vào mọi lệnh async (analyzer xUnit1051 nhắc).
- **Lặp nhanh khi đang sửa** (chỉ chạy `commands.check` một lần ở cuối): `dotnet watch test --project tests/Core.Tests`.
