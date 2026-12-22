# Quy chuẩn hiệu năng (stack nextjs-cloudflare)

> Bắt buộc **khi thêm truy vấn, thêm thư viện, thêm trang, hoặc tối ưu**. `docs/stack/quy-chuan-frontend.md` mục 9 và `docs/stack/quy-chuan-database.md` mục 4 trỏ về đây.
> Ngăn xếp: Next.js App Router qua vinext trên Cloudflare Workers, Postgres qua Hyperdrive, Drizzle + postgres.js, Tailwind v4, React 19.

## 1. Nguyên tắc

1. **Đo rồi mới tối ưu.** Mọi tối ưu nặng (thêm tầng cache, đổi cách phân trang, chia bảng) phải có số đo thật đi kèm: trước bao nhiêu, sau bao nhiêu.
2. **Giải pháp đơn giản nhất đạt ngân sách là đủ (YAGNI).** Thiết kế theo quy mô thật. Thứ gì ghi "để sau khi có số liệu thật" thì không làm trước.
3. **Ít JavaScript là tối ưu rẻ nhất.** Trang công khai render ở server; trình duyệt chỉ chạy những gì phải tương tác.
4. **Mỗi lượt đi về là tiền.** Một lượt Worker → Hyperdrive → DB tốn vài chục mili giây. Giảm số lượt **tuần tự**, không chỉ số câu truy vấn.
5. **Không đánh đổi an toàn lấy tốc độ.** Không cache phản hồi nhạy cảm, không đọc dữ liệu nhạy cảm qua binding có cache.

## 2. Ngân sách

Đo trên trang công khai, điện thoại tầm trung, mạng 4G chậm (Lighthouse mobile mặc định). Số liệu thật lấy ở **p75** từ RUM (ví dụ Cloudflare Web Analytics) khi đã có người dùng. Điều chỉnh con số theo dự án; khung dưới đây là mặc định.

### 2.1 Core Web Vitals

| Chỉ số   | Ngân sách (p75) | Mục tiêu             |
| -------- | --------------- | -------------------- |
| **LCP**  | ≤ 2,5 s         | ≤ 2,0 s              |
| **INP**  | ≤ 200 ms        | ≤ 150 ms             |
| **CLS**  | ≤ 0,1           | ≤ 0,05               |
| **TTFB** | ≤ 800 ms        | ≤ 200 ms (cache hit) |

### 2.2 Tài nguyên tải về (lần đầu, đã nén)

| Loại                     | Ngân sách                                                        |
| ------------------------ | ---------------------------------------------------------------- |
| **JavaScript**           | ≤ 100 KB gzip tổng; **mỗi PR không tăng > 5 KB** so với baseline |
| JS của riêng app         | ≤ 25 KB gzip (ngoài runtime React và vinext)                     |
| CSS                      | ≤ 20 KB gzip                                                     |
| Font                     | ≤ 3 độ đậm, ≤ 100 KB woff2 tổng                                  |
| Ảnh trên một trang       | ≤ 200 KB tổng; mỗi ảnh ≤ 100 KB                                  |
| HTML (kèm payload RSC)   | ≤ 60 KB gzip                                                     |
| Số request lần đầu       | ≤ 25                                                             |
| Bên thứ ba lúc tải trang | Mặc định không có. Thêm thì phải bàn và ghi lý do                |

> Runtime React + vinext có thể đã vượt 100 KB (ví dụ một dự án đo được khoảng 180 KB gzip mỗi trang, trong đó react-dom khoảng 68 KB, runtime vinext/RSC khoảng 90 KB). Khi đó quy tắc áp dụng là **"không tăng quá 5 KB/PR so với baseline"**, chặn tự động bằng test (mục 6.3).

### 2.3 Server và database

