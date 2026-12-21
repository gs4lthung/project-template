# Sơ đồ thiết kế: {{PROJECT_NAME}}

Sơ đồ của dự án, viết bằng Mermaid (GitHub tự vẽ khi mở file). Quy chuẩn: [15-design-diagrams.md](../15-design-diagrams.md).
Vẽ hay cập nhật: skill `diagram`.

Đọc theo thứ tự: context → container → deployment → các sơ đồ còn lại khi cần. Tình trạng: `mẫu` (chưa phản ánh dự án)
· `đúng với code` (kèm commit hoặc REQ lần kiểm gần nhất).

## Sơ đồ toàn hệ thống

| Sơ đồ        | File                             | Tình trạng                                       |
| ------------ | -------------------------------- | ------------------------------------------------ |
| C4 Context   | [context.md](./context.md)       | Mẫu: thay bằng người dùng và hệ thống ngoài thật |
| C4 Container | [container.md](./container.md)   | Theo khung của stack: cập nhật khi thêm khối     |
| Deployment   | [deployment.md](./deployment.md) | Theo khung của stack: điền domain, nơi chạy thật |

Thêm sơ đồ toàn hệ thống mới (component, use case, domain, ERD, data flow) thì thêm một dòng vào bảng này.

## Bản đồ tính năng

Đọc bảng này trước khi sửa để biết tính năng nằm ở đâu và đụng tới những gì, thay vì lục cả repo. Chi tiết (BR áp
dụng, sơ đồ state, sequence, activity) ở `README.md` trong thư mục của từng tính năng, cạnh code.

Thêm hay đổi tên thư mục `features/<tên>/` thì thêm hay sửa dòng ở đây trong cùng PR: `node scripts/check-docs.mjs`
báo lỗi khi thư mục tính năng chưa có dòng hoặc chưa có `README.md`. Cột "Dùng tính năng" ghi tính năng khác mà nó gọi
(chỉ qua phần công khai, `docs/06`).

| Tính năng | Thư mục | Làm gì | Dùng tính năng | Sơ đồ trong README |
| --------- | ------- | ------ | -------------- | ------------------ |
