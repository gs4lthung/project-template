# Quy chuẩn frontend (stack nextjs-cloudflare)

> Bổ sung cho `docs/06-quy-chuan-code.md`, áp dụng cho mọi app trong `apps/` (Next.js App Router qua vinext, React 19, Tailwind v4, shadcn/ui).

Frontend thường rối khi lớn dần vì 4 nguyên nhân: **state đặt sai chỗ**, **component phình to**, **logic lẫn vào giao diện**, và **style mỗi nơi một kiểu**. Mỗi mục dưới đây chặn một nguyên nhân.

## 1. Server trước, client khi thật sự cần

| Loại                                  | Mặc định                                        | Chỉ dùng khi                                                                 |
| ------------------------------------- | ----------------------------------------------- | ---------------------------------------------------------------------------- |
| **Server Component**                  | Mọi trang, layout, danh sách, bảng, chi tiết    |                                                                              |
| **Client Component** (`"use client"`) | Không                                           | Cần state, sự kiện (onClick, onChange), hook trình duyệt, hiệu ứng tương tác |

- Đặt `"use client"` ở **lá** của cây component, càng nhỏ càng tốt. Ví dụ: chỉ nút "Thêm vào giỏ" là client, cả thẻ sản phẩm vẫn là server.
- Client Component **không** import code chỉ chạy ở server (`@app/db`, `lib/session`, `cloudflare:workers`).
- Dữ liệu truyền từ server sang client phải **tuần tự hóa được**: không truyền hàm, class hay Date chưa chuyển đổi. Chỉ truyền đúng các trường cần, không truyền cả object DB.
- **Props của Server Component có thể nằm trong payload RSC** gửi xuống trình duyệt. Dữ liệu nhạy cảm phải được lọc/che ngay sau khi đọc từ DB, trước khi tới bất kỳ component nào.

## 2. State đặt đúng chỗ

| #   | Nơi lưu                                      | Dùng cho                                                      | Ví dụ                                  |
| --- | -------------------------------------------- | ------------------------------------------------------------- | -------------------------------------- |
| 1   | **Server** (DB, đọc trong Server Component)  | Dữ liệu nghiệp vụ                                             | Danh sách đơn hàng, thống kê           |
| 2   | **URL** (`searchParams`)                     | Bộ lọc, tìm kiếm, phân trang, tab đang chọn                   | `/don-hang?trang-thai=pending&trang=2` |
| 3   | **Form và server action** (`useActionState`) | Kết quả gửi form, lỗi từng ô                                  | Form tạo đơn                           |
| 4   | **State cục bộ** (`useState`)                | Trạng thái giao diện tạm thời                                 | Mở/đóng dialog                         |
| 5   | **Context**                                  | Rất hiếm: giá trị dùng ở nhiều tầng mà không đổi thường xuyên | Theme                                  |

- **Không dùng thư viện state toàn cục** (Redux, Zustand…) khi chưa có nhu cầu thật.
- **Không fetch dữ liệu trong `useEffect`.** Đọc trong Server Component, ghi qua server action. Ghi một chiều sau khi hiện trang (beacon thống kê) thì được.
- Bộ lọc trên URL thì: tải lại không mất, chia sẻ link được, nút quay lại đúng. Form lọc nên là `<form method="get">` thường, chạy được khi chưa có JavaScript.
- Không sao chép props vào state (`useState(props.value)`). Tính trực tiếp khi render.

## 3. Phân tầng component

```
components/ui/          Tầng 1. Primitive (shadcn): Button, Input, Dialog…
                        Không biết nghiệp vụ. Chỉ sửa khi đổi bộ nhận diện.
components/             Tầng 2. Component dùng chung có hiểu nghiệp vụ:
                        OrderStatusBadge, PageHeader…
features/<x>/components Tầng 3. Component riêng của một tính năng:
                        OrderForm, ReviewQueue…
app/**/page.tsx         Tầng 4. Ghép trang: lấy dữ liệu, sắp xếp các component
```

