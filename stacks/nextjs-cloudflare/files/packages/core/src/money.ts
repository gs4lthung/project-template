// Ví dụ một quy tắc thuần ở core: tiền lưu số nguyên (đồng), chỉ định dạng khi hiển thị. Xóa khi có nghiệp vụ thật.

const VND_FORMAT = new Intl.NumberFormat("vi-VN");

/** 1500000 → "1.500.000 ₫". Ném lỗi nếu không phải số nguyên không âm: tiền không bao giờ có phần lẻ. */
export function formatVnd(amount: number): string {
  if (!Number.isSafeInteger(amount) || amount < 0) throw new RangeError(`Số tiền không hợp lệ: ${amount}`);
  return `${VND_FORMAT.format(amount)} ₫`;
}
