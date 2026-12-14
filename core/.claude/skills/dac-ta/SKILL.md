---
name: dac-ta
description: Viết đặc tả ngắn trước khi code một thay đổi không nhỏ: phỏng vấn người dùng, ghi docs/dac-ta/YC-<số>-<tên>.md (Mục tiêu, Bối cảnh, Ràng buộc, Xong khi, lát cắt). Dùng khi yêu cầu chạm nhiều file, đổi nghiệp vụ, đổi dữ liệu hay quyền, hoặc còn mơ hồ; người dùng nói "lên kế hoạch", "spec", "đặc tả".
---

# Viết đặc tả trước khi code

Agent viết code rất nhanh, còn sửa đúng ý thì chậm: phần đáng đầu tư là thống nhất **làm gì và thế nào là xong** trước khi viết. Đặc tả ngắn để người đọc hết và review được; kế hoạch dài hàng nghìn dòng không ai review thật.

**Không cần đặc tả:** sửa chữ, sửa lỗi nhỏ đã rõ nguyên nhân, thay đổi một file. Khi đó làm luôn.

## 1. Phỏng vấn

Đọc trước: dòng YC trong `docs/10`, `README.md` của tính năng liên quan, `docs/14` (NV đang hiệu lực), code hiện tại. Rồi hỏi người dùng **những gì code không trả lời được**, mỗi lần vài câu, ưu tiên câu làm thay đổi cách làm:

- Ai dùng, trong tình huống nào, kết quả mong muốn là gì?
- Ca biên và ca lỗi: dữ liệu rỗng, trùng, quá giới hạn, không có quyền, làm hai lần?
- Điều gì **không** được đổi (dữ liệu cũ, API đang có người dùng, hành vi khác)?
- Làm sao biết là xong (người dùng sẽ thử thế nào)?

Không hỏi điều đọc code là biết. Người dùng trả lời "tùy bạn" thì chọn phương án phổ biến, đơn giản nhất và ghi rõ là tự chọn.

## 2. Ghi đặc tả

File `docs/dac-ta/YC-<số>-<tên-ngắn>.md`, **dưới khoảng 200 dòng**:

```markdown
# YC-<số>: <tên>

## Mục tiêu

<một đoạn: ai, cần gì, vì sao>

## Bối cảnh

<code và tính năng liên quan (đường dẫn), NV đang áp dụng, quyết định đã có (ADR)>

## Ràng buộc

- <điều không được đổi, giới hạn kỹ thuật, bảo mật, hiệu năng>

## Xong khi

- [ ] <điều kiện kiểm được: input → kết quả, kể cả ca lỗi và ca không có quyền>

## Lát cắt

1. <lát mỏng chạy được đầu-cuối (giao diện → logic → dữ liệu), không làm theo từng tầng>

## Quy tắc nghiệp vụ mới hoặc đổi

<NV-<số> thêm/sửa, sẽ ghi vào docs/14>

## Ngoài phạm vi

- <thứ người dùng có thể nghĩ là có nhưng lần này không làm>
```

Mỗi điều "Xong khi" phải kiểm được bằng test hoặc chạy thử: đó là đầu vào cho skill `thiet-ke-test` và cho subagent `reviewer`, `verifier`.

## 3. Chốt và làm

- Đưa đặc tả cho người dùng xem; sửa đến khi họ đồng ý. Ghi quyết định vào cột "Quyết định / kết quả" của dòng YC.
- Thay đổi lớn: bắt đầu phần code trong **phiên mới** (hoặc sau `/clear`) chỉ với đặc tả, để ngữ cảnh không còn phần thảo luận lan man.
- Làm từng lát cắt, mỗi lát có test và commit riêng. Phát hiện đặc tả sai thì sửa đặc tả trước, không lặng lẽ làm khác.
- Xong: phần mô tả lâu dài (hành vi, NV, sơ đồ) đưa vào `README.md` của tính năng; file đặc tả giữ lại làm lịch sử "vì sao làm vậy".
