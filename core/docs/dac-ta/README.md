# Đặc tả thay đổi

Mỗi yêu cầu không nhỏ (`docs/10` quy tắc 5) có một file `YC-<số>-<tên-ngắn>.md` viết **trước khi code**, theo mẫu trong skill `dac-ta` (`.claude/skills/dac-ta/SKILL.md`): Mục tiêu, Bối cảnh, Ràng buộc, Xong khi, Lát cắt, Quy tắc nghiệp vụ mới, Ngoài phạm vi. Dưới khoảng 200 dòng.

- Mục "Xong khi" là đầu vào cho test (skill `thiet-ke-test`) và cho review (subagent `reviewer`, `verifier`).
- Làm xong thì phần mô tả lâu dài vào `README.md` của tính năng; file đặc tả giữ lại làm lịch sử: người sau đọc để biết vì sao làm vậy.
- Đặc tả sai giữa chừng thì sửa đặc tả trước rồi mới làm khác.