- Tầng dưới **không import** tầng trên. ESLint chặn.
- Component chỉ dùng trong một feature thì để trong feature đó. Feature thứ hai cần đến mới chuyển lên `components/`.

## 4. Kích thước và thiết kế component

| Quy tắc              | Giới hạn                                                          |
| -------------------- | ----------------------------------------------------------------- |
| Một file component   | Khoảng **200 dòng**. Dài hơn thì tách                             |
| Số props             | Khoảng **7**. Nhiều hơn thì gom nhóm hoặc dùng composition        |
| Độ sâu JSX lồng nhau | Khoảng **4 tầng**. Sâu hơn thì tách component con                 |
| Một component        | **Một trách nhiệm**: hiển thị, _hoặc_ điều phối, _hoặc_ nhập liệu |

- **Composition thay vì cấu hình:**
  ```tsx
  // Sai: <Card title="..." showFooter showIcon iconColor="red" footerAlign="right" />
  // Đúng: <Card><CardHeader>…</CardHeader><CardFooter>…</CardFooter></Card>
  ```
- **Biến thể dùng `cva`**, không dùng nhiều props boolean: `variant="danger"` thay cho `isDanger isLarge`.
- Props là kiểu dữ liệu **hẹp**: `order: Pick<Order, "code" | "status">`.
- Không định nghĩa component bên trong component khác. `key` dùng id ổn định.
- Lớp nổi toàn màn hình (thanh tiến trình, toast, lớp phủ) gắn vào `<body>` bằng `createPortal`: phần tử `sticky` tạo stacking context riêng, z-index bên trong không vượt ra được.

## 5. Tách logic khỏi giao diện

- **Logic nghiệp vụ** (chuyển trạng thái, định dạng tiền, kiểm tra nội dung) nằm ở `packages/core`. Component chỉ gọi hàm đó.
- **Logic tương tác phức tạp** ở client thì đưa vào custom hook `useXxx`. Component chỉ còn phần hiển thị.
- **Đọc** ở `features/*/queries.ts`, **ghi** ở `features/*/actions.ts`. Không viết truy vấn trực tiếp trong `page.tsx`.
- Nhãn hiển thị của enum (trạng thái, loại…) lấy từ `packages/core`. Không viết lại ở từng component.

## 6. Form

```
Client: <form action={formAction}>  ←  useActionState(serverAction, null)
Server: kiểm quyền → schema.safeParse(formToObject(formData)) → core → DB → audit → revalidatePath
Trả về: ActionResult { ok, error, fieldErrors }  →  hiện lỗi dưới từng ô + toast
```

- **Một schema Zod cho mỗi form**, ở `features/<x>/schemas.ts`. Schema là nguồn sự thật duy nhất cho quy tắc nhập liệu.
- Form vẫn gửi được khi JavaScript chưa tải xong: dùng `action` của `<form>`, không chỉ dựa vào `onClick`.
- Mỗi ô có `<Label htmlFor>`, lỗi hiện ngay dưới ô (`aria-invalid`, `aria-describedby`).
- Nút gửi vô hiệu hóa và hiện "Đang lưu…" khi đang gửi (`useFormStatus` hoặc `isPending`).
- Thao tác nguy hiểm (xóa, khóa, hủy) phải có **hộp xác nhận**, nêu rõ hậu quả.

## 7. Style

