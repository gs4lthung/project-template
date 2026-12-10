import { describe, expect, it } from "vitest";
import { buildCsp, securityHeaders } from "./security-headers";

const directive = (csp: string, name: string) => csp.split("; ").find((part) => part.startsWith(`${name} `));

describe("buildCsp", () => {
  it("chặn plugin, đổi <base>, gửi form ra ngoài và bị nhúng bởi trang lạ", () => {
    const csp = buildCsp({ mode: "production" });
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("form-action 'self'");
    expect(csp).toContain("frame-ancestors 'self'");
    expect(directive(csp, "frame-src")).toBe("frame-src 'none'");
  });

  it("chỉ dev mới có unsafe-eval", () => {
    expect(buildCsp({ mode: "production" })).not.toContain("'unsafe-eval'");
    expect(directive(buildCsp({ mode: "development" }), "script-src")).toContain("'unsafe-eval'");
  });

  it("thêm host ngoài vào đúng directive, bỏ 'none' khi đã có host", () => {
    const csp = buildCsp({ mode: "production", hosts: { "frame-src": ["https://www.google.com"] } });
    expect(directive(csp, "frame-src")).toBe("frame-src https://www.google.com");
    expect(directive(csp, "script-src")).not.toContain("google");
  });
});

describe("securityHeaders", () => {
  it("có đủ header bắt buộc", () => {
    const keys = securityHeaders({ mode: "production" }).map((header) => header.key);
    expect(keys).toEqual(
      expect.arrayContaining(["Content-Security-Policy", "X-Content-Type-Options", "Strict-Transport-Security"]),
    );
  });
});
