---
name: spec
description: Viết đặc tả ngắn trước khi code một thay đổi không nhỏ: nhắc lại điều đã hiểu, hỏi trắc nghiệm đúng trọng tâm, ghi docs/specs/REQ-<số>-<tên>.md (Mục tiêu, Bối cảnh, Ràng buộc, Xong khi, lát cắt), dừng cho người dùng xem sau lát đầu tiên. Dùng khi làm tính năng hay dự án từ đầu, yêu cầu chạm nhiều file, đổi nghiệp vụ, đổi dữ liệu hay quyền, hoặc còn mơ hồ; người dùng nói "lên kế hoạch", "spec", "đặc tả".
---

# Viết đặc tả trước khi code

Agent viết code rất nhanh, còn sửa đúng ý thì chậm: phần đáng đầu tư là thống nhất **làm gì và thế nào là xong** trước khi viết. Đặc tả ngắn để người đọc hết và review được; kế hoạch dài hàng nghìn dòng không ai review thật.

**Không cần đặc tả:** sửa chữ, sửa lỗi nhỏ đã rõ nguyên nhân, thay đổi một file. Khi đó làm luôn.

## 1. Phỏng vấn

Làm từ đầu dễ lệch ý nhất: agent lấp mọi chỗ người dùng chưa nói bằng phỏng đoán, rồi xây cả khối trên đó. Mục tiêu của bước này là đưa các phỏng đoán ra sớm, khi sửa còn rẻ.

Đọc trước: dòng REQ trong `docs/10` (làm nhóm: issue, `gh issue view <số>`), `docs/16-preferences.md` (gu của chủ dự án), `README.md` của tính năng liên quan, `docs/14` (BR đang hiệu lực), code hiện tại.

1. **Nhắc lại điều đã hiểu** trong 3–5 dòng ("Tôi hiểu bạn muốn…"), kèm danh sách **giả định** đang dùng. Người dùng sửa chỗ sai dễ hơn tự nghĩ ra mọi điều cần nói.
2. **Hỏi đúng trọng tâm**: chỉ hỏi câu mà câu trả lời khác nhau sẽ cho ra sản phẩm khác nhau, câu ảnh hưởng lớn hỏi trước. Thường là:
   - Ai dùng, trong tình huống nào, kết quả mong muốn là gì?
   - Giống cái gì (app, trang, ảnh chụp)? Điều gì **không** muốn?
   - Ca biên và ca lỗi: dữ liệu rỗng, trùng, quá giới hạn, không có quyền, làm hai lần?
   - Điều gì không được đổi (dữ liệu cũ, API đang có người dùng)? Ưu tiên gì khi phải đánh đổi (nhanh, đẹp, đầy đủ)?
   - Làm sao biết là xong (người dùng sẽ thử thế nào)?
3. **Mỗi câu là trắc nghiệm**: 2–4 phương án cụ thể, phương án đề xuất đứng đầu kèm lý do ngắn (Claude Code: dùng công cụ hỏi có lựa chọn). Câu mở chỉ dùng khi không đoán nổi phương án.
4. **Tối đa khoảng 4 câu mỗi lượt, 2 lượt.** Điều chưa kịp hỏi thì chọn phương án phổ biến, đơn giản nhất và ghi vào mục "Tự chọn" của đặc tả để người dùng sửa sau. Người dùng trả lời "tùy bạn" cũng làm vậy.
5. **Câu đã hỏi mà người dùng quên trả lời thì giữ lại, không tự chọn.** Ghi vào mục "Còn chờ trả lời" của đặc tả, làm tiếp phần không phụ thuộc vào nó, và nhắc lại ở đầu tin nhắn kế tiếp (nguyên câu hỏi cùng các phương án) cho đến khi người dùng trả lời hoặc nói "tùy bạn". Câu đó chặn phần việc sắp làm thì dừng chờ.
6. **Câu trả lời mơ hồ thì hỏi lại, không đoán** (lượt hỏi lại không tính vào giới hạn trên). Mơ hồ là khi câu trả lời hiểu được theo hai cách cho ra sản phẩm khác nhau, hoặc dùng từ cảm tính ("đẹp hơn", "chuyên nghiệp", "như bình thường"). Hỏi lại bằng cách nêu cụ thể các cách hiểu: "Ý bạn là (a) … hay (b) …?", hoặc "Tôi hiểu là …, đúng không?". Đừng hỏi lại nguyên câu cũ.

