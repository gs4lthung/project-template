// Schema Drizzle: mọi thay đổi đi qua migration (pnpm db:generate, đọc file SQL, rồi pnpm db:migrate).
// Bảng ví dụ để thấy quy ước: id uuid, thời điểm có múi giờ, tiền là integer, trạng thái là union literal. Xóa khi có bảng thật.
import { sql } from "drizzle-orm";
import { check, index, integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const ITEM_STATUSES = ["draft", "published", "archived"] as const;
export type ItemStatus = (typeof ITEM_STATUSES)[number];

export const items = pgTable(
  "items",
  {
    id: uuid().primaryKey().defaultRandom(),
    title: text().notNull(),
    status: text().$type<ItemStatus>().notNull().default("draft"),
    /** Giá theo đồng, số nguyên. */
    price: integer().notNull().default(0),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("items_status_created_at_idx").on(table.status, table.createdAt),
    check("items_price_non_negative", sql`${table.price} >= 0`),
  ],
);

export type Item = typeof items.$inferSelect;
