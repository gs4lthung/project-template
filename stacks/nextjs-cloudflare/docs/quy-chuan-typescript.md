# Quy chuẩn TypeScript, ESLint, React (stack nextjs-cloudflare)

> Bổ sung cho `docs/06-quy-chuan-code.md` (nguyên tắc chung, đặt tên, hàm, xử lý lỗi, comment). Tài liệu này ghi phần riêng của TypeScript và công cụ.
> Những gì máy kiểm tra được thì để máy kiểm tra (ESLint, Prettier, TypeScript, test, CI).

## 1. TypeScript

- `strict: true`. Không tắt các cờ an toàn.
- **Cấm `any`.** Dữ liệu chưa rõ kiểu thì dùng `unknown`, rồi thu hẹp bằng Zod hoặc type guard.
- Không dùng `as` để ép kiểu cho qua lỗi. Chỉ dùng `as` ở biên, kèm lý do.
- Không dùng `!` (non-null assertion), trừ khi đã chứng minh được giá trị chắc chắn có. Ưu tiên kiểm tra rồi `throw`.
- Giá trị cố định dùng **union literal** hoặc `as const` (ví dụ `ORDER_STATUSES`). Không dùng chuỗi rời rạc rải khắp code.
- Kiểu của hàm export phải rõ ràng. Hàm nội bộ để TypeScript tự suy ra.
- Kiểu dữ liệu từ DB lấy bằng `typeof table.$inferSelect`. Không định nghĩa lại bằng tay.
- Hàm nhận kiểu dữ liệu hẹp (`Pick<Order, "id" | "status">`) thay vì cả object.
- Kiểu `env` của Worker sinh tự động bằng `cf workers types` (script `typegen`). Không ép `env as unknown as X`.
- `packages/core` chỉ dùng kiểu có ở cả Node lẫn Workers. Kiểu riêng của DOM (`JsonWebKey`…) thì tự khai báo, vì package khác typecheck mã nguồn core mà không bật thư viện DOM.

## 2. Phiên bản

- **Ghim phiên bản TypeScript** theo bản typescript-eslint hỗ trợ (ví dụ `~6.0.x` khi typescript-eslint chưa hỗ trợ bản major mới). Chỉ nâng khi typescript-eslint hỗ trợ.
- Xem `peerDependencies` trước khi thêm plugin ESLint: plugin chưa hỗ trợ bản ESLint đang dùng thì không thêm.

## 3. ESLint

Cấu hình phẳng (`eslint.config.js`) với `typescript-eslint` `strictTypeChecked` + `stylisticTypeChecked`, `eslint-plugin-react-hooks`, `eslint-config-prettier`.

### 3.1 Quy tắc quan trọng đang bật

| Quy tắc                                                         | Vì sao                                                          |
| --------------------------------------------------------------- | --------------------------------------------------------------- |
| `@typescript-eslint/no-explicit-any`                            | Cấm `any`                                                       |
| `@typescript-eslint/no-floating-promises`                       | Quên `await` là nguồn bug phổ biến trên Workers                 |
| `@typescript-eslint/no-non-null-assertion`                      | Hạn chế `!`                                                     |
| `@typescript-eslint/switch-exhaustiveness-check`                | Thêm trạng thái mới thì mọi `switch` phải xử lý                 |
| `@typescript-eslint/consistent-type-imports`                    | `import { type X }` nhất quán                                   |
| `@typescript-eslint/no-unused-vars`                             | Cho phép tiền tố `_` cho tham số cố ý bỏ                        |
| `@typescript-eslint/restrict-template-expressions`              | Chỉ cho số trong template string                                |
| `@typescript-eslint/no-deprecated`                              | Bắt API đã bỏ (ví dụ `FormEvent` của React 19)                  |
| `@typescript-eslint/no-base-to-string`                          | Bắt `String(form.get("x"))` (có thể là `File`)                  |
| `max-params: 3`, `max-depth: 3`                                 | Hàm ngắn, ít lồng (`docs/06`)                                   |
| `max-lines` (khoảng 250, file trong `apps/`)                    | Component khoảng 200 dòng                                       |
| `no-restricted-imports`                                         | Giữ ranh giới package và phân tầng component                    |
| `no-restricted-syntax`                                          | Chặn màu thô, chữ hiển thị viết cứng, `dangerouslySetInnerHTML` |
| `react-hooks/*`                                                 | Dùng hook đúng cách, kể cả `set-state-in-effect`                |
| `eqeqeq`, `no-console` (cho phép `warn`, `error`; tắt ở script) | Nhất quán, không để log rác                                     |

### 3.2 Ranh giới bằng `no-restricted-imports`

| File                      | Chặn                                                                       |
| ------------------------- | -------------------------------------------------------------------------- |
| Mọi file                  | `@app/*/src/*` (import sâu vào package)                                    |
| `packages/core/**`        | `@app/*`, `cloudflare:*`, `react`, `react-dom`, `drizzle-orm*`, `postgres` |
| `packages/db/**`          | `react`, `react-dom`, `cloudflare:*`, các app                              |
| `apps/*/components/**`    | `@/features/*`, `@/app/*`                                                  |
| `apps/*/components/ui/**` | Mọi thứ ngoài `components/ui` và `lib/`                                    |
| `apps/*/features/**`      | `@/app/*`                                                                  |