- **Chỉ dùng token của bộ nhận diện** qua class Tailwind: `bg-brand`, `text-ink-muted`, `bg-success-tint`… **Cấm** mã màu trực tiếp (`#0a4f8f`, `bg-[#...]`) và màu mặc định của Tailwind (`bg-blue-600`, `text-slate-500`). ESLint chặn.
- Token khai báo ở `packages/theme`, và mỗi token màu phải có dòng `--color-<tên>: var(--<tên>)` trong `@theme inline` của `globals.css`, nếu không class không có tác dụng.
- Gộp class bằng `cn()`. Không nối chuỗi class thủ công.
- Không dùng `style={{…}}`, trừ giá trị động thật sự (phần trăm thanh tiến độ).
- Giá trị tùy ý (`w-[37px]`) chỉ khi không có token. Lặp lại từ 2 lần thì thêm token.
- Thứ tự class do `prettier-plugin-tailwindcss` sắp xếp.
- **Mobile-first:** viết cho màn nhỏ trước, thêm `md:`, `lg:` cho màn lớn. Trang công khai dùng tốt ở chiều rộng 360px.
- `<fieldset>` hoặc phần tử flex/grid chứa hàng cuộn ngang cần `min-w-0`. Phần tử `position: absolute` (kể cả `sr-only`) trong hàng cuộn cần cha `relative`. Nếu không, trang tràn ngang trên điện thoại.
- Chuyển động chỉ dùng `transform` và `opacity`, bọc `motion-safe:`, tôn trọng `prefers-reduced-motion`.

## 8. Trạng thái màn hình (bắt buộc đủ 4)

| Trạng thái     | Cách làm                                                                                |
| -------------- | --------------------------------------------------------------------------------------- |
| **Đang tải**   | `loading.tsx` của route, hoặc `<Suspense fallback>` với skeleton cùng bố cục            |
| **Trống**      | `EmptyState` có lời nhắn rõ ràng và hành động tiếp theo                                 |
| **Lỗi**        | `error.tsx` của route: thông báo thân thiện, có nút thử lại, không lộ chi tiết kỹ thuật |
| **Có dữ liệu** | Bình thường. Danh sách dài thì phân trang ở server                                      |

- Thêm `not-found.tsx` cho chi tiết không tồn tại (dùng `notFound()`).
- **Không đặt `loading.tsx` ở route có gọi `notFound()`**: trang bắt đầu stream với mã 200 trước khi `notFound()` chạy. Dùng route group để chỉ bọc route an toàn.

## 9. Hiệu năng

Chi tiết ở `docs/stack/quy-chuan-hieu-nang.md`. Tóm tắt:

- Ngân sách JavaScript cho trang công khai, có test e2e chặn tăng.
- Thư viện nặng chỉ dùng ở một chỗ thì tải động (`dynamic(() => import(...))`).
- Danh sách dài phân trang ở server. Không tải hết rồi lọc ở client.
- Ảnh có `width` và `height`, lazy load ảnh dưới màn hình đầu.
- Icon import riêng từng cái (`import { Phone } from "lucide-react"`).

## 10. Khả năng tiếp cận

- Thẻ HTML đúng ngữ nghĩa: `<button>` để bấm, `<a>` để chuyển trang, `<table>` cho dữ liệu dạng bảng.
- Nút chỉ có icon phải có `aria-label`.
- Vòng focus luôn hiển thị. Không xóa `outline` khi chưa có thay thế.
- Độ tương phản chữ tối thiểu 4.5:1 (dùng đúng cặp token).
- Vùng bấm tối thiểu 44×44px trên điện thoại.
- Test e2e có kiểm tra tự động bằng axe (`@axe-core/playwright`) cho các trang chính.

## 11. Đặt tên trong frontend

| Loại                         | Quy ước                    | Ví dụ                                 |
| ---------------------------- | -------------------------- | ------------------------------------- |
| File component               | `kebab-case.tsx`           | `order-form.tsx`                      |
| Tên component                | `PascalCase`, là danh từ   | `OrderForm`, `ReviewQueue`            |
| Hook                         | `useXxx`                   | `useCart`                             |
| Server action                | động từ + `Action`         | `approveOrderAction`                  |
| Hàm truy vấn                 | `get/list/count` + danh từ | `listPendingOrders`, `countOpenItems` |
| Props sự kiện                | `onXxx`                    | `onApprove`                           |
| Biến boolean                 | `is/has/can`               | `isPending`, `canEdit`                |
| Route (thư mục trong `app/`) | tiếng Việt không dấu       | `don-hang/`, `san-pham/[id]/`         |