| Thứ được đo                                       | Ngân sách (p95)                                   |
| ------------------------------------------------- | ------------------------------------------------- |
| Render trang công khai khi không có cache         | ≤ 600 ms ở server                                 |
| Một câu truy vấn của trang công khai              | ≤ 50 ms ở DB                                      |
| Một câu truy vấn của trang admin                  | ≤ 200 ms                                          |
| Số **lượt DB tuần tự** khi render trang công khai | ≤ 2 (truy vấn song song trong một lượt tính là 1) |
| Số câu truy vấn khi render trang công khai        | ≤ 6                                               |
| CPU time của Worker mỗi request                   | ≤ 50 ms (p99)                                     |
| Kích thước Worker sau build                       | Theo dõi; cảnh báo khi > 3 MB gzip                |

### 2.4 Admin

Ít người dùng, mạng tốt: nới hơn (TTFB ≤ 1,5 s, truy vấn ≤ 200 ms), chuyển trang có phản hồi tức thì (`loading.tsx`, thanh tiến trình). **Không** tối ưu admin trước trang công khai.

## 3. Frontend

### 3.1 Server trước, client ở lá

- Mỗi file `"use client"` kéo **mọi thứ nó import** vào bundle trình duyệt. Trước khi import trong file client, hỏi: thứ này có cần chạy ở trình duyệt không?
- Thêm file client mới vào trang công khai phải nêu lý do trong PR.
- Form lọc là `<form method="get">` thường, không cần JavaScript.

### 3.2 Thư viện ở trang công khai

| Được                                                 | Không được                                                                                             |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `lucide-react` import từng icon                      | Radix / shadcn có hành vi client (Dialog, Select…). Dùng HTML gốc: `<details>`, `<dialog>`, `<select>` |
| `class-variance-authority`, `clsx`, `tailwind-merge` | Thư viện ngày giờ (`date-fns`, `dayjs`): dùng `Intl.DateTimeFormat`                                    |
| Hằng số và hàm thuần nhỏ từ `packages/core`          | `zod` trong bundle trình duyệt. Kiểm ở server; client chỉ kiểm HTML (`required`, `maxLength`)          |
|                                                      | Thư viện state toàn cục, thư viện animation, lodash cả gói                                             |

- Nút trông như link: dùng `buttonVariants()` trên `<Link>` thay vì `Slot` của Radix.
- **Package dùng chung mà client có import thì khai báo `"sideEffects": false`** trong `package.json` (đúng khi package thuần, không có side effect ở cấp module). Không có khai báo này, bundler phải giữ mọi module mà barrel `export *` lại, kéo theo thư viện nặng (ví dụ zod) dù client chỉ lấy một hằng số (`docs/stack/loi-thuong-gap.md` R20).
- File client chỉ import nhóm chữ mình dùng, không import cả `TEXT` (`docs/stack/quy-chuan-frontend.md` mục 12).
- Hằng số client cần có thể truyền từ Server Component xuống qua props thay vì import.

### 3.3 Tải động

- Thành phần nặng chỉ hiện sau khi bấm (form, hộp thoại): **chỉ gắn khi mở**.
- Thư viện nặng dùng ở một chỗ: `dynamic(() => import(...))` hoặc `await import()` trong hàm xử lý sự kiện.
- Script bên thứ ba (chống bot, widget) chỉ nạp trên trang cần, một lần cho cả trang, tốt nhất ở lần tương tác đầu tiên. Không nạp ở layout.

### 3.4 Font

- **Tự host bằng `next/font/google`** (`apps/<app>/lib/font.ts`, gắn `font.variable` vào `<html>`). vinext tải woff2 lúc build, phục vụ từ chính tên miền, tạo font dự phòng có `size-adjust` (giảm nhảy chữ) và preload. Không cần mở CSP cho Google Fonts.
- **Commit thư mục cache `.vinext/fonts/`** của mỗi app (`.gitignore` có `!.vinext/fonts/`). Lý do: gặp lỗi mạng lúc build, vinext **lặng lẽ** quay về chèn `<link>` tới Google CDN thay vì báo lỗi (`docs/stack/loi-thuong-gap.md` R19). Đổi độ đậm hay subset thì build ở máy một lần rồi commit cache mới, xóa cache cũ.
- Giới hạn số độ đậm (ví dụ 400, 600, 800) và chặn class độ đậm không tải bằng ESLint: độ đậm không tải thì trình duyệt hiện độ gần nhất, code ghi một đằng màn hình hiện một nẻo.
- Không thêm package font, không nạp font bằng `<link>` tới miền khác.
- Có test e2e "font và CSS chỉ tải từ chính trang".

