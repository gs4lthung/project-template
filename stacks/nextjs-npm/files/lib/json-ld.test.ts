import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { serializeJsonLd } from "./json-ld";

describe("serializeJsonLd", () => {
  it('thoát "<" để giá trị không đóng được thẻ script', () => {
    const payload = { name: "</script><img src=x onerror=alert(1)>" };
    const json = serializeJsonLd(payload);
    expect(json).not.toContain("<");
    expect(JSON.parse(json)).toEqual(payload);
  });

  // Test thuộc tính (docs/12 mục 3): fast-check sinh hàng trăm giá trị JSON ngẫu nhiên, hỏng thì thu gọn về ca nhỏ nhất.
  it('với mọi giá trị JSON: không còn "<" và đọc lại giống JSON.stringify thường', () => {
    fc.assert(
      fc.property(fc.jsonValue(), (value) => {
        const json = serializeJsonLd(value);
        expect(json).not.toContain("<");
        expect(JSON.parse(json)).toEqual(JSON.parse(JSON.stringify(value)));
      }),
    );
  });
});
