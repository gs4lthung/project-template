# Quy chuẩn kiểm thử

> Công cụ, chỗ đặt file và lệnh chạy của từng loại test: mục "Kiểm thử" trong `AGENTS.md` (phần của stack). Thiết kế
> ca test cho một thay đổi: skill `thiet-ke-test`, hoặc làm tay theo mục 8.

## 1. Nguyên tắc

- Test chứng minh **hành vi đúng**, không phải để tăng coverage. Mỗi ca phải nêu được **lỗi nó bắt**; không nêu được thì bỏ.
- Test trong `commands.check` **nhanh, chắc chắn, độc lập**: không gọi mạng ngoài, không phụ thuộc giờ thật, thứ tự chạy hay dữ liệu của test khác.
- Kiểm **hành vi quan sát được** (kết quả trả về, dữ liệu ghi xuống), không kiểm chi tiết cài đặt: refactor không đổi hành vi thì test không đỏ.
- Chỉ mock **biên ngoài hệ thống** (API bên thứ ba, email, thanh toán). Không mock code của dự án; DB dùng bản tạm thật.

## 2. Ba trục phân loại

Mỗi ca mô tả theo cả ba trục, ví dụ "unit · blackbox · regression".

| Trục        | Các loại                                                                                                            |
| ----------- | ------------------------------------------------------------------------------------------------------------------- |
| Phạm vi     | **Unit** (hàm thuần của lõi) · **Integration** (vỏ ngoài + DB thật tạm) · **E2E** (luồng người dùng trên bản build) |
| Thiết kế ca | **Blackbox** (từ đặc tả, mục 3) · **Whitebox** (từ code, mục 4)                                                     |
| Mục đích    | Chức năng · **Regression** · **Smoke/Sanity** · **Bảo mật/Phân quyền** · **Hiệu năng/Tải** (mục 5–7)                |

Kim tự tháp: nhiều unit, vừa phải integration, ít E2E (chỉ luồng chính và luồng tiền). Mỗi ca đặt ở **tầng thấp nhất**
kiểm được nó. Phải dựng DB hay mock nhiều mới test được một quy tắc nghiệp vụ là dấu hiệu logic nằm sai chỗ: tách ra hàm
thuần (`docs/06`).

## 3. Blackbox: ca từ đặc tả

Nguồn: dòng YC ở `docs/10`, hợp đồng API, quy tắc nghiệp vụ. Viết được trước khi có code. Đặc tả không trả lời được kết
quả mong đợi thì hỏi chủ dự án, không đoán.

| Kỹ thuật              | Cách làm (ví dụ: đơn ≥ 500.000đ giảm 5%, ≥ 2.000.000đ giảm 10%)                                                                    |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Phân vùng tương đương | Mỗi vùng xử lý giống nhau một ca, cả vùng sai: < 0, 0–499.999, 500.000–1.999.999, ≥ 2.000.000                                      |
| Giá trị biên          | Ngay dưới, đúng bằng, ngay trên mỗi ranh giới: 499.999 · 500.000 · 500.001 · 0 · -1                                                |
| Bảng quyết định       | Nhiều điều kiện kết hợp (tổng đơn × mã giảm giá × khách VIP): mỗi tổ hợp có nghĩa một ca                                           |
| Chuyển trạng thái     | Mọi chuyển hợp lệ và **chuyển bị cấm** (đơn `đã giao` không về `chờ xác nhận`)                                                     |
| Đoán lỗi              | Rỗng, null, khoảng trắng, chữ có dấu, emoji, rất dài, trùng, gửi hai lần liên tiếp                                                 |
| Thuộc tính (property) | Quy luật đúng với **mọi** input (đọc lại ra như cũ, kết quả không âm…): công cụ sinh hàng trăm input ngẫu nhiên và thu gọn ca hỏng |

## 4. Whitebox: ca từ code

Đọc code tìm đường đi ca blackbox chưa chạm: mỗi nhánh (`if`, `match`, `?:`, `&&`, `||`) cả hai phía; mỗi điều kiện con
tự quyết định kết quả một lần; vòng lặp 0/1/nhiều lần; mọi nhánh trả lỗi hoặc `return` sớm; ngay tại hằng số và phép so
sánh code dùng (`<` hay `<=`, làm tròn, tràn số).

- **Coverage** chỉ để tìm chỗ hổng: dòng chưa chạy thì hỏi "có ca nào đáng test không", không viết test để tô xanh.
- **Mutation testing** đo test có thật sự bắt lỗi: công cụ cố tình sửa code (đổi `<` thành `<=`, bỏ một dòng) và chạy
  test; bản sửa nào test vẫn xanh là chỗ test hở. Chậm, nên chạy theo lịch trên CI, không trong `commands.check`.

## 5. Regression, smoke, sanity

- **Mỗi bug sửa xong có test tái hiện đúng bug đó**, thấy **đỏ** đúng lý do trước khi sửa. Tên hoặc comment ghi mã YC
  hoặc mã `docs/09`. CI chặn PR có commit `fix` mà không thêm/sửa test (mục 9).
- Toàn bộ test là bộ regression: `commands.check` xanh trước mỗi lần báo "xong". Thay đổi lớn (refactor, nâng thư viện,
  đổi schema) chạy thêm `commands.e2e` dù không sửa giao diện.
- **Smoke:** vài kiểm tra nông, dưới 1 phút, sau mỗi build và deploy (app lên, health OK, trang chủ 200). Là test thật
  trong repo, không phải danh sách bấm tay. Đỏ thì dừng.
