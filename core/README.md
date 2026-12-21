# {{PROJECT_NAME}}

Dự án dựng từ template quy chuẩn. Quy tắc làm việc (cho người và AI agent) nằm ở `AGENTS.md`; tài liệu ở `docs/`.

## Bắt đầu

Lệnh của dự án nằm trong `stack.json` → `commands`:

| Việc                          | Lệnh                                                   |
| ----------------------------- | ------------------------------------------------------ |
| Cài đặt (kèm bật hook git)    | `commands.install`                                     |
| Chạy khi phát triển           | `commands.dev`                                         |
| Kiểm tra trước khi báo "xong" | `commands.check`                                       |
| Test giao diện thật           | `commands.e2e`                                         |
| Tạo nhánh / mở PR / phát hành | `node scripts/git-flow.mjs start …`, `ship`, `release` |

## Quy trình

1. Ghi yêu cầu vào `docs/10-requirements-log.md`.
2. `node scripts/git-flow.mjs start feat <ten>` → làm → `commands.check` xanh.
3. `node scripts/git-flow.mjs ship` mở PR vào `staging`; CI (kiểm tra + quét secret) phải xanh.
4. Phát hành: `node scripts/git-flow.mjs release` (PR `staging` → `main`).

Hook git (`.githooks/`) chặn đẩy thẳng lên `main` và `staging`. Lệnh cài đặt của stack tự bật hook;
nếu chưa có: `git config core.hooksPath .githooks`.
