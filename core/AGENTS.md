# Hướng dẫn cho AI agent: {{TEN_DU_AN}}

Quy tắc chung cho mọi AI agent (và người) làm việc trong repo này. Quy tắc riêng của công nghệ đang dùng nằm ở mục "Quy tắc của stack".

## Đọc trước khi làm

| Khi làm việc về                                    | Đọc                                                                |
| -------------------------------------------------- | ------------------------------------------------------------------ |
| **Quy chuẩn code (bắt buộc)**                      | `docs/06-quy-chuan-code.md`                                        |
| **Sổ tay lỗi thường gặp (đọc trước khi làm)**      | `docs/09-loi-thuong-gap.md`                                        |
| **Nhật ký yêu cầu thay đổi (ghi mỗi yêu cầu mới)** | `docs/10-nhat-ky-yeu-cau.md`                                       |
| Nhánh Git, commit, PR, phát hành                   | `docs/11-quy-trinh-git.md`                                         |
| **Quy chuẩn kiểm thử (bắt buộc khi viết test)**    | `docs/12-quy-chuan-kiem-thu.md`                                    |
| **Quy chuẩn bảo mật (bắt buộc)**                   | `docs/13-quy-chuan-bao-mat.md`                                     |
| **Quy tắc nghiệp vụ đang hiệu lực (mã NV)**        | `docs/14-quy-tac-nghiep-vu.md`                                     |
| Sơ đồ: quy chuẩn / sơ đồ của dự án                 | `docs/15-so-do-thiet-ke.md`, `docs/thiet-ke/`                      |
| Quyết định kỹ thuật và lý do (ADR)                 | `docs/quyet-dinh/`                                                 |
| Đặc tả của thay đổi lớn (vì sao làm vậy)           | `docs/dac-ta/`                                                     |
| **Sửa một tính năng**                              | `README.md` trong thư mục của tính năng (mô tả, quy tắc NV, sơ đồ) |

<!-- STACK:DOCS -->

## Lệnh

Lệnh của dự án **không** ghi cứng ở đây mà nằm trong `stack.json`:

| Khóa               | Việc                                                    |
| ------------------ | ------------------------------------------------------- |
| `commands.install` | Cài đặt                                                 |
| `commands.dev`     | Chạy ở máy                                              |
| `commands.check`   | Format + lint + typecheck + test. Xanh rồi mới báo xong |
| `commands.e2e`     | Test đầu cuối (khi dự án có)                            |

Đọc `stack.json` để biết lệnh thật trước khi chạy. Không tự đoán lệnh.

Lệnh git:

```bash
node scripts/git-flow.mjs start <loại> <tên>   # tạo nhánh từ staging
node scripts/git-flow.mjs ship                 # đẩy nhánh + mở/cập nhật PR vào staging
node scripts/git-flow.mjs release              # mở PR staging → main
```

## Nhật ký yêu cầu (bắt buộc)

Mỗi khi người dùng yêu cầu thay đổi (tính năng, giao diện, nghiệp vụ, thương hiệu, quy trình): **thêm một dòng vào đầu bảng `docs/10-nhat-ky-yeu-cau.md` trước khi làm** (trạng thái `đang làm`), làm xong thì cập nhật trạng thái, nhánh và kết quả. Quy tắc ghi ở đầu file đó.

## Quy tắc bắt buộc

**Kiến trúc** (Functional Core / Imperative Shell, chia theo tính năng, chi tiết ở `docs/06`):

- Quy tắc nghiệp vụ là hàm thuần (không I/O, không đọc giờ hệ thống bên trong), có unit test.
- Vỏ ngoài lo I/O theo thứ tự: kiểm quyền → validate input → đọc dữ liệu → gọi hàm thuần → ghi (transaction nếu nhiều lệnh ghi) → audit.
- Code của một tính năng nằm cùng một chỗ, không gom theo loại file: một thư mục chứa code, test và `README.md` (mô tả, quy tắc NV áp dụng, sơ đồ state/sequence của tính năng). Sửa tính năng nào thì chỉ đọc và sửa trong thư mục đó; cần đụng tính năng khác thì nói rõ vì sao.

**Hàm:** tối đa 3 tham số (nhiều hơn thì dùng object), không dùng tham số cờ boolean, mỗi hàm làm một việc, return sớm, số "ma thuật" phải đặt tên.

**Đặt tên:** code bằng tiếng Anh; chữ hiển thị và comment nghiệp vụ bằng tiếng Việt; file `kebab-case`.

**Kiểu dữ liệu:** không ép kiểu hay dùng cú pháp "cho qua" để né lỗi của trình kiểm tra kiểu. Sửa đúng gốc lỗi.

**Dữ liệu:** mọi thay đổi schema đều qua migration; migration an toàn theo kiểu expand → contract; nhiều lệnh ghi thì dùng transaction; không nối chuỗi để tạo truy vấn.

**Bảo mật** (chi tiết ở `docs/13`): mọi thao tác đều kiểm tra quyền ở server; mọi input đều được validate; không trả dữ liệu cá nhân khi không cần; thao tác nhạy cảm ghi audit; secret **không bao giờ** nằm trong code hay commit.