### 3.5 Ảnh

- **WebP** thu nhỏ đúng kích thước hiển thị (tính cho màn 2x/3x). PNG chỉ cho favicon, `apple-touch-icon`, ảnh OG.
- Mọi `<img>` có `width`, `height` (hoặc `aspect-*`), `alt`. Dưới màn hình đầu: `loading="lazy" decoding="async"`. Ảnh LCP: `fetchpriority="high"`, không lazy, `decoding="async"`.
- `sizes` khớp kích thước hiển thị thật.
- Ảnh người dùng tải lên: resize ở server hoặc qua dịch vụ ảnh, không phục vụ ảnh gốc.

### 3.6 Không nhảy bố cục

- Khung chờ (`loading.tsx`) **cùng bố cục** với trang thật.
- Chỉ đặt `loading.tsx` ở route **không bao giờ gọi `notFound()`**.
- Vùng có nội dung xuất hiện sau (widget, kết quả, thông báo lỗi) phải giữ sẵn chỗ hoặc xuất hiện **dưới** điểm người dùng đang nhìn.

### 3.7 Ghi số liệu từ trình duyệt

- Đếm lượt xem, sự kiện: **`navigator.sendBeacon`** sau khi trang hiện, API trả 204. Không chặn hiển thị.
- `fetch` từ trình duyệt có thời hạn: `signal: AbortSignal.timeout(...)`, hết hạn thì hiện lỗi thân thiện.

### 3.8 Danh sách, `<Link>`, CSS

- Danh sách **phân trang ở server**, không cần ảo hóa.
- `<Link>` của vinext prefetch khi link vào màn hình (bản build). Trang có nhiều link chi tiết: **đo** số request RSC phát sinh; nếu tốn thì `prefetch={false}` cho link trong danh sách.
- Chỉ Tailwind v4. Không CSS-in-JS lúc runtime, không nạp CSS thư viện cả gói. Animate chỉ `transform` và `opacity`, bọc `motion-safe:`.
- Không `backdrop-blur` trên thanh dính ở màn điện thoại (vẽ lại mỗi lần cuộn).
- Phần tử LCP không bắt đầu từ `opacity: 0`.

## 4. Backend (Workers)

### 4.1 Vòng đời một request

```
Request → Worker (vinext) → [cache trang ISR?] → render Server Component
        → getReadDb() (một client mỗi request, React cache) → Hyperdrive → Postgres
        → HTML + payload RSC (stream) → trình duyệt
```

Mọi thứ trên đường này cộng vào TTFB. Việc không ảnh hưởng tới phản hồi thì đưa ra khỏi đường chính (mục 4.4).

### 4.2 Tránh thác nước

Sai: Ba lượt tuần tự:

```ts
const latest = await listLatestItems(db, now);
const categories = await listCategoriesWithCounts(db, now);
const stats = await getStats(db, now);
```

Đúng: Một lượt:

```ts
const [latest, categories, stats] = await Promise.all([
  listLatestItems(db, now),
  listCategoriesWithCounts(db, now),
  getStats(db, now),
]);
```

- Phụ thuộc thật thì được tuần tự, nhưng **tối đa 2 lượt** cho trang công khai.
- API và server action cũng theo quy tắc này. Kiểm tra rẻ chạy trước kiểm tra đắt: Zod → chống bot → đếm giới hạn → đọc → ghi.

### 4.3 Kết nối database

- **Một client mỗi request**, không pool toàn cục. Client đọc bọc `cache()` của React để mọi Server Component trong cùng request dùng chung; client ghi tạo một lần mỗi request rồi truyền xuống.
- `createDb`: `max` nhỏ (ví dụ 5, đủ cho `Promise.all`), `fetch_types: false` (bỏ một lượt hỏi kiểu lúc kết nối), `prepare: true` (Hyperdrive hỗ trợ prepared statement). Không đổi khi chưa đo.
- **Không** dùng binding có cache cho ghi, đọc ngay trước khi ghi, admin hay xác thực.

