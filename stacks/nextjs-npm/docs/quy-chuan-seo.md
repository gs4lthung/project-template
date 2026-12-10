# Quy chuẩn SEO và GEO (stack nextjs-npm)

Bắt buộc khi thêm hoặc sửa trang công khai. Mục tiêu: người dùng tìm cụm từ của dự án trên Google thấy trang mình; khi hỏi ChatGPT, Perplexity, Gemini hay Claude, trợ lý trích và dẫn link về trang mình.

- **SEO**: tối ưu cho công cụ tìm kiếm.
- **GEO** (Generative Engine Optimization): tối ưu để trợ lý AI hiểu đúng và trích dẫn.

Hai việc phần lớn trùng nhau: nội dung rõ ràng, dữ kiện thật, cấu trúc chuẩn.

## 1. Chiến lược

- Xác định lợi thế thật của dự án trên các cụm từ chính (phạm vi hẹp hơn, thông tin mới hơn, trải nghiệm thật), và mọi quyết định SEO khuếch đại lợi thế đó: đưa vào title, H1, đoạn mở đầu, JSON-LD, ngày cập nhật.
- Ghi chiến lược và bảng từ khóa → trang đích vào tài liệu riêng của dự án.

## 2. URL tuyệt đối từ biến môi trường

- **Một** module (ví dụ `lib/site.ts`) đọc `NEXT_PUBLIC_SITE_URL` một lần, bỏ `/` cuối, có giá trị mặc định là tên miền production, xuất `SITE_URL` và hàm thuần `absUrl(path)`.
- `app/layout.tsx` đặt `metadataBase: new URL(SITE_URL)`, để canonical và ảnh Open Graph viết đường dẫn tương đối vẫn ra URL tuyệt đối.
- JSON-LD, sitemap, `robots.txt`, `llms.txt` dùng `absUrl()`. Không ghi cứng tên miền ở chỗ khác.
- Staging đặt `NEXT_PUBLIC_SITE_URL` riêng (và `noindex` toàn site), để link chia sẻ trỏ đúng staging và staging không bị index. Biến `NEXT_PUBLIC_*` được nhúng lúc build: đổi giá trị phải build lại.

## 3. Quy tắc kỹ thuật (bắt buộc)

1. **Mỗi trang công khai có**: `title` riêng, `description` riêng, `alternates.canonical`, Open Graph (`title`, `description`, ảnh), đúng một `h1`. Trang động dùng `generateMetadata`; mục không tồn tại trả metadata của trang 404.
2. **Metadata nằm trong `<head>`** với mọi user agent: đặt `htmlLimitedBots` trong `next.config.ts` cho mọi bot (ví dụ `/.*/`). Mặc định Next stream metadata xuống sau, chỉ chặn chờ cho một số bot đã biết; bot AI không chạy JS có thể không thấy title. Tra `node_modules/next/dist/docs/` mục `htmlLimitedBots` cho cú pháp của bản đang dùng.
3. **Canonical**:
   - Trang danh sách trang 2 trở đi: canonical trỏ về chính nó, không về trang 1.
   - Trang có bộ lọc hoặc tìm kiếm: `noindex, follow`. Mỗi chủ đề chỉ có MỘT URL được index.
4. **Không index trang mỏng**:
   - Trang "sắp có", trang chưa đủ nội dung: `noindex, follow`, không có trong sitemap.
   - Mục không tồn tại trả **404 thật** (`notFound()`). Không đặt `loading.tsx` bọc route có `notFound()`, nếu không trang trả 200 (`docs/stack/loi-thuong-gap.md` R5).
5. **Sitemap** (`app/sitemap.ts`) đọc cùng danh sách nội dung với `generateStaticParams` (từ `lib/`), dùng chung luật index với `robots` meta. Thêm loại trang mới thì sửa cả hai. `lastModified` lấy ngày cập nhật thật của nội dung.
6. **Dữ liệu có cấu trúc (JSON-LD)**: hàm thuần ở `lib/` dựng object, có test; xuất qua **một** component `<JsonLd>` duy nhất, `JSON.stringify(...)` rồi thay `<` bằng `<` để `</script>` trong nội dung không thoát khỏi thẻ. Đây là chỗ duy nhất được dùng `dangerouslySetInnerHTML`.

   | Trang          | JSON-LD gợi ý                                                                        |
   | -------------- | ------------------------------------------------------------------------------------ |
   | Trang chủ      | `WebSite`, `Organization`, `FAQPage` nếu có hỏi đáp                                  |
   | Chi tiết       | Schema đúng loại nội dung (`Article`, `LocalBusiness`, `Product`…), `BreadcrumbList` |
   | Trang danh mục | `BreadcrumbList`, `CollectionPage` khi phù hợp                                       |
   - `BreadcrumbList`: mỗi mục có `item` là URL tuyệt đối.
   - JSON-LD **không bao giờ** chứa dữ liệu cá nhân, và phải khớp chữ đang hiện trên trang.

7. **robots.txt** (`app/robots.ts`): chặn `/api/` và khu vực riêng. Các bot tìm kiếm của trợ lý AI được ghi tên rõ và cho phép (mục 7).
8. **URL**: tiếng Việt không dấu, chữ thường, gạch nối. Đổi URL đã có thì redirect 301 (`redirects()` trong `next.config.ts`).
9. **Ảnh chia sẻ**: mỗi trang chi tiết có ảnh Open Graph riêng (ảnh bìa hoặc `opengraph-image`), cỡ theo khuyến nghị của nền tảng.

