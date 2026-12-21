# Sổ quy tắc nghiệp vụ

Quy tắc nghiệp vụ **đang có hiệu lực** của dự án: ai muốn, vì sao, nằm ở code nào, test nào kiểm. Khác với
[10-requirements-log.md](./10-requirements-log.md) (ghi theo thời gian, ai yêu cầu gì khi nào), sổ này ghi **hiện trạng**:
người mới đọc sổ này là biết hệ thống đang phải tuân theo những luật gì, kể cả những luật trông vô lý.

## Quy tắc ghi (bắt buộc với AI agent)

1. Yêu cầu thay đổi có thêm, sửa hay bỏ một luật nghiệp vụ (giá, giảm giá, quyền, hạn mức, trạng thái, thời hạn, công
   thức, ngoại lệ cho khách cụ thể…) thì cập nhật sổ này **trong cùng PR** với code.
2. Mỗi quy tắc một mã `BR-<số>` tăng dần, không dùng lại. Ghi **lý do** theo lời chủ dự án (luật, hợp đồng, sự cố cũ,
   yêu cầu của đối tác…). Không biết lý do thì hỏi; vẫn không rõ thì ghi "chưa rõ lý do, chủ dự án xác nhận giữ".
3. Code hiện thực quy tắc có comment `// BR-<số>: <một dòng vì sao>` ở chỗ không hiển nhiên. Tên test kiểm quy tắc chứa
   mã `BR-<số>` (ví dụ `"BR-012: đơn từ 2 triệu giảm 10%"`): đổi sai quy tắc thì test đỏ kèm lý do.
4. Quy tắc bị thay hay bỏ: **không xóa dòng**. Đổi trạng thái thành `thay bởi BR-<số>` hoặc `bỏ (REQ-<số>)`, để người sau
   thấy lịch sử. Xóa luôn code và test của quy tắc đã bỏ.
5. `node scripts/check-docs.mjs` (chạy trong CI) kiểm: mã BR/REQ/ADR nhắc trong code đều có trong sổ; quy tắc `hiệu lực`
   có ít nhất một test chứa mã của nó.

Trạng thái: `hiệu lực` · `thay bởi BR-<số>` · `bỏ (REQ-<số>)`.

## Trước khi xóa hay sửa code trông thừa hoặc lạ

Đoạn code trông vô lý thường là một quy tắc hay một lỗi cũ mà người viết đã quên ghi lại. Trước khi đụng vào:

1. Tìm mã trong comment (`BR-`, `REQ-`, `ADR-`, mã lỗi `docs/09`) rồi tra sổ tương ứng.
2. `git log -S "<đoạn code đặc trưng>" --oneline` và `git blame <file>`: đọc commit và PR đã thêm nó.
3. Tìm test kiểm nó (chạy thử bỏ đoạn code xem test nào đỏ).
4. Vẫn không rõ: **hỏi chủ dự án, không tự xóa**. Tìm ra lý do thì ghi luôn vào sổ này (hoặc comment `vì sao`) để người
   sau không phải đào lại.

## Bảng quy tắc

| Mã  | Quy tắc | Lý do / nguồn | Code | Test | Trạng thái |
| --- | ------- | ------------- | ---- | ---- | ---------- |
