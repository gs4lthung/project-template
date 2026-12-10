import { expect, test } from "@playwright/test";

// Header bảo mật (lib/security-headers.ts) có mặt trên bản build, và trang không vi phạm CSP: thêm dịch vụ ngoài
// (script, iframe, API) mà quên khai báo host thì test này đỏ.
const PAGES = ["/"];

test("trang có header bảo mật, không có X-Powered-By", async ({ page }) => {
  const response = await page.goto("/");
  const headers = response?.headers() ?? {};
  expect(headers["content-security-policy"]).toContain("object-src 'none'");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-powered-by"]).toBeUndefined();
});

for (const path of PAGES) {
  test(`không vi phạm CSP: ${path}`, async ({ page }) => {
    const violations: string[] = [];
    page.on("console", (message) => {
      if (message.text().includes("Content Security Policy")) violations.push(message.text());
    });
    await page.goto(path);
    // "load", không "networkidle": trang có nhiều <Link> thì Next prefetch liên tục, mạng không bao giờ rảnh và
    // test hết giờ (docs/stack/loi-thuong-gap.md P5).
    await page.waitForLoadState("load");
    expect(violations).toEqual([]);
  });
}
