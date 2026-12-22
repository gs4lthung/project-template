# Quy chuẩn code: {{TEN_DU_AN}}

> Áp dụng cho mọi code trong repo, kể cả code do AI viết.
> Những gì máy kiểm tra được thì để máy kiểm tra (formatter, linter, trình kiểm tra kiểu, test, CI). Tài liệu này ghi những gì máy không bắt được.
> Đây là phần **không phụ thuộc ngôn ngữ**. Quy tắc riêng của ngôn ngữ, framework, linter, database nằm ở tài liệu của stack (xem bảng "Đọc trước khi làm" trong `AGENTS.md`).

## 1. Nguyên tắc

1. **Đơn giản trước.** Giải pháp ít thành phần nhất mà vẫn đúng. Chưa cần thì chưa làm. Không viết sẵn cho "sau này có thể cần".
2. **Đúng ranh giới.** Mỗi module có một trách nhiệm rõ ràng, phụ thuộc chỉ đi theo một chiều (mục 2).
3. **Kiểm tra ở biên, tin tưởng bên trong.** Dữ liệu từ ngoài vào (form, URL, webhook, file, JSON đọc từ DB) phải qua bước validate. Vào tới bên trong thì kiểu đã đúng.
4. **Bảo mật và quyền là mặc định.** Mọi thao tác đều kiểm tra quyền **ở server**, kể cả khi giao diện đã ẩn nút.
5. **Code đọc nhiều hơn viết.** Đặt tên rõ ràng, hàm ngắn, ít lồng nhau. Ưu tiên dễ đọc hơn ngắn gọn.
6. **Để lại code sạch hơn lúc nhận** (quy tắc hướng đạo sinh), nhưng chỉ dọn trong phạm vi đang sửa.

## 2. Kiến trúc và ranh giới

### 2.1 Chọn kiến trúc nào

**Chọn: Modular Monolith + Functional Core / Imperative Shell, chia theo tính năng (feature).**

| Thành phần              | Ý nghĩa                                                                                                                                                                                                                                                        | Vì sao                                                                                                                       |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| **Modular Monolith**    | Một repo, chia thành các module có ranh giới rõ                                                                                                                                                                                                                | Ít người làm, cần nhanh. Microservice ở quy mô nhỏ chỉ thêm độ phức tạp. Ranh giới rõ thì sau này tách ra vẫn dễ             |
| **Functional Core**     | Quy tắc nghiệp vụ là **hàm thuần**: nhận dữ liệu, trả quyết định. Không DB, không mạng, không đọc biến môi trường, không thời gian thực (giờ hiện tại truyền vào làm tham số)                                                                                  | Test cực nhanh và chắc chắn. Nhiều ứng dụng dùng chung một bộ quy tắc, không lệch nhau                                       |
| **Imperative Shell**    | Lớp vỏ (handler, action, route, job) làm phần I/O: kiểm tra quyền → validate → đọc dữ liệu → gọi hàm thuần để quyết định → ghi trong transaction → ghi audit                                                                                                   | Mọi tác dụng phụ gom ở một chỗ, dễ đọc, dễ kiểm soát bảo mật                                                                 |
| **Chia theo tính năng** | Code của một tính năng nằm cùng một chỗ (`features/<tên>/`) thay vì gom theo loại file. Tính năng khác chỉ dùng phần công khai của nó (`stack.json` → `boundaries.public`, mặc định `index`), không import file bên trong; `scripts/check-boundaries.mjs` chặn | Sửa một tính năng không phải mở nhiều thư mục. Dự án lớn lên vẫn tìm code dễ, sửa ruột một tính năng không vỡ tính năng khác |

**Ví dụ luồng (mã giả):**

```
// LÕI: thuần, test được
function approve(item, now) -> Change
  kiểm tra trạng thái, tính hạn, trả về thay đổi cần ghi

// VỎ: I/O
function approveAction(id)
  user   = requireRole(...)          // quyền
  item   = loadItem(db, id)          // đọc
  change = approve(item, now())      // quyết định (thuần)
  transaction:
    updateItem(tx, id, change)       // ghi
    audit(tx, user, "approve", id)
```

**Không dùng (khi chưa có nhu cầu thật):** repository class, use-case class, DI container, event bus, CQRS. Khi nào có nhu cầu thật (nhiều nguồn dữ liệu, nhiều đội) mới cân nhắc thêm.

### 2.2 SOLID áp dụng thế nào

Viết chủ yếu bằng hàm thì áp dụng **tinh thần** của từng nguyên tắc:

