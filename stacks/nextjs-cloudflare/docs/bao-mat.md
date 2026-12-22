# Bảo mật khi triển khai (stack nextjs-cloudflare)

> Nguyên tắc chung (không tin client, mặc định từ chối, quyền tối thiểu, thất bại thì đóng, dữ liệu cá nhân, ứng phó sự cố) ở `docs/13-quy-chuan-bao-mat.md`. Tài liệu này ghi cách làm cụ thể trên Next.js qua vinext + Cloudflare Workers + Drizzle.

## 1. Kiểm quyền trong Next.js

- **Hàm kiểm quyền (`requireAdmin()`, `requireUser()`…) là dòng đầu tiên** của mọi trang, server action và route handler cần đăng nhập. Kể cả khi layout đã gọi: layout không bảo vệ server action, và server action gọi được trực tiếp bằng HTTP.
- Hàm kiểm quyền đọc session và kiểm tra `role`, trạng thái khóa **ở mỗi request**, để khóa tài khoản có hiệu lực ngay ở request sau. Không bật cache session ở cookie nếu điều đó làm chậm hiệu lực của việc khóa.
- Server action theo thứ tự: kiểm quyền → Zod → đọc DB → hàm thuần ở core → ghi trong transaction → `audit()` → `revalidatePath`.

```ts
// Sai: Kiểm tra quyền sau khi đã đọc dữ liệu
export async function lockAccountAction(_prev: ActionResult | null, formData: FormData) {
  const account = await loadAccount(getDb(), String(formData.get("id")));
  // ...
}

// Đúng
export async function lockAccountAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsed = lockSchema.safeParse(formToObject(formData));
  if (!parsed.success) return validationFailure(parsed.error);
  // đọc DB → core → transaction → audit(tx, { actorId: admin.id, ... }) → revalidatePath
}
```

- **Quyền sở hữu nằm trong câu SQL ghi** (`WHERE id = ? AND owner_id = ?`), kiểm tra số dòng; không tìm thấy thì báo "không tồn tại" thay vì "không có quyền" để khỏi lộ bản ghi tồn tại.
- Server action được vinext kiểm `Origin` (chống CSRF). **Route handler tự viết** nhận `POST` từ trình duyệt thì phải có lớp chặn riêng (kiểm `Origin`, hoặc dịch vụ chống bot).
- Nhiều app dùng chung bảng user: mỗi app một secret auth khác nhau và cookie tiền tố khác nhau, để cookie của app này không hợp lệ ở app kia. Tắt tự nối tài khoản OAuth theo email.
- Trang có dữ liệu riêng của người đăng nhập: `force-dynamic`, `noindex`, chặn trong robots, đọc qua kết nối DB không cache.

## 2. Đầu vào

- **Mọi input qua Zod**: form, body JSON của route, tham số server action (kể cả action nhận `string`).
- **Mọi chuỗi có `.max(...)`** với hằng số có tên. Chuỗi không giới hạn làm Worker tốn CPU.
- **Tham số URL** đọc an toàn, giá trị lạ thì bỏ qua chứ không lỗi 500:

```ts
// Sai
const q = searchParams.q as string;
const page = Number(searchParams.trang);

// Đúng
const q = firstParam(searchParams.q)?.slice(0, MAX_PARAM_LENGTH);
const page = parsePage(searchParams.trang); // giới hạn 1..MAX_PAGE
```

- Id kiểm bằng `z.uuid()` trước khi đụng tới DB. Không tin ô ẩn: mọi id, trạng thái, giá gửi từ form kiểm lại với DB.

## 3. Đầu ra và XSS

- React tự escape JSX. **Không `dangerouslySetInnerHTML`** (ESLint chặn), trừ component JSON-LD duy nhất dùng hàm serialize escape `<`.
- Không render URL người dùng nhập thành `href`/`src` khi chưa chuẩn hóa ở core (chỉ `http:`/`https:`, có tên miền); hiển thị với `rel="nofollow ugc noopener noreferrer"`. Không bao giờ để lọt `javascript:`.
- Tệp tải lên: kiểm cỡ và **loại thật theo byte đầu**, khớp Content-Type khai báo. Lưu R2 với khóa ngẫu nhiên, DB chỉ giữ khóa. Tệp chỉ admin được xem thì không bao giờ phục vụ qua app công khai, kèm CSP `sandbox`.
- **Props của Server Component có thể nằm trong payload RSC.** Dữ liệu nhạy cảm không được chọn vào truy vấn trang công khai; văn bản cần che thì che ngay sau khi đọc từ DB, trước khi tới component.
- Phản hồi nhạy cảm đặt `Cache-Control: no-store`.

## 4. Header bảo mật và CSP

Header đặt qua `headers()` trong `apps/<app>/next.config.ts` (đổi file này phải khởi động lại dev server):

