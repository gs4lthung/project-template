# Quy chuẩn frontend (stack nextjs-npm)

> Bổ sung cho `docs/06-coding-standards.md`, áp dụng cho toàn app (Next.js App Router, React 19, Tailwind, CSS viết tay trong `styles/`).

Frontend thường rối khi lớn dần vì 4 nguyên nhân: **state đặt sai chỗ**, **component phình to**, **nội dung và logic lẫn vào giao diện**, **style mỗi nơi một kiểu**. Mỗi mục dưới đây chặn một nguyên nhân.

## 1. Server trước, client khi thật sự cần

| Loại                                  | Mặc định                                       | Chỉ dùng khi                                                         |
| ------------------------------------- | ---------------------------------------------- | -------------------------------------------------------------------- |
| **Server Component**                  | ✅ Mọi trang, layout, khối nội dung, danh sách |                                                                      |
| **Client Component** (`"use client"`) | ❌                                             | Cần state, sự kiện (onClick, onChange), API trình duyệt, chuyển động |

- Đặt `"use client"` ở **lá**, càng nhỏ càng tốt. Ví dụ: chỉ nút "Sao chép mã" là client, cả thẻ ưu đãi vẫn là server.
- Client Component **không** import code chỉ chạy ở server (helper đọc secret, gọi API có khóa). Đánh dấu module đó bằng `import "server-only"`.
- Dữ liệu truyền từ server sang client phải **tuần tự hóa được** (không hàm, class, `Date` chưa chuyển). Chỉ truyền trường cần dùng.
- **Props của Client Component nằm trong payload RSC** gửi xuống trình duyệt. Dữ liệu không được công khai phải lọc ở server trước khi tới component.

## 2. State đặt đúng chỗ

| #   | Nơi lưu                                    | Dùng cho                                    | Ví dụ                        |
| --- | ------------------------------------------ | ------------------------------------------- | ---------------------------- |
| 1   | **Server** (`content/`, API, đọc ở server) | Dữ liệu trang                               | Danh sách bài viết           |
| 2   | **URL** (`searchParams`, hash)             | Bộ lọc, tìm kiếm, phân trang, tab đang chọn | `/bai-viet?chu-de=an-uong`   |
| 3   | **Form và server action**                  | Kết quả gửi form, lỗi từng ô                | Form liên hệ                 |
| 4   | **State cục bộ** (`useState`)              | Trạng thái giao diện tạm thời               | Mở/đóng menu, slide đang xem |
| 5   | **Context**                                | Rất hiếm: giá trị dùng ở nhiều tầng, ít đổi | Cờ chuyển động của cả trang  |

- **Không dùng thư viện state toàn cục** khi chưa có nhu cầu thật.
- **Không fetch dữ liệu trong `useEffect`.** Đọc ở Server Component. Ghi một chiều sau khi hiện trang (beacon thống kê) thì được.
- Bộ lọc trên URL: tải lại không mất, chia sẻ link được, nút quay lại đúng. Form lọc là `<form method="get">`, chạy được khi chưa có JavaScript.
- Không sao chép props vào state (`useState(props.value)`). Tính trực tiếp khi render.

## 3. Phân tầng component

```
components/ui/       Tầng 1. Khối dựng chung: Photo, Section, Breadcrumb, Button…
                     Không biết nội dung trang nào, nhận mọi thứ qua props
components/<khu>/    Tầng 2. Khối theo khu vực: layout/ (Header, Footer), home/, post/…
                     Một file một khối, nhận dữ liệu từ content/ qua props
app/**/page.tsx      Tầng 3. Ghép trang: lấy dữ liệu, sắp xếp các khối, metadata
```

- Tầng dưới **không import** tầng trên. ESLint chặn.
- Khối của một trang xếp theo thứ tự trên xuống dưới, mỗi khối một file trong `components/<khu>/`.

## 4. Kích thước và thiết kế component

| Quy tắc              | Giới hạn                                                          |
| -------------------- | ----------------------------------------------------------------- |
| Một file component   | Khoảng **200 dòng**. Dài hơn thì tách                             |
| Số props             | Khoảng **7**. Nhiều hơn thì gom nhóm hoặc dùng composition        |
| Độ sâu JSX lồng nhau | Khoảng **4 tầng**. Sâu hơn thì tách component con                 |
| Một component        | **Một trách nhiệm**: hiển thị, _hoặc_ điều phối, _hoặc_ nhập liệu |

