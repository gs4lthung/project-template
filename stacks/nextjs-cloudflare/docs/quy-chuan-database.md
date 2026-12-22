# Quy chuẩn database (stack nextjs-cloudflare)

> PostgreSQL qua Cloudflare Hyperdrive, ORM là Drizzle (driver postgres.js). Bổ sung cho `docs/06-quy-chuan-code.md` mục dữ liệu.

## 1. Nguyên tắc

1. **Database là nơi bảo vệ dữ liệu cuối cùng.** Ràng buộc nào khai báo được trong DB (NOT NULL, UNIQUE, FK, CHECK) thì khai báo ở DB, không chỉ kiểm tra trong code.
2. **Mọi thay đổi schema đi qua migration**, được review và chạy thử trong CI trên DB sạch.
3. **Transaction ngắn, không gọi mạng bên trong.**
4. **Viết truy vấn an toàn khi có nhiều request cùng lúc.** Mặc định coi như luôn có hai request chạy song song.
5. **Đo rồi mới tối ưu.** Thêm index dựa trên `EXPLAIN ANALYZE` và truy vấn thật, không theo cảm tính.

## 2. Đặt tên và kiểu dữ liệu

| Thành phần   | Quy ước                                                | Ví dụ                       |
| ------------ | ------------------------------------------------------ | --------------------------- |
| Bảng         | `snake_case`, số nhiều (trừ bảng do thư viện auth tạo) | `orders`, `order_items`     |
| Cột          | `snake_case`                                           | `created_at`, `customer_id` |
| Khóa ngoại   | `<bảng số ít>_id`                                      | `customer_id`               |
| Index        | `<bảng>_<cột>_idx`                                     | `orders_status_created_idx` |
| Unique index | `<bảng>_<cột>_key` hoặc `_idx`                         | `items_sku_key`             |
| Enum         | `snake_case`, số ít                                    | `order_status`              |

| Loại dữ liệu                 | Kiểu dùng                                            | Không dùng                           |
| ---------------------------- | ---------------------------------------------------- | ------------------------------------ |
| Khóa chính bảng nghiệp vụ    | `uuid` (`gen_random_uuid()`)                         | `serial` (lộ số lượng, dễ đoán id)   |
| Khóa chính bảng danh mục nhỏ | `integer generated always as identity`               |                                      |
| Thời điểm                    | `timestamptz`                                        | `timestamp` không múi giờ            |
| Ngày theo lịch địa phương    | `date`                                               | `timestamptz` (lệch ngày do múi giờ) |
| Giờ trong ngày               | `time`                                               | chuỗi                                |
| Tiền                         | `integer` (đơn vị nhỏ nhất)                          | `float`, `numeric` khi chưa cần      |
| Trạng thái, loại             | `pgEnum`                                             | chuỗi tự do                          |
| Dữ liệu linh hoạt            | `jsonb`, có kiểu `$type<>()` trong Drizzle           | `json`                               |
| Chuỗi                        | `text` (kèm giới hạn độ dài trong Zod, hoặc `CHECK`) | `varchar(n)`                         |

- **Mọi cột là `NOT NULL`**, trừ khi "không có" mang ý nghĩa nghiệp vụ (ví dụ `shipped_at` của đơn chưa giao).
- Mỗi bảng có `created_at`, và `updated_at` nếu có cập nhật.
- Thêm giá trị enum bằng `ALTER TYPE ... ADD VALUE`. **Không xóa** giá trị enum đang dùng.
- Kiểu TypeScript của bảng lấy bằng `typeof table.$inferSelect`.

## 3. Ràng buộc và khóa ngoại

- Mọi khóa ngoại khai báo rõ `ON DELETE`:
  - `cascade`: dữ liệu con không còn ý nghĩa khi cha mất (`order_items` → `orders`).
  - `set null`: giữ lại lịch sử (`audit_events.actor_id`).
  - Mặc định `restrict`: không cho xóa cha khi còn con (`items.category_id`).
