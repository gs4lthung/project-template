---
name: hoan-tat
description: Hoàn tất một thay đổi — commit, đẩy nhánh, mở PR vào staging, theo dõi CI, báo cáo. Dùng ngay khi thay đổi đạt "định nghĩa xong" (AGENTS.md), không chờ người dùng bảo; cũng dùng khi người dùng nói "đẩy lên", "mở PR", "ship".
---

# Hoàn tất thay đổi

Chủ dự án muốn đoạn cuối này chạy tự động (quy tắc ở `docs/11` mục 5). Gộp PR và phát hành vẫn là quyền của chủ dự án: kết thúc ở bước báo cáo.

Lệnh của dự án đọc từ `stack.json` (`commands.check`, `commands.e2e`). Không tự đoán lệnh.

Mỗi lần kiểm tra và mỗi subagent đều tốn thời gian và token: kiểm sản phẩm cuối một lần, không chạy lại thứ máy đã kiểm (Stop hook đã chạy `commands.check`, CI chạy lại toàn bộ).

## 1. Cổng vào

Đạt khi tất cả đúng, tính trên trạng thái code **sau lần sửa cuối cùng**:

- Đang ở nhánh tính năng (`feat/…`, `fix/…`…). Đang ở `main`/`staging` thì tạo nhánh bằng `node scripts/git-flow.mjs start <loại> <tên>` trước (thay đổi chưa commit đi theo sang nhánh mới).
- Có test theo `docs/12` mục 10 cho phần vừa đổi (logic mới, bug đã sửa, thao tác có kiểm quyền). Thiếu thì chạy skill `thiet-ke-test` trước. CI chặn PR thiếu test hay làm yếu test (`check-tests`, `check-test-weakening`), không cần chạy lại ở máy.
- Tài liệu đi cùng code (`docs/15` mục 4, `docs/14`): quy tắc nghiệp vụ thêm/sửa đã vào `docs/14`; sơ đồ bị ảnh hưởng đã cập nhật (skill `so-do`); quyết định khó đảo ngược có ADR. `node scripts/check-docs.mjs` xanh (cũng chạy trong CI).
- `commands.check` xanh trên trạng thái hiện tại (Stop hook đã chạy và không chặn thì coi là xanh, không chạy lại).
- `commands.e2e` xanh nếu có sửa giao diện và dự án có khai báo lệnh này.
- Diff, commit và nội dung PR sắp viết không trái dòng nào trong `docs/16-so-thich.md` (hook đầu phiên đã đưa các dòng đó vào ngữ cảnh). Đối chiếu từng nhóm, kể cả tầng Thấp không gọi `reviewer`.
- Mọi yêu cầu làm trên nhánh này đã có trạng thái cuối trong `docs/10-nhat-ky-yeu-cau.md`, kể cả dòng YC của chính lần hoàn tất này. Dự án làm nhóm (`lamNhom` trong `stack.json`): bỏ bước này, yêu cầu là issue gắn ở tên nhánh, `ship` tự thêm `Closes #<issue>` vào PR (`docs/17`).
- Review độc lập theo tầng rủi ro (định nghĩa tầng ở `.github/pull_request_template.md`; diff đụng đường dẫn trong `.github/CODEOWNERS` là Cao). Subagent có ngữ cảnh sạch nên bắt được lỗi người viết bỏ sót, nhưng mỗi lần gọi tốn gần bằng một phiên làm việc, nên chỉ gọi khi rủi ro đáng giá:
  - **Thấp** (giao diện, chữ, tài liệu, refactor đã có test phủ): không gọi subagent.
  - **Vừa** (logic nghiệp vụ, API, truy vấn): gọi `reviewer` (đưa đường dẫn file `git diff origin/staging` trong scratchpad, mã YC, đặc tả `docs/dac-ta/` nếu có).
  - **Cao**: gọi song song `reviewer` và `verifier` (đưa mô tả thay đổi, đặc tả, luồng cần chạy thử).
  - Phát hiện mức `chặn` hoặc điều kiện "Xong khi" không đạt: sửa, rồi gọi lại **chỉ** subagent đã báo, **tối đa một lần**. Lần đó vẫn còn thì không lặp nữa: ghi vào mục "Cần người review xem kỹ" của PR. Phát hiện bạn không đồng ý cũng ghi vào đó kèm lý do.

Chưa đạt thì sửa cho đạt, không đi tiếp.

## 2. Commit

- Mỗi mã YC một commit khi thay đổi tách được theo file; không tách được thì một commit ghi đủ các mã.
- Thông điệp theo `docs/11` mục 4, kèm dòng ghi công tác giả mà phiên làm việc yêu cầu.
- `git add` từng đường dẫn cụ thể. Trước khi commit, `git diff --cached --name-only` không có file bí mật (file env thật, khóa, token).

