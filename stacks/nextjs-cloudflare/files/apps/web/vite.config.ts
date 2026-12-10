import { defineConfig } from "vite";
import vinext from "vinext";
import { cloudflare } from "@cloudflare/vite-plugin";

/** Cổng cố định: e2e và BRAND.url trỏ tới cổng này. Thêm app thứ hai thì dùng cổng khác. */
const DEV_PORT = 5174;

export default defineConfig({
  server: { port: DEV_PORT, strictPort: true },
  plugins: [
    vinext(),
    cloudflare({
      viteEnvironment: { name: "rsc", childEnvironments: ["ssr"] },
    }),
  ],
});
