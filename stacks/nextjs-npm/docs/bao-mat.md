# Bảo mật khi triển khai (stack nextjs-npm)

> Nguyên tắc chung (không tin client, mặc định từ chối, quyền tối thiểu, thất bại thì đóng, dữ liệu cá nhân, ứng phó sự cố) ở `docs/13-quy-chuan-bao-mat.md`. Tài liệu này ghi cách làm cụ thể trên một app Next.js không database, dữ liệu từ `content/` hoặc API backend.

## 1. Biến môi trường và secret

- **`NEXT_PUBLIC_*` là công khai.** Giá trị được nhúng thẳng vào JS gửi xuống trình duyệt lúc build; ai cũng đọc được. Chỉ dùng cho giá trị vô hại (URL site, khóa công khai của dịch vụ được thiết kế để lộ).
- **Không bao giờ** đặt secret (khóa API backend, token, khóa ký) vào biến `NEXT_PUBLIC_*`, kể cả "tạm thời".
- Secret chỉ đọc ở server: Server Component, route handler, server action, `proxy.ts`. Module đọc secret mở đầu bằng `import "server-only"` để build báo lỗi nếu lỡ bị import vào Client Component.
- Local: `.env.local` (gitignore). Production: biến môi trường của nơi deploy. `.gitignore` chặn `.env*` trừ `.env.example` (chỉ chứa giá trị giả).
- **Không bao giờ** đặt secret trong code, comment, log, query string, thông báo lỗi, ảnh chụp màn hình hay commit.
- Secret mới: thêm vào `.env.example` với giá trị giả trong cùng PR.
- Lộ secret: thay secret ở nơi phát hành, deploy lại. Lộ trong commit thì thay secret là bắt buộc; xóa khỏi lịch sử Git không thay thế được.

## 2. Gọi API backend

- Gọi API có khóa **chỉ từ server**. Trình duyệt cần dữ liệu thì đi qua Server Component hoặc route handler của app (backend-for-frontend), không gọi thẳng API kèm khóa.
- Route handler làm proxy tới backend: chỉ chuyển đúng đường dẫn và tham số cho phép (danh sách cố định), không chuyển nguyên URL hay header do client gửi lên.
- Kết quả API kiểm bằng Zod; chỉ chọn trường cần để truyền xuống component. **Props của Client Component nằm trong payload RSC**: trường không công khai không được tới đó.
- Mọi `fetch` có thời hạn; lỗi thì hiện trạng thái lỗi chung, không lộ thông báo lỗi của backend.

## 3. Đầu vào (form, route handler, tham số URL)

- **Mọi input qua Zod** ở server: form, body JSON, tham số server action. Kiểm ở client (`required`, `maxLength`) chỉ để tiện, không thay kiểm ở server.
- **Mọi chuỗi có `.max(...)`** với hằng số có tên.
- **Tham số URL** đọc an toàn, giá trị lạ thì bỏ qua hoặc `notFound()`, không lỗi 500:

```ts
// Sai
const page = Number(searchParams.trang);
// Đúng
const page = parsePage(searchParams.trang); // hàm thuần ở lib/, giới hạn 1..MAX_PAGE
```

- Slug tra trong danh sách nội dung đã biết; không dùng slug để dựng đường dẫn file hay URL gọi ra ngoài.
- Server action gọi được trực tiếp bằng HTTP như một endpoint công khai: luôn validate và giới hạn như route công khai. Next kiểm `Origin` cho server action; **route handler tự viết** nhận `POST` từ trình duyệt thì tự kiểm `Origin` hoặc dùng dịch vụ chống bot.
- Form công khai (liên hệ, đăng ký) có giới hạn tần suất. App chạy nhiều instance thì không đếm trong bộ nhớ: dùng giới hạn ở backend, ở proxy phía trước, hoặc kho dùng chung.

## 4. Đầu ra và XSS

- React tự escape JSX. **Không `dangerouslySetInnerHTML`** (ESLint chặn), trừ component JSON-LD duy nhất (escape `<`).
- Văn bản giàu định dạng từ `content/` hay API: parse cú pháp giới hạn bằng hàm thuần, render thành phần tử React. Không render HTML thô.
- URL lấy từ nội dung hay API render thành `href`/`src` phải qua hàm chuẩn hóa ở `lib/` (chỉ `http:`/`https:` hoặc đường dẫn nội bộ). Không bao giờ để lọt `javascript:`. Link ra ngoài do người dùng tạo thêm `rel="nofollow ugc noopener noreferrer"`.
- `images.remotePatterns` liệt kê đúng host ảnh, không mở `**`: endpoint tối ưu ảnh của Next sẽ tải bất kỳ host nào được phép.

## 5. Header bảo mật và CSP

Header đặt qua `headers()` trong `next.config.ts` (đổi file này phải khởi động lại dev server). Xuất tĩnh thì header không áp dụng: đặt ở máy chủ tĩnh.

