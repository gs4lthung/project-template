import { expect, test } from "@playwright/test";

test("trang chủ hiện tiêu đề và có header bảo mật @smoke",async ({ page }) => {
  const response = await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const headers = response?.headers() ?? {};
  expect(headers["content-security-policy"]).toContain("object-src 'none'");
  expect(headers["x-content-type-options"]).toBe("nosniff");
});

test("font và CSS chỉ tải từ chính trang, không gọi Google Fonts", async ({ page }) => {
  const origins = new Set<string>();
  page.on("request", (request) => {
    if (["font", "stylesheet"].includes(request.resourceType())) origins.add(new URL(request.url()).origin);
  });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  expect([...origins]).toEqual([new URL(page.url()).origin]);
});
