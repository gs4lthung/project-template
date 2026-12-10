import { describe, expect, it } from "vitest";
import { serializeJsonLd } from "./json-ld";

describe("serializeJsonLd", () => {
  it('thoát "<" để giá trị không đóng được thẻ script', () => {
    const payload = { name: "</script><img src=x onerror=alert(1)>" };
    const json = serializeJsonLd(payload);
    expect(json).not.toContain("<");
    expect(JSON.parse(json)).toEqual(payload);
  });
});