| Header                      | Giá trị gợi ý                                            | Ghi chú                         |
| --------------------------- | -------------------------------------------------------- | ------------------------------- |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains`                    | Hoặc đặt ở proxy/CDN phía trước |
| `X-Content-Type-Options`    | `nosniff`                                                |                                 |
| `Referrer-Policy`           | `strict-origin-when-cross-origin`                        |                                 |
| `X-Frame-Options`           | `SAMEORIGIN` (hoặc `DENY` nếu không tự nhúng)            | Chống clickjacking              |
| `Permissions-Policy`        | `camera=(), microphone=(), geolocation=()`               | Mở đúng thứ trang cần           |
| `Content-Security-Policy`   | Dựng bằng hàm thuần ở `lib/security-headers.ts`, có test | Xem mục 5.1                     |

- Tắt header `X-Powered-By` (`poweredByHeader: false`).
- Khung có sẵn: `lib/security-headers.ts` (+ test), gắn trong `next.config.ts`; e2e `e2e/security-headers.spec.ts` kiểm header và vi phạm CSP. Trang mới quan trọng thì thêm vào `PAGES` của test đó.

### 5.1 CSP

Đọc `node_modules/next/dist/docs/01-app/02-guides/content-security-policy.md` trước khi làm; cách gắn nonce thay đổi theo bản Next.

- **Trang prerender/cache (đa số trang nội dung): CSP tĩnh, không nonce.** Nonce phải khác từng request nên buộc mọi trang render động. Khi đó cho phép script inline nhưng chỉ từ chính tên miền và các dịch vụ đã liệt kê. Vẫn chặn: script ngoài lạ, `object-src`, đổi `<base>`, gửi form ra ngoài (`form-action`), `connect-src` tới host lạ, iframe lạ (`frame-src`, `frame-ancestors`).
- **Trang render theo request có dữ liệu nhạy cảm: nonce riêng từng request**, đặt trong `proxy.ts`: `script-src 'nonce-…' 'strict-dynamic'`, không `unsafe-inline`.
- Dev server cần thêm `unsafe-eval`; bản build thêm `upgrade-insecure-requests`. Hàm dựng CSP nhận môi trường làm tham số.
- Font tự host (`next/font`) thì không cần mở miền font ngoài. Ảnh qua `next/image` phục vụ từ chính tên miền.
- Thêm dịch vụ ngoài (script, iframe bản đồ, API gọi từ trình duyệt) thì thêm host vào CSP trong cùng PR. Có test e2e bắt vi phạm CSP trên các trang chính, **chạy trên bản build**.

## 6. Log và báo lỗi

- **Không bao giờ ghi vào log**: dữ liệu cá nhân (nội dung form liên hệ, số điện thoại, email), IP thô, token, cookie, header `Authorization`, secret.
- Lỗi gọi API: log tên lỗi và mã HTTP, không log nguyên body hay URL có tham số nhạy cảm.
- Báo lỗi lên dịch vụ giám sát qua `onRequestError` trong `instrumentation.ts`: chỉ gửi tên lỗi, thông điệp đã che, stack, mẫu route. Khóa của dịch vụ giám sát ở server; lỗi phía trình duyệt gửi về một route cùng origin (có giới hạn kích thước và tần suất) thay vì gọi thẳng dịch vụ ngoài.
- `error.tsx` hiện thông báo chung, không in `error.message` ra giao diện production.

## 7. Phụ thuộc và CI

- `package-lock.json` luôn commit và review; CI dùng `npm ci`.
- Thêm package: kiểm tên đúng (tránh package giả tên), người duy trì, lượt tải, ngày phát hành. Không chấp nhận dependency lạ do công cụ sinh code tự thêm.
- Phụ thuộc gián tiếp cần vá thì dùng `overrides` trong `package.json`, ghi lý do trong PR.
- `npm audit` chỉ để tham khảo; lỗi nghiêm trọng ở gói chạy production thì xử lý trong PR riêng.
- GitHub Actions: action chính chủ, ghim theo commit SHA kèm chú thích phiên bản, workflow khai báo `permissions: contents: read`.
- Quét secret trong CI (ví dụ gitleaks) trên mỗi PR và mỗi lần push.

## 8. Checklist mỗi PR (phần riêng của stack)

- [ ] Không có secret trong biến `NEXT_PUBLIC_*`, code hay commit? Module đọc secret có `import "server-only"`?
- [ ] API có khóa chỉ gọi từ server? Kết quả API kiểm bằng Zod, chỉ truyền trường cần xuống client?
- [ ] Mọi input qua Zod, chuỗi có `.max`, tham số URL lạ không gây 500?
- [ ] Route handler `POST` mới có kiểm `Origin` hoặc chống bot? Form công khai có giới hạn tần suất?
- [ ] Không `dangerouslySetInnerHTML` (trừ `JsonLd`), URL từ nội dung đã chuẩn hóa?
- [ ] Host ảnh hoặc dịch vụ ngoài mới đã thêm đúng vào `remotePatterns` và CSP?
- [ ] Log không chứa dữ liệu cá nhân hay nguyên body lỗi?
