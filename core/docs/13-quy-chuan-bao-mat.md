# Quy chuẩn bảo mật: {{TEN_DU_AN}}

> Bắt buộc với mọi code trong repo, kể cả code do AI viết. Đây là nguồn chi tiết về bảo mật; checklist ngắn ở `docs/06` mục 8 trỏ về đây.
> Đây là phần **không phụ thuộc công nghệ**. Cách làm cụ thể trên framework và nền tảng (nơi lưu secret, cấu hình header, CSP, giới hạn tần suất…) nằm ở tài liệu của stack.

## 1. Nguyên tắc chung

1. **Không tin dữ liệu từ client.** Form, URL, header, cookie, body JSON, ô ẩn, dữ liệu trong bộ nhớ trình duyệt: tất cả do người dùng kiểm soát được. Kiểm tra lại ở server, mọi lần.
2. **Mặc định là từ chối.** Trang, thao tác, endpoint mới phải chặn trước rồi mới mở. Thiếu điều kiện thì trả lỗi, không "cho qua tạm".
3. **Quyền tối thiểu.** Truy vấn chỉ chọn cột cần dùng. Component chỉ nhận dữ liệu cần hiển thị. Role database chỉ có quyền cần thiết. Secret chỉ cấp cho dịch vụ cần nó.
4. **Phòng thủ nhiều lớp.** Một lớp hỏng không được làm lộ dữ liệu.
5. **Thất bại thì đóng.** Dịch vụ kiểm tra (chống bot, xác thực) lỗi mạng thì coi như không qua. Không đọc được cài đặt thì dùng giá trị mặc định an toàn, không tắt giới hạn.
6. **Dữ liệu cá nhân là thứ phải bảo vệ nhất.** Xác định sớm dữ liệu nào là nhạy cảm nhất của sản phẩm và thiết kế quanh nó.

## 2. Xác thực và phân quyền

- **Kiểm tra quyền là dòng đầu tiên** của mọi trang, thao tác và endpoint cần đăng nhập. Kể cả khi layout hay giao diện đã kiểm tra: thao tác ở server gọi được trực tiếp bằng HTTP mà không qua giao diện.
- Vai trò và trạng thái khóa của tài khoản kiểm tra **ở mỗi request**, để khóa một tài khoản có hiệu lực ngay ở request sau.
- Người dùng không tự gán được vai trò hay trạng thái của mình qua API.
- Thao tác ở server đi theo đúng thứ tự: kiểm quyền → validate → đọc → hàm thuần → ghi trong transaction → audit.
- **Kiểm tra chủ sở hữu ngay trong câu lệnh ghi** (điều kiện sở hữu nằm trong `WHERE`), rồi kiểm tra số dòng bị ảnh hưởng. Không đọc rồi so sánh trong code: dễ quên, và có khe hở giữa đọc và ghi.
- Không tìm thấy hoặc không có quyền thì trả cùng một lỗi "không tìm thấy", để khỏi lộ dữ liệu có tồn tại.
- Có ma trận quyền (ai làm được gì) làm nguồn đúng. Thêm hành động mới thì cập nhật ma trận trước.
- Tài khoản quản trị: nên có xác thực hai lớp, không cho tự đăng ký, và giới hạn số lần đăng nhập.
- Endpoint nhận `POST` từ trình duyệt phải có lớp chống CSRF (kiểm tra `Origin` hoặc tương đương).

## 3. Kiểm tra đầu vào

- **Mọi input đều được validate bằng schema**: form, body JSON, tham số của thao tác ở server, tham số URL.
- **Mọi chuỗi có giới hạn độ dài**, đặt tên hằng số. Chuỗi không giới hạn là đường để làm server tốn CPU.
- **Tham số URL** đọc an toàn: giá trị lạ thì bỏ qua chứ không lỗi 500; số trang có giới hạn trên và dưới.
- **Id** kiểm tra đúng định dạng trước khi đụng tới DB.
- Dữ liệu có định dạng chuẩn (số điện thoại, email…) luôn đi qua **một** hàm chuẩn hóa dùng chung, không tự viết regex rải rác.
- **Không tin ô ẩn.** Id, trạng thái, giá, quyền gửi từ form chỉ là "yêu cầu"; server phải kiểm tra lại với DB (tồn tại không, đúng trạng thái không, thuộc về ai).
- Lỗi trả cho người dùng không chứa chi tiết kỹ thuật hay dữ liệu người khác.

## 4. Dữ liệu cá nhân

