---
name: thiet-ke-test
description: Thiết kế và viết test cho một tính năng, một bản sửa lỗi hoặc diff của nhánh — lập bảng ca test theo blackbox, whitebox, regression, smoke/sanity, bảo mật/phân quyền, hiệu năng (unit/integration/E2E), rồi viết test chạy được và làm cho commands.check xanh. Dùng khi người dùng nói "viết test", "thiết kế test", "test case", "kiểm thử", "blackbox", "whitebox", "regression"; và tự dùng khi vừa làm xong logic nghiệp vụ mới hoặc sửa bug mà chưa có test.
---

# Thiết kế và viết test

Quy chuẩn gốc: `docs/12-quy-chuan-kiem-thu.md`; skill này là các bước của mục 8 trong đó. Đọc mục 1–2 trước, các mục khác đọc khi tới bước cần (số mục ghi trong bảng ở bước 2).
Công cụ test, chỗ đặt file và lệnh chạy: mục "Kiểm thử" trong `AGENTS.md` (phần của stack) và `stack.json`. Không tự đoán lệnh.

## 1. Xác định phạm vi

Đối tượng test, theo thứ tự ưu tiên:

1. Thứ người dùng chỉ ra (file, hàm, endpoint, màn hình, mã YC, mã lỗi).
2. Không chỉ ra: diff của nhánh hiện tại so với `origin/staging` (`git diff origin/staging...HEAD` và thay đổi chưa commit).
3. Đang ở `main`/`staging` và không có diff: hỏi người dùng muốn test phần nào.

Đọc: dòng YC liên quan ở `docs/10`, quy tắc NV liên quan ở `docs/14`, `README.md` của thư mục tính năng (sơ đồ state machine, sequence, use case là nguồn ca test chuyển trạng thái, luồng, ma trận quyền), mục lỗi liên quan ở `docs/09`, code đối tượng test và **test đang có** của nó (để không viết trùng, và theo đúng cách viết sẵn có của dự án: hàm tạo dữ liệu, helper dựng app/DB).

Đạt khi viết được danh sách **hành vi cần đúng** (mỗi dòng một hành vi, có kết quả mong đợi). Kết quả mong đợi nào đặc tả không trả lời được thì hỏi chủ dự án, không tự đoán.

## 2. Lập bảng ca test

Đi lần lượt từng nguồn, mỗi ca ghi lý do tồn tại (lỗi nó bắt được):

| Bước               | Áp dụng khi                                                               | Kỹ thuật (`docs/12`)                                                                                  |
| ------------------ | ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Blackbox           | Luôn                                                                      | Phân vùng tương đương, giá trị biên, bảng quyết định, chuyển trạng thái, đoán lỗi, thuộc tính (mục 3) |
| Whitebox           | Code đã có                                                                | Mỗi nhánh/điều kiện/vòng lặp/nhánh lỗi chưa có ca nào chạm tới (mục 4)                                |
| Regression         | Sửa bug                                                                   | Ca tái hiện đúng bug, ghi mã YC hoặc mã `docs/09` (mục 5)                                             |
| Bảo mật/phân quyền | Có kiểm quyền, input từ ngoài, dữ liệu cá nhân                            | Ma trận vai trò × thao tác, IDOR, input độc hại, không lộ dữ liệu, rate limit, audit (mục 6)          |
| Hiệu năng, a11y    | Truy vấn mới, vòng lặp trên dữ liệu, thêm thư viện phía client, trang mới | Đếm truy vấn (chống N+1), ngân sách kích thước, kiểm a11y trong E2E (mục 7)                           |
| Smoke/E2E          | Đổi luồng chính, route, khởi động app                                     | Cập nhật smoke/E2E của luồng đó (mục 2, 5)                                                            |

Rồi:

- Mỗi ca chọn **tầng thấp nhất** kiểm được nó (unit trước, integration khi cần kiểm quyền/DB thật, E2E chỉ cho luồng chính).
- Gộp ca trùng, bỏ ca không nêu được lỗi nó bắt.
- Ca cần làm ngoài `commands.check` (đo tải, đo thời gian phản hồi) thì ghi vào phần "Đề xuất chạy riêng", không viết vào bộ test thường.

Trình bày bảng cho người dùng theo mẫu ở `docs/12` mục 8 (cột: #, Ca test, Kỹ thuật, Tầng, Mục đích, Kết quả mong đợi), nhóm theo đối tượng test.

- Người dùng chỉ hỏi kế hoạch test ("thiết kế test", "liệt kê test case"): dừng ở đây, hỏi có viết code test không.
- Người dùng đã bảo viết test, hoặc đang trong luồng làm một thay đổi: đi tiếp ngay.

## 3. Viết test

- Đặt file và dùng công cụ đúng theo mục "Kiểm thử" của stack; bắt chước test sẵn có gần nhất.
- Theo `docs/12` mục 9: Chuẩn bị → Thực hiện → Kiểm tra; tên test tiếng Việt mô tả hành vi, test kiểm một quy tắc nghiệp vụ thì tên bắt đầu bằng mã (`"NV-012: …"`, để `scripts/check-docs.mjs` thấy quy tắc đã có test); một hành vi mỗi test; dữ liệu qua hàm tạo; giờ/ngẫu nhiên truyền vào; không `sleep`, không gọi mạng ngoài.
- Ca regression: chạy test **trước khi sửa** và xác nhận nó đỏ đúng lý do của bug. Bug đã được sửa sẵn thì tạm hoàn tác bản sửa (hoặc lý luận rõ từ diff) để chắc test bắt được bug, rồi khôi phục.
- Chỉ mock biên ngoài hệ thống (API bên thứ ba, email, thanh toán). Không mock code của dự án, không mock DB khi stack có cách dựng DB tạm.
- Không sửa code sản phẩm để "dễ test" ngoài phạm vi yêu cầu. Thấy logic nghiệp vụ dính I/O nên không unit test được: báo ra và đề xuất tách hàm thuần, chỉ làm khi người dùng đồng ý (hoặc khi nó nằm trong thay đổi đang làm).
- Test đỏ vì **code sai** (không phải test sai): dừng, báo người dùng ca nào lộ lỗi gì. Sửa code chỉ khi thuộc phạm vi việc đang làm; nếu là lỗi mới thì ghi `docs/10` (YC mới) trước khi sửa.

## 4. Chạy và kiểm

1. Chạy riêng test vừa viết (sanity) bằng bộ lọc của công cụ test để lặp nhanh.
2. Chạy `commands.check`. Có ca E2E/smoke thì chạy thêm `commands.e2e`.
3. Chạy lại lần nữa phần test mới: kết quả phải giống hệt (không lúc xanh lúc đỏ).

Đạt khi `commands.check` (và `commands.e2e` nếu có ca E2E) xanh, với kết quả thật từ lệnh.

## 5. Báo cáo

Bằng tiếng Việt, ngắn gọn:

- Bảng ca test cuối cùng, đánh dấu ca nào đã có test (kèm `file:dòng`), ca nào chưa và vì sao.
- Kết quả lệnh thật: số test, xanh/đỏ, thời gian.
- Lỗi code lộ ra (nếu có).
- "Đề xuất chạy riêng": ca tải/hiệu năng cần môi trường riêng, với kịch bản và ngưỡng đề nghị.

Bảng này dùng lại trong mô tả PR (skill `hoan-tat`).