- **Ràng buộc duy nhất ở DB** cho mọi thứ "chỉ được có một": slug, email, mã. Đây cũng là cách **chống gửi trùng** (mục 6.3).
- `CHECK` cho quy tắc đơn giản không phụ thuộc bảng khác: `price_min <= price_max`, `quantity > 0`.

## 4. Index

> Hiệu năng truy vấn đào sâu hơn: `docs/stack/quy-chuan-hieu-nang.md` mục 5.

### 4.1 Khi nào cần index

| Cần                                                                  | Không cần                                                |
| -------------------------------------------------------------------- | -------------------------------------------------------- |
| Cột trong `WHERE`, `JOIN`, `ORDER BY` của truy vấn chạy thường xuyên | Bảng rất nhỏ (danh mục vài chục dòng)                    |
| **Mọi khóa ngoại** (Postgres không tự tạo)                           | Cột ít giá trị khác nhau khi đứng một mình (`is_active`) |
| Cột cần UNIQUE                                                       | Truy vấn hiếm khi chạy                                   |
| Tìm kiếm chuỗi con (`ILIKE '%x%'`): GIN `pg_trgm`                    | Cột thay đổi mỗi lần ghi, trong bảng ghi rất nhiều       |

### 4.2 Cách thiết kế

- **Index nhiều cột:** cột so sánh **bằng** đứng trước, cột **khoảng** hoặc **sắp xếp** đứng sau. `WHERE status = 'paid' ORDER BY created_at DESC` → `(status, created_at DESC)`.
- **Partial index** cho truy vấn chỉ quan tâm một trạng thái: `CREATE INDEX orders_pending_idx ON orders (created_at) WHERE status = 'pending';`
- **Không index thừa:** `(a, b)` đã phục vụ truy vấn chỉ lọc theo `a`. Mỗi index làm chậm mọi lệnh ghi.
- Index biểu thức và cột generated phải dùng **hàm IMMUTABLE**. Hàm không IMMUTABLE (ví dụ `unaccent`) thì bọc trong hàm IMMUTABLE riêng.

### 4.3 Kiểm tra

- Truy vấn mới trên trang danh sách hoặc trang công khai: chạy `EXPLAIN (ANALYZE, BUFFERS)` với dữ liệu giả lập lớn hơn vài lần quy mô dự kiến. Không được có `Seq Scan` trên bảng lớn.
- Định kỳ xem `pg_stat_statements` (truy vấn chậm) và `pg_stat_user_indexes` (index không ai dùng).
- Ngưỡng gợi ý: truy vấn trang công khai dưới 50ms, trang admin dưới 200ms.

## 5. Transaction

### 5.1 Khi nào phải dùng

- **Nhiều lệnh ghi phải cùng thành công hoặc cùng thất bại.** Ví dụ duyệt đơn kèm ghi audit; ghi sự kiện kèm tăng bộ đếm.
- **Đọc rồi ghi dựa trên dữ liệu vừa đọc**, nhưng ưu tiên cách ở mục 6.1 nếu được.

### 5.2 Quy tắc

```ts
await db.transaction(async (tx) => {
  // CHỈ thao tác DB ở đây, luôn dùng `tx`, KHÔNG dùng `db`
});
// Gửi email, thông báo, revalidatePath… SAU khi transaction đã commit
```

- **Ngắn:** không gọi mạng bên trong. Transaction dài giữ khóa và giữ kết nối Hyperdrive.
- **Luôn dùng `tx`** bên trong callback. Lỡ dùng `db` thì lệnh đó chạy **ngoài** transaction, rất khó phát hiện.
- Hàm ghi dùng chung nhận tham số kiểu `DbExecutor` để chạy được cả trong lẫn ngoài transaction.
- Mức cô lập mặc định `READ COMMITTED`. Chỉ dùng `SERIALIZABLE` khi thật cần, và phải **thử lại** khi gặp `40001`.
- **Deadlock (`40P01`)** và **serialization (`40001`)**: thử lại tối đa 3 lần, chờ ngẫu nhiên. Lỗi khác thì báo luôn.
- Khóa nhiều dòng thì khóa theo **thứ tự cố định** (ví dụ `id` tăng dần).

