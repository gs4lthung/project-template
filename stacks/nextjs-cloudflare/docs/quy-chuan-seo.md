# Quy chuẩn SEO và GEO (stack nextjs-cloudflare)

Bắt buộc khi thêm hoặc sửa trang công khai. Mục tiêu: người dùng tìm cụm từ của dự án trên Google thấy trang mình; khi hỏi ChatGPT, Perplexity, Gemini hay Claude, trợ lý trích và dẫn link về trang mình.

- **SEO**: tối ưu cho công cụ tìm kiếm.
- **GEO** (Generative Engine Optimization): tối ưu để trợ lý AI hiểu đúng và trích dẫn.

Hai việc phần lớn trùng nhau: nội dung rõ ràng, dữ kiện thật, cấu trúc chuẩn.

## 1. Chiến lược

- Xác định lợi thế thật của dự án so với đối thủ trên các cụm từ chính, và mọi quyết định SEO khuếch đại lợi thế đó (ví dụ: phạm vi hẹp hơn thì đưa phạm vi vào title, H1, JSON-LD; dữ liệu mới hơn thì có ngày đăng, sitemap chỉ có mục còn hiệu lực).
- Ghi chiến lược và bảng từ khóa → trang đích vào tài liệu riêng của dự án.

## 2. Quy tắc kỹ thuật (bắt buộc)

1. **Mỗi trang công khai có**: `title` riêng, `description` riêng, `canonical` tuyệt đối, đúng một `h1`. Dùng Metadata API (`generateMetadata`).
2. **Metadata luôn nằm trong `<head>`** với mọi user agent: `htmlLimitedBots: /.*/` trong `next.config.ts`. Mặc định vinext (như Next 15.2+) đẩy metadata xuống cuối `<body>`, bot AI không chạy JS sẽ không thấy (`docs/stack/loi-thuong-gap.md` R9). Không được bỏ cấu hình này.
3. **Canonical**:
   - Trang danh sách trang 2 trở đi: canonical trỏ về chính nó (`?trang=2`), không về trang 1.
   - Trang có bộ lọc hoặc tìm kiếm (`?q=`, `?loai=`…): `noindex, follow`. Mỗi chủ đề chỉ có MỘT URL được index (trang đích riêng).
4. **Không index trang mỏng**:
   - Trang đích không còn nội dung: `noindex, follow`, và không có trong sitemap.
   - Mục "Khác" (catch-all) không bao giờ được index.
   - Nội dung không công khai trả **404 thật**. Không đặt `loading.tsx` bọc route có `notFound()`, nếu không trang trả 200 (`docs/stack/loi-thuong-gap.md` R5). App Router không đặt được 410 từ một trang.
   - Nội dung đã hết hiệu lực nhưng vẫn giữ trang (người có link cũ biết đã đóng): bỏ JSON-LD, đặt `noindex, follow`.
5. **Sitemap** (`app/sitemap.ts`) và **noindex** dùng chung một luật (một hàm). Thêm loại trang mới thì sửa cả hai.
6. **Dữ liệu có cấu trúc (JSON-LD)**: hàm thuần ở `packages/core/src/seo.ts`, có test, luôn xuất qua component `<JsonLd>` duy nhất (escape `<` để `</script>` trong nội dung không thoát khỏi thẻ). Đây là chỗ duy nhất được dùng `dangerouslySetInnerHTML`.

   | Trang          | JSON-LD gợi ý                                                                     |
   | -------------- | --------------------------------------------------------------------------------- |
   | Trang chủ      | `WebSite` (kèm `SearchAction` nếu có tìm kiếm), `Organization`, `FAQPage`         |
   | Chi tiết       | Schema đúng loại nội dung (`Product`, `Article`, `JobPosting`…), `BreadcrumbList` |
   | Trang danh mục | `BreadcrumbList`                                                                  |
   - JSON-LD **không bao giờ** chứa dữ liệu cá nhân.
   - Nội dung JSON-LD phải khớp chữ đang hiện trên trang. Không đánh dấu thứ người xem không thấy.

7. **robots.txt** (`app/robots.ts`): chặn `/api/` và khu vực riêng (đăng nhập, admin nếu cùng tên miền). Các bot tìm kiếm của trợ lý AI được ghi tên rõ và cho phép (mục 6).
8. **URL**: tiếng Việt không dấu, chữ thường, gạch nối. Đổi URL đã có thì redirect 301.
9. **Cache**: trang công khai dùng ISR (`revalidate`). Trang đích cần cache thì không đọc `searchParams` (đọc là thành dynamic); phân trang sâu đưa sang trang danh sách có lọc.

## 3. Quy tắc nội dung trên trang

1. **Title** khoảng 50–60 ký tự, **cụm từ khóa chính đứng đầu**, tên thương hiệu ở cuối (template `%s | <thương hiệu>`).
2. **Meta description** khoảng 150 ký tự, cắt ở ranh giới từ (hàm thuần ở core). Thông tin người dùng so sánh ngay trên trang kết quả (giá, tên) đứng đầu.
3. **H1** mô tả đúng trang, đọc tự nhiên, không nhồi từ khóa. **Heading đúng thứ bậc** h1 → h2 → h3, không nhảy cấp.
4. **Chữ thật trong HTML**: nội dung chính có trong HTML server render, không ẩn sau nút bấm hay tải bằng JS.
5. **Ảnh**: `alt` mô tả thật nội dung ảnh, không nhồi từ khóa.
6. **Không bịa số liệu.** Số đếm phải lấy từ dữ liệu thật.