Giữa các tính năng: `features/<a>` chỉ import `index`, `queries`, `actions`, `schemas`, `types` của `features/<b>` (`stack.json` → `boundaries.public`), không import `components/` hay file bên trong. Chặn bằng `scripts/check-boundaries.mjs` (hook Stop và CI), không bằng ESLint, vì luật phụ thuộc vào tính năng của chính file đang import.

### 3.3 Chặn bằng `no-restricted-syntax`

- **Màu thô:** class màu mặc định của Tailwind (`bg-blue-600`, `text-slate-500`, `text-white`…) và mã màu trong giá trị tùy ý (`bg-[#...]`, `rgba(`). Kiểm cả chuỗi thường lẫn template literal (`cva`, `cn(\`…\`)`).
- **Chữ hiển thị viết cứng:** `JSXText` có chữ cái, và chuỗi trong `placeholder`, `title`, `alt`, `aria-label`, `label`, `description`. Miễn cho `components/ui/**` và `content/**`.
- **`dangerouslySetInnerHTML`:** chặn mọi nơi, chỉ miễn cho component JSON-LD.
- Quy tắc riêng một app (ví dụ chặn độ đậm chữ không tải): `no-restricted-syntax` **ghi đè chứ không cộng dồn**, nên khai báo lại cả bộ cho app đó.
- Kiểm tra token màu có khai báo thật: script riêng chạy trong `pnpm lint` (ESLint không biết token nào có trong `@theme`).

### 3.4 Bỏ qua thư mục tự sinh

ESLint và Prettier bỏ qua: `node_modules`, `dist`, `.vinext`, `.next`, `.cloudflare`, `drizzle` (migration), `next-env.d.ts`. Công cụ sinh thêm thư mục mới thì thêm vào danh sách bỏ qua.

### 3.5 Không tắt quy tắc

Không `eslint-disable`, không `@ts-ignore` để cho qua. File test được nới `max-params` và `no-non-null-assertion`. File script/config được tắt `no-console`.

## 4. React

- Mặc định **Server Component**. Chỉ thêm `"use client"` khi cần tương tác (state, sự kiện, hook trình duyệt).
- Form dùng `<form action={fn}>` nhận `FormData`, không dùng `onSubmit` + event.
- Đọc `FormData` bằng hàm kiểm tra `typeof === "string"`, không `String(form.get(...))`.
- Không `setState` đồng bộ trong `useEffect`. Kết quả của action xử lý ngay trong `startTransition`.
- File `"use server"` chỉ export `async function` khai báo trực tiếp (không `export const x = factory()`).
- File `"use client"` chỉ export component. Hằng số dùng chung đặt ở `packages/core`: giá trị export từ module client chỉ là tham chiếu ở server.
- Giá trị đọc từ `ref` dùng sau `await` thì đọc lại sau `await`.
- Không định nghĩa component bên trong component khác. `key` dùng id ổn định, không dùng index.
- API web mới (ví dụ `URLSearchParams.size`) phải tra caniuse nếu người dùng có máy cũ.

## 5. Công cụ tự động

| Lệnh             | Việc                                                                 |
| ---------------- | -------------------------------------------------------------------- |
| `pnpm format`    | Prettier (kèm `prettier-plugin-tailwindcss` sắp xếp class)           |
| `pnpm typegen`   | Sinh kiểu `env` của Worker. Phải chạy **trước** lint ở máy mới clone |
| `pnpm lint`      | ESLint có kiểm tra kiểu + script kiểm token màu                      |
| `pnpm typecheck` | `tsc --noEmit` trên mọi package (và e2e)                             |
| `pnpm test`      | Vitest                                                               |
| `pnpm check`     | `format:check` → `typegen` → `lint` → `typecheck` → `test`           |

- **Git hook pre-commit (lint-staged):** trước mỗi commit, Prettier và `eslint --fix` cho file thay đổi.
- **CI:** mọi PR chạy `pnpm install --frozen-lockfile`, `pnpm check`, build, e2e.

## 6. Kiểm thử

- `packages/core`: unit test cho mọi hàm có nhánh logic (Vitest). Nhanh, không mạng.
- `packages/db`: test tích hợp trên Postgres thật (`*.integration.test.ts`), xem `docs/stack/quy-chuan-database.md` mục 11.
- Luồng chính: Playwright (`e2e/`), kèm kiểm tra tiếp cận bằng `@axe-core/playwright`.
- Test e2e gắn thẻ: `@build` chỉ chạy trên bản build (ngân sách JS), `@dev-server` chỉ chạy trên dev server (cần dữ liệu vừa tạo hiện ngay, không qua cache). Xem `docs/stack/loi-thuong-gap.md` R18.
