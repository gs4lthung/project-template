# Triển khai (stack dotnet-postgres)

> Server và PostgreSQL chạy bằng Docker Compose trên máy chủ Ubuntu, sau Caddy lo HTTPS. Mẫu file: `Dockerfile`,
> `docker-compose.yml`, `deploy/Caddyfile`, `.env.example`. App Windows phát hành riêng (mục 6).

## 1. Nguyên tắc

1. **Server và database chỉ nghe `127.0.0.1`.** Chỉ Caddy mở cổng 80/443 ra Internet.
2. **Chạy bằng user không phải root** (user `app` của image .NET).
3. **Giới hạn RAM và CPU** để một lỗi rò bộ nhớ không làm treo cả máy.
4. **Dữ liệu nằm ngoài container** (volume `db-data`), build lại không mất, sao lưu được.
5. **Có môi trường test** giống production trước khi deploy production.

## 2. Chuẩn bị máy chủ Ubuntu (một lần)

```bash
sudo apt-get update && sudo apt-get install -y docker.io docker-compose-v2 caddy
sudo usermod -aG docker <user-deploy>
sudo ufw allow 22,80,443/tcp && sudo ufw enable
```

- DNS của domain trỏ về máy chủ trước khi bật Caddy.
- Docker tự mở firewall cho cổng map ra `0.0.0.0`: vì vậy mọi `ports` trong Compose ghi `127.0.0.1:`.

## 3. Deploy

```bash
git clone <repo> && cd <repo>
cp .env.example .env && chmod 600 .env   # đặt POSTGRES_PASSWORD và APP_DB_PASSWORD dài, ngẫu nhiên (openssl rand -hex 32)
bash deploy/deploy.sh                    # kiểm .env → build → migrate → thay server; báo "done" khi /health/ready ổn
sudo cp deploy/Caddyfile /etc/caddy/Caddyfile   # sửa domain
sudo systemctl reload caddy
```

- **Cập nhật: `git pull && bash deploy/deploy.sh`.** Thứ tự:
  1. Kiểm hai mật khẩu trong `.env`: có, đủ 32 ký tự, chỉ chữ số hex, không phải giá trị mẫu. Không in giá trị ra.
  2. Build image trong khi server cũ vẫn chạy.
  3. `migrate` bằng user chủ database: áp migration, tạo hoặc cập nhật login của server.
  4. Thay server, chờ `/health/ready`.

  Lỗi trước bước 4 thì server cũ vẫn chạy. Nhưng database dùng chung: migration đã áp thì giữ nguyên, nên migration phải tương thích với code cũ (thêm trước, xóa ở bản sau).

- Server tự kiểm schema khi khởi động: database thiếu migration (bỏ qua `migrate`) thì server dừng với lời nhắc chạy `deploy/deploy.sh`. Database chưa kết nối được thì server vẫn chạy và `/health/ready` trả 503. `HEALTHCHECK` của image gọi `/health/ready`, nên `docker compose ps` báo `unhealthy` khi server không tới được database.
- **Hai user database:** chủ database chỉ dùng cho PostgreSQL, container `migrate` và sao lưu. Server kết nối bằng `<tên mã>_app`: không superuser, không sở hữu bảng nào, đọc ghi bảng nghiệp vụ, không đổi được schema. Bảng chỉ được thêm (ví dụ audit log): thêm `REVOKE UPDATE, DELETE, TRUNCATE` cho bảng đó trong `src/Server/Data/MigrateCommand.cs`.
- Đổi mật khẩu server: sửa `APP_DB_PASSWORD` trong `.env`, rồi `bash deploy/deploy.sh` (`migrate` đặt lại mật khẩu, server khởi động lại với mật khẩu mới). Vài giây giữa hai bước, `/health/ready` có thể trả 503.
- Mật khẩu chỉ dùng chữ số hex (`openssl rand -hex 32`): `;` làm hỏng chuỗi kết nối, `$` bị Compose hiểu là biến.
- **Không dùng `docker compose up -d --build` trực tiếp khi cập nhật:** nó thay server trước khi biết `migrate` có thành công không. Không dùng `--no-deps server` tự tay: nó bỏ qua `migrate` (server sẽ từ chối chạy trên database thiếu migration).
- Máy dev: `docker compose up -d db` chỉ cần `POSTGRES_PASSWORD`; server chạy bằng `dotnet run` với một user và migration lúc khởi động (`Database:MigrateOnStartup` mặc định `true`).
- Xem log: `docker compose logs -f server`.
- **`Dockerfile` hai giai đoạn:** giai đoạn build dùng `dotnet/sdk:10.0`, restore trước bằng các file `.csproj`/`.props` để Docker cache lớp gói, rồi mới chép code và `dotnet publish`. Giai đoạn chạy dùng `dotnet/aspnet:10.0`, thêm `curl` cho `HEALTHCHECK`, chạy bằng `$APP_UID`.

| Khóa trong Compose  | Giá trị                                             | Vì sao                                                                |
| ------------------- | --------------------------------------------------- | --------------------------------------------------------------------- |
| `ports`             | `127.0.0.1:8080:8080`                               | Không ra Internet; Caddy chuyển tiếp vào                              |
| `depends_on`        | `migrate` xong; `migrate` chờ `db: service_healthy` | Server chỉ khởi động khi migration đã chạy xong và login của nó đã có |
| `env_file`          | `.env`                                              | Secret không nằm trong image hay repo                                 |
| `volumes`           | `db-data`                                           | Dữ liệu sống qua mỗi lần build lại                                    |
| `mem_limit`, `cpus` | `512m`, `1.0`                                       | Chặn tiến trình hỏng chiếm hết máy                                    |
| `restart`           | `unless-stopped`                                    | Tự bật lại sau lỗi hoặc khởi động lại máy                             |

## 4. Môi trường test

- Cùng máy chủ hoặc máy riêng, thư mục riêng, tên project Compose riêng (`docker compose -p <ten>-test up -d`), cổng khác (`127.0.0.1:8081`), subdomain riêng trong Caddyfile.
- Dữ liệu test không phải dữ liệu thật của khách hàng.

## 5. Sao lưu

```bash
docker compose exec -T db pg_dump -U <user> -Fc <database> > backup-$(date +%F).dump
```

- Chạy theo lịch (cron hoặc systemd timer), xóa bản cũ quá số ngày quy định.
- Chép bản sao lưu **ra ngoài máy chủ**. Bản sao trên cùng ổ đĩa không cứu được khi mất máy.
- Thử khôi phục định kỳ: `pg_restore` vào một database tạm, chạy server trỏ vào đó, gọi `/health/ready` và vài API đọc.

## 6. App Windows

- Phát hành: `dotnet publish src/Desktop -c Release -r win-x64 --self-contained` (máy người dùng không cần cài .NET).
- Đặt địa chỉ server bằng cấu hình của app, không ghi cứng domain trong code.
- Cập nhật cho nhiều máy: chọn một cách (thư mục chia sẻ, Intune, MSIX) và ghi ADR.

## 7. Checklist khi deploy

- [ ] `commands.check` xanh, CI xanh, đã chạy trên môi trường test.
- [ ] Migration mới tương thích ngược với bản đang chạy (expand → contract)?
- [ ] Đã sao lưu DB trước khi deploy có migration?
- [ ] Biến môi trường mới đã thêm vào `.env` trên máy chủ (và `.env.example` trong repo)?
- [ ] Sau deploy: `curl https://<domain>/health/ready` trả 200, log không có lỗi.
