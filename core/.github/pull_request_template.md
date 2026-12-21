## Thay đổi gì và vì sao

<!-- Mỗi mã REQ một đoạn ngắn. Có đặc tả thì dẫn link docs/specs/REQ-<số>-*.md. -->

## Tầng rủi ro

<!-- Chọn một, xóa các dòng còn lại. Người review đọc theo tầng, không theo người viết (người hay AI). -->

- **Cao**: quyền, đăng nhập, tiền, migration hay xóa dữ liệu, secret, CI và hạ tầng, hoặc đụng đường dẫn trong `.github/CODEOWNERS`. Chủ dự án đọc từng dòng, chạy `/security-review`.
- **Vừa**: logic nghiệp vụ, API, truy vấn. Đọc kỹ test và phần logic.
- **Thấp**: giao diện, chữ, tài liệu, refactor đã có test phủ. Đọc lướt, dựa vào CI.

## Bằng chứng

<!-- Lệnh đã chạy và kết quả thật (số test, exit code), ảnh hoặc video nếu đổi giao diện. Không ghi "đã pass" suông. -->

## Ca test

<!-- Bảng ca test theo docs/12 mục 8. Sửa bug: test tái hiện lỗi đã đỏ trước khi sửa. -->

## Agent đã cân nhắc

<!-- Phần do AI viết; các phương án đã cân nhắc và loại bỏ, vì sao; chỗ agent không chắc. -->

## Chưa kiểm tra được

<!-- Những gì chưa chạy thử hay chưa có test, và vì sao. -->

## Cần người review xem kỹ

<!-- Chỗ cụ thể (file:dòng) cần góp ý. Có xóa/skip test hay tắt lint thì ghi [nới kiểm tra] kèm lý do. -->
