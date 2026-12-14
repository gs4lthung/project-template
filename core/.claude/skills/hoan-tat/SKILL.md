---
name: hoan-tat
description: Hoàn tất một thay đổi — commit, đẩy nhánh, mở PR vào staging, theo dõi CI, rồi rà soát thiếu sót của dự án và đề xuất cải tiến. Dùng ngay khi thay đổi đạt "định nghĩa xong" (AGENTS.md), không chờ người dùng bảo; cũng dùng khi người dùng nói "đẩy lên", "mở PR", "ship".
---

# Hoàn tất thay đổi

Chủ dự án muốn đoạn cuối này chạy tự động (quy tắc ở `docs/11` mục 5). Gộp PR và phát hành vẫn là quyền của chủ dự án: kết thúc ở bước báo cáo.

Lệnh của dự án đọc từ `stack.json` (`commands.check`, `commands.e2e`). Không tự đoán lệnh.

## 1. Cổng vào

Đạt khi tất cả đúng, tính trên trạng thái code **sau lần sửa cuối cùng**:

- Đang ở nhánh tính năng (`feat/…`, `fix/…`…). Đang ở `main`/`staging` thì tạo nhánh bằng `node scripts/git-flow.mjs start <loại> <tên>` trước (thay đổi chưa commit đi theo sang nhánh mới).
- Có test theo `docs/12` mục 10 cho phần vừa đổi (logic mới, bug đã sửa, thao tác có kiểm quyền). Thiếu thì chạy skill `thiet-ke-test` trước. Kiểm nhanh: `node scripts/check-tests.mjs origin/staging` và `node scripts/check-test-weakening.mjs origin/staging` (không xóa/skip test, không tắt lint; cả hai cũng chạy trong CI).
- Tài liệu đi cùng code (`docs/15` mục 4, `docs/14`): quy tắc nghiệp vụ thêm/sửa đã vào `docs/14`; sơ đồ bị ảnh hưởng đã cập nhật (skill `so-do`); quyết định khó đảo ngược có ADR. `node scripts/check-docs.mjs` xanh (cũng chạy trong CI).
- `commands.check` xanh.
- `commands.e2e` xanh nếu có sửa giao diện và dự án có khai báo lệnh này.
- Mọi yêu cầu làm trên nhánh này đã có trạng thái cuối trong `docs/10-nhat-ky-yeu-cau.md`, kể cả dòng YC của chính lần hoàn tất này.
- Review và kiểm chứng độc lập (bỏ qua khi thay đổi chỉ là chữ hay tài liệu): ghi `git diff origin/staging` ra file trong scratchpad, rồi gọi song song subagent `reviewer` (đưa đường dẫn diff, mã YC, đặc tả `docs/dac-ta/` nếu có) và `verifier` (đưa mô tả thay đổi, đặc tả, luồng cần chạy thử). Phát hiện mức `chặn` hoặc điều kiện "Xong khi" không đạt thì sửa rồi quay lại đầu bước này. Phát hiện bạn không đồng ý thì ghi vào mục "Cần người review xem kỹ" của PR kèm lý do.

Chưa đạt thì sửa cho đạt, không đi tiếp.

## 2. Commit

- Mỗi mã YC một commit khi thay đổi tách được theo file; không tách được thì một commit ghi đủ các mã.
- Thông điệp theo `docs/11` mục 4, kèm dòng ghi công tác giả mà phiên làm việc yêu cầu.
- `git add` từng đường dẫn cụ thể. Trước khi commit, `git diff --cached --name-only` không có file bí mật (file env thật, khóa, token).

Đạt khi `git status --porcelain` rỗng.

## 3. Đẩy và mở PR

1. `node scripts/git-flow.mjs ship`: đẩy nhánh, mở PR vào `staging` hoặc cập nhật PR đang mở.
2. Viết lại tiêu đề và nội dung PR bằng `gh pr edit <url> --title … --body-file <file trong scratchpad>`:
   - Tiêu đề theo dạng commit, có các mã YC.
   - Nội dung theo các mục của `.github/pull_request_template.md`: đổi gì và vì sao (mỗi YC một đoạn); tầng rủi ro (lấy theo `reviewer`; diff đụng đường dẫn trong `.github/CODEOWNERS` là Cao); bằng chứng (lệnh và kết quả thật của `commands.check`, e2e, báo cáo `verifier`); bảng ca test (`docs/12` mục 8); phương án đã cân nhắc và loại bỏ; điều **chưa** kiểm tra được; chỗ cần người review xem kỹ (gồm phát hiện của `reviewer` chưa xử lý); dòng ghi công cuối PR mà phiên làm việc yêu cầu. Bỏ các comment hướng dẫn của mẫu.

Đạt khi có link PR và nội dung PR khớp với các commit.

## 4. Theo dõi CI

Chạy `gh pr checks <url> --watch` ở chế độ nền và làm bước 5 trong lúc chờ.

- Đỏ: đọc log (`gh run view <id> --log-failed`), sửa gốc lỗi, quay lại bước 1. Lỗi mới thì ghi `docs/09`.
- Đạt khi mọi check xanh, hoặc lỗi nằm ngoài nhánh này (ví dụ thiếu secret trên GitHub) và đã ghi rõ trong báo cáo.

## 5. Rà soát và đề xuất cải tiến

Tìm thiếu sót **có bằng chứng**, nguồn theo thứ tự:

1. Diff của PR so với `origin/staging`: lỗi, ca biên, test còn thiếu cho đúng phần vừa đổi.
2. Những gì lần làm việc này để lộ ra: công cụ hỏng, bước thủ công lặp lại, tài liệu lệch code.
3. Sổ khoảng trống đã có: checklist thiết lập ở `docs/13` mục 13 (bảo mật), mục [Ghi nhớ] ở `docs/09` (có thể nâng thành [Tự động] bằng lint/test/hook), mục chưa làm trong tài liệu của stack.

Mỗi đề xuất phải được đối chiếu với code hiện tại (tài liệu có thể đã cũ; mục đã làm thì bỏ). Đề xuất sửa hay bỏ code cũ thì trước hết nêu **lý do người viết trước làm vậy** (tra theo `docs/14` mục "Trước khi xóa hay sửa"), rồi mới nói vì sao nó không còn đúng; không tìm ra lý do thì ghi rõ và để chủ dự án quyết. Đề xuất thêm công nghệ thì ưu tiên thứ phổ biến (`AGENTS.md` mục "Cách làm"). Chọn **3–5** đề xuất có tác động lớn nhất, xếp theo rủi ro giảm được. Mỗi đề xuất gồm: vấn đề kèm bằng chứng (`file:dòng` hoặc mục tài liệu), vì sao đáng làm, cách làm, công sức (nhỏ / vừa / lớn).

Đây là đề xuất: chỉ làm khi chủ dự án chọn.

## 6. Báo cáo

Bằng tiếng Việt, ngắn gọn: link PR, trạng thái CI, điều chưa kiểm tra được, rồi danh sách đề xuất đánh số để chủ dự án chọn.
