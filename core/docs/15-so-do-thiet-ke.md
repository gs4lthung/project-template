# Sơ đồ thiết kế

> Sơ đồ thật của dự án nằm ở [thiet-ke/](./thiet-ke/README.md). Vẽ hay cập nhật sơ đồ: skill `so-do` (có mẫu cho từng
> loại), hoặc làm tay theo tài liệu này.

## 1. Nguyên tắc

- **Sơ đồ là code:** viết bằng [Mermaid](https://mermaid.js.org) trong file markdown. GitHub tự vẽ khi xem file; sửa và
  review bằng diff trong PR như code. Không dùng file ảnh hay công cụ vẽ ngoài (không ai cập nhật, không diff được).
- **Mỗi sơ đồ trả lời một câu hỏi.** Quá khoảng 15 phần tử thì tách (theo tính năng, theo container) hoặc lên một mức
  trừu tượng cao hơn.
- **Đúng với code, không vẽ theo trí nhớ hay mong muốn.** Mỗi file ghi "Nguồn sự thật": đường dẫn code mà sơ đồ phản
  ánh (schema, migration, enum trạng thái, router, cấu hình deploy), để người sau kiểm lại được.
- Tên phần tử dùng đúng thuật ngữ trong code và trong sổ nghiệp vụ; nhãn hiển thị bằng tiếng Việt. Không dùng icon hay
  emoji trong nhãn: loại phần tử thể hiện bằng màu (lớp `person`, `internal`, `external`, `store`) và dòng phụ in
  nghiêng (_Người_, _Hệ thống ngoài_…), theo quy ước C4.
- Ghi mã quy tắc (`NV-…`), quyết định (`ADR-…`) ngay trên mũi tên hay ghi chú chỗ nó áp dụng.

## 2. Các loại sơ đồ

Ba lớp theo chuẩn C4 (bối cảnh → khối chạy → thành phần) cho kiến trúc, bổ sung các sơ đồ UML cho hành vi và dữ liệu.

| Loại                              | Trả lời câu hỏi                                                   | Bắt buộc khi                                          | File trong `docs/thiet-ke/`       |
| --------------------------------- | ----------------------------------------------------------------- | ----------------------------------------------------- | --------------------------------- |
| **C4 Context**                    | Hệ thống phục vụ ai, nói chuyện với hệ thống ngoài nào            | Luôn                                                  | `context.md`                      |
| **C4 Container**                  | Gồm những khối chạy riêng nào (web, API, DB, worker), nối ra sao  | Luôn                                                  | `container.md`                    |
| **C4 Component**                  | Bên trong một container chia module/tính năng thế nào             | Container có trên khoảng 5 tính năng                  | `component-<container>.md`        |
| **Deployment**                    | Chạy ở đâu (VPS, Cloudflare, DB), qua mạng nào, sao lưu ra sao    | Có môi trường thật                                    | `deployment.md`                   |
| **Use case**                      | Mỗi vai trò làm được gì                                           | Có từ 2 vai trò người dùng                            | `use-case.md`                     |
| **Domain model** (class)          | Các khái niệm nghiệp vụ và quan hệ, bội số                        | Từ 3 khái niệm nghiệp vụ liên quan nhau               | `domain.md`                       |
| **ERD**                           | Bảng, khóa, quan hệ trong DB                                      | Có DB                                                 | `erd.md`                          |
| **Data flow** + ranh giới tin cậy | Dữ liệu nhạy cảm đi qua đâu, chỗ nào vượt ranh giới tin cậy       | Có dữ liệu cá nhân, tiền, xác thực                    | `luong-du-lieu.md`                |
| **State machine**                 | Thực thể đi qua những trạng thái nào, chuyển nào bị cấm           | Thực thể có cột/enum trạng thái                       | `README.md` của thư mục tính năng |
| **Sequence**                      | Một luồng gọi qua các bên theo thứ tự nào, lỗi ở đâu xử lý ra sao | Luồng tiền, xác thực, gọi hệ thống ngoài, bất đồng bộ | `README.md` của thư mục tính năng |
| **Activity**                      | Quy trình nghiệp vụ có rẽ nhánh, nhiều vai trò, chờ duyệt         | Quy trình qua nhiều bước hoặc nhiều người             | `README.md` của thư mục tính năng |

**Sơ đồ của một tính năng nằm cạnh code của nó:** `README.md` trong thư mục tính năng (ví dụ `features/orders/README.md`,
`src/orders/README.md`) gồm mô tả ngắn, quy tắc NV áp dụng, và các sơ đồ state/sequence/activity của tính năng. Ai (người
hay AI) sửa tính năng đọc file này trước, và chỉ cần đọc trong thư mục đó, không phải lục `docs/`. `docs/thiet-ke/` chỉ
giữ sơ đồ toàn hệ thống (context, container, component, deployment, use case, domain, ERD, data flow).

## 3. Sơ đồ nối với phần còn lại

| Sơ đồ            | Dùng cho                                                                                                                    |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------- |
| State machine    | Ca test chuyển trạng thái (`docs/12` mục 3): mỗi mũi tên là một ca hợp lệ; cặp trạng thái **không** có mũi tên là ca bị cấm |
| Use case         | Ma trận quyền (`docs/12` mục 6): mỗi vai trò × hành động là một ca test được phép/bị chặn                                   |
| Data flow        | Rà soát bảo mật theo STRIDE (`docs/13`): mỗi chỗ vượt ranh giới tin cậy phải có kiểm quyền và validate                      |
| Sequence         | Luồng E2E và ca lỗi: mỗi bên ngoài có thể chậm, lỗi, trả sai dạng                                                           |
| ERD              | Migration (`docs/06`): sơ đồ đổi cùng PR với migration                                                                      |
| Domain model, NV | Sổ quy tắc nghiệp vụ (`docs/14`): ràng buộc trên sơ đồ ghi mã NV                                                            |

## 4. Khi nào phải cập nhật

Cập nhật **trong cùng PR** với thay đổi code (skill `hoan-tat` kiểm khi rà diff):

| Thay đổi                                                              | Sơ đồ                                   |
| --------------------------------------------------------------------- | --------------------------------------- |
| Thêm/bỏ hệ thống ngoài, dịch vụ, API đối tác, biến môi trường dịch vụ | Context, container, data flow           |
| Thêm/bỏ app, worker, DB, hàng đợi                                     | Container, deployment                   |
| Đổi nơi chạy, domain, reverse proxy, sao lưu                          | Deployment                              |
| Migration, đổi schema                                                 | ERD (và domain model nếu đổi khái niệm) |
| Thêm/sửa trạng thái hay chuyển trạng thái                             | State machine                           |
| Thêm vai trò, đổi quyền                                               | Use case                                |
| Đổi luồng tiền, xác thực, tích hợp ngoài                              | Sequence, data flow                     |

## 5. Xem và kiểm

- GitHub vẽ Mermaid trực tiếp khi mở file `.md`. Trong VS Code: tiện ích "Markdown Preview Mermaid Support". Thử nhanh
  một đoạn: [mermaid.live](https://mermaid.live).
- Sơ đồ không vẽ được (sai cú pháp) thì GitHub hiện lỗi thay cho sơ đồ: xem bản preview trên PR trước khi gộp.
