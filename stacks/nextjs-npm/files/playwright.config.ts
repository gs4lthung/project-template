import { defineConfig } from "@playwright/test";

// Test giao diện thật trên Chrome cài sẵn (không tải trình duyệt riêng), chạy trên BẢN BUILD: đúng mã sẽ deploy,
// và không phải biên dịch từng trang lúc chạy. Chạy: npm run e2e
const PORT = 3100;
const BASE_URL = `http://localhost:${PORT}`;
/** next build mất 1–3 phút trước khi server lên. */
const SERVER_START_TIMEOUT_MS = 300_000;

export default defineConfig({
  testDir: "e2e",
  outputDir: ".screenshots/e2e-results",
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: BASE_URL,
    channel: "chrome",
    locale: "vi-VN",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: `npm run build && npm run start -- --port ${PORT}`,
    url: BASE_URL,
    // Mặc định luôn tự build và bật bản build: dùng lại server đang chạy thì có thể đang test nhầm dev server
    // (docs/09 C5). Lặp nhanh ở máy: tự chạy `npm run build && npm run start -- --port 3100` ở một terminal, rồi
    // E2E_REUSE_SERVER=1 npm run e2e (không build lại). CI không đặt biến này nên luôn build mới.
    reuseExistingServer: process.env.E2E_REUSE_SERVER === "1",
    timeout: SERVER_START_TIMEOUT_MS,
  },
});
