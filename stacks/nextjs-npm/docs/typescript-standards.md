# Quy chuẩn TypeScript, ESLint, React (stack nextjs-npm)

> Bổ sung cho `docs/06-coding-standards.md` (nguyên tắc chung, đặt tên, hàm, xử lý lỗi, comment). Tài liệu này ghi phần riêng của TypeScript và công cụ.
> Những gì máy kiểm tra được thì để máy kiểm tra (ESLint, Prettier, TypeScript, test, CI).

## 1. TypeScript

- `strict: true`. Không tắt các cờ an toàn.
- **Cấm `any`.** Dữ liệu chưa rõ kiểu (body request, kết quả API, `JSON.parse`) là `unknown`, thu hẹp bằng Zod hoặc type guard.
- Không dùng `as` để ép kiểu cho qua lỗi. Chỉ dùng `as` ở biên, kèm lý do. `as const` được dùng.
- Không dùng `!` (non-null assertion), trừ khi đã chứng minh được giá trị chắc chắn có. Ưu tiên kiểm tra rồi `throw` hoặc `notFound()`.
- Giá trị cố định dùng **union literal** hoặc `as const` (ví dụ `POST_CATEGORIES`). Không dùng chuỗi rời rạc rải khắp code.
- Kiểu của hàm export phải rõ ràng. Hàm nội bộ để TypeScript tự suy ra.
- Kiểu của nội dung ở `types/`; file trong `content/` dùng `satisfies` hoặc chú thích kiểu để sai một trường là báo lỗi ngay.
- Hàm nhận kiểu hẹp (`Pick<Post, "slug" | "title">`) thay vì cả object.
- Props của trang dùng helper kiểu route do Next sinh (ví dụ `PageProps<'/bai-viet/[slug]'>`), không tự khai báo lại `params`. Helper này sinh khi chạy `next dev`, `next build` hoặc `next typegen`: script `typecheck` chạy `next typegen` trước `tsc` để máy mới clone và CI không lỗi.

## 2. Phiên bản

- **Ghim phiên bản TypeScript** theo bản typescript-eslint hỗ trợ. Chỉ nâng khi typescript-eslint hỗ trợ bản mới.
- `eslint-config-next` cùng phiên bản với `next`. Nâng `next` thì nâng cả hai trong cùng PR, rồi đọc ghi chú nâng cấp trong `node_modules/next/dist/docs/01-app/02-guides/upgrading/`.
- Xem `peerDependencies` trước khi thêm plugin ESLint: plugin chưa hỗ trợ bản ESLint đang dùng thì không thêm.

## 3. ESLint

Cấu hình phẳng (`eslint.config.mjs`): `eslint-config-next` (`core-web-vitals` + `typescript`), `typescript-eslint` `strictTypeChecked` + `stylisticTypeChecked`, `eslint-config-prettier` cuối cùng.

### 3.1 Quy tắc quan trọng đang bật

| Quy tắc                                                         | Vì sao                                                          |
| --------------------------------------------------------------- | --------------------------------------------------------------- |
| `@typescript-eslint/no-explicit-any`                            | Cấm `any`                                                       |
| `@typescript-eslint/no-floating-promises`                       | Quên `await` là nguồn bug phổ biến                              |
| `@typescript-eslint/no-non-null-assertion`                      | Hạn chế `!`                                                     |
| `@typescript-eslint/switch-exhaustiveness-check`                | Thêm giá trị mới vào union thì mọi `switch` phải xử lý          |
| `@typescript-eslint/consistent-type-imports`                    | `import { type X }` nhất quán                                   |
| `@typescript-eslint/no-unused-vars`                             | Cho phép tiền tố `_` cho tham số cố ý bỏ                        |
| `@typescript-eslint/restrict-template-expressions`              | Chỉ cho số trong template string                                |
| `@typescript-eslint/no-deprecated`                              | Bắt API đã bỏ của React và Next                                 |
| `@typescript-eslint/no-base-to-string`                          | Bắt `String(form.get("x"))` (có thể là `File`)                  |
| `@next/next/*` (từ `eslint-config-next`)                        | Dùng `next/image`, `next/link`, `next/font` đúng cách           |
| `react-hooks/*`                                                 | Dùng hook đúng cách, kể cả `set-state-in-effect`                |
| `max-params: 3`, `max-depth: 3`, `max-lines` (khoảng 250)       | Hàm ngắn, ít lồng, component khoảng 200 dòng (`docs/06`)        |
| `no-restricted-imports`                                         | Giữ phân tầng component (mục 3.2)                               |
| `no-restricted-syntax`                                          | Chặn màu thô, chữ hiển thị viết cứng, `dangerouslySetInnerHTML` |
| `eqeqeq`, `no-console` (cho phép `warn`, `error`; tắt ở script) | Nhất quán, không để log rác                                     |