## 6. Các bug hay gặp và cách phòng

### 6.1 Đọc rồi mới ghi (race condition, TOCTOU)

Sai: Hai người cùng bấm "Duyệt", cả hai đọc thấy `pending`, cả hai ghi:

```ts
const order = await getOrder(db, id);
if (order.status === "pending") await db.update(orders).set({ status: "approved" }).where(eq(orders.id, id));
```

Đúng: Đưa điều kiện vào câu `UPDATE`, rồi kiểm tra số dòng:

```ts
const updated = await tx
  .update(orders)
  .set(change)
  .where(and(eq(orders.id, id), eq(orders.status, expectedStatus)))
  .returning({ id: orders.id });
if (updated.length === 0) return failure("Đơn đã được người khác xử lý. Vui lòng tải lại.");
```

- Kiểm tra quyền sở hữu cũng đưa vào `WHERE` (`eq(orders.ownerId, me.id)`), không đọc rồi so ở JavaScript.
- Bật/tắt: `SET is_active = NOT is_active` trong một câu, không đọc rồi ghi giá trị ngược lại.
- Buộc phải đọc nhiều dữ liệu rồi mới quyết định: `SELECT ... FOR UPDATE` trong transaction.

### 6.2 Mất cập nhật bộ đếm (lost update)

Sai: Đọc `view_count`, cộng 1 trong code, ghi lại.
Đúng: Tăng trong SQL: `.set({ viewCount: sql\`${items.viewCount} + 1\` })`. Gộp theo ngày bằng `INSERT ... ON CONFLICT DO UPDATE SET count = count + 1`.

### 6.3 Gửi trùng (bấm hai lần, gửi lại form, webhook gọi lặp)

- **Ràng buộc UNIQUE** làm chốt chặn cuối, kết hợp `onConflictDoNothing()` hoặc bắt lỗi `23505`.
- Nút gửi bị vô hiệu hóa khi đang gửi, nhưng **không dựa vào** việc này để bảo đảm.

### 6.4 Truy vấn N+1

Sai: Lặp qua 20 đơn, mỗi đơn thêm một truy vấn lấy khách hàng → 21 lượt đi về qua Hyperdrive.
Đúng: `innerJoin` / `leftJoin`, `db.query.orders.findMany({ with: { customer: true } })`, hoặc gom id rồi truy vấn một lần bằng `inArray`.

### 6.5 Phân trang

- Admin: `limit` / `offset` là đủ.
- Danh sách công khai dài: `limit` / `offset` khi đo còn trong ngân sách; chuyển sang **keyset** (`WHERE (created_at, id) < ($1, $2) ORDER BY created_at DESC, id DESC LIMIT 20`) khi `EXPLAIN` trang sâu vượt ngân sách (`docs/stack/quy-chuan-hieu-nang.md` mục 5.4).
- Luôn có `ORDER BY` **duy nhất và ổn định** (thêm `id` vào cuối).

### 6.6 Múi giờ

- Lưu `timestamptz`, tính theo UTC, **chỉ chuyển sang múi giờ địa phương khi hiển thị**. Workers chạy theo UTC.
- "Hôm nay" theo giờ địa phương tính rõ ràng trong SQL: `(now() at time zone 'Asia/Ho_Chi_Minh')::date`.
- Biểu thức dùng ở cả `SELECT` và `GROUP BY` không được chứa tham số (Postgres coi `$1` và `$4` là hai biểu thức khác nhau). Hằng số trong code thì viết bằng `sql.raw("'Asia/Ho_Chi_Minh'")`, **không bao giờ** `sql.raw` với dữ liệu người dùng.

