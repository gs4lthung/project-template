# Quy chuẩn hiệu năng (stack nextjs-npm)

> Bắt buộc **khi thêm trang, thêm thư viện, thêm ảnh/hiệu ứng, gọi API mới, hoặc tối ưu**. `docs/stack/quy-chuan-frontend.md` trỏ về đây.

## 1. Nguyên tắc

1. **Đo rồi mới tối ưu.** Mọi tối ưu nặng (thêm tầng cache, đổi cách render, thay thư viện) phải có số đo thật đi kèm: trước bao nhiêu, sau bao nhiêu.
2. **Giải pháp đơn giản nhất đạt ngân sách là đủ (YAGNI).**
3. **Ít JavaScript là tối ưu rẻ nhất.** Trang render ở server; trình duyệt chỉ chạy phần phải tương tác.
4. **Prerender được thì prerender.** Trang từ `content/` không cần render theo request.
5. **Không đánh đổi an toàn lấy tốc độ.** Không cache phản hồi có dữ liệu riêng của người dùng.

## 2. Ngân sách

Đo trên trang công khai, điện thoại tầm trung, mạng 4G chậm (Lighthouse mobile mặc định), **trên bản build**. Số liệu thật lấy ở **p75** từ RUM khi đã có người dùng. Điều chỉnh con số theo dự án; khung dưới đây là mặc định.

### 2.1 Core Web Vitals

| Chỉ số   | Ngân sách (p75) | Mục tiêu                   |
| -------- | --------------- | -------------------------- |
| **LCP**  | ≤ 2,5 s         | ≤ 2,0 s                    |
| **INP**  | ≤ 200 ms        | ≤ 150 ms                   |
| **CLS**  | ≤ 0,1           | ≤ 0,05                     |
| **TTFB** | ≤ 800 ms        | ≤ 200 ms (trang prerender) |

### 2.2 Tài nguyên tải về (lần đầu, đã nén)

| Loại                     | Ngân sách                                                     |
| ------------------------ | ------------------------------------------------------------- |
| **JavaScript**           | Đo baseline lúc dựng dự án; **mỗi PR không tăng > 5 KB gzip** |
| CSS                      | ≤ 30 KB gzip                                                  |
| Font                     | ≤ 3 họ font, ≤ 4 độ đậm mỗi họ; ưu tiên font biến thiên       |
| Ảnh màn hình đầu         | Ảnh LCP đúng cỡ hiển thị, định dạng hiện đại (AVIF/WebP)      |
| Bên thứ ba lúc tải trang | Mặc định không có. Thêm thì phải bàn và ghi lý do             |

> Runtime React + Next tự nó đã chiếm phần lớn JS. Vì vậy quy tắc chính là **"không tăng quá 5 KB/PR so với baseline"**, chặn tự động bằng test (mục 6.2).

### 2.3 Server

| Thứ được đo                            | Ngân sách (p95)                              |
| -------------------------------------- | -------------------------------------------- |
| Render trang không có cache            | ≤ 600 ms ở server                            |
| Số **lượt gọi API tuần tự** khi render | ≤ 2 (gọi song song trong một lượt tính là 1) |
| Mỗi lần gọi API backend                | Có thời hạn (mục 4.2)                        |

## 3. Frontend

### 3.1 Server trước, client ở lá

- Mỗi file `"use client"` kéo **mọi thứ nó import** vào bundle trình duyệt. Trước khi import trong file client, hỏi: thứ này có cần chạy ở trình duyệt không?
- Thêm file client mới phải nêu lý do trong PR.
- Dữ liệu client cần có thể truyền từ Server Component xuống qua props thay vì import cả module nội dung.

### 3.2 Thư viện

