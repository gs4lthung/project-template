# Sơ đồ thiết kế: {{TEN_DU_AN}}

Sơ đồ của dự án, viết bằng Mermaid (GitHub tự vẽ khi mở file). Quy chuẩn: [15-so-do-thiet-ke.md](../15-so-do-thiet-ke.md).
Vẽ hay cập nhật: skill `so-do`.

Đọc theo thứ tự: context → container → deployment → các sơ đồ còn lại khi cần. Tình trạng: `mẫu` (chưa phản ánh dự án)
· `đúng với code` (kèm commit hoặc YC lần kiểm gần nhất).

## Sơ đồ toàn hệ thống

| Sơ đồ        | File                             | Tình trạng                                       |
| ------------ | -------------------------------- | ------------------------------------------------ |
| C4 Context   | [context.md](./context.md)       | Mẫu: thay bằng người dùng và hệ thống ngoài thật |
| C4 Container | [container.md](./container.md)   | Theo khung của stack: cập nhật khi thêm khối     |
| Deployment   | [deployment.md](./deployment.md) | Theo khung của stack: điền domain, nơi chạy thật |

Thêm sơ đồ toàn hệ thống mới (component, use case, domain, ERD, data flow) thì thêm một dòng vào bảng này.

## Sơ đồ của từng tính năng

Sơ đồ state, sequence, activity của một tính năng nằm ở `README.md` trong thư mục code của tính năng đó, cạnh code.

| Tính năng | README | Sơ đồ có trong đó |
| --------- | ------ | ----------------- |