- **Không trả dữ liệu cá nhân khi không cần.** Truy vấn của trang công khai không chọn cột nhạy cảm. Cần biết "có hay không" thì chỉ đưa xuống trình duyệt giá trị true/false.
- Dữ liệu nhạy cảm không bao giờ nằm trong HTML, metadata, props gửi xuống trình duyệt, URL, hay log.
- Dữ liệu chỉ quản trị được xem thì chỉ đọc ở ứng dụng quản trị.
- Không thu thập dữ liệu cá nhân khi sản phẩm không cần.
- IP, user agent (nếu cần lưu để đếm, giới hạn) lưu dạng **băm có salt bí mật**, không lưu thô.
- Có **thời hạn lưu giữ** cho từng loại dữ liệu cá nhân và việc tự dọn khi hết hạn. Thêm cột hay bảng có dữ liệu cá nhân thì thêm vào bảng thời hạn.
- Có quy trình **xóa dữ liệu theo yêu cầu** của chủ dữ liệu.
- Phản hồi nhạy cảm đặt `Cache-Control: no-store`. Trang có dữ liệu riêng của người đăng nhập không được cache chung.

## 5. Chống lạm dụng

- **Giới hạn tần suất** cho đăng nhập và mọi endpoint công khai có ghi dữ liệu hoặc lộ dữ liệu. Bộ đếm lưu ở nơi dùng chung giữa các instance, không đếm trong bộ nhớ của một tiến trình.
- IP lấy từ header do hạ tầng đặt. **Không bao giờ** tin `X-Forwarded-For` hay `X-Real-IP` do client gửi. IPv6 tính theo dải, vì một máy được cấp cả dải và tự đổi địa chỉ được.
- Hành động công khai dễ bị bot lạm dụng thì có lớp chống bot, kiểm tra token **ở server**, thất bại thì đóng.
- **Thông báo trung thực nhưng chung chung.** Khi người ngoài chạm bộ lọc hay danh sách chặn, chỉ báo "Không thể thực hiện" hoặc tương đương, **không** nói trúng luật nào, để kẻ xấu không dò được luật. Chi tiết chỉ hiện cho quản trị.
- Endpoint công khai mới phải trả lời được: ai gọi được, gọi bao nhiêu lần, gọi dồn dập thì sao, có cần chống bot không.

## 6. Database

- **Chỉ truy vấn có tham số.** Cấm nối chuỗi để tạo SQL với dữ liệu từ ngoài. `LIKE` với chuỗi người dùng nhập phải escape ký tự đại diện.
- **Chuyển trạng thái có điều kiện**: ghi kèm điều kiện trạng thái mong đợi rồi kiểm tra số dòng. Bộ đếm tăng bằng SQL.
- Nhiều lệnh ghi thì dùng transaction; bên trong không gọi mạng.
- **Role tối thiểu ở production:** ứng dụng dùng role chỉ có quyền đọc/ghi trên bảng của ứng dụng; migration dùng role riêng có quyền DDL; đặt giới hạn thời gian chạy câu lệnh.
- Migration phải được người review trước khi commit. Không sửa migration đã chạy.
- Bật sao lưu có khôi phục theo thời điểm và thử khôi phục thật trước khi ra mắt.

## 7. Đầu ra, XSS và header

- Không render HTML thô từ dữ liệu người dùng nhập. Chỗ bắt buộc phải chèn (ví dụ JSON-LD) thì escape và chặn bằng lint ở mọi chỗ khác.
- **Không render URL do người dùng nhập thành link** khi chưa chuẩn hóa: chỉ cho `http:`/`https:`, không bao giờ để lọt `javascript:`; link ra ngoài kèm `rel="nofollow ugc noopener noreferrer"`.
- **Tệp tải lên:** kiểm tra cỡ tệp và **loại thật theo byte đầu**, phải khớp loại khai báo; lưu với khóa ngẫu nhiên; tệp nhạy cảm không phục vụ công khai.
- **Header bảo mật** cho mọi phản hồi:

