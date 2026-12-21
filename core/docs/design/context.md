# C4 Context: {{PROJECT_NAME}}

> **Mẫu** từ template: thay người dùng và hệ thống ngoài bằng của dự án, rồi đổi tình trạng trong
> [README](./README.md). Câu hỏi sơ đồ trả lời: hệ thống phục vụ ai, phụ thuộc vào hệ thống ngoài nào.

```mermaid
flowchart LR
  customer["Khách hàng<br/><i>Người dùng</i><br/>Xem và gửi yêu cầu"]
  admin["Quản trị viên<br/><i>Người dùng nội bộ</i><br/>Quản lý dữ liệu"]
  system["{{PROJECT_NAME}}<br/><i>Hệ thống đang xây</i>"]
  email["Dịch vụ email<br/><i>Hệ thống ngoài</i>"]
  payment["Cổng thanh toán<br/><i>Hệ thống ngoài</i>"]

  customer -->|"Dùng qua trình duyệt (HTTPS)"| system
  admin -->|"Quản trị (HTTPS, đăng nhập)"| system
  system -->|"Gửi thông báo (API)"| email
  system -->|"Tạo giao dịch, nhận webhook"| payment

  classDef person fill:#08427b,stroke:#052e56,color:#fff
  classDef internal fill:#1168bd,stroke:#0b4884,color:#fff
  classDef external fill:#8a8a8a,stroke:#5c5c5c,color:#fff
  class customer,admin person
  class system internal
  class email,payment external
```

| Phần tử         | Vai trò                | Ghi chú (quy tắc BR, ADR, dữ liệu nhạy cảm đi qua) |
| --------------- | ---------------------- | -------------------------------------------------- |
| Khách hàng      | Người dùng công khai   |                                                    |
| Quản trị viên   | Người dùng nội bộ      |                                                    |
| Dịch vụ email   | Hệ thống ngoài (ví dụ) | Xóa nếu không dùng                                 |
| Cổng thanh toán | Hệ thống ngoài (ví dụ) | Xóa nếu không dùng                                 |

**Nguồn sự thật:** biến môi trường của dịch vụ ngoài (`.env.example`), code gọi API ngoài, `docs/13` (danh sách dịch vụ
bên thứ ba).
