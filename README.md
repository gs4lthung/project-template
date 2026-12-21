# Template quy chuẩn dự án

Bộ quy chuẩn làm việc dùng chung cho người và AI agent (Claude Code), đóng gói để mọi dự án mới có sẵn từ ngày đầu:
quy trình git, kiểm thử, bảo mật, tài liệu, và các hàng rào tự động để agent không làm sai.

Template gồm hai phần:

- **Lõi** (`core/`): không phụ thuộc công nghệ, dự án nào cũng nhận.
- **Stack** (`stacks/<tên>/`): phần riêng của một công nghệ: lệnh, quy chuẩn kỹ thuật, khung code chạy được, CI.

## Dự án nhận được gì

| Nhóm               | Nội dung                                                                                                                             | Đọc thêm                |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------ | ----------------------- |
| Quy trình git      | Nhánh `feat/…` → `staging` → `main`, chỉ gộp qua PR. Lệnh `git-flow.mjs start` / `ship` / `release`. Hook và ruleset chặn đẩy thẳng  | `docs/11`               |
| Kiểm thử           | Quy chuẩn unit, integration, E2E. CI chặn commit `fix` không kèm test, chặn xóa hay skip test. Mutation test hằng tuần               | `docs/12`               |
| Bảo mật            | Checklist, quét secret (gitleaks, hook pre-commit), Dependabot, đánh dấu vùng rủi ro trong `CODEOWNERS`                              | `docs/13`               |
| Tài liệu           | Nhật ký yêu cầu (mã REQ), sổ quy tắc nghiệp vụ (mã BR), quyết định kỹ thuật (ADR). CI kiểm mã nhắc trong code có trong sổ            | `docs/10`, `docs/14`    |
| Sơ đồ              | C4, ERD, sequence, state… bằng Mermaid, đi cùng code. Bản đẹp để trình bày bằng plugin diagram-design                                | `docs/15`               |
| AI agent           | `AGENTS.md`, skill (đặc tả, thiết kế test, vẽ sơ đồ, hoàn tất), subagent review và kiểm chứng, lệnh bị cấm, hook kiểm trước khi dừng | `AGENTS.md`, `.claude/` |
| Claude trên GitHub | Gắn nhãn `claude-review` để Claude review PR, hoặc comment `@claude`. Chạy bằng gói thuê bao, không tốn tiền API                     | `docs/11` mục 8         |
| Làm nhóm           | Nhận việc qua issue, xem ai đang sửa chỗ nào, cách tránh và xử lý conflict. Tự mở issue nhắc khi dự án có người thứ 2                | `docs/17`               |

## Stack có sẵn

| Stack               | Công nghệ                                                                                                  |
| ------------------- | ---------------------------------------------------------------------------------------------------------- |
| `nextjs-cloudflare` | Next.js (vinext) trên Cloudflare Workers, pnpm monorepo, TypeScript, Tailwind, Drizzle + Postgres          |
| `nextjs-npm`        | Một app Next.js (App Router) dùng npm, TypeScript, Tailwind. **Chỉ áp lên app có sẵn** (xem bên dưới)      |
| `rust-axum`         | Rust + Axum + SQLx (SQLite), Docker. Máy Windows thiếu MSVC thì cargo tự chạy trong Docker                 |
| `dotnet-postgres`   | C# .NET 10: ASP.NET Core + EF Core + PostgreSQL, app Windows WPF, Docker Compose + Caddy (test cần Docker) |

Cần công nghệ khác (Python, Go…): thêm stack theo `stacks/_mau/README.md`, không phải sửa lõi.

## Tạo dự án mới

1. Trên GitHub bấm **Use this template** → tạo repo (nên để private) → clone về máy.
2. Dựng dự án ngay trong thư mục vừa clone:

   ```bash
   node init.mjs <stack> --name "Tên dự án"                  # tên mã tự suy ra: ten-du-an
   node init.mjs <stack> --name "Tên dự án" --slug <tên-mã>  # hoặc tự đặt tên mã
   ```

   init tự xóa phần chỉ dùng cho template (`core/`, `stacks/`, `tools/`, `init.mjs`…).

3. Chạy lệnh cài đặt và kiểm tra mà init in ra ở cuối (ví dụ `pnpm install` rồi `pnpm check`), commit lần đầu.
4. Tạo nhánh `staging` từ `main` và đẩy lên. Từ đây mọi PR đều vào `staging`.

**Riêng `nextjs-npm`:** tạo app trước bằng `npx create-next-app@latest`, xóa `eslint.config.mjs`, `next.config.ts`,
`README.md` mặc định của nó, rồi chạy init với `--target .`.

## Áp lên dự án có sẵn

