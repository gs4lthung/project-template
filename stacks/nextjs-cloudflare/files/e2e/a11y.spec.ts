import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// Kiểm tự động khả năng tiếp cận trên bản build (docs/12 mục 7). Thêm trang chính mới vào PAGES.
const PAGES = ["/"];
/** Mức axe chặn test. Mức thấp hơn (minor, moderate) xem trong báo cáo, sửa khi rà soát. */
const BLOCKING_IMPACTS = new Set(["serious", "critical"]);

for (const pagePath of PAGES) {
  test(`trang ${pagePath} không có lỗi khả năng tiếp cận nghiêm trọng`, async ({ page }) => {
    await page.goto(pagePath);
    const { violations } = await new AxeBuilder({ page }).analyze();
    const blocking = violations.filter((violation) => BLOCKING_IMPACTS.has(violation.impact ?? ""));
    expect(blocking.map((violation) => `${violation.id}: ${violation.help}`)).toEqual([]);
  });
}