| Header                      | Giá trị gợi ý                                                           |
| --------------------------- | ----------------------------------------------------------------------- |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains`                                   |
| `X-Content-Type-Options`    | `nosniff`                                                               |
| `Referrer-Policy`           | `strict-origin-when-cross-origin`                                       |
| `X-Frame-Options`           | `DENY` (trang quản trị), `SAMEORIGIN` hoặc `DENY` (trang khác)          |
| `Permissions-Policy`        | `camera=(), microphone=(), geolocation=()` (tắt thứ không dùng)         |
| `Content-Security-Policy`   | Chỉ cho script, style, kết nối từ chính tên miền và dịch vụ đã khai báo |

- **CSP:** không `unsafe-inline` cho script khi làm được (dùng nonce); trang cache chung không dùng nonce được thì ghi rõ lý do và vẫn giới hạn nguồn. Thêm dịch vụ ngoài mới (script, iframe, API gọi từ trình duyệt) thì phải thêm host vào CSP. Có test bắt lỗi vi phạm CSP trên các trang chính.

## 8. Secret và cấu hình

- Secret **chỉ** nằm ở nơi lưu secret của môi trường (file local bị `.gitignore` chặn, kho secret của nền tảng, GitHub Secrets cho CI).
- **Không bao giờ** đặt secret trong code, comment, log, URL (query string), thông báo lỗi, ảnh chụp màn hình hay commit.
- `.gitignore` chặn mọi file env thật. File mẫu (`.env.example`…) chỉ chứa giá trị giả hoặc khóa thử công khai.
- Khóa thử và mật khẩu local chỉ dùng ở máy và CI. Không dùng lại cho môi trường thật.
- CI tạo secret **dùng một lần** cho mỗi job (sinh ngẫu nhiên), không lưu ở đâu.
- Secret lưu trong DB (nếu có) phải mã hóa bằng khóa nằm ngoài DB; giao diện chỉ hiện vài ký tự cuối.
- **Lộ secret thì thay ngay** (mục 11), không chờ xem có ai dùng chưa.

## 9. Phụ thuộc và chuỗi cung ứng

- **Không thêm dependency khi chưa nói lý do.** Trước khi thêm: kiểm tra đúng tên trên registry (công cụ từng tự cài nhầm package lạ), số lượt tải, người duy trì, repo nguồn, ngày phát hành. Thứ tự ưu tiên: không thêm → dùng thứ đã có → package phổ biến, đang được duy trì.
- CI cài với **lockfile cố định**; lockfile luôn được commit và review khi đổi.
- Chỉ cho phép script cài đặt của các gói đã duyệt. Không cài bản vừa phát hành chưa đủ tuổi; muốn loại trừ phải ghi rõ lý do trong PR.
- **Dependabot** mở PR cập nhật phụ thuộc và action định kỳ vào `staging`; bật Dependabot alerts và security updates. Quy trình xử lý PR ở `docs/11` mục 5.
- **Audit phụ thuộc** bằng lệnh audit của trình quản lý gói hoặc công cụ quét trên mỗi PR. Phụ thuộc gián tiếp bị gói cha khóa phiên bản thì vá bằng `overrides`.
- **Quét secret bằng gitleaks** trong CI, quét toàn bộ lịch sử git trên mỗi PR và mỗi lần push.
- GitHub Actions: dùng action chính chủ, ghim theo commit SHA kèm chú thích phiên bản (`@<sha> # v4.4.0`), workflow khai báo `permissions: contents: read`.

## 10. Log, audit và giám sát

### 10.1 Audit

- Thao tác nhạy cảm (duyệt, khóa, xóa, sửa danh sách chặn, sửa cài đặt, sửa quyền) ghi audit **trong cùng transaction** với lệnh ghi, kèm trạng thái trước/sau.
- Thao tác do hệ thống tự làm cũng ghi audit, với người thực hiện để trống.
- Không có thao tác sửa hay xóa audit qua ứng dụng. Dữ liệu cá nhân trong audit được che khi hết thời hạn lưu giữ.

### 10.2 Không bao giờ ghi vào log

- Dữ liệu cá nhân (số điện thoại, email, IP thô, user agent thô), token, cookie, header `Authorization`, secret.
- **Nguyên đối tượng lỗi của thư viện DB**: thông điệp lỗi thường chứa giá trị tham số của câu lệnh. Log lỗi DB thì chỉ log tên lỗi và mã lỗi.
- Lỗi gửi lên công cụ giám sát phải qua bước che dữ liệu cá nhân trước.

### 10.3 Giám sát

- Bật log và công cụ giám sát lỗi cho mọi môi trường thật.
- Ghi sự kiện có cấu trúc (JSON một dòng, không dữ liệu cá nhân) cho các dấu hiệu lạm dụng: vượt giới hạn tần suất, đăng nhập thất bại. Đặt cảnh báo trên các sự kiện đó và cảnh báo chi phí.

## 11. Ứng phó sự cố

Ai phát hiện cũng làm bước 1 ngay, rồi báo chủ dự án. Sau mỗi sự cố: ghi vào `docs/09` (triệu chứng → nguyên nhân → cách sửa → cách phòng) và thêm test hoặc quy tắc lint chặn tái diễn.

**Lộ dữ liệu cá nhân (trong HTML, payload, log, cache):**

1. Sửa và deploy bản vá. Nếu nằm trong cache: xóa cache cho các URL liên quan.
2. Xác định phạm vi: dữ liệu nào, từ lúc nào, có bị công cụ tìm kiếm index không.
3. Xóa log chứa dữ liệu nếu nền tảng cho phép.
4. Báo cho người bị ảnh hưởng. Nếu lộ trên diện rộng, xem nghĩa vụ thông báo theo quy định bảo vệ dữ liệu cá nhân hiện hành.

