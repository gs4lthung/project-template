# Thêm một stack mới

Stack là phần riêng của một công nghệ (ví dụ Python + FastAPI, Go, .NET, React Native). Lõi (`core/`) không đổi;
mọi thứ riêng của công nghệ nằm trong `stacks/<tên-stack>/`. Thư mục bắt đầu bằng `_` (như thư mục này) không được
`init.mjs` liệt kê.

## Cách làm

1. Chép thư mục này thành `stacks/<tên-stack>/` (chữ thường, gạch nối).
2. Điền từng file theo bảng dưới.
3. Thử: `node init.mjs <tên-stack> --name "Thử" --target ../thu-stack`, rồi trong `../thu-stack` chạy
   `commands.install` và `commands.check`. Phải xanh trên dự án vừa dựng, chưa sửa gì.
4. Viết thêm hàng vào bảng stack ở `README.md` của template.

## Hợp đồng của một stack

| File              | Bắt buộc | Nội dung                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ----------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `stack.json`      | Có       | Tên, mô tả, `commands` (`install`, `check` bắt buộc; `dev`, `format`, `e2e`, `preCommit` nếu có; `stopCheck`: bản nhanh của `check` cho hook Stop, bỏ bước kiểm định dạng), `fileHooks`, `ignoreSegments`, `tests` (regex nhận diện test: `files` theo đường dẫn, `markers` theo dòng code; `scripts/check-tests.mjs` dùng để chặn commit fix không có test), `packageJson` (scripts/devDependencies init thêm vào `package.json` có sẵn nếu thiếu) và `packageJsonRequired` (khóa luôn đặt: lệnh `check`, phiên bản công cụ đòi), chỉ stack Node. Xem mẫu bên cạnh. |
| `AGENTS.stack.md` | Có       | Hai phần: `<!-- DOCS -->` (hàng bảng trỏ tới `docs/stack/*.md`) rồi `<!-- RULES -->` (một câu mô tả stack và 3–7 điều agent không tự suy ra được). init chèn vào `AGENTS.md`. Giữ ngắn: file này luôn nằm trong ngữ cảnh.                                                                                                                                                                                                                                                                                                                                            |
| `docs/*.md`       | Nên có   | Quy chuẩn riêng của công nghệ: kiến trúc, ngôn ngữ, frontend/database nếu có, hiệu năng, bảo mật triển khai, `loi-thuong-gap.md`. init chép vào `docs/stack/`.                                                                                                                                                                                                                                                                                                                                                                                                       |
| `files/`          | Có       | Khung dự án chạy được: cấu hình linter/formatter, công cụ test, CI (`.github/workflows/ci.yml`), một ví dụ logic thuần có test, sơ đồ `docs/thiet-ke/container.md` và `docs/thiet-ke/deployment.md` vẽ đúng kiến trúc của stack (Mermaid, theo `core/docs/15`). Chép nguyên vào gốc dự án.                                                                                                                                                                                                                                                                           |
| `dependabot.yml`  | Nên có   | Mục `updates` của hệ sinh thái (pip, gomod, nuget…), viết ở cột 0 (init tự thụt vào dưới `updates:`), nối vào `.github/dependabot.yml`.                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `gitignore`       | Nên có   | Dòng gitignore riêng (thư mục build, môi trường ảo…), nối vào `.gitignore`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |

## Quy tắc khi viết stack

- `commands.check` phải gồm đủ: kiểm định dạng, lint, kiểm kiểu (nếu ngôn ngữ có), test. Đây là cổng "xong" của mọi việc.
- `docs/kiem-thu.md` (bắt buộc) chỉ rõ từng loại test của `core/docs/12` đặt ở đâu, chạy bằng lệnh gì (skill `thiet-ke-test` đọc file này để viết test).
- Quy tắc chi tiết theo vùng file (giao diện, database, ngôn ngữ) đặt ở `files/.claude/rules/<chủ đề>.md` có frontmatter `paths:`: Claude Code chỉ nạp khi đụng file khớp, nên không làm phình ngữ cảnh. Mỗi file trỏ tới tài liệu đầy đủ ở `docs/stack/`. Khung `files/` có sẵn ít nhất một unit test và một integration/E2E test làm mẫu.
- `fileHooks` chạy lên **một file** vừa sửa, nhanh (dưới vài giây). Hook chặn (`blocking: true`) chỉ dành cho lỗi
  phải sửa ngay (lint). `{file}` là đường dẫn tương đối từ gốc.
- Lệnh cài đặt nên bật hook git: gọi `node scripts/hooks/setup.mjs` (hoặc `git config core.hooksPath .githooks`).
- Action trong CI ghim theo SHA **tra bằng `gh api`**, không gõ từ trí nhớ (`docs/09` D5).
- Tên riêng của dự án trong `files/` (tên gói, crate, image, service) viết bằng token `{{SLUG}}` / `{{SLUG_SNAKE}}` / `{{TEN_DU_AN}}`, tên file dùng `__SLUG__`: không ghi cứng `app-api` (áp lên dự án có sẵn sẽ sinh file trùng).
- Thêm stack vào ma trận của `.github/workflows/template.yml` và chạy `node tools/test-stack.mjs <stack>` trước khi đẩy.
- Kiểm stack bằng cả hai đường: dựng repo mới (`node init.mjs <stack> --name …` trong bản sao template) và áp lên một dự án có sẵn (`--target`), rồi đẩy thử để CI chạy trên máy sạch.
- Lõi cần Node để chạy script (`scripts/`, hook). Stack không dùng Node vẫn phải có Node trên máy và CI.
- Không lặp lại quy tắc chung đã có ở lõi (nhật ký yêu cầu, git, đặt tên, hàm, bảo mật nguyên tắc); chỉ nói phần riêng.
