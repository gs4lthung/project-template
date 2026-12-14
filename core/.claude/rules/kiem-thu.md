---
paths:
  - "**/*.test.*"
  - "**/*.spec.*"
  - "tests/**"
  - "e2e/**"
---

# Khi viết hay sửa test

Công cụ, chỗ đặt file và lệnh chạy: `docs/stack/kiem-thu.md`. Quy chuẩn đầy đủ: `docs/12-quy-chuan-kiem-thu.md`. Thiết kế bảng ca trước khi viết: skill `thiet-ke-test`.

- Ca test theo cả blackbox (phân vùng, giá trị biên, bảng quyết định, chuyển trạng thái) và whitebox (mọi nhánh, nhánh lỗi).
- Mỗi bug có test regression, thấy đỏ trước khi sửa.
- Thao tác có kiểm quyền hoặc nhận input ngoài có ca bảo mật: ma trận quyền, truy cập dữ liệu của người khác, input sai.
- Mỗi ca đặt ở tầng thấp nhất kiểm được nó (unit → integration → E2E). Chỉ mock biên ngoài hệ thống.
- Test không phụ thuộc giờ thật hay thứ tự chạy: giờ hiện tại truyền vào hàm thuần.
- Không xóa, skip hay nới assert để test xanh: CI so số ca và chặn (`docs/12` mục 9).