Đạt khi `git status --porcelain` rỗng.

## 3. Đẩy và mở PR

1. `node scripts/git-flow.mjs ship`: gộp `origin/staging` mới nhất vào nhánh, chạy `commands.check` nếu có gộp, đẩy nhánh, mở PR vào `staging` hoặc cập nhật PR đang mở.
   - **Có xung đột:** `ship` dừng và liệt kê file. Tự giải quyết theo `docs/11` mục 5 (giữ ý của cả hai bên; migration tạo lại, không sửa tay; giữ dòng của cả hai bên trong `docs/10`, `docs/14`), `git add` từng file, `git commit --no-edit`, chạy lại `ship`. Chỉ dừng hỏi chủ dự án khi hai bên đổi cùng một quy tắc nghiệp vụ, quyền hay dữ liệu theo hai cách khác nhau.
   - `commands.check` đỏ sau khi gộp: sửa gốc lỗi, commit, chạy lại `ship`. Gộp có đổi code đáng kể (không chỉ tài liệu) thì gọi lại subagent theo tầng rủi ro ở bước 1 cho phần gộp.
2. Viết lại tiêu đề và nội dung PR bằng `gh pr edit <url> --title … --body-file <file trong scratchpad>`:
   - Tiêu đề theo dạng commit, có các mã YC.
   - Nội dung theo các mục của `.github/pull_request_template.md`: đổi gì và vì sao (mỗi YC một đoạn); tầng rủi ro (theo bước 1; có `reviewer` thì lấy theo nó); bằng chứng (lệnh và kết quả thật của `commands.check`, e2e, báo cáo `verifier` nếu có); bảng ca test (`docs/12` mục 8); phương án đã cân nhắc và loại bỏ; điều **chưa** kiểm tra được; chỗ cần người review xem kỹ (gồm phát hiện của `reviewer` chưa xử lý, và xung đột đã tự giải quyết: file nào, giữ gì của mỗi bên); dòng ghi công cuối PR mà phiên làm việc yêu cầu. Bỏ các comment hướng dẫn của mẫu.

Đạt khi có link PR và nội dung PR khớp với các commit.

## 4. Theo dõi CI

Chạy `gh pr checks <url> --watch` ở chế độ nền, chờ thông báo khi xong (không hỏi lại liên tục).

- Đỏ: đọc log (`gh run view <id> --log-failed`), sửa gốc lỗi, quay lại bước 1. Lỗi mới thì ghi `docs/09`.
- Đạt khi mọi check xanh, hoặc lỗi nằm ngoài nhánh này (ví dụ thiếu secret trên GitHub) và đã ghi rõ trong báo cáo.

## 5. Đề xuất cải tiến

Mặc định chỉ ghi những gì **chính lần làm việc này** để lộ ra, không quét thêm repo: công cụ hỏng, bước thủ công lặp lại, tài liệu lệch code, lỗi mất trên 10 phút (đã ghi `docs/09` chưa). Không có gì thì bỏ qua mục này.

Rà soát rộng chỉ khi chủ dự án yêu cầu ("rà soát dự án", "đề xuất cải tiến"); nguồn thêm: checklist thiết lập ở `docs/13` mục 13, mục [Ghi nhớ] ở `docs/09` (có thể nâng thành [Tự động] bằng lint/test/hook), mục chưa làm trong tài liệu của stack.

Mỗi đề xuất phải được đối chiếu với code hiện tại (tài liệu có thể đã cũ; mục đã làm thì bỏ). Đề xuất sửa hay bỏ code cũ thì trước hết nêu **lý do người viết trước làm vậy** (tra theo `docs/14` mục "Trước khi xóa hay sửa"), rồi mới nói vì sao nó không còn đúng; không tìm ra lý do thì ghi rõ và để chủ dự án quyết. Đề xuất thêm công nghệ thì ưu tiên thứ phổ biến (`AGENTS.md` mục "Cách làm"). Tối đa **5** đề xuất có tác động lớn nhất, xếp theo rủi ro giảm được. Mỗi đề xuất gồm: vấn đề kèm bằng chứng (`file:dòng` hoặc mục tài liệu), vì sao đáng làm, cách làm, công sức (nhỏ / vừa / lớn).

Đây là đề xuất: chỉ làm khi chủ dự án chọn.

## 6. Báo cáo

Bằng tiếng Việt, ngắn gọn: link PR, trạng thái CI, điều chưa kiểm tra được, rồi danh sách đề xuất đánh số (nếu có) để chủ dự án chọn.