Không hỏi điều đọc code hay `docs/16` là biết. Giao diện hay luồng còn mơ hồ: đưa 2–3 hướng ngắn (bố cục, luồng màn hình bằng chữ hay sơ đồ) cho người dùng chọn thay vì hỏi họ mô tả.

## 2. Ghi đặc tả

File `docs/specs/REQ-<số>-<tên-ngắn>.md`, **dưới khoảng 200 dòng**:

```markdown
# REQ-<số>: <tên>

## Mục tiêu

<một đoạn: ai, cần gì, vì sao>

## Bối cảnh

<code và tính năng liên quan (đường dẫn), BR đang áp dụng, quyết định đã có (ADR)>

## Ràng buộc

- <điều không được đổi, giới hạn kỹ thuật, bảo mật, hiệu năng>

## Xong khi

- [ ] <điều kiện kiểm được: input → kết quả, kể cả ca lỗi và ca không có quyền>

## Phạm vi file

- Sửa: <file, thư mục sẽ sửa hay thêm>
- Bị ảnh hưởng: <chỗ khác đang dùng code sắp đổi (tìm bằng grep), sẽ kiểm hay sửa theo>

## Lát cắt

1. <lát mỏng chạy được đầu-cuối (giao diện → logic → dữ liệu), không làm theo từng tầng>

## Quy tắc nghiệp vụ mới hoặc đổi

<BR-<số> thêm/sửa, sẽ ghi vào docs/14>

## Ngoài phạm vi

- <thứ người dùng có thể nghĩ là có nhưng lần này không làm>

## Còn chờ trả lời

- <câu đã hỏi mà người dùng chưa trả lời, kèm phương án; nhắc lại cho đến khi có câu trả lời>

## Tự chọn

- <điều agent tự quyết vì chưa kịp hỏi hoặc người dùng nói "tùy bạn", kèm lý do>
```

"Phạm vi file" lấy từ code thật, không đoán: đọc bản đồ tính năng (`docs/design/README.md`), rồi grep tên hàm, bảng, route sắp đổi để tìm mọi chỗ đang dùng. Ở dự án lớn đây là chỗ hay sai nhất: sửa một nơi mà không biết còn nơi khác phụ thuộc. Khi làm, cần sửa file ngoài danh sách thì cập nhật đặc tả và nói rõ lý do.

Mỗi điều "Xong khi" phải kiểm được bằng test hoặc chạy thử: đó là đầu vào cho skill `test-design` và cho subagent `reviewer`, `verifier`.

## 3. Chốt và làm

- Đưa đặc tả cho người dùng xem; sửa đến khi họ đồng ý. Ghi quyết định vào cột "Quyết định / kết quả" của dòng REQ.
- Thay đổi lớn: bắt đầu phần code trong **phiên mới** (hoặc sau `/clear`) chỉ với đặc tả, để ngữ cảnh không còn phần thảo luận lan man.
- Làm từng lát cắt, mỗi lát có test và commit riêng. Phát hiện đặc tả sai thì sửa đặc tả trước, không lặng lẽ làm khác.
- **Dừng sau lát cắt đầu tiên** của tính năng hay dự án làm từ đầu: báo người dùng cách chạy thử hay xem (lệnh, đường dẫn trang, ảnh chụp), hỏi có đúng hướng không rồi mới làm tiếp. Lệch lúc này mới mất khoảng một phần mười công sức.
- Người dùng sửa theo kiểu "tôi muốn X hơn" mà còn đúng cho lần sau: ghi vào `docs/16-preferences.md`.
- Xong: phần mô tả lâu dài (hành vi, BR, sơ đồ) đưa vào `README.md` của tính năng; file đặc tả giữ lại làm lịch sử "vì sao làm vậy".
