# Báo lỗ hổng bảo mật

**Đừng mở issue công khai** cho lỗ hổng bảo mật: issue ai cũng đọc được.

Báo kín qua tab **Security → Report a vulnerability** của repo
(https://github.com/gs4lthung/project-template/security/advisories/new). Chỉ chủ repo đọc được.

Nên ghi:

- Phần bị ảnh hưởng (init, update, hook, script, CI, stack nào).
- Cách tái hiện và tác động (lộ secret, chạy lệnh tùy ý, vượt hook bảo vệ nhánh…).
- Phiên bản template (`version` trong `.template.json` hoặc commit).

Template do một người duy trì, không cam kết thời hạn cố định: chủ repo cố gắng phản hồi trong 14 ngày. Lỗ hổng
được vá xong mới công bố.

Phạm vi: chính template (lõi, stack, init/update). Lỗi trong dự án bạn dựng từ template mà không do template gây ra
thì báo cho chủ dự án đó.
