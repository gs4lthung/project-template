# Quy trình Git và nhánh

## 1. Các nhánh

```
main      ← production. Chỉ nhận PR từ staging. Mỗi lần gộp = một lần phát hành.
  ▲
staging   ← bản thử nghiệm. Nhận PR từ các nhánh tính năng. Luôn chạy được.
  ▲
feat/…  fix/…  chore/…  docs/…  refactor/…   ← mỗi tính năng hoặc lỗi một nhánh riêng, tách từ staging
```

| Nhánh        | Ai được đẩy                         | CI            | Deploy (khi đã bật)                   |
| ------------ | ----------------------------------- | ------------- | ------------------------------------- |
| `main`       | Không ai đẩy thẳng; chỉ gộp PR      | Có            | Production                            |
| `staging`    | Không ai đẩy thẳng; chỉ gộp PR      | Có            | Staging (môi trường và dữ liệu riêng) |
| `feat/…` v.v | Người làm tính năng (người hoặc AI) | Có, khi mở PR | Không                                 |

## 2. Làm một tính năng

```bash
node scripts/git-flow.mjs start feat ten-tinh-nang   # tạo feat/ten-tinh-nang từ staging mới nhất
# … sửa code, chạy commands.check (và commands.e2e nếu có) trong stack.json …
git add <đường dẫn> && git commit -m "feat(<phạm vi>): <mô tả> (YC-001)"
node scripts/git-flow.mjs ship                       # đẩy nhánh lên GitHub và mở PR vào staging
```

- Một nhánh chỉ làm **một** yêu cầu trong [nhật ký yêu cầu](./10-nhat-ky-yeu-cau.md). Ghi tên nhánh vào cột "Nhánh".
- **Làm nhóm**: nhận việc qua issue (`start <loại> --issue <số>`), mở PR nháp sớm (`ship --draft`), trước khi sửa xem ai đang làm chỗ đó (`ai-dang-lam <file|hàm>`). Chi tiết: [docs/17](./17-lam-viec-nhom.md).
- Tên nhánh tiếng Việt không dấu, `kebab-case`. Script tự bỏ dấu: `node scripts/git-flow.mjs start fix "Lỗi lọc khu vực"` → `fix/loi-loc-khu-vuc`.
- PR nhỏ: khoảng dưới 400 dòng code, không chạm quá 3 tính năng. Lớn hơn thì tách theo lát cắt của đặc tả. CI cảnh báo khi vượt (`scripts/check-pr-size.mjs`, ngưỡng ở `stack.json` → `prSize`), không chặn.
- PR chỉ được gộp khi CI xanh. Gộp kiểu **squash** để mỗi yêu cầu là một commit trên staging.
- **Ngoại lệ: chuỗi PR xếp chồng** (nhánh sau tách từ nhánh trước). Gộp theo thứ tự từ dưới lên, kiểu **merge commit**: đổi base của PR kế tiếp sang `staging` (`gh pr edit <số> --base staging`) rồi `gh pr merge <số> --merge`. Squash từng PR sẽ khiến PR sau mang lại commit của PR trước, dễ xung đột. Gộp xong nên hủy các lượt CI cũ trên `staging`, chỉ giữ lượt của lần gộp cuối. Tránh để chuỗi dài: gộp sau vài PR.
- Xóa nhánh sau khi gộp (bật "Automatically delete head branches" trên GitHub).

## 3. Phát hành

```bash
node scripts/git-flow.mjs release   # mở PR staging → main
```

Kiểm tra trên staging trước, rồi gộp PR (kiểu **merge commit**, không squash, để staging và main không lệch lịch sử).

## 4. Commit

Dạng `<loại>(<phạm vi>): <mô tả tiếng Việt>`, thêm mã yêu cầu nếu có:

```
feat(<phạm vi>): <tính năng mới> (YC-012)
fix(<phạm vi>): <lỗi đã sửa>
docs: cập nhật quy trình git
```

Loại: `feat`, `fix`, `chore`, `docs`, `refactor`, `test`. Phạm vi: tên module hoặc ứng dụng bị ảnh hưởng (ví dụ `core`, `db`, `ci`).

## 5. Quy tắc cho AI agent

