// Chạy cargo ở máy; trên Windows chưa cài Visual Studio Build Tools (không có cl.exe / link.exe của MSVC) thì chạy
// cùng lệnh trong Docker (image rust:1-slim). Nhờ vậy `commands.check` chạy được ở mọi máy (docs/stack/loi-thuong-gap.md).
//   node scripts/cargo.mjs <tham số cargo…>     ví dụ: node scripts/cargo.mjs test --locked
// Ép dùng Docker: CARGO_DOCKER=1. Cache crate và thư mục build nằm trong volume Docker riêng của dự án.
import { spawnSync } from "node:child_process";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const PROJECT = path.basename(ROOT).toLowerCase().replace(/[^a-z0-9-]/g, "-");
const RUST_IMAGE = "rust:1-slim";
const args = process.argv.slice(2);

function hasMsvc() {
  if (process.platform !== "win32") return true;
  return spawnSync("where", ["cl.exe"], { stdio: "ignore", shell: true }).status === 0;
}

function runNative() {
  return spawnSync("cargo", args, { cwd: ROOT, stdio: "inherit", shell: process.platform === "win32" });
}

function runDocker() {
  // rustfmt và clippy không có sẵn trong image slim: cài khi cần (nhanh, có cache trong container mới thì cài lại).
  const needsComponent = args[0] === "fmt" || args[0] === "clippy";
  const cargo = ["cargo", ...args].map((part) => `'${part.replace(/'/g, "'\\''")}'`).join(" ");
  const script = `${needsComponent ? "rustup component add rustfmt clippy >/dev/null 2>&1; " : ""}${cargo}`;
  return spawnSync(
    "docker",
    [
      "run", "--rm",
      "-v", `${ROOT}:/app`,
      "-v", `${PROJECT}-cargo:/usr/local/cargo/registry`,
      "-v", `${PROJECT}-target:/target`,
      "-e", "CARGO_TARGET_DIR=/target",
      "-w", "/app",
      RUST_IMAGE, "sh", "-c", script,
    ],
    // Git Bash đổi đường dẫn /app thành C:/Program Files/Git/app nếu không tắt.
    { cwd: ROOT, stdio: "inherit", env: { ...process.env, MSYS_NO_PATHCONV: "1" } },
  );
}

const useDocker = process.env.CARGO_DOCKER === "1" || !hasMsvc();
const result = useDocker ? runDocker() : runNative();
process.exit(result.status ?? 1);