- **Composition thay vì cấu hình:** `<Card><CardHeader>…</CardHeader></Card>` thay cho `<Card title showFooter showIcon …/>`.
- **Biến thể dùng `cva`** (hoặc map tên biến thể → class), không dùng nhiều props boolean: `variant="dark"` thay cho `isDark isLarge`.
- Props là kiểu **hẹp**: `post: Pick<Post, "title" | "slug" | "cover">`.
- Không định nghĩa component bên trong component khác. `key` dùng id ổn định.
- Lớp nổi toàn màn hình (menu điện thoại, hộp thoại, toast) gắn vào `<body>` bằng `createPortal` hoặc dùng `<dialog>`: phần tử `sticky` tạo stacking context riêng, z-index bên trong không vượt ra được.

## 5. Nội dung và logic tách khỏi giao diện

- **Logic** (định dạng giá, ngày, dựng URL, tra cứu nội dung, parse văn bản) là hàm thuần ở `lib/`, có test. Component chỉ gọi.
- **Logic tương tác phức tạp** ở client đưa vào custom hook `useXxx` ở `lib/`. Component chỉ còn phần hiển thị.
- Dựng đường dẫn nội bộ qua một module route ở `lib/` (ví dụ `postPath(post)`), không ghép chuỗi URL trong component.
- Thay `content/` bằng CMS/API thì chỉ thay module trong `lib/`; kiểu ở `types/` và props của component giữ nguyên.

## 6. Chữ hiển thị (không hardcode)

- **Mọi chữ hiển thị** nằm trong `content/`: dữ liệu trang ở file của trang (`content/home.ts`), chữ giao diện dùng chung (nút, nhãn, thông báo lỗi) ở một file chung (ví dụ `content/ui.ts`). Không viết chữ trong JSX, `placeholder`, `alt`, `aria-label`, toast, thông báo lỗi của server action hay Zod.
- **File `"use client"`** import đúng **nhóm** chữ mình dùng (một hằng nhỏ), không import cả file lớn: mọi thứ file client import đều vào JS của trình duyệt.
- Chữ có số hoặc tên thay đổi viết thành hàm: `readingTime: (n: number) => \`${n} phút đọc\``.
- Tên thương hiệu và tên miền lấy từ một hằng duy nhất (ví dụ `BRAND` ở `content/`, `SITE_URL` ở `lib/site.ts`).
- Số liệu mẫu chưa có thật phải ghi nhãn rõ ("Số liệu mẫu") trên trang và trong danh sách việc trước khi ra mắt. Không để số bịa lên môi trường thật.
- Không cần: comment, log, thông báo lỗi cho lập trình viên.

## 7. Style

- **Chỉ dùng token của bộ nhận diện**: biến CSS ở `styles/tokens.css`, đưa vào theme của Tailwind (`bg-brand`, `text-ink`…). **Cấm** mã màu trực tiếp và màu mặc định của Tailwind. ESLint chặn.
- **Tailwind cho bố cục và khoảng cách**; CSS viết tay ở `styles/` cho phần khó viết bằng utility (khung ảnh, hiệu ứng, bố cục phức tạp). File trong `styles/` import theo thứ tự trong `app/globals.css`, file sau tinh chỉnh file trước, utility của Tailwind nạp cuối.
- Gộp class bằng `cn()` (`clsx` + `tailwind-merge`). Không nối chuỗi class thủ công.
- Không `style={{…}}`, trừ giá trị động thật sự (vị trí, phần trăm tiến độ).
- Giá trị tùy ý (`w-[37px]`) chỉ khi không có token. Lặp lại từ 2 lần thì thêm token.
- **Mobile-first:** viết cho màn nhỏ trước, thêm `md:`, `lg:` cho màn lớn. Dùng tốt ở chiều rộng 360px.
- Phần tử flex/grid hoặc `<fieldset>` chứa hàng cuộn ngang cần `min-w-0`. Phần tử `position: absolute` (kể cả `sr-only`) trong hàng cuộn cần cha `relative`. Nếu không, trang tràn ngang trên điện thoại.
- Font qua `next/font` (tự host), gắn biến CSS vào `<html>`; subset gồm `vietnamese` khi trang có tiếng Việt.

## 8. Ảnh

- Mọi ảnh qua **`next/image`**: có `alt` (lấy từ `content/`, ảnh trang trí thì `alt=""`), `width`/`height` hoặc `fill` trong khung có tỷ lệ cố định, `sizes` khớp kích thước hiển thị thật.
- Ảnh LCP (banner đầu trang) tải ưu tiên theo API của bản Next đang dùng (tra `node_modules/next/dist/docs/01-app/03-api-reference/02-components/image.md`); ảnh dưới màn hình đầu để lazy mặc định.
- Ảnh từ host ngoài phải khai báo trong `images.remotePatterns` (đúng `protocol` và `hostname`, không dùng ký tự đại diện rộng).
- Ảnh trong `public/` đã thu nhỏ sẵn tới cỡ lớn nhất cần hiển thị.

## 9. Chuyển động

