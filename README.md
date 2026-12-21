# Template quy chuẩn dự án

Bộ quy chuẩn làm việc (cho người và AI agent) đóng gói để dùng lại cho mọi dự án:

- **Lõi** (`core/`): không phụ thuộc công nghệ. Gồm `AGENTS.md` / `CLAUDE.md`, quy chuẩn code chung, nhật ký yêu cầu,
  sổ tay lỗi, quy trình git (`scripts/git-flow.mjs`), bảo mật, hook git chặn đẩy thẳng `main`/`staging`, CI quét
  secret bằng gitleaks, Dependabot, hook và skill `hoan-tat` cho Claude Code. Quy chuẩn kiểm thử (`docs/12`: unit/
  integration/E2E, blackbox/whitebox, regression, smoke, bảo mật, hiệu năng) kèm skill `thiet-ke-test` lập bảng ca
  test rồi viết test bằng công cụ của stack (`docs/stack/kiem-thu.md`). CI chặn PR có commit `fix` mà
  không thêm test (`scripts/check-tests.mjs`, mẫu file test ở `stack.json` → `tests`); mutation test chạy hằng tuần.
  Sổ quy tắc nghiệp vụ (`docs/14`, mã NV), ADR (`docs/quyet-dinh/`), quy chuẩn sơ đồ (`docs/15`: C4, deployment,
  use case, domain, ERD, data flow, state, sequence, activity bằng Mermaid) kèm skill `so-do`; sơ đồ container và
  deployment do stack vẽ sẵn (`docs/thiet-ke/`). CI kiểm mã NV/YC/ADR trong code có trong sổ (`scripts/check-docs.mjs`).
  Lớp thi hành cho AI agent: deny rule trong `.claude/settings.json` (đẩy ép, đẩy thẳng `main`/`staging`,
  `--no-verify`, gộp PR, đọc file env), hook Stop chạy `commands.stopCheck` trước khi agent dừng, hook pre-commit quét
  secret, CI chặn xóa/skip test và comment tắt lint (`scripts/check-test-weakening.mjs`), script bật ruleset GitHub
  (`scripts/bao-ve-nhanh.mjs`). Hướng dẫn sandbox và chạy không giám sát ở `docs/13` mục 14. Quy trình đặc tả →
  code → review: skill `dac-ta` (đặc tả ngắn `docs/dac-ta/YC-<số>-*.md` có mục "Xong khi"), subagent `reviewer` (chỉ
  đọc, đối chiếu diff với đặc tả, NV, bảo mật) và `verifier` (chạy thật, thu bằng chứng), mẫu PR có tầng rủi ro và bằng
  chứng (`.github/pull_request_template.md`). `.github/CODEOWNERS` đánh dấu vùng rủi ro cao (init điền tài khoản
  GitHub từ `gh` hoặc `--owner`); `bao-ve-nhanh.mjs --code-owners` bắt người phụ trách duyệt khi nhóm từ 2 người.
  Claude trên GitHub (`.github/workflows/claude.yml`: nhãn `claude-review`, comment `@claude`) chạy bằng gói thuê bao,
  không tốn tiền API (`docs/11` mục 8). `AGENTS.md` giữ ngắn (chỉ điều agent không tự suy ra được); quy tắc chi tiết
  theo vùng file ở `.claude/rules/*.md` có `paths:`, Claude Code chỉ nạp khi đụng file khớp.
- **Stack** (`stacks/<tên>/`): phần riêng của một công nghệ. Gồm lệnh, quy chuẩn kỹ thuật, khung code chạy được và CI.

## Stack có sẵn

| Stack               | Công nghệ                                                                                                                                                                                                               |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `nextjs-cloudflare` | Next.js (vinext) trên Cloudflare Workers, pnpm monorepo, TypeScript strict, Tailwind, Drizzle + Postgres, Vitest, Playwright                                                                                            |
| `nextjs-npm`        | Một app Next.js (App Router), npm, TypeScript strict, Tailwind, Prettier, ESLint `strictTypeChecked`, Vitest, Playwright trên bản build. **Áp lên app có sẵn** (dự án mới: chạy `create-next-app` trước rồi `--target`) |
| `rust-axum`         | Rust + Axum + SQLx (SQLite), clippy `-D warnings`, test gọi thẳng router, Docker; máy Windows thiếu MSVC thì cargo tự chạy trong Docker                                                                                 |
| `dotnet-postgres`   | C# .NET 10: ASP.NET Core + EF Core + PostgreSQL, app Windows WPF, xUnit v3 + Testcontainers (PostgreSQL thật, cần Docker), Docker Compose + Caddy trên Ubuntu |

Thêm stack khác (Python, Go…): xem `stacks/_mau/README.md`. Lõi không phải sửa.

## Dự án mới

1. Trên GitHub bấm **Use this template** → tạo repo (private), rồi clone về.
2. Dựng dự án tại chỗ (tự xóa phần riêng của template: `core/`, `stacks/`, `tools/`, `init.mjs`, CI kiểm stack):

   ```bash
   node init.mjs rust-axum --name "Ultravel API"                # tên mã tự suy ra: ultravel-api
   node init.mjs rust-axum --name "Ultravel API" --slug uv-api  # hoặc tự đặt
   ```

   Stack `nextjs-npm` không có khung app: tạo app trước bằng `npx create-next-app@latest`, xóa `eslint.config.mjs`,
   `next.config.ts` và `README.md` mặc định của nó, rồi init với `--target .`.

3. Chạy lệnh cài đặt và kiểm tra in ra ở cuối (ví dụ `pnpm install` → `pnpm check`), rồi commit đầu tiên.
4. Tạo nhánh `staging` từ `main` và đẩy lên: mọi PR vào `staging` (docs/11).