**Kiểm thử** (chi tiết ở `docs/12`): ca test thiết kế theo cả blackbox (phân vùng, giá trị biên, bảng quyết định, chuyển trạng thái) và whitebox (mọi nhánh, nhánh lỗi); mỗi bug có test regression, thấy đỏ trước khi sửa; thao tác có kiểm quyền hoặc input ngoài có ca bảo mật (ma trận quyền, truy cập dữ liệu người khác); mỗi ca ở tầng thấp nhất kiểm được nó (unit → integration → E2E); chỉ mock biên ngoài hệ thống.

**Comment:** giải thích _vì sao_, không giải thích _làm gì_. Không để code đã comment lại. Code hiện thực quy tắc nghiệp vụ không hiển nhiên thì ghi mã: `// NV-012: <vì sao>`.

**Code cũ: tìm lý do trước khi phán xét.** Mặc định người viết trước có lý do (một quy tắc nghiệp vụ, một lỗi đã gặp, một giới hạn của nền tảng lúc đó). Trước khi chê, xóa hay viết lại đoạn code trông thừa hoặc lạ: tra mã NV/YC/ADR trong comment, `git log -S`, `git blame`, PR gốc, `docs/09`, test kiểm nó (các bước ở `docs/14`). Trong đề xuất phải **nêu được lý do ban đầu** rồi mới nói vì sao nó không còn đúng. Không tìm ra lý do thì hỏi chủ dự án, không tự xóa; tìm ra thì ghi lại (`docs/14` hoặc comment) để người sau không phải đào lại.

**Công nghệ: chọn thứ phổ biến, "nhàm chán".** Ưu tiên công nghệ, thư viện, dịch vụ được dùng rộng rãi, có công ty lớn hoặc cộng đồng lớn đứng sau, còn bảo trì đều, tài liệu tốt (AI cũng viết đúng hơn với thứ phổ biến). Có sự cố thì dễ tìm người, tìm lời giải, và là lựa chọn bảo vệ được trước chủ dự án. Chọn thứ ít phổ biến (thư viện ít người dùng, dịch vụ nhỏ, công nghệ mới ra) chỉ khi thứ phổ biến không đáp ứng được, và phải có ADR (`docs/quyet-dinh/`) ghi các phương án phổ biến đã loại và vì sao.

## Quy tắc của stack

<!-- STACK:RULES -->

## Không được làm

- Không thêm dependency mới khi chưa nói lý do. Kiểm tra package có đáng tin không trước khi thêm: đúng tên (công cụ sinh code từng tự cài nhầm package lạ), lượt dùng, lần phát hành gần nhất, người bảo trì. Không có lựa chọn phổ biến thì viết ADR.
- Không xóa hay viết lại code cũ chỉ vì trông lạ khi chưa tìm ra lý do nó tồn tại (xem "Code cũ" ở trên).
- Không tắt quy tắc lint, dùng cú pháp bỏ qua lỗi kiểu, xóa hay skip test để cho qua. Sửa đúng gốc lỗi (CI chặn, `docs/12` mục 9).
- Không bỏ qua hook (`--no-verify`), không đọc file env hay khóa riêng, không đổi remote. Lệnh bị chặn thì báo người dùng, không tìm đường vòng (`docs/13` mục 14).
- Không sửa migration đã chạy. Tạo migration mới.
- Không mở rộng phạm vi ngoài yêu cầu. Ưu tiên giải pháp đơn giản nhất (YAGNI).
- Không commit thẳng lên `main` hay `staging`, không tự gộp PR. Mọi thay đổi đi qua nhánh riêng (`node scripts/git-flow.mjs start`) và PR (xem `docs/11`).

## Khi gặp lỗi

- Trước khi sửa: tra `docs/09-loi-thuong-gap.md` xem lỗi đã từng gặp chưa.
- Gặp lỗi mới (mất trên 10 phút, hoặc có thể tái diễn): **thêm một mục vào `docs/09`** (triệu chứng → nguyên nhân → cách sửa → cách phòng tránh), và ưu tiên thêm quy tắc lint, test hoặc hook để chặn tự động.
- Không dùng shell (`sed`, heredoc, `node -e`, `echo >`) để ghi file có chữ tiếng Việt có dấu hoặc có dấu `\`. Dùng công cụ Edit/Write (xem `docs/09` W1).

## Định nghĩa "xong"

1. `commands.check` (trong `stack.json`) xanh.
2. Đã chạy thử luồng bị ảnh hưởng.
3. Logic nghiệp vụ mới có test (ca biên, nhánh lỗi). Bug đã sửa có test regression. Thao tác có kiểm quyền có ca bảo mật (`docs/12` mục 10).
4. Đã xem lại checklist bảo mật (`docs/06` mục 8).
5. Cập nhật `docs/` nếu hành vi hoặc quyết định kiến trúc thay đổi: quy tắc nghiệp vụ → `docs/14`; sơ đồ bị ảnh hưởng (`docs/15` mục 4) → `docs/thiet-ke/` hoặc `README.md` của tính năng; quyết định khó đảo ngược → ADR. `node scripts/check-docs.mjs` xanh.
6. Đã cập nhật trạng thái yêu cầu trong `docs/10-nhat-ky-yeu-cau.md`. Có sửa giao diện thì `commands.e2e` xanh (nếu dự án có).
7. **Tự hoàn tất, không chờ người dùng bảo**: commit → `node scripts/git-flow.mjs ship` (mở/cập nhật PR vào `staging`) → theo dõi CI → rà soát thiếu sót của dự án và đề xuất cải tiến (`docs/11` mục 5).
