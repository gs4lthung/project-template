# Đóng góp cho template

## Báo lỗi, đề xuất tính năng

Mở issue bằng một trong hai mẫu ở tab **Issues → New issue**: **Báo lỗi** hoặc **Đề xuất tính năng**. Issue trống bị
tắt để đủ thông tin cần duyệt.

## Quy trình duyệt

| Nhãn               | Nghĩa                                                          |
| ------------------ | -------------------------------------------------------------- |
| `pending-approval` | Mẫu tự gắn khi tạo. Chủ repo chưa xem.                         |
| `approved`         | Chủ repo đồng ý làm. Chỉ issue có nhãn này mới được nhận.      |
| _(đóng)_           | Không làm: đóng kèm lý do (`wontfix`, `duplicate`, `invalid`). |

Chủ repo duyệt: bỏ `pending-approval`, gắn `approved` (hoặc đóng issue). Cần hỏi thêm thì comment, giữ `pending-approval`.

## Mở PR

1. Chờ issue có `approved`. PR cho issue chưa duyệt có thể bị đóng.
2. Fork, tạo nhánh `<loai>/<ten>` (ví dụ `fix/init-gitignore`, `feat/stack-go`), không đẩy thẳng `main`.
3. Chạy `node --test tools/*.test.mjs`; đụng stack thì chạy `node tools/test-stack.mjs <stack>`.
4. Mở PR vào `main`, ghi `Closes #<số issue>` trong mô tả. Chủ repo review và gộp.

Thêm stack mới: xem `stacks/_mau/README.md`.