| Nguyên tắc                       | Áp dụng                                                                                                                                                                                                      |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **S** – Một trách nhiệm          | Mỗi hàm làm một việc. Mỗi module một tính năng. Lớp vỏ chỉ điều phối, không chứa quy tắc nghiệp vụ                                                                                                           |
| **O** – Mở rộng, không sửa       | Quy tắc thay đổi thường xuyên được **điều khiển bằng dữ liệu** (bảng cấu hình, danh mục). Thêm quy tắc không phải sửa code                                                                                   |
| **L** – Thay thế được            | Hàm nhận kiểu dữ liệu hẹp (chỉ các trường cần dùng) thay vì cả object, nên dùng lại được ở nhiều nơi. Ít dùng kế thừa                                                                                        |
| **I** – Interface nhỏ            | Tham số chỉ gồm trường cần dùng. Module chỉ export những gì bên ngoài cần                                                                                                                                    |
| **D** – Phụ thuộc vào trừu tượng | Phụ thuộc được **truyền vào** thay vì tự import: hàm truy vấn nhận kết nối DB làm tham số; giờ hiện tại truyền vào; lõi không biết gì về hạ tầng. Nhờ vậy test được và đổi hạ tầng không ảnh hưởng nghiệp vụ |

Ngoài SOLID:

- **DRY nhưng đúng lúc:** chỉ gom code trùng khi nó trùng **về ý nghĩa nghiệp vụ**. Hai đoạn chỉ tình cờ giống nhau thì cứ để riêng.
- **YAGNI:** không viết sẵn cho nhu cầu tưởng tượng.
- **Thà trùng lặp còn hơn trừu tượng sai.** Trừu tượng hóa sau khi đã thấy mẫu lặp lại 3 lần.

### 2.3 Ranh giới module

- Phụ thuộc chỉ đi **một chiều**: ứng dụng → tầng dữ liệu → lõi nghiệp vụ. Lõi không import gì của dự án.
- Các ứng dụng **không import lẫn nhau**. Cần dùng chung thì chuyển xuống module dùng chung.
- Không import đường dẫn sâu bên trong module khác. Chỉ dùng phần được export.
- Một tính năng không import thẳng phần I/O (action, truy vấn) của tính năng khác. Cần dùng chung thì chuyển xuống lõi hoặc tầng dữ liệu.
- Trang hoặc entry point chỉ nhận tham số, gọi vào tính năng, ghép kết quả. Không chứa logic.
- Nên có công cụ (linter) chặn import sai ranh giới thay vì chỉ ghi bằng chữ.

## 3. Đặt tên

- **Tên trong code dùng tiếng Anh. Chữ hiển thị cho người dùng và comment nghiệp vụ dùng tiếng Việt.**
- Thuật ngữ nghiệp vụ không có từ tiếng Anh tương đương thì giữ tiếng Việt không dấu.
- File và thư mục: `kebab-case`. URL công khai: tiếng Việt không dấu.
- Hằng số: `UPPER_SNAKE_CASE`. Quy ước còn lại (hàm, biến, kiểu, cột DB) theo tài liệu của stack.
- Hàm đặt động từ đi đầu (`approveItem`, `parsePhone`).
- Tên phải nói lên tác dụng phụ: hàm vừa đọc vừa ghi thì không đặt là `getX` (ví dụ `getOrCreateX`).
- Độ dài tên tương ứng phạm vi: biến vòng lặp ngắn có thể là `i`; biến dùng trong cả file phải đầy đủ.

## 4. Hàm

- **Tối đa 3 tham số.** Nhiều hơn thì gom thành một object có kiểu.
- **Không dùng tham số cờ boolean** để đổi hành vi (`save(item, true)`). Tách thành hai hàm, hoặc dùng option có tên rõ (`{ publish: true }`).
- **Mỗi hàm làm một việc**, và ở một mức trừu tượng. Dài quá khoảng 40 dòng thì nên tách.
- Dùng **return sớm** thay cho `if` lồng nhau.
- Không sửa trực tiếp tham số đầu vào. Trả về giá trị mới.
- Số "ma thuật" phải có tên: `const MAX_OPEN_ITEMS = 10`, không viết `10` rải rác.
- Hàm thuần cần dữ liệu nào thì nhận làm tham số, không điền giá trị giả bên trong.

## 5. Xử lý lỗi

- **Lỗi người dùng có thể gặp** (dữ liệu không hợp lệ, trùng, hết hạn): trả về kết quả có kiểu, ví dụ `{ ok: false, error: "..." }`, và hiển thị bằng tiếng Việt.
- **Lỗi hệ thống** (DB sập, bug): ném lỗi, để công cụ giám sát bắt.
- **Không nuốt lỗi.** Cấm khối `catch` trống. Đã bắt lỗi thì hoặc xử lý, hoặc ghi log rồi ném lại.
- Thông báo lỗi cho người dùng không để lộ chi tiết kỹ thuật, không để lộ dữ liệu người khác.
- Log lỗi không kèm dữ liệu cá nhân hay secret (xem `docs/13`).

## 6. Dữ liệu