## 12. Chữ hiển thị (không hardcode)

- **Mọi chữ hiển thị** của một app nằm trong **một file**: `apps/<app>/content/vi.ts` (`TEXT`). Component dùng `TEXT.<nhóm>.<khóa>`, không viết chữ trực tiếp trong JSX, placeholder, aria-label, toast, thông báo lỗi của server action hay Zod.
- **Code chạy ở trình duyệt** (file `"use client"` và mọi module chúng import): import đúng **nhóm** (`CART_TEXT`, `CONTACT_TEXT`…), **không** import `TEXT`. Import `TEXT` kéo cả file chữ vào JS của mọi trang. Server Component vẫn dùng `TEXT`. Client cần nhóm mới thì `export` riêng hằng số của nhóm đó trong `content/vi.ts`.
- Chữ có số hoặc tên thay đổi thì viết thành hàm: `pendingCount: (n: number) => \`${n} đơn chờ duyệt\``.
- Tên thương hiệu và tên miền lấy từ một hằng `BRAND` ở `packages/core`, dùng chung mọi app.
- Nhãn nghiệp vụ dùng chung giữa các app nằm ở `packages/core`.
- Không cần: comment, log, thông báo lỗi cho lập trình viên (script CLI, cấu hình).
- ESLint chặn chữ viết thẳng trong JSX (`no-restricted-syntax`).

## 13. Giao diện website công khai

Khi làm giao diện trang công khai:

1. **Soát** trang hiện tại bằng ảnh chụp 390px và 1440px, liệt kê lỗi.
2. **Ảnh thật trước, code sau.** Không dựng "ảnh giả" bằng khối màu. Ảnh có nguồn và giấy phép rõ.
3. **Phác thảo nhiều hướng** bằng trang thật với dữ liệu thật, chụp ảnh để chủ dự án chọn. Không làm cả site theo một hướng chưa được duyệt.
4. **Làm bộ khung trước** (header, chân trang, thẻ, nút, khối), rồi mới ghép trang.
5. **Tự soát** bằng ảnh chụp cả hai cỡ màn hình trước khi đưa chủ dự án xem: không tràn ngang ở 390px, tương phản đạt (axe xanh), ngân sách hiệu năng đạt.

Quy tắc chung:

- Một bảng màu cho cả trang, chỉ dùng token. Cần màu mới thì thêm vào bộ nhận diện, được chủ dự án đồng ý rồi mới đưa vào `packages/theme`.
- Một hệ bo góc, một hệ khoảng cách. Bóng chỉ cho lớp nổi.
- Chuyển động ngắn (khoảng 200ms), không vòng lặp, không hiệu ứng khi cuộn, không thư viện hiệu ứng.
- Số tiền và giờ: `tabular-nums`.
- Không số liệu, đánh giá, lời khen bịa. Chỉ dùng số đếm thật từ DB.

## 14. Checklist review PR frontend

- [ ] Component mới có cần là Client Component không? Đã đẩy `"use client"` xuống lá chưa?
- [ ] State đặt đúng chỗ (mục 2)? Bộ lọc đã nằm trên URL?
- [ ] Có fetch trong `useEffect` không? (không được)
- [ ] File dưới khoảng 200 dòng? Có props boolean nào nên thành `variant`?
- [ ] Chỉ dùng token màu?
- [ ] Chữ mới nằm trong `content/vi.ts`? File client chỉ import nhóm chữ cần dùng?
- [ ] Đủ 4 trạng thái: đang tải, trống, lỗi, có dữ liệu?
- [ ] Form có Zod ở server, lỗi từng ô, nút có trạng thái đang gửi?
- [ ] Thao tác nguy hiểm có hộp xác nhận?
- [ ] Dùng được ở 360px? Bấm được bằng bàn phím?