- **Tôn trọng `prefers-reduced-motion`.** Người chọn giảm chuyển động thấy trang tĩnh, đọc được trọn vẹn: không nội dung nào chỉ hiện ra nhờ hiệu ứng.
- Ưu tiên CSS transition và cuộn gốc của trình duyệt. Chỉ animate `transform` và `opacity`; class Tailwind bọc `motion-safe:`.
- Hiệu ứng toàn site (cuộn mượt, con trỏ riêng) đặt **một lần** ở layout chung; hiệu ứng của một khối nằm trong component của khối đó. Không rải hiệu ứng ở nhiều nơi.
- Thư viện chuyển động (nếu dự án đã chọn dùng): chỉ trong Client Component lá; mọi thiết lập chạy trong điều kiện media `prefers-reduced-motion: no-preference` và **dọn sạch khi unmount** (chuyển trang phía client không tải lại trang, thứ không dọn sẽ chồng lên nhau). Thêm thư viện phải nêu lý do và số đo JS (`docs/stack/performance-standards.md`). Lỗi hay gặp: `docs/stack/known-issues.md` R15.
- Phần tử LCP (H1, ảnh banner) **không** bắt đầu từ `opacity: 0`.
- Hiệu ứng vào trang không chặn đọc: nội dung có trong HTML server render, hiệu ứng chỉ là lớp phủ lên trên.

## 10. Trạng thái màn hình

| Trạng thái     | Cách làm                                                                             |
| -------------- | ------------------------------------------------------------------------------------ |
| **Đang tải**   | `loading.tsx` hoặc `<Suspense fallback>` với khung chờ cùng bố cục                   |
| **Trống**      | Lời nhắn rõ ràng và hành động tiếp theo (ví dụ "Sắp có", link sang mục khác)         |
| **Lỗi**        | `error.tsx` của route: thông báo thân thiện, nút thử lại, không lộ chi tiết kỹ thuật |
| **Có dữ liệu** | Bình thường                                                                          |

- `not-found.tsx` cho URL không tồn tại và mục nội dung không có (gọi `notFound()`).
- **Không đặt `loading.tsx` ở route có gọi `notFound()`**: trang bắt đầu stream với mã 200 trước khi `notFound()` chạy. Dùng `<Suspense>` bên trong trang hoặc route group.

## 11. Khả năng tiếp cận

- Thẻ HTML đúng ngữ nghĩa: `<button>` để bấm, `<a>`/`<Link>` để chuyển trang, `<table>` cho dữ liệu dạng bảng. `<html lang>` đúng ngôn ngữ.
- Nút chỉ có icon phải có `aria-label` (chữ lấy từ `content/`).
- Vòng focus luôn hiển thị. Có link "Bỏ qua tới nội dung" trỏ tới `<main id>`.
- Độ tương phản chữ tối thiểu 4.5:1 (dùng đúng cặp token). Vùng bấm tối thiểu 44×44px trên điện thoại.
- Test e2e kiểm tự động bằng axe (`@axe-core/playwright`) cho các trang chính.

## 12. Đặt tên trong frontend

| Loại                         | Quy ước                  | Ví dụ                |
| ---------------------------- | ------------------------ | -------------------- |
| File component               | `kebab-case.tsx`         | `post-hero.tsx`      |
| Tên component                | `PascalCase`, là danh từ | `PostHero`           |
| Hook                         | `useXxx`                 | `useHour`            |
| Server action                | động từ + `Action`       | `sendContactAction`  |
| Props sự kiện                | `onXxx`                  | `onSelect`           |
| Biến boolean                 | `is/has/can`             | `isOpen`, `hasCover` |
| Route (thư mục trong `app/`) | tiếng Việt không dấu     | `bai-viet/[slug]/`   |

## 13. Checklist review PR frontend

- [ ] Đã đọc docs Next tương ứng trong `node_modules/next/dist/docs/` cho API vừa dùng?
- [ ] Component mới có cần là Client Component không? Đã đẩy `"use client"` xuống lá?
- [ ] State đặt đúng chỗ? Bộ lọc nằm trên URL? Không fetch trong `useEffect`?
- [ ] File dưới khoảng 200 dòng? Có props boolean nào nên thành `variant`?
- [ ] Chỉ dùng token màu? Chữ mới nằm trong `content/`? File client chỉ import nhóm chữ cần dùng?
- [ ] Ảnh qua `next/image`, có `alt`, `sizes`; host mới đã thêm vào `remotePatterns`?
- [ ] Chuyển động tắt được với `prefers-reduced-motion`, dọn sạch khi unmount?
- [ ] Đủ trạng thái: đang tải, trống, lỗi, có dữ liệu?
- [ ] Dùng được ở 360px? Bấm được bằng bàn phím? axe xanh?