## Áp lên dự án có sẵn

```bash
node init.mjs nextjs-cloudflare --name "Tên dự án" --target ../du-an-cu
```

File đã có ở dự án đích **không bị ghi đè** (thêm `--force` để ghi đè). init in danh sách file bị bỏ qua để gộp tay,
thường là `README.md`, cấu hình lint, CI. Tự gộp, không cần tay:

- `AGENTS.md`: quy chuẩn đứng đầu, nội dung cũ giữ ở cuối (mục "Ghi chú riêng của dự án").
- `.gitignore`, `.gitattributes`: chỉ thêm dòng còn thiếu (`/node_modules` và `node_modules/` coi là một).
- `package.json` (stack Node có `packageJson` trong `stack.json`): thêm scripts/devDependencies còn thiếu; khóa đã có
  mà khác chuẩn thì in ra để gộp tay. Khóa trong `packageJsonRequired` (lệnh `check`, phiên bản mà công cụ đòi) thì
  luôn đặt, kèm danh sách đã đổi.

Sau đó: format toàn bộ trong **một commit riêng** và ghi hash vào `.git-blame-ignore-revs`; xóa thư mục tự sinh
(`.next`, `target`…) rồi chạy `commands.check` như máy mới clone trước khi đẩy.

## Cách hoạt động

- `stack.json` ở gốc dự án là chỗ duy nhất khai báo lệnh (`commands.install`, `check`, `e2e`…) và công cụ chạy lên
  từng file vừa sửa (`fileHooks`). Hook của Claude Code, hook git và skill đọc từ đây, không ghi cứng `pnpm`.
- `AGENTS.md` của lõi có hai chỗ cắm `<!-- STACK:DOCS -->` và `<!-- STACK:RULES -->`; init điền bằng
  `AGENTS.stack.md` của stack.
- `dependabot.yml` và `gitignore` của stack được nối vào file của lõi; `docs/` của stack chép vào `docs/stack/`.
- Token trong nội dung file: `{{TEN_DU_AN}}` → `--name`; `{{SLUG}}` → tên mã (`ultravel-api`, dùng cho tên gói,
  image, service); `{{SLUG_SNAKE}}` → `ultravel_api` (tên crate, module); `{{SLUG_PASCAL}}` → `UltravelApi` (namespace, assembly .NET). Tên file chứa `__SLUG__` được đổi theo tên
  mã (ví dụ `deploy/__SLUG__.service`). File nhị phân không bị đụng tới.

## Kiểm stack

```bash
node tools/test-stack.mjs <stack>   # dựng vào thư mục tạm → install → format → check, như người dùng thật
node --test tools/*.test.mjs        # test các hàm của init.mjs (gộp .gitignore, AGENTS.md…)
```

CI của repo này (`.github/workflows/template.yml`) chạy lệnh trên cho mọi stack khi push, khi mở PR và hằng tuần
(phụ thuộc trôi phiên bản dù template không đổi). Thêm stack mới thì thêm vào ma trận của workflow. Stack chỉ áp lên
dự án có sẵn thì khai báo cách tạo app trống trong `SCAFFOLDS` của script.

## Giữ phiên bản mới

```bash
node tools/update-versions.mjs --check   # liệt kê action (SHA) và gói npm cũ trong khung của mọi stack
node tools/update-versions.mjs           # nâng trong cùng major (dải ~ chỉ nâng bản vá), rồi chạy test-stack
```

Dependabot không làm được việc này: nó chỉ quét `.github/workflows` ở gốc, và `Cargo.toml` của khung có token. CI
chạy `--check` hằng tuần; đỏ nghĩa là có bản mới, chạy lệnh nâng ở máy rồi đẩy. Bản major mới chỉ được liệt kê.
Crate Rust trong khung chưa được kiểm: dự án đã dựng có Dependabot cargo riêng.

## Cập nhật bộ quy chuẩn

Sửa ở repo này, rồi với từng dự án đã dựng (trên một nhánh riêng, dự án đã commit sạch):

```bash
node ../project-template/update.mjs --target .
```

init ghi `.template.json` (phiên bản template, stack, tên, file của dự án có từ trước). update dựng template ở phiên
bản cũ và phiên bản hiện tại vào thư mục tạm rồi gộp ba bên từng file bằng `git merge-file`: file dự án chưa sửa thì
nhận bản mới, đã sửa thì gộp (đụng cùng chỗ thì để dấu `<<<<<<<` và báo), file mới thì thêm. Không đụng README và
`ownFiles`. Sau đó: `git diff` → sửa xung đột → format → check → commit.

- Repo tạo bằng "Use this template" có commit khác template nhưng cùng tree: update tự tìm commit gốc theo tree.
- Dự án dựng trước khi có `.template.json`: tạo tay file này (`stack`, `name`, `slug`, `ownFiles`) rồi chạy với
  `--from <commit template gần ngày áp>`.

## Báo lỗi, đề xuất tính năng

Mở issue bằng mẫu **Báo lỗi** hoặc **Đề xuất tính năng** (`.github/ISSUE_TEMPLATE/`). Issue mới tự gắn `cho-duyet`;
chủ repo đổi sang `da-duyet` khi đồng ý làm, hoặc đóng kèm lý do. Quy trình và cách mở PR: `.github/CONTRIBUTING.md`.
Lỗ hổng bảo mật thì báo kín, không mở issue: `.github/SECURITY.md`. Các file này và `LICENSE` chỉ thuộc repo
template: init xóa khi dựng dự án.

## License

MIT-0 (MIT không bắt ghi nguồn), xem `LICENSE`: dùng, sửa, bán đều được, không cần giữ dòng bản quyền. Vì vậy
init xóa `LICENSE` khi dựng dự án, chủ dự án tự chọn license riêng.
