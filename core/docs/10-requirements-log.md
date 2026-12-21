# Nhật ký yêu cầu thay đổi

Ghi lại mọi yêu cầu thay đổi của chủ dự án: tính năng, giao diện, nghiệp vụ, thương hiệu, quy trình. Mục đích: biết **ai muốn gì, vì sao, đã làm chưa, nằm ở nhánh nào**, kể cả khi đổi AI agent hay mở chat mới.

> **Dự án làm nhóm** (`"team": true` trong `stack.json`): không dùng bảng này. Mỗi yêu cầu là một GitHub issue, mã
> REQ là số issue (issue #42 → `REQ-042`), xem [docs/17 mục 2](./17-teamwork.md).

## Quy tắc ghi (bắt buộc với AI agent)

1. Khi người dùng yêu cầu một thay đổi, **thêm một dòng vào đầu bảng** trước khi bắt tay làm, trạng thái `đang làm`.
2. Làm xong thì sửa trạng thái thành `xong`, điền nhánh (nếu có) và kết quả chính. Bỏ dở hoặc người dùng đổi ý thì ghi `hủy` hoặc `hoãn`, kèm lý do.
3. Cột "Yêu cầu" giữ gần với lời người dùng (tóm tắt ngắn). Cột "Quyết định / kết quả" ghi những gì đã chốt, kể cả câu trả lời của người dùng cho các câu hỏi làm rõ.
4. Không ghi câu hỏi đơn thuần hay việc vặt không đổi gì.
5. Yêu cầu không nhỏ (nhiều file, đổi nghiệp vụ, dữ liệu hay quyền) có đặc tả `docs/specs/REQ-<số>-<tên>.md` viết trước khi code (Mục tiêu, Bối cảnh, Ràng buộc, Xong khi). Cột "Quyết định / kết quả" dẫn link tới đó.
6. Mã yêu cầu `REQ-<số>` tăng dần, bắt đầu từ `REQ-001`. Dùng mã này trong tên nhánh và commit khi có thể (xem [11-git-workflow.md](./11-git-workflow.md)).

Trạng thái: `đang làm` · `xong` · `hoãn` · `hủy`.

## Bảng yêu cầu

| Mã  | Ngày | Yêu cầu | Quyết định / kết quả | Nhánh | Trạng thái |
| --- | ---- | ------- | -------------------- | ----- | ---------- |