### 4.4 Đưa việc phụ ra khỏi đường chính

- Thông báo, email, webhook: `ctx.waitUntil(...)` / `after()` hoặc Queues. Lỗi của việc phụ chỉ log.
- Việc định kỳ: Cron Trigger, không làm "tiện tay" trong request của người dùng.

### 4.5 Cache

| Tầng                         | Dùng cho                 | Quy tắc                                                                                                                |
| ---------------------------- | ------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| ISR của trang (`revalidate`) | Trang công khai, sitemap | `export const revalidate = 60`. Route động cần `generateStaticParams` (trả `[]`). Đọc `searchParams` thì thành dynamic |
| Hyperdrive có cache (~60 s)  | Truy vấn đọc công khai   | **Tham số phải ổn định** trong khoảng cache                                                                            |
| Cache trong isolate          | Dữ liệu ít đổi (cài đặt) | Chỉ cache **dữ liệu**, không cache promise hay client; có TTL và bộ đếm `generation`                                   |
| `Cache-Control`              | API                      | Phản hồi nhạy cảm và API ghi: `no-store`. Tài nguyên tĩnh có hash: cache dài hạn                                       |

**Tham số ổn định cho Hyperdrive.** Hyperdrive cache theo câu truy vấn **và giá trị tham số**. Truyền thời điểm hiện tại chính xác tới mili giây làm mọi truy vấn khác nhau, cache không bao giờ trúng.

```ts
// Sai
sql`... ${items.expiresAt} > ${now.toISOString()}::timestamptz ...`;
// Đúng: làm tròn xuống theo phút (hàm thuần ở core, có test)
const at = toCacheMinute(now);
sql`... ${items.expiresAt} > ${at.toISOString()}::timestamptz ...`;
```

**ISR trên Workers.** Mặc định vinext lưu cache trang trong bộ nhớ isolate; isolate mới thì cache rỗng. Header `s-maxage` **không** tự làm CDN cache phản hồi của Worker. Khi có số đo TTFB thật mà tỷ lệ trúng thấp mới cấu hình adapter KV/CDN của vinext.

### 4.6 Gọi ra ngoài

Mọi `fetch` tới dịch vụ ngoài **phải có thời hạn**, lỗi thì "thất bại thì đóng":

```ts
/** Dịch vụ thường trả trong vài trăm ms; quá thời hạn thì coi như không qua. */
const VERIFY_TIMEOUT_MS = 5_000;
const response = await fetch(VERIFY_URL, { method: "POST", body, signal: AbortSignal.timeout(VERIFY_TIMEOUT_MS) });
```

### 4.7 Kích thước Worker, cold start, CPU

- Worker càng lớn khởi động lạnh càng lâu. Không import thư viện chỉ dùng ở app này vào app kia.
- Code ở cấp module phải rẻ: không tính toán nặng, không I/O.
- Tác vụ tốn CPU (băm, regex trên văn bản dài) chạy một lần mỗi request.

### 4.8 Rate limit và payload

- Bộ đếm giới hạn là truy vấn trên mọi request công khai: **phải có index**, gộp nhiều cửa sổ trong một câu (`count(*) filter (where ...)`).
- Chỉ chọn cột cần. Không `select()` cả bảng cho trang công khai: tốn băng thông và có thể lộ dữ liệu vào payload RSC.
- Số câu truy vấn không phụ thuộc vào số dòng hiển thị (không N+1).

## 5. Database

Quy tắc nền ở `docs/stack/quy-chuan-database.md`. Mục này đào sâu phần hiệu năng.

### 5.1 Quy mô

Ước tính số dòng mỗi bảng năm đầu, ghi vào tài liệu dự án. Thử truy vấn với dữ liệu **gấp vài lần** quy mô dự kiến. Không thiết kế cho quy mô tưởng tượng.

### 5.2 Index

