# Sở thích của chủ dự án

Gu và cách làm chủ dự án muốn, rút ra từ những lần họ sửa hay chọn. Mục đích: AI agent (và người mới) làm đúng ý ngay từ đầu, không phải sửa lại cùng một chỗ ở mỗi phiên.

## Cách dùng

- Hook đầu phiên (`scripts/hooks/after-compact.mjs`) đưa mọi dòng quy tắc dưới đây vào ngữ cảnh của agent khi mở phiên, sau `/clear` và sau khi nén hội thoại; `reviewer` và skill `hoan-tat` đối chiếu diff với chúng. Đọc lại cả file trước khi làm tính năng mới, giao diện, hay viết đặc tả (skill `dac-ta`).
- Chủ dự án sửa theo kiểu "không, tôi muốn X hơn", hoặc chọn một phương án giữa nhiều phương án, mà điều đó còn đúng cho lần sau: thêm một dòng vào đúng nhóm bên dưới, kèm lý do nếu họ nói. Hỏi lại nếu không chắc đó là sở thích chung hay chỉ cho lần này.
- Quy tắc chủ dự án nêu thì ghi ở đây, không chỉ vào trí nhớ riêng của agent: trí nhớ đó chỉ có trên một máy, người khác và CI không thấy. Mỗi dòng ngắn (hook in nguyên dòng vào mọi phiên).
- Điều kiểm được bằng máy (lint, test, script `check-*` trong CI) thì đưa vào công cụ thay vì ghi ở đây: một quy tắc bị quên lần thứ hai là dấu hiệu nên chuyển thành kiểm tra. Quy tắc nghiệp vụ ghi ở `docs/14`, không ghi ở đây.
- Dòng nào không còn đúng thì xóa, không để mâu thuẫn.

## Giao diện

- <ví dụ: tối giản, nhiều khoảng trắng; không dùng icon trang trí; giống phong cách trang X>

## Chữ và cách diễn đạt

- <ví dụ: thông báo ngắn, xưng "bạn"; nút ghi động từ ("Lưu", không phải "OK")>

## Tính năng và phạm vi

- <ví dụ: ưu tiên chạy được sớm hơn đầy đủ; không thêm đăng nhập bằng mạng xã hội nếu chưa được hỏi>

## Code và công cụ

- <ví dụ: không thêm thư viện cho việc vài dòng code làm được>

## Cách làm việc với chủ dự án

- Câu trả lời của chủ dự án nhiều khi còn mơ hồ: không rõ thì hỏi lại bằng các cách hiểu cụ thể, không tự đoán. Câu nào chủ dự án quên trả lời thì giữ lại và nhắc lại, không tự chọn thay.
- <ví dụ: hỏi trắc nghiệm có gợi ý; báo cáo ngắn, kết quả trước, chi tiết sau>