### 6.7 NULL

- `NOT IN (subquery)` trả rỗng nếu subquery có NULL → dùng `NOT EXISTS`.
- `col = NULL` luôn sai → dùng `isNull(col)`.
- `count(col)` bỏ qua NULL, `count(*)` thì không.
- Cộng hay nối với NULL ra NULL → `coalesce`.
- Đếm/tổng qua `leftJoin` subquery: Drizzle không đánh dấu nullable, phải `sql<number>\`coalesce(${x}, 0)::int\``.
- Join từ hai subquery đếm trở lên: mỗi cột đếm một tên riêng (Drizzle viết cột subquery chỉ bằng tên, trùng tên thì mơ hồ).

### 6.8 Tiền và số

- Tiền là `integer`. Phép chia làm tròn rõ ràng.
- `sum`, `avg`, `percentile_cont` trả `bigint`/`numeric`, driver trả **chuỗi** → ép kiểu trong SQL (`::int`, `::float8`).

### 6.9 Tìm kiếm và `LIKE`

- Escape `%` và `_` trong từ khóa trước khi dùng `ILIKE`.
- Tìm không dấu: cột generated đã bỏ dấu + `lower`, index GIN `pg_trgm`; từ khóa người dùng cũng bỏ dấu (hàm thuần ở core) trước khi so.

### 6.10 `Date` trong `sql` thô

- Client tạo với `fetch_types: false` nên postgres.js không tự chuyển `Date` trong `sql\`…\``thô. Truyền`date.toISOString()`kèm`::timestamptz`. Ưu tiên toán tử của Drizzle (`gt`, `eq`), vốn tự chuyển theo kiểu cột.

### 6.11 Dữ liệu từ cột `jsonb`

- Coi như chưa tin được: parse lại bằng Zod khi đọc ra nếu cấu trúc có thể đã đổi qua các phiên bản.

## 7. Migration

### 7.1 Quy trình

1. Sửa `packages/db/src/schema.ts`.
2. `pnpm db:generate` → **đọc kỹ file SQL** sinh ra.
3. `pnpm db:migrate` trên máy, chạy thử app.
4. CI chạy migration trên DB sạch, rồi seed.
5. Production: chạy migration **trước** khi deploy code mới.

### 7.2 Thay đổi an toàn (expand → contract)

Code cũ và mới có thể cùng chạy trong lúc deploy, nên **mọi migration phải tương thích với code đang chạy**:

| Muốn làm                | Cách an toàn                                                                                                                    |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Thêm cột                | Cột cho phép NULL, hoặc có `DEFAULT` hằng số. Không thêm `NOT NULL` không default vào bảng có dữ liệu                           |
| Thêm cột `NOT NULL`     | (1) thêm cột cho phép NULL → (2) deploy code ghi cột mới → (3) backfill → (4) thêm `NOT NULL`                                   |
| Đổi tên cột             | (1) thêm cột mới → (2) ghi cả hai → (3) chuyển đọc sang cột mới → (4) xóa cột cũ ở lần deploy sau. **Không** `RENAME` trực tiếp |
| Xóa cột                 | (1) deploy code không còn dùng cột → (2) migration xóa cột                                                                      |
| Tạo index trên bảng lớn | `CREATE INDEX CONCURRENTLY` trong **migration tự viết riêng** (không chạy được trong transaction)                               |
| Đổi kiểu cột            | Như đổi tên: thêm cột mới, chuyển dữ liệu, xóa cột cũ                                                                           |

- `SET lock_timeout = '5s'` trong migration có `ALTER TABLE` trên bảng lớn.
- **Không bao giờ sửa** migration đã chạy. Cần sửa thì tạo migration mới.
- Backfill lớn chạy theo lô (ví dụ 1.000 dòng mỗi lần).
- **Đổi biểu thức cột generated:** drizzle-kit sinh `DROP COLUMN` + `ADD COLUMN`, kéo mất index trên cột đó mà **không** tạo lại. Thêm tay `CREATE INDEX` vào file migration, kiểm `pg_indexes` sau khi migrate.