- Index nhiều cột khớp `WHERE` + `ORDER BY`.
- **Partial index** chỉ thêm khi `EXPLAIN` cho thấy cần.
- Trigram (`pg_trgm`, GIN `gin_trgm_ops`) cho `ILIKE '%từ%'`. Từ khóa dưới 3 ký tự không tạo được trigram. Giới hạn độ dài từ khóa.
- Bảng ghi nhiều chỉ giữ index thật sự được đọc. Định kỳ xem `pg_stat_user_indexes.idx_scan = 0`.

### 5.3 Quy trình `EXPLAIN ANALYZE`

Mở psql vào Postgres local (`docker exec -it <container> psql -U <user> -d <db>`). Chạy câu truy vấn thật, luôn kèm `BUFFERS`. Dữ liệu local ít thì planner chọn quét tuần tự, nên thử với dữ liệu giả **trong transaction rồi `ROLLBACK`**:

```sql
BEGIN;
INSERT INTO items (slug, title, status, created_at)
SELECT 'gia-lap-' || g, 'Sản phẩm ' || g, 'published', now() - g * interval '1 minute'
FROM generate_series(1, 100000) g;
ANALYZE items;
EXPLAIN (ANALYZE, BUFFERS) /* câu truy vấn cần kiểm */ ...;
ROLLBACK;
```

| Thấy                                       | Nghĩa là                                         |
| ------------------------------------------ | ------------------------------------------------ |
| `Seq Scan` trên bảng lớn                   | Thiếu index hoặc điều kiện không dùng được index |
| `Rows Removed by Filter` lớn               | Index chưa đủ chọn lọc, cân nhắc index nhiều cột |
| `Sort` với `external merge`                | Sắp xếp tràn ra đĩa: cần index khớp `ORDER BY`   |
| `Execution Time` > 50 ms (trang công khai) | Vượt ngân sách, phải xử lý trước khi gộp         |

Không chạy `EXPLAIN ANALYZE` cho `INSERT/UPDATE/DELETE` ngoài transaction có `ROLLBACK`: `ANALYZE` thực thi câu lệnh thật.

### 5.4 Phân trang và `COUNT(*)`

- Mặc định `LIMIT/OFFSET` (có giới hạn số trang tối đa) và đếm tổng song song. Giữ nguyên khi đo còn xa ngân sách: keyset làm mất URL số trang (`?trang=3`).
- **Chuyển sang keyset chỉ khi đo thấy cần**: `EXPLAIN` trang sâu vượt 50 ms. Ví dụ một dự án đo với 25.000 bản ghi: trang 1 khoảng 9 ms, trang cuối khoảng 10 ms, `count()` khoảng 6 ms, nên giữ OFFSET.
- Bảng lớn: chỉ đếm tới ngưỡng (`SELECT count(*) FROM (SELECT 1 ... LIMIT 1001) t`, hiện "hơn 1.000").
- `ORDER BY` luôn có `id` cuối.

### 5.5 Bộ đếm, tăng trưởng, `jsonb`

- Bộ đếm tăng bằng SQL; thống kê gộp theo ngày (`ON CONFLICT DO UPDATE`). Gộp nhiều lệnh ghi thành một câu khi được (CTE `WITH ins AS (INSERT ... RETURNING ...) UPDATE ...`).
- Bảng tăng nhanh (log, sự kiện) cần chính sách lưu giữ: Cron xóa theo lô nhỏ (`DELETE ... WHERE id IN (SELECT id ... LIMIT 5000)`). Không partition khi chưa cần.
- Sau xóa hoặc nạp hàng loạt: `ANALYZE <bảng>`.
- `jsonb` để lưu và hiển thị, không để lọc trên trang công khai. Không chọn cột `jsonb` lớn vào danh sách.
- `statement_timeout` (và `idle_in_transaction_session_timeout`) đặt ở role production.

## 6. Đo lường và giám sát

### 6.1 Ở máy local

