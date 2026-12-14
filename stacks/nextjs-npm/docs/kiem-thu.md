# Kiểm thử của stack

> Quy chuẩn chung (thiết kế ca, tầng test, ca bảo mật): `docs/12-quy-chuan-kiem-thu.md`. File này chỉ ghi công cụ, chỗ đặt
> file và lệnh chạy của stack. Skill `thiet-ke-test` đọc file này trước khi viết test.

| Loại                                 | Đặt ở                                                            | Công cụ, lệnh                                                                                                                       |
| ------------------------------------ | ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Unit (logic thuần)                   | `lib/**/<tên>.test.ts`, cạnh file nguồn (Vitest chỉ quét `lib/`) | Vitest, môi trường node; `npm run test` (nằm trong `npm run check`)                                                                 |
| Integration (dữ liệu từ API backend) | `lib/**/<tên>.test.ts`                                           | Hàm gọi API nhận `fetch` làm tham số; test bằng response mẫu, gồm response sai dạng, lỗi 4xx/5xx, quá thời gian. Không gọi API thật |
| E2E (giao diện)                      | `e2e/*.spec.ts`                                                  | Playwright trên bản build; `npm run e2e`                                                                                            |
| Smoke                                | `e2e/smoke.spec.ts`                                              | `npx playwright test e2e/smoke.spec.ts`                                                                                             |
| Bảo mật (header, CSP)                | `lib/security-headers.test.ts`, `e2e/security-headers.spec.ts`   | Thêm dịch vụ ngoài thì thêm ca cho host mới                                                                                         |
| Sanity (lọc nhanh)                   |                                                                  | `npx vitest run <tên file>`; `npx playwright test -g "<tên test>"`                                                                  |
| Thuộc tính (property)                | Trong file unit test (ví dụ `lib/json-ld.test.ts`)               | fast-check (`fc.assert(fc.property(...))`), chạy cùng Vitest                                                                        |
| Khả năng tiếp cận                    | `e2e/a11y.spec.ts` (thêm trang chính vào `PAGES`)                | `@axe-core/playwright`, chạy trong `npm run e2e`                                                                                    |
| Mutation                             | `stryker.config.json` (sửa thử code trong `lib/`)                | Stryker; `npm run test:mutation`. CI chạy hằng tuần (`.github/workflows/mutation.yml`), báo cáo HTML ở artifact                     |
| Tải                                  | Ngoài repo test, ghi kết quả vào PR hoặc `docs/`                 | k6 hoặc `oha` vào bản build (`npm run build && npm run start`); Lighthouse cho trang. Không vào production                          |

- Component không unit test với DOM giả: giao diện và trạng thái (đang tải, trống, lỗi, có dữ liệu) kiểm bằng Playwright; logic tách khỏi component thì đưa vào `lib/` và unit test.
- Route handler, server action có kiểm quyền hoặc nhận input: kiểm ở E2E (gọi bằng `request` của Playwright) cả ca bị chặn và input sai.
- Hiệu năng trong `npm run check`/e2e: ngân sách kích thước JS của trang chính trên bản build (`docs/stack/quy-chuan-hieu-nang.md`).
- **Lặp nhanh khi đang sửa** (chỉ chạy `npm run check` một lần ở cuối): `npx vitest` (chế độ theo dõi, chạy lại đúng test bị ảnh hưởng khi lưu file); `npx playwright test --last-failed` (chỉ chạy lại test vừa hỏng) hoặc `--ui`; e2e không build lại: `npm run build && npm run start -- --port 3100` ở một terminal rồi `E2E_REUSE_SERVER=1 npm run e2e`.
