# Template quy chuẩn dự án

Bộ quy chuẩn làm việc (cho người và AI agent) đóng gói để dùng lại cho mọi dự án:

- **Lõi** (`core/`): không phụ thuộc công nghệ. Gồm `AGENTS.md` / `CLAUDE.md`, quy chuẩn code chung, nhật ký yêu cầu,
  sổ tay lỗi, quy trình git (`scripts/git-flow.mjs`), bảo mật, hook git chặn đẩy thẳng `main`/`staging`, CI quét
  secret bằng gitleaks, Dependabot, hook và skill `hoan-tat` cho Claude Code.
- **Stack** (`stacks/<tên>/`): phần riêng của một công nghệ. Gồm lệnh, quy chuẩn kỹ thuật, khung code chạy được và CI.

## Stack có sẵn

| Stack               | Công nghệ                                                                                                                    |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `nextjs-cloudflare` | Next.js (vinext) trên Cloudflare Workers, pnpm monorepo, TypeScript strict, Tailwind, Drizzle + Postgres, Vitest, Playwright |

Thêm stack khác (Python, Go…): xem `stacks/_mau/README.md`. Lõi không phải sửa.

## Dự án mới

1. Trên GitHub bấm **Use this template** → tạo repo (private), rồi clone về.
2. Dựng dự án tại chỗ (xóa `core/`, `stacks/`, `init.mjs` sau khi xong):

   ```bash
   node init.mjs nextjs-cloudflare --name "Tên dự án"
   ```

3. Chạy lệnh cài đặt và kiểm tra in ra ở cuối (ví dụ `pnpm install` → `pnpm check`), rồi commit đầu tiên.
4. Tạo nhánh `staging` từ `main` và đẩy lên: mọi PR vào `staging` (docs/11).

## Áp lên dự án có sẵn

```bash
node init.mjs nextjs-cloudflare --name "Tên dự án" --target ../du-an-cu
```

File đã có ở dự án đích **không bị ghi đè** (thêm `--force` để ghi đè). init in danh sách file bị bỏ qua để gộp tay,
thường là `package.json`, `.gitignore`, `eslint.config.js`. Docs, hook, script, CI của lõi được thêm vào.

## Cách hoạt động

- `stack.json` ở gốc dự án là chỗ duy nhất khai báo lệnh (`commands.install`, `check`, `e2e`…) và công cụ chạy lên
  từng file vừa sửa (`fileHooks`). Hook của Claude Code, hook git và skill đọc từ đây, không ghi cứng `pnpm`.
- `AGENTS.md` của lõi có hai chỗ cắm `<!-- STACK:DOCS -->` và `<!-- STACK:RULES -->`; init điền bằng
  `AGENTS.stack.md` của stack.
- `dependabot.yml` và `gitignore` của stack được nối vào file của lõi; `docs/` của stack chép vào `docs/stack/`.
- `{{TEN_DU_AN}}` trong file được thay bằng `--name`.

## Cập nhật bộ quy chuẩn

Sửa ở repo này, rồi với dự án đã dựng: chạy lại `init.mjs … --target <dự án> --force` trên một nhánh riêng và xem
diff để lấy phần muốn cập nhật (docs, hook, script). Phần đã tùy biến ở dự án thì giữ lại khi gộp.