```bash
node init.mjs nextjs-cloudflare --name "Tên dự án" --target ../du-an-cu
```

- File đã có **không bị ghi đè** (thêm `--force` nếu muốn). init in danh sách file bỏ qua để bạn gộp tay, thường là
  `README.md`, cấu hình lint, CI.
- Tự gộp: `AGENTS.md` (nội dung cũ giữ ở cuối), `.gitignore`, `.gitattributes` (chỉ thêm dòng thiếu), `package.json`
  (thêm script và gói còn thiếu, báo khóa khác chuẩn).
- Sau đó: format cả dự án trong **một commit riêng** (ghi hash vào `.git-blame-ignore-revs`), xóa thư mục tự sinh
  (`.next`, `target`…), chạy lệnh kiểm tra như máy mới clone rồi mới đẩy.

## Cập nhật khi template có bản mới

Trong dự án đã dựng, trên một nhánh riêng, khi không còn thay đổi chưa commit:

```bash
node ../project-template/update.mjs --target .
```

update gộp ba bên từng file: file bạn chưa sửa thì nhận bản mới, đã sửa thì gộp, đụng cùng chỗ thì để dấu
`<<<<<<<` và báo. Không đụng `README.md` và file riêng của dự án. Xong thì `git diff` → sửa xung đột → format →
kiểm tra → commit.

<details>
<summary>Dự án dựng trước khi có <code>.template.json</code></summary>

Tạo tay `.template.json` (`stack`, `name`, `slug`, `ownFiles`) rồi chạy update kèm
`--from <commit template gần ngày áp>`. Repo tạo bằng "Use this template" không cần: update tự tìm commit gốc.

</details>

## Báo lỗi, đề xuất tính năng

- Mở issue bằng mẫu **Báo lỗi** hoặc **Đề xuất tính năng**. Issue mới gắn nhãn `pending-approval`; chủ repo đổi sang
  `approved` khi đồng ý làm, hoặc đóng kèm lý do. Cách mở PR: [CONTRIBUTING](.github/CONTRIBUTING.md).
- Lỗ hổng bảo mật: báo kín theo [SECURITY](.github/SECURITY.md), không mở issue công khai.

## Phát triển template

<details>
<summary>Cách template hoạt động</summary>

- `stack.json` ở gốc dự án là chỗ duy nhất khai báo lệnh (`commands.install`, `check`, `e2e`…) và công cụ chạy lên
  từng file vừa sửa (`fileHooks`). Hook, skill, script đều đọc từ đây, không ghi cứng `pnpm` hay `cargo`.
- `AGENTS.md` của lõi có chỗ cắm `<!-- STACK:DOCS -->` và `<!-- STACK:RULES -->`, init điền bằng `AGENTS.stack.md`
  của stack. `dependabot.yml`, `gitignore` của stack nối vào file của lõi; `docs/` của stack chép vào `docs/stack/`.
- Token trong file: `{{PROJECT_NAME}}` → `--name`; `{{SLUG}}` → `ten-du-an`; `{{SLUG_SNAKE}}` → `ten_du_an`;
  `{{SLUG_PASCAL}}` → `TenDuAn`. Tên file chứa `__SLUG__` đổi theo tên mã. File nhị phân giữ nguyên.
- init ghi `.template.json` (phiên bản template, stack, tên, file có từ trước) để update biết gộp từ đâu.

</details>

<details>
<summary>Kiểm stack và giữ phiên bản mới</summary>

```bash
node --test tools/*.test.mjs             # test init, git-flow, các script kiểm tra
node tools/test-stack.mjs <stack>        # dựng vào thư mục tạm → install → format → check, như người dùng thật
node tools/update-versions.mjs --check   # liệt kê action và gói npm đã cũ trong khung của mọi stack
node tools/update-versions.mjs           # nâng trong cùng major, rồi chạy test-stack
```

- CI (`.github/workflows/template.yml`) chạy test-stack cho mọi stack khi push, mở PR và hằng tuần, vì phụ thuộc tự
  trôi phiên bản dù template không đổi. Thêm stack mới: thêm vào ma trận của workflow **và** vào danh sách check bắt
  buộc của ruleset bảo vệ `main`.
- Dependabot không quét được khung của stack, nên CI chạy `update-versions --check` hằng tuần: đỏ là có bản mới. Bản
  major mới chỉ được liệt kê, không tự nâng.
- Mọi thay đổi vào `main` đi qua PR, CI phải xanh.

</details>

## License

[MIT-0](LICENSE): dùng, sửa, bán đều được, không cần ghi nguồn. init xóa `LICENSE` khi dựng dự án; mỗi dự án tự chọn
license riêng.