- **Tự động hoàn tất**: làm xong một thay đổi đạt "định nghĩa xong" (`AGENTS.md`) thì agent **tự** commit, `node scripts/git-flow.mjs ship` (đẩy nhánh, mở hoặc cập nhật PR vào `staging`), theo dõi CI, rồi báo cáo (kèm đề xuất cải tiến nếu lần làm việc để lộ ra; rà soát rộng chỉ khi chủ dự án yêu cầu). Không cần chờ người dùng bảo. Với Claude Code: skill `hoan-tat` (`.claude/skills/hoan-tat/SKILL.md`).
- Làm việc luôn trên nhánh riêng tạo bằng `node scripts/git-flow.mjs start`. `main` và `staging` chỉ nhận PR; `ship` chặn đẩy thẳng.
- **Ba lớp chặn đẩy thẳng `main`/`staging`:**
  1. Ruleset phía GitHub (`node scripts/bao-ve-nhanh.mjs`, mục 6): lớp duy nhất không vượt qua được, kể cả agent chạy trên cloud hay theo lịch. Repo private trên GitHub Free không có (API trả 403 "Upgrade to GitHub Pro"); repo public hoặc gói Pro/Team thì **bắt buộc bật**.
  2. Hook `pre-push` (`.githooks/pre-push`) từ chối mọi `git push` lên `main` hoặc `staging`, kể cả xóa nhánh. Chỉ có tác dụng trên máy đã cài hook (`commands.install`).
  3. Deny rule trong `.claude/settings.json`: Claude Code không chạy được `git push --force`, push thẳng `main`/`staging`, `--no-verify` (bỏ qua hook), `git remote add`, `gh pr merge`.
- Gộp PR và phát hành (`release`) là quyền của chủ dự án: agent chỉ báo link PR và trạng thái CI.
- Trước khi commit: `commands.check` xanh, và `commands.e2e` xanh nếu có sửa giao diện.
- **Xung đột với `staging`: agent tự giải quyết.** `ship` gộp `origin/staging` mới nhất vào nhánh trước khi đẩy (merge, không rebase: rebase buộc đẩy ép, mà đẩy ép bị chặn). Gộp sạch thì `ship` tự chạy `commands.check` rồi mới đẩy. Có xung đột thì `ship` dừng và liệt kê file; agent:
  1. Đọc cả hai bên của từng chỗ xung đột (`git diff`, `git log -p origin/staging -- <file>`) để hiểu mỗi bên muốn gì, rồi giữ **ý của cả hai bên**, không chọn bừa một bên cho xong.
  2. Theo loại file:
     - **Migration và snapshot của ORM:** không sửa tay chỗ xung đột. Lấy bản của `staging`, bỏ migration của nhánh, tạo lại migration từ model đã gộp (migration đã vào `staging` thì không bao giờ sửa).
     - **Lockfile:** lấy bản của `staging`, chạy `commands.install` để sinh lại.
     - **Bảng và danh sách dòng nối thêm** (`docs/10`, `docs/14`, `docs/09`, danh sách hằng hay enum): giữ dòng của cả hai bên. Hai bên cùng lấy một mã (YC, NV, W, số migration) thì đổi mã của nhánh sang số kế tiếp, và sửa mọi chỗ nhắc tới mã đó.
     - **Code:** gộp cả hai thay đổi, rồi đọc lại cả hàm cho nhất quán, không chỉ đoạn có dấu xung đột.
  3. `git add` từng file, `git commit --no-edit`, chạy lại `ship` (nó chạy `commands.check` trước khi đẩy). Đỏ thì sửa gốc lỗi như mọi lần.
  4. **Dừng và hỏi chủ dự án** chỉ khi hai bên đổi cùng một quy tắc nghiệp vụ, quyền, hay dữ liệu theo hai cách khác nhau: chọn bên nào là đổi nghiệp vụ. Hỏi bằng các phương án cụ thể; trong lúc chờ thì `git merge --abort` để nhánh không ở trạng thái gộp dở.
  5. Ghi vào PR (mục "Cần người review xem kỹ"): file nào xung đột, đã giữ gì của mỗi bên.
- **PR của Dependabot:**
  - Duyệt như PR thường (CI xanh, đọc changelog với bản major).
  - PR đỏ vì lockfile lệch (Dependabot không sinh đúng lockfile): **không gộp**. Gom các bản nâng vào một nhánh của mình, cài lại, kiểm thử, mở PR như thường; PR của Dependabot tự đóng khi `staging` đã có phiên bản mới (`docs/09` D1).
  - PR vá bảo mật nhắm `main` (nhánh mặc định): vá lại trên nhánh tách từ `staging`, để PR của Dependabot tự đóng khi phát hành.
  - Cấu hình Dependabot gom cùng một gói ở mọi thư mục vào một PR, để không có nhiều PR lệch nhau cho cùng một gói.

## 6. Thiết lập một lần trên GitHub