## 4. Từ khóa và trang đích

- Mỗi cụm từ khóa lớn có **một** trang đích riêng, có title, H1 và đoạn giới thiệu riêng. Nội dung đặt ở `apps/<app>/content/seo.ts`.
- Đoạn giới thiệu 2–4 câu, riêng cho từng trang, nêu bối cảnh thật và tên các mục người dùng hay tìm.
- Thêm danh mục mới trong seed thì thêm nội dung trang đích tương ứng; thiếu thì dùng nội dung mặc định (chạy được nhưng yếu hơn).
- Trang kết hợp (danh mục × khu vực…) chỉ index và đưa vào sitemap khi đủ ngưỡng nội dung; ít hơn thì `noindex, follow`.
- Khi có Search Console: chỉnh title, đoạn giới thiệu theo cụm từ có nhiều lượt hiển thị nhưng ít lượt bấm.

## 5. Liên kết nội bộ

- Chân trang có khối link tới các trang đích phổ biến, chữ link là cụm từ khóa.
- Trang chi tiết link về danh mục (breadcrumb) và mục tương tự. Trang danh mục link sang trang kết hợp đủ ngưỡng.
- Không để trang mồ côi: trang công khai nào cũng có ít nhất một link nội bộ tới nó, và có trong sitemap khi được index.

## 6. GEO: để trợ lý AI trích dẫn

1. **Bot AI được phép** trong `robots.ts`: `OAI-SearchBot`, `ChatGPT-User`, `GPTBot`, `PerplexityBot`, `ClaudeBot`, `Claude-SearchBot`, `Google-Extended`, `Applebot-Extended`. Muốn chặn phải có quyết định rõ và ghi vào nhật ký yêu cầu.
2. **`/llms.txt`** (`app/llms.txt/route.ts`): bản tóm tắt Markdown theo llmstxt.org: trang là gì, dữ kiện chính, link trang đích kèm số liệu thật. Dùng chung luật index với sitemap. Không chứa dữ liệu cá nhân.
3. **Viết để được trích nguyên câu**: câu đầu mỗi đoạn trả lời thẳng câu hỏi; câu tự đứng được khi bị cắt khỏi trang (có chủ ngữ, không viết "như trên").
4. **Câu hỏi thường gặp** ở trang chủ: luôn hiện sẵn (không accordion), kèm `FAQPage`. Câu hỏi lấy từ điều người dùng thật sự lo.
5. **Dữ kiện nhất quán**: cùng một sự thật được nói giống nhau ở trang chủ, `llms.txt`, điều khoản.
6. **Ngày tháng rõ ràng** trên trang và trong JSON-LD.

## 7. Hiệu năng (Core Web Vitals là yếu tố xếp hạng)

Áp dụng `docs/stack/quy-chuan-hieu-nang.md`. Riêng cho SEO:

1. **Phần tử LCP hiện ngay ở khung hình đầu**: không hiệu ứng bắt đầu từ `opacity: 0` trên H1 hay ảnh banner.
2. **Ảnh đúng cỡ**: vài cỡ cố định (ví dụ 200, 400, 800, 1600), `sizes` khớp kích thước hiển thị thật.
3. **Ảnh LCP** tải ưu tiên; ảnh dưới màn hình đầu lazy. `decoding="async"` cho mọi ảnh, kể cả ảnh LCP (`sync` làm TBT tăng).
4. **Không `backdrop-blur`** trên thanh dính ở màn điện thoại.
5. **Script bên thứ ba nạp khi cần** (lần tương tác đầu tiên), không nạp lúc mở trang.
6. **Ngưỡng Lighthouse điện thoại**: SEO 100, tiếp cận ≥ 95, thực hành tốt ≥ 95, hiệu năng ≥ 85.

## 8. Kiểm tra

**Tự động** (trước khi phát hành):

- `pnpm check`: test core cho JSON-LD, meta description.
- `pnpm e2e`: canonical, noindex, JSON-LD, metadata nằm trong `<head>`, `llms.txt`, robots, sitemap.
- Lighthouse trên bản build ở máy (script `seo:audit` nếu dự án có), đặt proxy nén brotli phía trước để giống Cloudflare. Hiệu năng ở máy chỉ để tham khảo.

**Sau mỗi lần deploy lên môi trường thật:**

1. Lighthouse / PageSpeed Insights cho trang chủ và một trang chi tiết thật.
2. Rich Results Test cho một trang chi tiết: schema không lỗi.
3. Mở `/robots.txt`, `/sitemap.xml`, `/llms.txt` trên tên miền thật.

**Một lần khi ra mắt:**

- Google Search Console (xác minh qua DNS ở Cloudflare), gửi `sitemap.xml`.
- Bing Webmaster Tools (ChatGPT tìm kiếm dựa một phần vào chỉ mục của Bing).
