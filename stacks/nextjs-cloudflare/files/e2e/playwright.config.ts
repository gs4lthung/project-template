import path from "node:path";
import { defineConfig } from "@playwright/test";

// Test giao diện thật trên Chrome cài sẵn (không phải tải trình duyệt), chạy trên BẢN BUILD: đúng mã sẽ deploy,
// và không phải biên dịch từng trang lúc chạy. Chạy: pnpm e2e
const ROOT = path.join(import.meta.dirname, "..");
const WEB_URL = process.env.WEB_URL ?? "http://localhost:5174";
const WEB_PORT = new URL(WEB_URL).port;
/** vite build mất 1–2 phút trước khi server lên. */
const SERVER_START_TIMEOUT_MS = 300_000;

export default defineConfig({
  testDir: ".",
  outputDir: path.join(ROOT, ".screenshots", "e2e-results"),
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: WEB_URL,
    channel: "chrome",
    locale: "vi-VN",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: `pnpm --filter web build && pnpm --filter web start --port ${WEB_PORT} --strictPort`,
    url: WEB_URL,
    cwd: ROOT,
    // Mặc định luôn tự build và bật bản build: dùng lại server đang chạy thì có thể đang test nhầm dev server
    // (docs/stack/loi-thuong-gap.md R18). Lặp nhanh ở máy: tự chạy lệnh webServer ở trên ở một terminal, rồi
    // E2E_REUSE_SERVER=1 pnpm e2e (không build lại). CI không đặt biến này nên luôn build mới.
    reuseExistingServer: process.env.E2E_REUSE_SERVER === "1",
    timeout: SERVER_START_TIMEOUT_MS,
  },
});