| Được                                                 | Không được (khi chưa bàn)                                                                     |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Icon import riêng từng cái                           | Import cả gói icon                                                                            |
| `clsx`, `tailwind-merge`, `class-variance-authority` | Thư viện ngày giờ: dùng `Intl.DateTimeFormat`                                                 |
| Hàm thuần nhỏ từ `lib/`                              | `zod` trong bundle trình duyệt: kiểm ở server, client chỉ kiểm HTML (`required`, `maxLength`) |
| HTML gốc: `<details>`, `<dialog>`, `<select>`        | Thư viện component có hành vi client nặng cho việc HTML gốc làm được                          |
|                                                      | Thư viện state toàn cục, lodash cả gói                                                        |

- **Thư viện chuyển động** là khoản JS lớn: chỉ thêm khi CSS không làm được, nêu lý do, ghi số JS trước/sau trong PR. Chỉ import vào Client Component lá cần nó.

### 3.3 Tải động

- Thành phần nặng chỉ hiện sau khi bấm (hộp thoại, bản đồ, form dài): **chỉ gắn khi mở**, hoặc `dynamic(() => import(...))`.
- Script bên thứ ba (bản đồ, widget, thống kê): `next/script` với chiến lược tải muộn, chỉ trên trang cần. Không nạp ở layout gốc.

### 3.4 Font

- **Tự host bằng `next/font`** ở `app/layout.tsx`, gắn `font.variable` vào `<html>`. Không nạp font bằng `<link>` tới miền khác, không thêm package font.
- Chỉ tải subset và độ đậm thật sự dùng. Độ đậm không tải thì trình duyệt hiện độ gần nhất: code ghi một đằng, màn hình hiện một nẻo.

### 3.5 Ảnh

- `next/image` lo đổi cỡ và định dạng: cấu hình `images.formats` (AVIF/WebP), `minimumCacheTTL` dài khi ảnh nguồn không đổi.
- `sizes` khớp kích thước hiển thị thật; ảnh `fill` luôn có `sizes`, nếu không trình duyệt tải ảnh rộng bằng màn hình.
- Ảnh LCP tải ưu tiên; ảnh dưới màn hình đầu lazy (mặc định của `next/image`).
- Ảnh trong `public/` thu nhỏ sẵn; PNG chỉ cho icon và ảnh OG.

### 3.6 Không nhảy bố cục

- Khung chờ (`loading.tsx`, fallback của `<Suspense>`) **cùng bố cục** với trang thật.
- Ảnh có kích thước hoặc nằm trong khung có tỷ lệ cố định.
- Nội dung xuất hiện sau (widget, thông báo) giữ sẵn chỗ hoặc xuất hiện **dưới** điểm người dùng đang nhìn.

### 3.7 Chuyển động và cuộn

- Chỉ animate `transform` và `opacity`. Không animate `width`, `height`, `top`, `box-shadow` trên phần tử lớn.
- Lắng nghe `scroll`/`resize` dùng `{ passive: true }` hoặc `IntersectionObserver`; không đọc rồi ghi bố cục liên tục trong cùng một khung hình.
- Không `backdrop-blur` trên thanh dính ở màn điện thoại (vẽ lại mỗi lần cuộn).
- Phần tử LCP không bắt đầu từ `opacity: 0`.

### 3.8 `<Link>` và prefetch

- `<Link>` prefetch trang đích khi link vào màn hình (bản build). Trang có nhiều link: **đo** số request phát sinh; tốn thì `prefetch={false}` cho link trong danh sách dài.
- Link tới route chưa tồn tại làm prefetch báo 404 trong console: tạo route trước, hoặc chưa đặt link.

## 4. Server

### 4.1 Tránh thác nước

Sai: Ba lượt tuần tự:

```ts
const posts = await listPosts();
const places = await listPlaces();
const stats = await getStats();
```

Đúng: Một lượt:

```ts
const [posts, places, stats] = await Promise.all([listPosts(), listPlaces(), getStats()]);
```

- Phụ thuộc thật thì được tuần tự, nhưng **tối đa 2 lượt** cho trang công khai.
- Khối chậm bọc `<Suspense>` riêng để phần còn lại của trang hiện trước.

### 4.2 Gọi API backend

Mọi `fetch` tới dịch vụ ngoài **phải có thời hạn**:

