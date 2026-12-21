import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema.ts";

export * from "./schema.ts";
export { schema };

/** Giới hạn kết nối của một client; Hyperdrive giữ pool thật phía sau. */
const MAX_CONNECTIONS = 5;

/**
 * Tạo client cho MỘT request. Trên Workers, connectionString lấy từ binding Hyperdrive (Hyperdrive đã giữ pool kết
 * nối thật), nên không tạo pool toàn cục (docs/stack/architecture.md).
 */
export function createDb(connectionString: string) {
  const client = postgres(connectionString, { max: MAX_CONNECTIONS, fetch_types: false, prepare: true });
  return drizzle(client, { schema, casing: "snake_case" });
}

export type Db = ReturnType<typeof createDb>;
/** Db hoặc transaction đang mở: hàm ghi nhận kiểu này để chạy được trong transaction. */
export type DbExecutor = Db | Parameters<Parameters<Db["transaction"]>[0]>[0];