- **Mọi thay đổi schema đều qua migration.** Phải review migration trước khi commit. Không sửa migration đã chạy; tạo migration mới.
- Thay đổi theo hướng **tương thích ngược** (expand → contract): thêm cột trước, chuyển code sang dùng cột mới, xóa cột cũ ở lần deploy sau.
- Thao tác gồm nhiều lệnh ghi phải dùng **transaction**. Transaction ngắn, bên trong không gọi mạng.
- Chuyển trạng thái bằng lệnh ghi có điều kiện (chỉ ghi khi trạng thái đúng như mong đợi) rồi kiểm tra số dòng bị ảnh hưởng. Không đọc rồi mới ghi.
- Bộ đếm tăng ngay trong câu lệnh ghi, không đọc lên cộng rồi ghi lại.
- Tránh N+1 truy vấn.
- Không tạo truy vấn bằng cách nối chuỗi. Dùng truy vấn có tham số.
- Tiền lưu số nguyên (đơn vị nhỏ nhất). Thời gian lưu kèm múi giờ.

## 7. Comment

- Comment giải thích **vì sao**, không giải thích **làm gì** (code đã nói lên điều đó).
- Không để code đã comment lại (đã có Git). Không ghi tên tác giả hay ngày tháng trong comment.
- Comment sai lệch so với code thì sửa hoặc xóa ngay.
- Dùng comment cho: quyết định không hiển nhiên, ràng buộc bên ngoài (giới hạn của thư viện, nền tảng), cảnh báo (mở đầu bằng `CẢNH BÁO:`). Không dùng icon hay emoji trong code, comment, tài liệu, commit và mô tả PR (kể cả chữ ký mặc định của công cụ AI); viết bằng chữ (`Sai:`, `Đúng:`, `Cảnh báo:`). `scripts/check-no-icons.mjs` chặn trong CI.

## 8. Bảo mật (checklist cho mỗi thay đổi)

> Quy chuẩn chi tiết ở [13-quy-chuan-bao-mat.md](./13-quy-chuan-bao-mat.md). Checklist dưới đây là bản rút gọn.

- [ ] Thao tác hoặc endpoint mới có kiểm tra quyền (và chủ sở hữu, nếu dữ liệu thuộc về ai đó) ở server không?
- [ ] Mọi input đã được validate chưa?
- [ ] Có lỡ trả về dữ liệu cá nhân ở chỗ không cần không?
- [ ] Thao tác nhạy cảm có ghi audit không?
- [ ] Secret chỉ nằm ở nơi lưu secret của môi trường, **không bao giờ** ở trong code hay trong commit?
- [ ] Không render HTML thô từ dữ liệu người dùng nhập?

## 9. Kiểm thử

> Quy chuẩn đầy đủ (phân loại unit/integration/E2E, blackbox/whitebox, regression, smoke, bảo mật, hiệu năng; cách thiết kế ca test) ở [12-quy-chuan-kiem-thu.md](./12-quy-chuan-kiem-thu.md). Dưới đây là bản rút gọn.

- Lõi nghiệp vụ phải có **unit test** cho mọi hàm có nhánh logic.
- **Mỗi bug sửa xong phải có một test** để nó không tái phát.
- Test phải nhanh và không phụ thuộc mạng.
- Test cả trường hợp biên: chuỗi rỗng, số âm, giá trị null, giới hạn trên và dưới.
- Bộ lọc hay quy tắc chống lạm dụng thì test **cả các cách lách**.
- Luồng chính có test đầu cuối (E2E), chạy trong CI trước khi deploy.

## 10. Git và review

- **Nhánh:** `main` luôn deploy được. Làm việc trên nhánh `feat/...`, `fix/...`, `chore/...` (chi tiết ở `docs/11`).
- **Commit** theo Conventional Commits: `feat(<phạm vi>): <mô tả>`. Mô tả bằng tiếng Việt.
- **Pull request** nhỏ, mỗi PR một mục đích. Mô tả gồm: làm gì, vì sao, cách kiểm tra.
- Phải xanh CI mới được merge.

## 11. Định nghĩa "xong"

Một thay đổi được coi là **xong** khi:

1. `commands.check` (trong `stack.json`) chạy qua: format, lint, kiểm tra kiểu, test.
2. Đã tự chạy thử luồng bị ảnh hưởng trên máy.
3. Có test cho logic mới hoặc cho bug vừa sửa.
4. Đã xem lại checklist bảo mật (mục 8).
5. Tài liệu trong `docs/` được cập nhật nếu thay đổi hành vi hay quyết định kiến trúc.

## 12. Công cụ tự động

- **Lệnh kiểm tra:** `commands.check` trong `stack.json` gom format, lint, kiểm tra kiểu, test. Dùng trước khi commit và trong CI.
- **Git hook:** trước mỗi commit tự format và lint các file thay đổi; trước mỗi push chặn đẩy thẳng `main`/`staging` (`docs/11`).
- **CI:** mọi pull request chạy `commands.check`, build và quét secret.
- Quy tắc lint cụ thể và lý do bật nằm ở tài liệu của stack.
