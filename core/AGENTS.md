# Hướng dẫn cho AI agent: {{TEN_DU_AN}}

Quy tắc cho mọi agent (và người) làm việc trong repo này. File này chỉ ghi điều không tự suy ra được từ code; chi tiết nằm ở `docs/`. Điều máy đã chặn (lint, hook, CI, deny rule) chỉ nhắc một dòng.

## Đọc khi cần

| Khi                                               | Đọc                                                             |
| ------------------------------------------------- | --------------------------------------------------------------- |
| Viết hay sửa code                                 | `docs/06-quy-chuan-code.md`                                     |
| Gặp lỗi (trước khi sửa)                           | `docs/09-loi-thuong-gap.md`, `docs/stack/loi-thuong-gap.md`     |
| Viết test                                         | `docs/12-quy-chuan-kiem-thu.md`, `docs/stack/kiem-thu.md`       |
| Đụng tới quyền, input, dữ liệu cá nhân, secret    | `docs/13-quy-chuan-bao-mat.md`                                  |
| Đổi nghiệp vụ (mã NV)                             | `docs/14-quy-tac-nghiep-vu.md`                                  |
| Sửa một tính năng                                 | `README.md` trong thư mục của tính năng                         |
| Nhánh, commit, PR                                 | `docs/11-quy-trinh-git.md`                                      |
| Nhiều người cùng làm (`lamNhom` trong stack.json) | `docs/17-lam-viec-nhom.md`                                      |
| Sơ đồ, quyết định kỹ thuật (ADR), đặc tả          | `docs/15-so-do-thiet-ke.md`, `docs/quyet-dinh/`, `docs/dac-ta/` |
| Làm tính năng mới, giao diện                      | `docs/16-so-thich.md` (gu của chủ dự án)                        |

<!-- STACK:DOCS -->

## Lệnh

Lệnh thật nằm trong `stack.json` (`commands.install`, `dev`, `check`, `e2e`): đọc ở đó, không đoán. Git: `node scripts/git-flow.mjs start <loại> <tên>` (nhánh từ `staging`), `ship` (đẩy nhánh, mở PR vào `staging`), `release` (PR `staging` → `main`).

## Cách làm

- Mỗi yêu cầu thay đổi: thêm một dòng vào đầu `docs/10-nhat-ky-yeu-cau.md` (trạng thái `đang làm`) **trước khi làm**, xong thì cập nhật. Dự án làm nhóm: yêu cầu là issue thay cho `docs/10`, và trước khi sửa chạy `node scripts/git-flow.mjs ai-dang-lam <file|hàm>`; người khác đang sửa cùng hàm thì dừng, báo người dùng (`docs/17`). Yêu cầu không nhỏ hay làm từ đầu thì viết đặc tả trước (`docs/dac-ta/`): nhắc lại điều đã hiểu, hỏi trắc nghiệm có phương án đề xuất, làm lát đầu tiên rồi dừng cho chủ dự án xem.
- Yêu cầu hay câu trả lời của chủ dự án hiểu được theo nhiều cách cho ra kết quả khác nhau: hỏi lại bằng các cách hiểu cụ thể ("ý bạn là (a) … hay (b) …?"), không tự đoán rồi làm. Câu đã hỏi mà chưa được trả lời thì giữ lại và nhắc lại ở tin nhắn kế tiếp, không tự chọn thay.
- Chủ dự án sửa theo kiểu "tôi muốn X hơn" mà còn đúng cho lần sau: ghi vào `docs/16-so-thich.md`.
- Quy tắc nghiệp vụ là hàm thuần (không I/O, giờ hiện tại truyền vào) có unit test. Vỏ ngoài theo thứ tự: kiểm quyền → validate → đọc → hàm thuần → ghi (transaction nếu nhiều lệnh) → audit.
- Code của một tính năng nằm chung một thư mục cùng test và `README.md`. Trước khi sửa, đọc bản đồ tính năng (`docs/thiet-ke/README.md`) để tìm đúng chỗ. Tính năng khác chỉ dùng qua phần công khai của nó (máy chặn import vào bên trong); cần đụng tính năng khác thì nói rõ vì sao.
- Sửa bug: viết test tái hiện, thấy đỏ, rồi mới sửa. Thao tác có kiểm quyền thì có ca bảo mật.
- Code cũ trông thừa hay lạ: tìm lý do trước (mã NV/YC/ADR trong comment, `git log -S`, `git blame`, `docs/09`). Đề xuất đổi phải nêu được lý do ban đầu; không tìm ra thì hỏi chủ dự án.
- Chọn công nghệ phổ biến; thứ ít phổ biến phải có ADR. Dependency mới: nói lý do, kiểm tra đúng tên, lượt dùng, người bảo trì.
- Comment giải thích _vì sao_. Quy tắc nghiệp vụ không hiển nhiên ghi mã: `// NV-012: <vì sao>`. Code tiếng Anh, chữ hiển thị và comment nghiệp vụ tiếng Việt.
- Làm đúng phạm vi yêu cầu, chọn giải pháp đơn giản nhất.

## Không được làm

- Tắt lint, ép kiểu cho qua, xóa hay skip test để xanh (CI chặn).
- `--no-verify`, đọc file env hay khóa riêng, đổi remote. Lệnh bị chặn thì báo người dùng, không đi đường vòng.
- Đặt secret trong code hay commit. Sửa migration đã chạy (tạo migration mới). Nối chuỗi để tạo truy vấn.
- Commit thẳng `main`/`staging`, tự gộp PR.
- Ghi file có chữ tiếng Việt có dấu bằng shell (`sed`, heredoc, `node -e`, `echo >`): dùng Edit/Write (`docs/09` W1).

## Định nghĩa xong

1. `commands.check` xanh, đã chạy thử luồng bị ảnh hưởng; sửa giao diện thì `commands.e2e` xanh.
2. Logic mới có test (ca biên, nhánh lỗi); bug có test regression; thao tác có kiểm quyền có ca bảo mật.
3. Đã đi checklist bảo mật (`docs/13` mục 12).
4. Docs theo kịp: nghiệp vụ → `docs/14`, sơ đồ → `docs/thiet-ke/` hoặc `README.md` của tính năng, quyết định khó đảo ngược → ADR; `node scripts/check-docs.mjs` xanh. Lỗi mới mất trên 10 phút → thêm vào `docs/09`.
5. Cập nhật trạng thái trong `docs/10` (làm nhóm: PR có `Closes #<issue>`, `ship` tự thêm).
6. Tự hoàn tất, không chờ bảo: commit → `node scripts/git-flow.mjs ship` → theo dõi CI → báo cáo (`docs/11` mục 5).

## Stack

<!-- STACK:RULES -->