| Header                      | Giá trị gợi ý                                      | Ghi chú                                 |
| --------------------------- | -------------------------------------------------- | --------------------------------------- |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains`              | Hoặc bật HSTS trên dashboard Cloudflare |
| `X-Content-Type-Options`    | `nosniff`                                          |                                         |
| `Referrer-Policy`           | `strict-origin-when-cross-origin`                  |                                         |
| `X-Frame-Options`           | `DENY` (admin), `SAMEORIGIN` (công khai)           | Admin bắt buộc: chống clickjacking      |
| `Permissions-Policy`        | `camera=(), microphone=(), geolocation=()`         |                                         |
| `Content-Security-Policy`   | Dựng bằng một hàm thuần ở core (`csp.ts`), có test | Xem mục 4.1                             |

### 4.1 CSP

- **App render theo request (admin, khu vực đăng nhập): nonce riêng từng request.** Đặt trong `proxy.ts` (middleware): `script-src 'nonce-…' 'strict-dynamic'`, không `unsafe-inline`. Proxy đặt CSP vào **header của request** để vinext gắn đúng nonce cho mọi script của nó, và vào response cho trình duyệt.
- **App có trang cache ISR: CSP tĩnh, không nonce, có chủ đích.** Trang ISR dùng chung một bản HTML cho mọi người, nonce phải khác từng request nên không dùng được; bật nonce sẽ buộc mọi trang render động. Khi đó cho phép script inline nhưng chỉ từ chính tên miền và các dịch vụ đã liệt kê. Vẫn chặn: script ngoài lạ, `object`, đổi `<base>`, gửi form ra ngoài, `connect-src` tới host lạ, iframe lạ.
- Dev server thêm `unsafe-eval` và websocket HMR; bản build thêm `upgrade-insecure-requests`.
- Font tự host (`next/font`) thì không cần mở `fonts.googleapis.com` / `fonts.gstatic.com`.
- Thêm dịch vụ ngoài (script, iframe, API gọi từ trình duyệt) thì thêm host vào tùy chọn CSP. Có test e2e bắt lỗi vi phạm CSP trên các trang chính, **chạy trên bản build**.

## 5. Secret của Workers

- Secret **chỉ** ở `.dev.vars` (local) hoặc `wrangler secret put <TÊN>` (production). Khai báo trong `cloudflare.config.ts` bằng `bindings.secret()`, đọc qua `env` của `cloudflare:workers`. Giá trị không bí mật dùng `bindings.text(...)`.
- **Không bao giờ** đặt secret trong code, comment, log, query string, thông báo lỗi, ảnh chụp màn hình hay commit.
- `.gitignore` chặn `.env*` và `.dev.vars*` (trừ `.env.example`, `.dev.vars.example` chỉ chứa giá trị giả hoặc khóa thử công khai).
- Tạo salt và khóa bằng `openssl rand -base64 32`. CI tạo secret dùng một lần cho mỗi job, không lưu ở đâu.
- Khóa dịch vụ ngoài lưu trong DB (nếu cần đổi không deploy lại) thì mã hóa AES-GCM bằng khóa ở env, tên khóa làm dữ liệu xác thực kèm (AAD); trang quản trị chỉ hiện `••••1234`.
- Secret mới: thêm vào `.dev.vars.example` với giá trị giả trong cùng PR.
- Lộ secret: `wrangler secret put` giá trị mới, deploy lại. Lộ trong commit thì thay secret là bắt buộc; xóa khỏi lịch sử Git không thay thế được.

## 6. Chống lạm dụng và rate limit

- IP lấy từ `cf-connecting-ip`. **Không bao giờ** tin `X-Forwarded-For` hay `X-Real-IP`.
- IP và user agent lưu dạng **HMAC-SHA256 có salt bí mật**. Giới hạn theo IP với IPv6 thì tính theo **dải /64** (một máy được cấp cả dải).
- **Không đếm trong bộ nhớ** để giới hạn: mỗi request có thể chạy ở isolate khác. Hai cách:

| Cách                                   | Dùng khi                                       | Lưu ý                                                                                              |
| -------------------------------------- | ---------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| **Binding Rate Limiting của Workers**  | Chặn dồn dập ngắn hạn (mỗi phút), không ghi DB | Chu kỳ chỉ 10 hoặc 60 giây, cửa sổ cố định: quanh ranh giới phút có thể lọt tới khoảng 2 × hạn mức |
| **Đếm dòng trong DB** (theo IP đã băm) | Giới hạn theo giờ, theo ngày                   | Cần index `(ip_hash, created_at)`; gộp nhiều cửa sổ trong một câu `count(*) filter (where ...)`    |

- Binding khai báo trong `cloudflare.config.ts`, mỗi loại hành động một binding (ví dụ `VIEW_LIMITER`, `ERROR_REPORT_LIMITER`).
- Thư viện auth: lưu bộ đếm giới hạn đăng nhập trong DB, không trong bộ nhớ.
- Hành động công khai có ghi hoặc lộ dữ liệu: thêm dịch vụ chống bot kiểm token **ở server**, token dùng một lần, lỗi mạng thì coi như không qua. Khóa thử chỉ ở local và CI.
- Thông báo cho người ngoài khi chạm luật chặn thì chung chung, không nói trúng luật nào.
- Endpoint công khai mới phải trả lời được: ai gọi được, bao nhiêu lần, gọi dồn dập thì sao, có cần chống bot không.
- Test bộ giới hạn theo thời gian thì kiểm theo khoảng [hạn mức, 2 × hạn mức], không so đúng một số.

## 7. Log, giám sát, che dữ liệu cá nhân

- **Không bao giờ ghi vào log**: dữ liệu cá nhân, IP thô, user agent thô, token, cookie, header `Authorization`, secret.
- **Đối tượng lỗi của Drizzle** (`DrizzleQueryError`) có message `Failed query: ... params: ...`, **chứa giá trị tham số**. Log lỗi DB chỉ ghi tên lỗi và mã SQLSTATE:

```ts
// Sai
console.error("createOrderAction failed", error);
// Đúng
console.error("createOrderAction failed", error instanceof Error ? error.name : "unknown");
```

- **Che log do framework tự in** (ví dụ `[vinext] Server error:`): trong `register()` của `instrumentation.ts` (và đầu `worker/index.ts` cho cron), bọc `console.error` / `console.warn` để mọi tham số đi qua một hàm thuần ở core: bỏ tham số SQL, `cause`/`detail`, che email, dãy số, uuid.
- **Báo lỗi lên dịch vụ giám sát** qua `onRequestError` của `instrumentation.ts` (lỗi trang, server action, route handler). Chỉ gửi: tên lỗi, thông điệp đã che, stack, mẫu route (`/san-pham/[slug]`), method. Không gửi IP, cookie, header, query, body, đường dẫn thật. DSN để trống thì không gửi.
- Lỗi phía trình duyệt: gửi về một route cùng origin (`POST /api/loi`) thay vì gọi thẳng dịch vụ giám sát, để DSN không lộ và CSP giữ `connect-src 'self'`. Route đó chỉ nhận cùng origin, có rate limit binding, giới hạn kích thước thân (theo Content-Length và dừng đọc khi vượt), che dữ liệu như lỗi server.
- Sự kiện cần cảnh báo ghi dạng JSON một dòng không có dữ liệu cá nhân (ví dụ `{"event":"rate_limited","reason":"burst"}`), rồi đặt cảnh báo trên Workers Logs.
- Bật Workers Logs / Observability cho mọi Worker khi deploy.

## 8. Phụ thuộc và CI

- `pnpm install --frozen-lockfile` ở CI; lockfile luôn được commit và review.
- `pnpm-workspace.yaml`: `allowBuilds` chỉ cho gói cần chạy script cài đặt (ví dụ `workerd`, `esbuild`). Đặt `minimumReleaseAge` tường minh; loại trừ phải ghi lý do trong PR.
- Phụ thuộc gián tiếp cần vá hoặc cần một phiên bản duy nhất thì dùng `overrides` trong `pnpm-workspace.yaml`.
- GitHub Actions: action chính chủ, ghim theo commit SHA kèm chú thích phiên bản (`@<sha> # v4.4.0`), workflow khai báo `permissions: contents: read`.
- Quét secret trong CI (ví dụ gitleaks) trên mỗi PR và mỗi lần push.
- Postgres local (Docker) chỉ nghe `127.0.0.1`.

## 9. Checklist mỗi PR (phần riêng của stack)

- [ ] Trang, server action, route mới gọi hàm kiểm quyền ở dòng đầu, hoặc kiểm chủ sở hữu trong SQL?
- [ ] Route handler `POST` mới có kiểm `Origin` hoặc chống bot?
- [ ] Mọi input qua Zod, chuỗi có `.max`, tham số URL lạ không gây 500?
- [ ] Không có dữ liệu nhạy cảm trong HTML, JSON-LD, props, payload RSC, log?
- [ ] Endpoint công khai mới có rate limit; phản hồi nhạy cảm có `no-store`?
- [ ] Không `dangerouslySetInnerHTML` (trừ `JsonLd`), không link từ URL người dùng nhập chưa chuẩn hóa?
- [ ] Dịch vụ ngoài mới đã thêm vào CSP?
- [ ] Secret mới khai báo bằng `bindings.secret()` và có trong `.dev.vars.example` với giá trị giả?
- [ ] Lỗi được log không kèm nguyên đối tượng lỗi DB?
