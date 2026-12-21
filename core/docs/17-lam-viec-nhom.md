# Làm việc nhóm

Áp dụng khi từ 2 người (hoặc agent của nhiều người) cùng làm trên repo. Ba mục tiêu: **biết ai đang làm gì**, **ít
conflict**, **conflict thì xử lý đúng ý cả hai bên**. Quy trình nhánh, commit, PR vẫn theo [docs/11](./11-quy-trinh-git.md).

Bật chế độ nhóm: thêm `"lamNhom": true` vào `stack.json`. Khi đó mã yêu cầu lấy theo số issue (mục 2), `check-docs`
không đòi mã YC có trong `docs/10`, `start` nhắc gắn issue.

**Tự phát hiện:** workflow `.github/workflows/nhom.yml` (`scripts/phat-hien-nhom.mjs`) chạy khi có người được thêm
vào repo, khi đẩy lên `staging` và hằng tuần. Repo có từ 2 người có quyền ghi, hoặc từ 2 tác giả commit khác nhau (bỏ
bot) trong 90 ngày, mà chưa bật `lamNhom`, thì nó mở **một** issue nhãn `che-do-nhom` gán cho chủ dự án, kèm checklist
chuyển đổi (bật `lamNhom`, chuyển dòng `đang làm` của `docs/10` sang issue, CODEOWNERS, bắt buộc duyệt). Chủ dự án
quyết; đóng issue thì không bị nhắc lại. Xem ở máy, không mở issue: `node scripts/phat-hien-nhom.mjs --xem`.

## 1. Nhận việc

Mỗi việc là một **GitHub issue**. Issue là chỗ duy nhất trả lời "việc này ai đang làm".

```bash
node scripts/git-flow.mjs start feat --issue 42          # assign #42 cho mình, tạo nhánh feat/42-<tiêu-đề-issue>
node scripts/git-flow.mjs start fix gio-hang --issue 42  # hoặc tự đặt tên: fix/42-gio-hang
```

- **Nhận trước, làm sau.** `start --issue` assign issue cho bạn. Issue đã có người nhận thì lệnh dừng và báo tên.
- **Commit đầu tiên thì mở PR nháp ngay**: `node scripts/git-flow.mjs ship --draft`. PR nháp cho người khác thấy bạn đang
  sửa file nào, và `ai-dang-lam` (mục 3) tìm ra bạn. Xong việc thì `gh pr ready` để nhờ review.
- **Đẩy code ít nhất mỗi ngày làm việc** (`ship --draft` lần nữa), kể cả khi chưa xong. Code chỉ nằm ở máy thì người
  khác không biết bạn đang sửa gì.
- **Một người, một việc đang làm**, cùng lắm hai. Nhận nhiều việc một lúc là giữ chỗ, làm người khác phải chờ.
- **Bỏ việc thì nói**: bỏ assign, comment lý do và đã làm tới đâu, để người sau nhận tiếp.
- **Nhận lại việc của người khác** chỉ khi: họ đồng ý trong issue, hoặc nhánh của họ quá **7 ngày** không có commit và đã
  comment hỏi mà 2 ngày làm việc không trả lời. Khi đó: `start ... --issue 42 --nhan-lai` (lệnh tự comment báo họ).
  Làm tiếp trên nhánh của họ nếu dùng được, đừng viết lại từ đầu.

## 2. Mã yêu cầu

Làm một mình, mã YC lấy từ bảng `docs/10`. Làm nhóm thì bảng đó thành chỗ conflict nhiều nhất (ai cũng chèn vào đầu
một bảng) và hai người dễ lấy trùng số. Vì vậy:

- Mã YC = số issue, đệm đủ 3 chữ số: issue #42 → `YC-042`. GitHub cấp số nên không bao giờ trùng.
- Thông tin `docs/10` ghi (ai muốn gì, quyết định, trạng thái) nằm trong issue: mô tả, comment, nhãn, trạng thái
  mở/đóng. Không ghi vào `docs/10` nữa.
- Đặc tả vẫn là `docs/dac-ta/YC-042-<tên>.md`, commit vẫn ghi `(YC-042)`. PR có `Closes #42` (`ship` tự thêm) để
  issue tự đóng khi gộp.

## 3. Trước khi sửa: ai đang làm chỗ này?

```bash
node scripts/git-flow.mjs ai-dang-lam src/features/gio-hang   # theo file hoặc thư mục
node scripts/git-flow.mjs ai-dang-lam tinhTongTien             # theo tên hàm, class, hằng
node scripts/git-flow.mjs ai-dang-lam 42-                      # nhánh của issue #42
```

Lệnh liệt kê nhánh chưa gộp vào `staging` có sửa chỗ khớp (đường dẫn, dòng code thêm/xóa, tên hàm bao quanh chỗ sửa),
kèm người làm, PR và lần commit cuối; và issue đang có người nhận có tiêu đề khớp. Chỉ thấy được code **đã đẩy lên**
(vì vậy mục 1 bắt đẩy mỗi ngày) và nhánh trên repo này (PR từ fork không có).

Trùng chỗ:

| Tình huống                                             | Làm gì                                                                         |
| ------------------------------------------------------ | ------------------------------------------------------------------------------ |
| Cùng file, khác hàm hay khác phần                      | Làm bình thường, báo trong issue của mình. Git gộp được.                       |
| Cùng hàm, cùng mục đích                                | Một người làm. Người nhận sau nói chuyện với người kia, gộp hai issue làm một. |
| Cùng hàm, khác mục đích                                | Thống nhất thứ tự: một người gộp trước, người kia tách nhánh sau khi đã gộp.   |
| Việc của bạn cần thay đổi đang nằm ở PR của người khác | Chờ PR đó gộp rồi `ship` (tự gộp `staging`). Đừng chép code của họ sang.       |

## 4. Tránh conflict

- **PR nhỏ, gộp nhanh.** Nhánh sống càng lâu càng lệch xa `staging`. Mục tiêu: gộp trong 1–3 ngày. Việc lớn thì chia
  lát theo đặc tả, mỗi lát một PR. Phần chưa xong mà phải gộp thì giấu sau cờ tính năng, đừng giữ nhánh dài.
- **Gộp `staging` vào nhánh thường xuyên**: mỗi lần `ship` đã tự làm. Nhánh lâu không đẩy thì chạy `ship` mỗi sáng.
- **Không trộn đổi hàng loạt với tính năng.** Format cả thư mục, đổi tên hàng loạt, di chuyển file, nâng phụ thuộc:
  một PR riêng, **báo nhóm trước**, gộp nhanh, mọi người gộp `staging` ngay sau đó.
- **File "nóng"** (nhiều người cùng sửa): báo trong issue khi định sửa, giữ thay đổi ở đó càng nhỏ càng tốt.

  | File                                      | Vì sao nóng                | Cách giảm                                                 |
  | ----------------------------------------- | -------------------------- | --------------------------------------------------------- |
  | Migration, snapshot ORM                   | Số thứ tự, snapshot chung  | Mỗi lúc chỉ một PR có migration chưa gộp; báo trong issue |
  | Lockfile, file khai phụ thuộc             | Ai thêm gói cũng đổi       | Không sửa tay; xung đột thì sinh lại (docs/11 mục 5)      |
  | `.env.example`, cấu hình chung, CI        | Ảnh hưởng máy mọi người    | PR riêng, báo nhóm khi gộp (người khác phải sửa `.env`)   |
  | Danh sách đăng ký (route, enum, DI, menu) | Ai thêm tính năng cũng nối | Thêm vào cuối hoặc theo thứ tự chữ cái, không sắp xếp lại |
  | `docs/14`, `docs/09`                      | Bảng nối thêm              | Nối dòng, không sửa dòng của người khác khi không cần     |

- **Ranh giới tính năng** (`check-boundaries`): mỗi tính năng một thư mục, chỉ dùng nhau qua phần công khai. Người làm
  tính năng khác nhau ít khi đụng cùng file.
- **Người phụ trách vùng** (`.github/CODEOWNERS`): PR đụng vùng của ai thì người đó được mời review. Nhóm từ 2 người bật
  `--code-owners` để bắt buộc họ duyệt (docs/11 mục 6).

## 5. Xử lý conflict

`ship` gộp `staging` vào nhánh và dừng nếu có conflict. Cách giải theo từng loại file (migration, lockfile, bảng nối
thêm, code) ở [docs/11 mục 5](./11-quy-trinh-git.md), áp dụng cho cả người lẫn agent. Thêm cho làm nhóm:

- **Ai gộp sau thì giải conflict.** PR đã gộp vào `staging` là bản chuẩn, không mở lại để sửa cho hợp với nhánh của bạn.
- **Giữ ý của cả hai bên.** Bên kia đã vào `staging` nghĩa là đã được review: không xóa hay viết đè code của họ chỉ để
  gộp cho xong. Trước khi giải, đọc PR của họ (`git log origin/staging -- <file>` để tìm, rồi xem PR và issue).
- **Hỏi tác giả bên kia** (comment trong PR của họ, nhắc tên) khi:
  - không hiểu vì sao họ đổi như vậy;
  - giữ cả hai bên thì một trong hai không còn đúng (cùng một điều kiện, hai cách xử lý);
  - phải bỏ hay đổi hành vi họ thêm vào.
- **Đổi quy tắc nghiệp vụ, quyền, dữ liệu theo hai cách khác nhau**: không tự chọn, hỏi chủ dự án (như docs/11 mục 5 bước 4).
- **Giải xong**: chạy `commands.check` (`ship` tự chạy), ghi vào PR mục "Cần người review xem kỹ" file nào conflict,
  giữ gì của mỗi bên, đã hỏi ai. Conflict lớn (nhiều file, đụng logic) thì nhờ tác giả bên kia review PR của bạn.
- **Conflict lặp lại ở cùng chỗ** là dấu hiệu code cần tách: ghi lại vào `docs/09` và tạo issue tách file hay tách hàm.

## 6. Agent trong nhóm

- Trước khi sửa code: đọc issue đang làm, chạy `ai-dang-lam` với các file hay hàm định sửa. Có người khác đang sửa cùng
  hàm thì dừng và báo người dùng, không tự sửa chồng.
- Agent không nhận issue thay người (`start --issue` chỉ khi người dùng bảo làm issue đó), không `--nhan-lai`, không
  bỏ assign của người khác.
- Hỏi tác giả bên kia hay chủ dự án theo mục 5: agent soạn câu hỏi, người dùng gửi.
