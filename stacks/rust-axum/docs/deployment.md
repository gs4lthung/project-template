# Triển khai (stack rust-axum)

> Một file chạy trên VPS, sau reverse proxy lo HTTPS. Hai cách: Docker Compose (khuyên dùng) hoặc systemd (không Docker, nhẹ nhất). Mẫu file nằm ở `Dockerfile`, `docker-compose.yml`, `deploy/`.

## 1. Nguyên tắc

1. **Ứng dụng chỉ nghe `127.0.0.1`.** Chỉ reverse proxy (Caddy) mở cổng 80/443 ra Internet.
2. **Chạy bằng user không phải root**, chỉ ghi được vào thư mục dữ liệu.
3. **Giới hạn RAM và CPU** để một lỗi rò bộ nhớ không làm treo cả VPS.
4. **Dữ liệu nằm ngoài container/thư mục code**, build lại không mất, sao lưu được.
5. **Tắt êm:** SIGTERM thì chờ request đang chạy xong rồi đóng DB.

## 2. Docker Compose

```bash
git clone <repo> && cd <repo>
cp .env.example .env        # sửa CORS_ORIGINS thành domain thật, LOG_FORMAT=json
docker compose up -d --build
curl http://127.0.0.1:8080/health
```

- **`Dockerfile` hai giai đoạn:** giai đoạn build dùng `rust:1-slim`, build phụ thuộc trước bằng `main.rs` rỗng để Docker cache lớp phụ thuộc, rồi mới chép `src/` và `migrations/`. Giai đoạn chạy dùng `debian:stable-slim`, chỉ chứa file chạy, `ca-certificates`, `curl` (cho healthcheck), chạy bằng user hệ thống `app`.
- `HEALTHCHECK` gọi `/health` mỗi 30 giây.
- **`docker-compose.yml`:**

| Khóa                | Giá trị trong mẫu     | Vì sao                                                                             |
| ------------------- | --------------------- | ---------------------------------------------------------------------------------- |
| `ports`             | `127.0.0.1:8080:8080` | Cổng chỉ mở trên máy, không ra Internet (Docker tự mở firewall nếu bỏ `127.0.0.1`) |
| `environment.HOST`  | `0.0.0.0`             | Trong container phải nghe mọi giao diện để cổng map vào được                       |
| `env_file`          | `.env`                | Secret và cấu hình, không nằm trong image                                          |
| `volumes`           | `./data:/app/data`    | File SQLite nằm trên máy chủ, sống qua mỗi lần build lại                           |
| `mem_limit`, `cpus` | `256m`, `1.0`         | Chặn tiến trình hỏng chiếm hết VPS                                                 |
| `restart`           | `unless-stopped`      | Tự bật lại sau lỗi hoặc khởi động lại máy                                          |

- Cập nhật: `git pull && docker compose up -d --build`. Migration chạy khi server khởi động.
- `.dockerignore` loại `target`, `data`, `.env`, `.git`: build nhanh hơn và không đưa secret vào image.

## 3. systemd (không Docker)

1. Build bản release trên máy Linux cùng kiến trúc với VPS (hoặc trên chính VPS): `cargo build --release --locked`.
2. Tạo user hệ thống, chép `target/release/<app>` vào `/opt/<app>/`, tạo `/opt/<app>/.env` (quyền `600`, chủ là user đó) và thư mục `/opt/<app>/data`.
3. `sudo cp deploy/<app>.service /etc/systemd/system/ && sudo systemctl daemon-reload && sudo systemctl enable --now <app>`.

Các dòng quan trọng trong file service:

| Dòng                                                                   | Vì sao                                       |
| ---------------------------------------------------------------------- | -------------------------------------------- |
| `User=`, `Group=`                                                      | Không chạy bằng root                         |
| `EnvironmentFile=/opt/<app>/.env`                                      | Biến môi trường và secret                    |
| `Restart=on-failure`, `RestartSec=3`                                   | Tự bật lại khi tiến trình chết (kể cả panic) |
| `NoNewPrivileges`, `ProtectSystem=strict`, `ProtectHome`, `PrivateTmp` | Thu hẹp quyền của tiến trình                 |
| `ReadWritePaths=/opt/<app>/data`                                       | Chỉ ghi được vào thư mục dữ liệu             |
| `MemoryMax=256M`                                                       | Giới hạn RAM                                 |

- Xem log: `journalctl -u <app> -f`.

## 4. HTTPS với Caddy

`deploy/Caddyfile`:

```
api.example.com {
	encode zstd gzip
	reverse_proxy 127.0.0.1:8080
}
```

- Caddy tự lấy và gia hạn chứng chỉ Let's Encrypt. DNS của domain phải trỏ về VPS và cổng 80, 443 mở trước khi bật Caddy.
- Có thể dùng Nginx thay thế; khi đó tự lo chứng chỉ (certbot).
- Firewall (ví dụ `ufw`): chỉ mở 22, 80, 443.

## 5. Biến môi trường production

- `HOST=127.0.0.1` (systemd) hoặc `0.0.0.0` trong container (Compose đã đặt).
- `CORS_ORIGINS`: chỉ domain thật của website, có `https://`, không dấu `/` cuối.
- `LOG_FORMAT=json` để log một dòng mỗi sự kiện, dễ lọc.
- `RUST_LOG=<crate>=info,tower_http=info`. Không để `debug` ở production.

## 6. Sao lưu

- Dùng `sqlite3 ... ".backup '...'"` hoặc `VACUUM INTO`, **không** chép thẳng file `.db` (`database-standards.md` mục 7).
- Chạy theo lịch (cron hoặc systemd timer), đặt tên theo ngày, xóa bản cũ quá số ngày quy định.
- Chép bản sao lưu **ra ngoài VPS** (object storage, máy khác). Bản sao nằm trên cùng ổ đĩa không cứu được khi mất VPS.
- Thử khôi phục định kỳ: chép bản sao lưu về máy, chạy server với `DATABASE_URL` trỏ tới nó, gọi `/health` và vài API đọc.

## 7. Checklist khi deploy

- [ ] `commands.check` xanh, CI xanh.
- [ ] Migration mới tương thích ngược với bản đang chạy (expand → contract)?
- [ ] Đã sao lưu DB trước khi deploy có migration?
- [ ] Biến môi trường mới đã thêm vào `.env` trên VPS (và `.env.example` trong repo)?
- [ ] Sau deploy: `curl https://<domain>/health` trả 200, log không có lỗi.
