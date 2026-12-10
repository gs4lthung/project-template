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
});
