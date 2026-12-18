@AGENTS.md

## Riêng cho Claude Code

- Trả lời người dùng bằng ngôn ngữ họ đang viết (mặc định **tiếng Việt**). Dự án có người dùng nói ngôn ngữ khác thì ghi rõ trong `AGENTS.md` ngôn ngữ nào dùng cho code, chữ hiển thị và tài liệu.
- Hook trong `.claude/settings.json` tự format và lint file vừa sửa, theo lệnh khai báo trong `stack.json`. Có lỗi thì sửa ngay, không bỏ qua.
- Báo hoàn thành một thay đổi code thì kèm kết quả thật của `commands.check` (lệnh và kết quả, không chỉ "đã pass"). Đã có kết quả xanh trên đúng trạng thái code hiện tại (của bạn hay của hook Stop) thì không chạy lại.
- Hook Stop chạy `commands.stopCheck` khi bạn định dừng mà còn thay đổi chưa commit; đỏ thì bạn bị chặn lại để sửa. Sửa đúng gốc lỗi, không xóa hay skip test, không tắt lint (CI cũng chặn việc này, `docs/12` mục 9).
- Một số lệnh bị chặn hẳn bởi deny rule trong `.claude/settings.json` (đẩy ép, đẩy thẳng `main`/`staging`, `--no-verify`, gộp PR, đọc file env). Bị chặn thì dừng và báo người dùng, không tìm đường vòng (`docs/13` mục 14).
- Yêu cầu không nhỏ (làm từ đầu, nhiều file, đổi nghiệp vụ, dữ liệu hay quyền, còn mơ hồ) thì dùng skill `dac-ta` trước khi code: nhắc lại điều đã hiểu, hỏi bằng công cụ hỏi có lựa chọn (phương án đề xuất đứng đầu), ghi `docs/dac-ta/YC-<số>-*.md` có mục "Xong khi" kiểm được.
- Quy tắc chi tiết theo vùng file ở `.claude/rules/` (giao diện, database, ngôn ngữ, test) được tự nạp khi bạn đọc hay sửa file khớp `paths:`. Quy tắc mới chỉ đúng cho một vùng file thì thêm vào đó, không thêm vào `AGENTS.md`.
- Subagent `reviewer` (chỉ đọc, đối chiếu diff với đặc tả, NV, bảo mật) và `verifier` (chạy kiểm tra và luồng thật, thu bằng chứng) ở `.claude/agents/`; skill `hoan-tat` gọi chúng theo tầng rủi ro (Thấp: không gọi; Vừa: `reviewer`; Cao: cả hai). Đừng tự thêm vòng tự kiểm hay subagent ngoài chỗ đó: tốn token mà không tăng độ đúng.
- Viết hoặc thiết kế test (tính năng mới, sửa bug, người dùng hỏi về test case) thì dùng skill `thiet-ke-test`: lập bảng ca blackbox, whitebox, regression, bảo mật, hiệu năng rồi viết test theo `docs/12`.
- Vẽ hoặc cập nhật sơ đồ (người dùng hỏi, hoặc thay đổi thuộc bảng `docs/15` mục 4) thì dùng skill `so-do`: đối chiếu code thật, Mermaid, không icon.
- Thay đổi đạt "định nghĩa xong" thì chạy ngay skill `hoan-tat` (commit, đẩy, mở PR, theo dõi CI, báo cáo).
