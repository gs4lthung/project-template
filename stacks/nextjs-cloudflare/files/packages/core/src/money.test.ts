import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { formatVnd } from "./money.ts";

describe("formatVnd", () => {
  it("định dạng theo kiểu Việt Nam", () => {
    expect(formatVnd(1_500_000)).toBe("1.500.000 ₫");
    expect(formatVnd(0)).toBe("0 ₫");
  });

  it("từ chối số lẻ và số âm", () => {
    expect(() => formatVnd(1.5)).toThrow(RangeError);
    expect(() => formatVnd(-1)).toThrow(RangeError);
  });

  // Test thuộc tính (docs/12 mục 3): fast-check sinh hàng trăm số ngẫu nhiên, hỏng thì thu gọn về ca nhỏ nhất.
  it("với mọi số nguyên không âm: bỏ dấu phân cách thì ra đúng số ban đầu", () => {
    fc.assert(
      fc.property(fc.maxSafeNat(), (amount) => {
        expect(Number(formatVnd(amount).replace(/\D/g, ""))).toBe(amount);
      }),
    );
  });
});