**Lộ secret:**

1. Thay secret ngay ở nơi lưu secret, deploy lại.
2. Secret ký phiên đăng nhập bị lộ: thay xong thì xóa mọi phiên để buộc đăng nhập lại.
3. Lộ trong commit: thay secret là bắt buộc; xóa khỏi lịch sử Git không thay thế được việc thay secret.

**Tài khoản quản trị bị chiếm:**

1. Khóa tài khoản (có hiệu lực ngay ở request sau), xóa mọi phiên của tài khoản đó, đổi mật khẩu.
2. Xem audit theo người thực hiện để biết đã bị làm gì, hoàn tác.
3. Kiểm tra các lớp bảo vệ (2FA, giới hạn truy cập) đã bật chưa.

## 12. Checklist cho mỗi PR

- [ ] Trang, thao tác, endpoint mới kiểm tra quyền ở dòng đầu; dữ liệu có chủ thì kiểm tra chủ sở hữu trong câu lệnh ghi?
- [ ] Mọi input được validate, chuỗi có giới hạn độ dài, tham số URL lạ không gây lỗi 500?
- [ ] Không có dữ liệu cá nhân hay dữ liệu chỉ quản trị được xem trong HTML, props, payload gửi xuống trình duyệt, log?
- [ ] Endpoint công khai mới có giới hạn tần suất (và chống bot nếu cần); phản hồi nhạy cảm có `no-store`?
- [ ] Không SQL nối chuỗi; chuyển trạng thái có điều kiện?
- [ ] Thao tác nhạy cảm ghi audit trong transaction?
- [ ] Không render HTML thô từ dữ liệu người dùng, không link từ URL người dùng nhập chưa chuẩn hóa?
- [ ] Không có secret trong diff; secret mới có trong file mẫu với giá trị giả?
- [ ] Dependency mới (nếu có) đã ghi lý do và kiểm tra độ tin cậy?
- [ ] Lỗi được log không kèm nguyên đối tượng lỗi DB?
- [ ] Dịch vụ ngoài mới đã thêm vào CSP?

**Định nghĩa "xong" về bảo mật** (bổ sung cho `AGENTS.md`): checklist trên đã đi hết; thay đổi về quyền, dữ liệu cá nhân hay giới hạn có test (unit ở lõi, hoặc E2E).

## 13. Checklist thiết lập dự án

Đi một lần khi dựng dự án, xem lại trước khi ra mắt. Mục chưa làm được thì ghi lý do vào nhật ký yêu cầu.

- [ ] Kiểm tra quyền ở server cho mọi trang, thao tác, endpoint cần đăng nhập
- [ ] Vai trò và trạng thái khóa kiểm tra mỗi request; người dùng không tự gán vai trò được
- [ ] Giới hạn tần suất đăng nhập, lưu ở nơi dùng chung
- [ ] Chống CSRF cho thao tác ghi từ trình duyệt
- [ ] 2FA cho tài khoản quản trị
- [ ] Validate mọi input bằng schema
- [ ] Băm IP/UA có salt nếu cần lưu
- [ ] Thời hạn lưu giữ dữ liệu cá nhân và việc tự dọn
- [ ] Xóa dữ liệu theo yêu cầu
- [ ] Header bảo mật và CSP, có test
- [ ] Lint chặn render HTML thô
- [ ] Role DB tối thiểu, giới hạn thời gian câu lệnh
- [ ] Sao lưu và thử khôi phục thật
- [ ] Secret chỉ ở nơi lưu secret; `.gitignore` chặn file env; file mẫu chỉ có giá trị giả
- [ ] Secret dùng một lần ở CI
- [ ] Audit cho thao tác nhạy cảm và thao tác của hệ thống
- [ ] Log không chứa dữ liệu cá nhân; lỗi gửi giám sát đã che
- [ ] Giám sát lỗi và cảnh báo sự kiện lạm dụng, cảnh báo chi phí
- [ ] Lockfile cố định ở CI; chỉ cho script cài đặt của gói đã duyệt
- [ ] Dependabot (cập nhật, alerts, security updates) và audit phụ thuộc
- [ ] Quét secret bằng gitleaks trong CI
- [ ] GitHub Actions ghim SHA, `permissions` tối thiểu
- [ ] Hook `pre-push` chặn đẩy thẳng `main`/`staging` (hoặc branch protection nếu gói GitHub có)
- [ ] Dịch vụ chạy ở máy (DB…) chỉ nghe trên `127.0.0.1`