1. Tạo repo riêng tư trên GitHub, rồi: `git remote add origin <url>` → `git push -u origin main staging`.
2. Bảo vệ nhánh phía server: `node scripts/bao-ve-nhanh.mjs --checks "<tên job CI>,…"` tạo ruleset cho `main` và `staging` (bắt buộc qua PR, không đẩy ép, không xóa, các job CI đã nêu phải xanh, không ai được vượt rào). Gói Free với repo private thì script báo không hỗ trợ; khi đó dựa vào hook `pre-push` và deny rule (mục 5).
3. **Người phụ trách vùng rủi ro** (`.github/CODEOWNERS`, init điền tài khoản GitHub của bạn): ghi các vùng cần người xem kỹ (lớp thi hành, nghiệp vụ, migration, xác thực, thanh toán, phụ thuộc, hạ tầng). GitHub tự mời người phụ trách review khi PR đụng tới; subagent `reviewer` dựa vào file này để xếp PR vào tầng rủi ro Cao. Nhóm từ 2 người: chạy lại bước 2 thêm `--code-owners` để PR đụng các vùng đó **bắt buộc** người phụ trách duyệt mới gộp được. Làm một mình thì không bật (GitHub không cho tác giả tự duyệt PR, sẽ không gộp được). Thêm vùng riêng của dự án ở cuối file.
4. **Settings → General**: bật "Automatically delete head branches", chỉ để "Squash merge" và "Merge commit".
5. Bật Dependabot alerts và security updates.

## 7. CI

- Mọi PR và mỗi lần push chạy `commands.check` và build; E2E nếu dự án có.
- Mọi PR chạy thêm: ranh giới tính năng (`check-boundaries`, chặn), truy vết tài liệu (`check-docs`, chặn), không icon hay emoji trong dòng mới, commit và mô tả PR (`check-no-icons`, chặn), đổi code thì có dòng `docs/10` (`check-docs-updated`, chặn; README tính năng không đổi theo thì cảnh báo), kích thước PR (`check-pr-size`, chỉ cảnh báo).
- **Quét secret bằng gitleaks**: job riêng trong CI quét toàn bộ lịch sử git trên mỗi PR và mỗi lần push. GitHub secret scanning cần gói trả phí cho repo private, nên gitleaks là lớp quét chính.
- **Phát hiện làm nhóm** (`nhom.yml`): repo có người thứ 2 mà chưa bật `lamNhom` thì mở một issue nhắc chủ dự án ([docs/17](./17-lam-viec-nhom.md)).
- Deploy tự động (khi bật): đẩy lên `staging` → chạy migration rồi deploy staging; đẩy lên `main` → deploy production. Token deploy để trong GitHub Secrets, không bao giờ trong code. Chi tiết theo stack.

## 8. Claude trên GitHub (không tốn tiền API)

Workflow `.github/workflows/claude.yml` chạy Claude bằng **gói thuê bao Claude** (Pro/Max) của chủ dự án, không qua API trả theo token. Chỉ chạy khi có người gọi, để không tiêu hết hạn mức của gói:

- Gắn nhãn `claude-review` vào PR: Claude review theo vai `.claude/agents/reviewer.md` (đặc tả, NV, bảo mật, test, CODEOWNERS), nhận xét trên từng dòng và một comment tổng. Gỡ nhãn rồi gắn lại để review lần nữa sau khi sửa.
- Viết `@claude <yêu cầu>` trong comment của PR hoặc issue: Claude trả lời, hoặc sửa và đẩy lên nhánh của PR. Chỉ chủ repo và cộng tác viên gọi được. Claude vẫn không gộp PR.

Bật một lần:

1. Ở máy: `claude setup-token` (mở trình duyệt, in ra token dùng một năm, không tự lưu).
2. GitHub → Settings → Secrets and variables → Actions → thêm `CLAUDE_CODE_OAUTH_TOKEN`.
3. Cài Claude GitHub App cho repo: https://github.com/apps/claude (hoặc `/install-github-app` trong Claude Code).
4. Tạo nhãn `claude-review` trong repo.

Chưa có secret thì job bỏ qua và không đỏ. Action chỉ chạy khi `claude.yml` đã có trên nhánh mặc định (`main`) và giống hệt bản trong PR: PR thêm hay sửa chính file này sẽ bị bỏ qua (luật an toàn, để PR không tự sửa workflow rồi dùng token). Dự án dựng bằng `init` có sẵn file trong commit đầu tiên nên không vướng. Token gắn với gói của **người tạo ra nó**: dùng cho repo của mình hoặc nhóm nhỏ. Sản phẩm phục vụ người dùng cuối, hay nhóm cần secret chung không gắn với một người, thì dùng khóa API (`anthropic_api_key`) theo điều khoản của Anthropic. Hết hạn sau một năm: tạo token mới và thay secret.

Không bật được (không có gói thuê bao): review vẫn chạy ở máy trước khi mở PR qua subagent `reviewer` trong skill `hoan-tat`, cùng gói Claude Code đang dùng.