```ts
/** API thường trả trong vài trăm ms; quá thời hạn thì hiện trạng thái lỗi thay vì treo trang. */
const API_TIMEOUT_MS = 5_000;
const response = await fetch(url, {
  signal: AbortSignal.timeout(API_TIMEOUT_MS),
});
```

- Chỉ lấy trường cần dùng (nếu API hỗ trợ). Không truyền nguyên kết quả API xuống Client Component.
- Cache theo cơ chế của bản Next đang dùng (`docs/stack/kien-truc.md` mục 5), có thời hạn rõ ràng.

### 4.3 Code cấp module

- Code ở cấp module phải rẻ: không tính toán nặng, không I/O.
- Việc phụ sau phản hồi (ghi log, gửi thông báo) dùng `after()` thay vì `await` trước khi trả.

## 5. Cache

| Tầng                   | Dùng cho                                    | Quy tắc                                                                       |
| ---------------------- | ------------------------------------------- | ----------------------------------------------------------------------------- |
| Prerender lúc build    | Trang từ `content/`, trang chi tiết có slug | `generateStaticParams` trả đủ slug                                            |
| Cache dữ liệu của Next | Kết quả API ít đổi                          | Có thời hạn (`cacheLife` hoặc tương đương của bản đang dùng)                  |
| `Cache-Control`        | Route handler                               | Phản hồi riêng người dùng: `no-store`. Tài nguyên tĩnh có hash: cache dài hạn |

- Cache trong bộ nhớ của tiến trình không dùng chung giữa nhiều instance và mất khi khởi động lại: không dựa vào nó cho dữ liệu cần nhất quán.

## 6. Đo lường

### 6.1 Ở máy local

| Việc                           | Cách làm                                                                                    |
| ------------------------------ | ------------------------------------------------------------------------------------------- |
| Build bản production           | `npm run build` rồi `npm run start`. **Không** đo trên dev server                           |
| Trang nào tĩnh, trang nào động | Đọc bảng tóm tắt route cuối output của `next build`                                         |
| Dung lượng JS                  | DevTools → Network → JS → "Transferred", bật "Disable cache"                                |
| Lighthouse                     | DevTools → Lighthouse → Mobile, hoặc `npx lighthouse <url> --form-factor=mobile` (chạy tạm) |
| Thời gian render ở server      | `curl -w "%{time_starttransfer}\n" -o /dev/null -s <url>`                                   |

- Lighthouse ở máy: SEO, tiếp cận, thực hành tốt là chính xác; **hiệu năng chỉ để tham khảo**.

### 6.2 Chống thụt lùi: test ngân sách JS

- Test e2e "JS tải về của các trang chính không vượt ngân sách": mở mỗi trang trong ngữ cảnh mới, cộng dung lượng mọi file JS cùng origin, so với hằng `JS_BUDGET_GZIP_BYTES` (baseline + 5 KB).
- Chỉ chạy trên bản build. Vượt ngưỡng thì tìm nguyên nhân trước; tăng có lý do thì nâng ngưỡng trong cùng PR, ghi số mới.

## 7. Checklist mỗi PR

- [ ] Thêm file `"use client"`? Có lý do? Đã đẩy xuống lá?
- [ ] Import mới vào file client có kéo thư viện nặng (zod, ngày giờ, chuyển động) không?
- [ ] Thêm dependency client: đã đo JS trước/sau, ghi số vào PR?
- [ ] Ảnh mới qua `next/image`, có `sizes`; ảnh LCP tải ưu tiên?
- [ ] Khung chờ cùng bố cục; không `loading.tsx` ở route gọi `notFound()`?
- [ ] Trang mới prerender được không? (xem bảng route của `next build`)
- [ ] Gọi API song song khi độc lập, có thời hạn?
- [ ] Script bên thứ ba mới? (mặc định là không)

## 8. Khi nào được phá ngân sách

Chỉ khi: (1) tính năng bắt buộc không có cách nhẹ hơn, (2) đã ghi số đo trước/sau trong PR, (3) đã ghi vào tài liệu và có việc theo dõi để kéo lại.
