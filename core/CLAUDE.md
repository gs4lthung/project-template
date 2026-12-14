@AGENTS.md

## Riêng cho Claude Code

- Luôn trả lời người dùng bằng **tiếng Việt**.
- Hook trong `.claude/settings.json` tự format và lint file vừa sửa, theo lệnh khai báo trong `stack.json`. Có lỗi thì sửa ngay, không bỏ qua.
- Trước khi báo hoàn thành một thay đổi code, chạy `commands.check` (trong `stack.json`) và báo kết quả thật.
- Viết hoặc thiết kế test (tính năng mới, sửa bug, người dùng hỏi về test case) thì dùng skill `thiet-ke-test`: lập bảng ca blackbox, whitebox, regression, bảo mật, hiệu năng rồi viết test theo `docs/12`.
- Vẽ hoặc cập nhật sơ đồ (người dùng hỏi, hoặc thay đổi thuộc bảng `docs/15` mục 4) thì dùng skill `so-do`: đối chiếu code thật, Mermaid, không icon.
- Thay đổi đạt "định nghĩa xong" thì chạy ngay skill `hoan-tat` (commit, đẩy, mở PR, theo dõi CI, rà soát và đề xuất cải tiến).
