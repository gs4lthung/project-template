@AGENTS.md

## Riêng cho Claude Code

- Luôn trả lời người dùng bằng **tiếng Việt**.
- Hook trong `.claude/settings.json` tự format và lint file vừa sửa, theo lệnh khai báo trong `stack.json`. Có lỗi thì sửa ngay, không bỏ qua.
- Trước khi báo hoàn thành một thay đổi code, chạy `commands.check` (trong `stack.json`) và báo kết quả thật.
- Thay đổi đạt "định nghĩa xong" thì chạy ngay skill `hoan-tat` (commit, đẩy, mở PR, theo dõi CI, rà soát và đề xuất cải tiến).