## 8. Đặc thù Hyperdrive và Workers

- **Mỗi request tạo một client** (`createDb(env.HYPERDRIVE.connectionString)`). Không pool toàn cục, không giữ client giữa các request.
- **Không dùng trạng thái theo phiên kết nối** (`SET search_path`, `SET timezone`, biến phiên, `LISTEN/NOTIFY`): Hyperdrive có thể cấp kết nối khác cho lần sau. Ngoại lệ là `SET LOCAL` trong transaction.
- **Binding có cache:** dữ liệu có thể cũ khoảng 60 giây. **Không** dùng cho admin, xác thực, hay đọc ngay sau khi ghi.
- Transaction giữ một kết nối suốt thời gian chạy: thêm lý do để giữ nó ngắn.
- Đặt `statement_timeout` ở mức role (ví dụ 10 giây).

## 9. Bảo mật dữ liệu

- Ứng dụng kết nối bằng role **chỉ có quyền cần thiết** (SELECT/INSERT/UPDATE/DELETE trên bảng của ứng dụng). Migration chạy bằng role riêng có quyền DDL.
- Không ghi dữ liệu cá nhân vào log. Lỗi của Drizzle (`DrizzleQueryError`) chứa giá trị tham số: chỉ log tên lỗi và mã SQLSTATE.
- IP và user agent chỉ lưu dạng hash có salt.
- Mọi truy vấn có tham số (Drizzle tự làm). Dùng `sql` template, **không bao giờ** nối chuỗi.

## 10. Sao lưu và khôi phục

- Bật khôi phục theo thời điểm (PITR) ở nhà cung cấp Postgres.
- **Thử khôi phục thật ít nhất một lần** trước khi ra mắt, và định kỳ.
- Trước migration lớn: chạy thử trên bản sao dữ liệu thật (branch DB nếu có).

## 11. Kiểm thử với database

- Logic nghiệp vụ nằm ở `core`, không cần DB.
- Truy vấn và lệnh ghi quan trọng (chuyển trạng thái có điều kiện, bộ đếm, kiểm tra sở hữu) có **test tích hợp** trên Postgres thật (Docker local, service trong CI) ở `packages/db/src/*.integration.test.ts`.
- Test race cần dữ liệu đã commit để các kết nối song song thấy nhau, nên không bọc trong transaction rồi rollback: mỗi test tạo dữ liệu với giá trị ngẫu nhiên và xóa trong `afterEach`/`afterAll`.
- Có test cho **race condition** chính: ba lệnh duyệt cùng một bản ghi chạy song song chỉ một lệnh thành công. Cùng file kiểm tra ràng buộc unique, CHECK, `restrict`.
- Máy không có Postgres thì test tự bỏ qua. CI đặt biến (ví dụ `REQUIRE_DB_TESTS=1`) để không kết nối được DB là báo lỗi, không bỏ qua.

## 12. Checklist review thay đổi DB

- [ ] Migration đã đọc kỹ? An toàn với code đang chạy (mục 7.2)?
- [ ] Khóa ngoại mới có index? Có ghi rõ `ON DELETE`?
- [ ] Truy vấn mới trên trang danh sách đã kiểm tra bằng `EXPLAIN`?
- [ ] Nhiều lệnh ghi đã nằm trong transaction? Bên trong chỉ dùng `tx`? Không gọi mạng bên trong?
- [ ] Có đoạn "đọc rồi mới ghi" cần chuyển sang `UPDATE ... WHERE` có điều kiện?
- [ ] Bộ đếm tăng bằng SQL?
- [ ] Có vòng lặp gọi truy vấn bên trong (N+1)?
- [ ] Thời gian và tiền đúng kiểu? Ngày theo giờ địa phương đã tính rõ?