| Việc                      | Cách làm                                                                                                           |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Build bản production      | `pnpm --filter <app> build` rồi `pnpm --filter <app> start` (vite preview). **Không** đo trên dev server           |
| Dung lượng JS             | DevTools → Network → JS → "Transferred", bật "Disable cache"                                                       |
| Lighthouse                | DevTools → Lighthouse → Mobile, hoặc `npx lighthouse <url> --form-factor=mobile` (chạy tạm, không thêm dependency) |
| Phân tích bundle          | Tùy chọn: `npx vite-bundle-visualizer` chạy tạm                                                                    |
| Thời gian render ở server | `curl -w "%{time_starttransfer}\n" -o /dev/null -s <url>`                                                          |
| Cache trang               | `curl -sI <url> \| grep -i cache-control`: trang ISR có `s-maxage`; dynamic là `no-store`                          |

- Lighthouse ở máy: SEO, tiếp cận, thực hành tốt là chính xác; **hiệu năng chỉ để tham khảo** (Chrome headless vẽ bằng CPU). Đặt proxy nén (brotli) trước bản build để giống Cloudflare, không thì JS nặng gấp nhiều lần.

### 6.2 Ở production

| Nguồn                        | Xem gì                                        |
| ---------------------------- | --------------------------------------------- |
| RUM (Web Analytics)          | LCP, INP, CLS p75 theo trang                  |
| Workers Observability / Logs | Thời gian phản hồi, CPU, tỷ lệ lỗi theo route |
| Dashboard Hyperdrive         | Tỷ lệ trúng cache, độ trễ                     |
| `pg_stat_statements`         | Truy vấn tốn nhất theo tổng thời gian         |

### 6.3 Chống thụt lùi: test ngân sách JS

- Test e2e "JS tải về của các trang chính không vượt ngân sách": mở mỗi trang trong ngữ cảnh mới, cộng dung lượng gzip mọi file JS cùng origin, so với hằng `JS_BUDGET_GZIP_BYTES` (baseline + 5 KB).
- Gắn thẻ **`@build`**: chỉ chạy trên bản build (`pnpm e2e:build`, CI). Dev server không đóng gói nên JS to hơn nhiều.
- Vượt ngưỡng thì tìm nguyên nhân trước (in từng file, grep chunk trong thư mục output). Tăng có lý do thì nâng ngưỡng trong cùng PR, ghi số mới.

## 7. Checklist mỗi PR

**Frontend**

- [ ] Thêm file `"use client"`? Có lý do? Đã đẩy xuống lá?
- [ ] Import mới vào file client có kéo thư viện nặng (zod, ngày giờ, Radix) không?
- [ ] Thêm dependency client: đã đo JS trước/sau, ghi số vào PR?
- [ ] Ảnh mới WebP, đúng kích thước, có `width`/`height`, dưới màn hình đầu thì lazy?
- [ ] Khung chờ cùng bố cục; không `loading.tsx` ở route gọi `notFound()`?
- [ ] Script bên thứ ba mới? (mặc định là không)
- [ ] `fetch` từ trình duyệt có `AbortSignal.timeout`?

**Backend**

- [ ] Truy vấn độc lập chạy trong `Promise.all`? Trang công khai không quá 2 lượt DB tuần tự?
- [ ] Trang công khai mới có `revalidate` phù hợp (hoặc ghi rõ vì sao dynamic)?
- [ ] Truy vấn qua binding có cache có tham số ổn định?
- [ ] `fetch` ra ngoài có thời hạn? Việc phụ qua `waitUntil`?
- [ ] Chỉ chọn cột cần; props xuống client chỉ có thứ client cần?

**Database**

- [ ] Truy vấn mới trên trang công khai đã `EXPLAIN (ANALYZE, BUFFERS)` với dữ liệu giả lớn, dưới 50 ms?
- [ ] Index phù hợp cho `WHERE`/`ORDER BY` mới; khóa ngoại có index?
- [ ] Không N+1; bộ đếm tăng bằng SQL?
- [ ] Bảng mới tăng nhanh có kế hoạch lưu giữ?

## 8. Khi nào được phá ngân sách

Chỉ khi: (1) tính năng bắt buộc không có cách nhẹ hơn, (2) đã ghi số đo trước/sau trong PR, (3) đã ghi vào tài liệu và có việc theo dõi để kéo lại. Ví dụ hợp lệ: script chống bot trên trang có dữ liệu cần bảo vệ.
