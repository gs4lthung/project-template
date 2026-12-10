import { defineConfig } from "vitest/config";

// Vitest chỉ cho logic thuần (lib/, không DOM). Giao diện kiểm bằng Playwright trên bản build (e2e/).
export default defineConfig({
  resolve: { alias: { "@": import.meta.dirname } },
  test: {
    include: ["lib/**/*.test.ts"],
    environment: "node",
  },
});