- **Sanity:** sau bản sửa nhỏ, chạy riêng test liên quan (lọc theo tên/file) để lặp nhanh, rồi mới chạy `commands.check`.

## 6. Bảo mật và phân quyền

Bắt buộc cho thao tác có kiểm quyền, nhận input ngoài hoặc đụng dữ liệu cá nhân (`docs/13`). Là integration test đi qua
tầng kiểm quyền thật, chạy trong `commands.check`.

- **Ma trận quyền:** vai trò (khách, người dùng, chủ sở hữu, quản trị) × thao tác; ô bị cấm phải chặn đúng mã (401/403/404)
  và dữ liệu không đổi.
- **Dữ liệu người khác (IDOR):** A đổi id thành của B → bị chặn. Ca hay bị quên nhất.
- **Input độc hại:** SQL injection, `<script>`, `../`, sai kiểu, trường thừa, body quá lớn, số âm/cực lớn ở tiền và số
  lượng → từ chối ở biên, không lỗi 500.
- **Không lộ dữ liệu:** response không có trường nhạy cảm; lỗi 500 không lộ chi tiết. Rate limit và bộ lọc có hiệu lực
  (test cả cách lách). Thao tác nhạy cảm có bản ghi audit.
- Ngoài `commands.check`: quét bảo mật app đang chạy (DAST) theo lịch, trên môi trường thử, không trên production.

## 7. Hiệu năng và tải

- **Trong `commands.check`** chỉ kiểm thứ **đếm được**: số truy vấn của một thao tác không tăng theo số bản ghi (N+1),
  ngân sách kích thước JS/response. Không `assert thời gian < X`: máy CI nhanh chậm thất thường (`docs/09` C3).
- **Đo tải** chạy riêng, trên bản build giống production: ghi kịch bản, số người dùng đồng thời, thời gian, môi trường,
  p50/p95/p99, tỉ lệ lỗi. Ngưỡng đặt **trước** khi đo. Không bắn tải vào production hay dịch vụ bên thứ ba khi chưa
  được chủ dự án đồng ý.
- **Khả năng tiếp cận** (a11y) kiểm tự động trong E2E trên các trang chính: không có vi phạm mức nghiêm trọng.

## 8. Thiết kế ca test cho một thay đổi

1. Liệt kê hành vi cần đúng, từ YC, đặc tả và diff của nhánh.
2. Blackbox (mục 3), rồi whitebox trên code đã viết (mục 4).
3. Bug → regression; quyền/input ngoài → bảo mật; truy vấn mới → đếm truy vấn; đổi luồng chính → smoke/E2E.
4. Lập bảng, chọn tầng thấp nhất cho mỗi ca, bỏ ca trùng. Viết test, thấy đỏ, làm cho xanh, `commands.check` xanh.

Bảng ca test (dán vào mô tả PR):

| #   | Ca test                      | Kỹ thuật             | Tầng        | Mục đích   | Kết quả mong đợi         |
| --- | ---------------------------- | -------------------- | ----------- | ---------- | ------------------------ |
| 1   | Tổng đơn 500.000đ            | Blackbox · biên      | Unit        | Chức năng  | Giảm 5% (25.000đ)        |
| 2   | A sửa đơn của B              | Blackbox · quyền     | Integration | Bảo mật    | 404, đơn của B không đổi |
| 3   | Mã giảm giá hết hạn (YC-012) | Whitebox · nhánh lỗi | Unit        | Regression | Từ chối, "mã hết hạn"    |

## 9. Viết test tốt

- Chuẩn bị → Thực hiện → Kiểm tra, tách bằng dòng trống. Tên test tiếng Việt mô tả hành vi ("từ chối số lượng âm").
- Một hành vi mỗi test. Dữ liệu dựng bằng hàm tạo có mặc định hợp lệ, mỗi test chỉ ghi phần khác biệt.
- Giờ, số ngẫu nhiên, id truyền vào hoặc cố định. Không `sleep`: chờ theo điều kiện.
- Test lúc xanh lúc đỏ là bug: sửa gốc, hoặc cách ly kèm ghi `docs/09`. Không xóa hay nới test đang đỏ để cho qua.
- PR có commit `fix(...)` mà không đụng file test thì CI (`.github/workflows/tests.yml`) đỏ. Bản sửa thật sự không test
  được (sửa chữ, cấu hình) thì ghi `[không cần test]` kèm lý do trong mô tả PR.
- Chiều ngược lại cũng bị chặn (`scripts/check-test-weakening.mjs`): tổng số ca test giảm, thêm `skip`/`only`/
  `#[ignore]`, thêm comment tắt lint hay tắt kiểm tra kiểu (`eslint-disable`, `@ts-ignore`, `#[allow]`…) thì CI đỏ. Sửa
  file cấu hình test, lint, mutation, CI thì CI cảnh báo để người review xem có hạ ngưỡng không. Có chủ đích (xóa test
  trùng, luật không hợp) thì ghi `[nới kiểm tra]` kèm lý do trong mô tả PR. Người review đọc phần đổi test kỹ hơn phần
  đổi code: agent dưới áp lực "cho xanh" hay sửa test thay vì sửa code.

## 10. Định nghĩa "xong" về kiểm thử

1. Logic mới có unit test, gồm ca biên và nhánh lỗi.
2. Bug đã sửa có test regression, đã thấy đỏ trước khi sửa.
3. Thao tác có kiểm quyền hoặc nhận input ngoài có ca bảo mật.
4. Đổi luồng chính hoặc giao diện: E2E/smoke cập nhật, `commands.e2e` xanh.
5. Mô tả PR có bảng ca test (mục 8) và ghi rõ điều **chưa** test được.
