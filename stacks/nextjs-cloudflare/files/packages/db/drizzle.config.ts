import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

config({ path: "../../.env" });

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
  // Phải giống createDb (src/index.ts): khác nhau thì migration tạo cột createdAt mà truy vấn lại tìm created_at.
  casing: "snake_case",
  // Hỏi lại trước thao tác có thể mất dữ liệu; migration sinh ra phải đọc lại trước khi chạy (docs/stack/database-standards.md).
  strict: true,
  verbose: true,
});