## 4. Quy tắc nội dung trên trang

1. **Title** khoảng 50–60 ký tự, **cụm từ khóa chính đứng đầu**, tên thương hiệu ở cuối (template `%s | <thương hiệu>` ở layout gốc).
2. **Meta description** khoảng 150 ký tự, cắt ở ranh giới từ (hàm thuần ở `lib/`). Thông tin người dùng so sánh ngay trên trang kết quả (giá, giờ, địa điểm) đứng đầu.
3. **H1** mô tả đúng trang, không nhồi từ khóa. **Heading đúng thứ bậc** h1 → h2 → h3, không nhảy cấp.
4. **Chữ thật trong HTML**: nội dung chính có trong HTML server render, không ẩn sau nút bấm, tab chỉ render khi bấm, hay hiệu ứng chỉ hiện chữ bằng JS.
5. **Ảnh**: `alt` mô tả thật nội dung ảnh, không nhồi từ khóa.
6. **Không bịa số liệu.** Số liệu mẫu phải được thay hoặc gỡ trước khi index.

## 5. Từ khóa và trang đích

- Mỗi cụm từ khóa lớn có **một** trang đích riêng, có title, H1 và đoạn giới thiệu riêng. Nội dung nằm trong `content/`.
- Đoạn giới thiệu 2–4 câu, riêng cho từng trang, nêu bối cảnh thật và tên các mục người dùng hay tìm.
- Khi có Search Console: chỉnh title, đoạn giới thiệu theo cụm từ có nhiều lượt hiển thị nhưng ít lượt bấm.

## 6. Liên kết nội bộ

- Chân trang có khối link tới các trang đích chính, chữ link là cụm từ khóa.
- Trang chi tiết link về danh mục (breadcrumb hiển thị khớp `BreadcrumbList`) và bài liên quan.
- Không để trang mồ côi: trang công khai nào cũng có ít nhất một link nội bộ tới nó, và có trong sitemap khi được index.
- Link nội bộ dùng `<Link>` với đường dẫn dựng từ module route ở `lib/`.

## 7. GEO: để trợ lý AI trích dẫn

1. **Bot AI được phép** trong `robots.ts`: `OAI-SearchBot`, `ChatGPT-User`, `GPTBot`, `PerplexityBot`, `ClaudeBot`, `Claude-SearchBot`, `Google-Extended`, `Applebot-Extended`. Muốn chặn phải có quyết định rõ và ghi vào nhật ký yêu cầu.
2. **`/llms.txt`** (`app/llms.txt/route.ts`): bản tóm tắt Markdown theo llmstxt.org: trang là gì, dữ kiện chính, link trang đích. Dùng chung danh sách và luật index với sitemap.
3. **Viết để được trích nguyên câu**: câu đầu mỗi đoạn trả lời thẳng câu hỏi; câu tự đứng được khi bị cắt khỏi trang.
4. **Câu hỏi thường gặp**: nội dung trả lời có sẵn trong HTML (không chỉ render khi bấm), kèm `FAQPage`.
5. **Dữ kiện nhất quán**: cùng một sự thật được nói giống nhau ở mọi trang và `llms.txt`.
6. **Ngày tháng rõ ràng**: ngày đăng và ngày cập nhật hiện trên trang và trong JSON-LD (`datePublished`, `dateModified`), định dạng ISO trong dữ liệu có cấu trúc.

## 8. Hiệu năng (Core Web Vitals là yếu tố xếp hạng)

Áp dụng `docs/stack/quy-chuan-hieu-nang.md`. Riêng cho SEO:

1. **Phần tử LCP hiện ngay ở khung hình đầu**: không hiệu ứng bắt đầu từ `opacity: 0` trên H1 hay ảnh banner; màn che chuyển trang (nếu có) không che lần tải đầu của bot.
2. **Ảnh đúng cỡ** qua `next/image` với `sizes` khớp kích thước hiển thị; ảnh LCP tải ưu tiên.
3. **Script bên thứ ba nạp muộn**, không nạp lúc mở trang.
4. **Ngưỡng Lighthouse điện thoại**: SEO 100, tiếp cận ≥ 95, thực hành tốt ≥ 95, hiệu năng ≥ 85.

## 9. Kiểm tra

**Tự động** (trước khi phát hành):

- `npm run check`: test `lib/` cho JSON-LD, meta description, `absUrl`.
- `npm run e2e` (bản build): canonical, noindex, JSON-LD hợp lệ, metadata nằm trong `<head>`, `robots.txt`, `sitemap.xml`, `llms.txt`, trang không tồn tại trả 404.

**Sau mỗi lần deploy lên môi trường thật:**

1. Lighthouse / PageSpeed Insights cho trang chủ và một trang chi tiết.
2. Rich Results Test cho một trang chi tiết: schema không lỗi.
3. Mở `/robots.txt`, `/sitemap.xml`, `/llms.txt` trên tên miền thật; kiểm canonical trỏ đúng tên miền (đúng `NEXT_PUBLIC_SITE_URL`).

**Một lần khi ra mắt:** Google Search Console và Bing Webmaster Tools, gửi `sitemap.xml`.
