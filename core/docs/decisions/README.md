# Quyết định kỹ thuật (ADR)

Mỗi quyết định kỹ thuật **khó đảo ngược hoặc dễ bị hỏi lại** là một file ngắn: chọn công nghệ, DB, cách xác thực, cách
triển khai, cấu trúc dữ liệu chính, chấp nhận một giới hạn, bỏ một hướng làm. Mục đích: năm năm sau người mới (hay AI
agent) biết **vì sao** chọn vậy và **đã cân nhắc những gì**, thay vì đoán rồi làm lại từ đầu.

## Quy tắc

- Tạo file `NNNN-ten-ngan.md` (số tăng dần, 4 chữ số) từ [0000-template.md](./0000-template.md), trong cùng PR với thay đổi.
  Trong code và tài liệu khác gọi là `ADR-NNNN`.
- Phần **các phương án đã loại và vì sao** là phần quan trọng nhất: không bỏ trống.
- Quyết định đã chấp nhận thì **không sửa nội dung**. Đổi ý thì viết ADR mới, ghi `Thay thế ADR-NNNN`, và sửa trạng thái
  ADR cũ thành `bị thay bởi ADR-MMMM`.
- Không viết ADR cho việc nhỏ, dễ đổi (tên biến, thư viện tiện ích thay được trong một buổi).

## Mục lục

| ADR | Quyết định | Trạng thái | Ngày |
| --- | ---------- | ---------- | ---- |