### 3.2 Phân tầng bằng `no-restricted-imports`

| File                 | Chặn                                   |
| -------------------- | -------------------------------------- |
| `components/ui/**`   | `@/components/*` ngoài `ui`, `@/app/*` |
| `components/**`      | `@/app/*`                              |
| `lib/**`, `types/**` | `@/components/*`, `@/app/*`            |
| `content/**`         | `@/components/*`, `@/app/*`, `react`   |

### 3.3 Chặn bằng `no-restricted-syntax`

- **Màu thô:** class màu mặc định của Tailwind (`bg-blue-600`, `text-slate-500`…) và mã màu trong giá trị tùy ý (`bg-[#...]`, `rgba(`). Kiểm cả chuỗi thường lẫn template literal.
- **Chữ hiển thị viết cứng:** `JSXText` có chữ cái, và chuỗi trong `placeholder`, `title`, `alt`, `aria-label`, `label`. Miễn cho `content/**`.
- **`dangerouslySetInnerHTML`:** chặn mọi nơi, chỉ miễn cho component JSON-LD.
- `no-restricted-syntax` **ghi đè chứ không cộng dồn** giữa các khối cấu hình: khối nào cần thêm luật thì khai báo lại cả bộ.

### 3.4 Bỏ qua thư mục tự sinh

ESLint và Prettier bỏ qua: `node_modules`, `.next`, `out`, `build`, `coverage`, `playwright-report`, `test-results`, `next-env.d.ts`. Công cụ sinh thêm thư mục mới thì thêm vào danh sách bỏ qua.

### 3.5 Không tắt quy tắc

Không `eslint-disable`, không `@ts-ignore` để cho qua. File test được nới `max-params` và `no-non-null-assertion`. File script/config được tắt `no-console`.

## 4. React và Next

- Mặc định **Server Component**. Chỉ thêm `"use client"` khi cần tương tác (state, sự kiện, hook trình duyệt).
- Form dùng `<form action={fn}>` nhận `FormData`, không dùng `onSubmit` + event. Đọc `FormData` bằng hàm kiểm `typeof === "string"`, không `String(form.get(...))`.
- Không `setState` đồng bộ trong `useEffect`. Kết quả của action xử lý ngay trong `startTransition`.
- File `"use server"` chỉ export `async function` khai báo trực tiếp (không `export const x = factory()`).
- File `"use client"` chỉ export component. Hằng số dùng chung đặt ở `lib/` hoặc `content/`: giá trị export từ module client chỉ là tham chiếu ở server.
- Giá trị đọc từ `ref` dùng sau `await` thì đọc lại sau `await`.
- Không định nghĩa component bên trong component khác. `key` dùng id ổn định, không dùng index.
- Giá trị phụ thuộc trình duyệt hoặc giờ (`window`, `Date.now()`, `matchMedia`) không đọc lúc render ở server; dùng `useSyncExternalStore` hoặc đọc sau khi mount, để tránh lệch hydrate.
- API web mới (ví dụ `URLSearchParams.size`) phải tra caniuse nếu người dùng có máy cũ.

## 5. Công cụ tự động

| Lệnh                | Việc                                                       |
| ------------------- | ---------------------------------------------------------- |
| `npm run format`    | Prettier (kèm `prettier-plugin-tailwindcss` sắp xếp class) |
| `npm run lint`      | ESLint có kiểm tra kiểu                                    |
| `npm run typecheck` | `next typegen` → `tsc --noEmit` (gồm cả `e2e/`)            |
| `npm run test`      | Vitest                                                     |
| `npm run check`     | `format:check` → `lint` → `typecheck` → `test`             |
| `npm run e2e`       | Playwright trên bản build                                  |

- **Git hook pre-commit (lint-staged):** trước mỗi commit, Prettier và `eslint --fix` cho file thay đổi.
- **CI:** mọi PR chạy `npm ci`, `npm run check`, `npm run build`, `npm run e2e`.
- Lệnh `npm run <script> -- --flag` truyền cờ cho script; script tự viết nhận tham số thì kiểm cả trường hợp có dấu `--`.

## 6. Kiểm thử

- `lib/`: unit test cho mọi hàm có nhánh logic (Vitest). Nhanh, không mạng, không DOM. Giờ hiện tại truyền vào làm tham số.
- Dữ liệu `content/`: test kiểm tính nhất quán (slug không trùng, link nội bộ trỏ tới trang có thật, ảnh có `alt`) khi nội dung đủ nhiều để sai sót xảy ra.
- Luồng chính: Playwright (`e2e/`) **trên bản build** (`next build` + `next start`), kèm kiểm tra tiếp cận bằng `@axe-core/playwright`. Dev server không đóng gói, không prefetch như bản build nên dễ cho kết quả sai.
