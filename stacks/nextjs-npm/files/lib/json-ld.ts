/**
 * JSON cho thẻ <script type="application/ld+json">. Mọi dấu "<" được thay bằng chuỗi thoát unicode của nó (sáu ký
 * tự: gạch chéo ngược, u, 0, 0, 3, c), nên giá trị chứa "</script>" không đóng được thẻ để chèn HTML. JSON.parse đọc
 * lại vẫn ra "<" như cũ.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
