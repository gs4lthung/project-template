// Chạy Prettier và ESLint trên file đã stage trước mỗi commit (hook .githooks/pre-commit gọi `npx lint-staged`).
//
// Dạng hàm, không dùng JSON: commit nhiều file (format toàn bộ, đổi tên hàng loạt) thì danh sách đường dẫn tuyệt đối
// vượt giới hạn dòng lệnh của Windows (~8191 ký tự) và lint-staged báo "The command line is too long" (docs/stack/loi-thuong-gap.md).
// Quá MAX_FILES thì chạy trên cả thư mục: chậm hơn chút nhưng không bao giờ vỡ.
const MAX_FILES = 40;

const quote = (files) => files.map((file) => JSON.stringify(file)).join(" ");

const config = {
  "*.{ts,tsx,js,mjs}": (files) =>
    files.length > MAX_FILES
      ? ["prettier --write --log-level warn .", "eslint --fix"]
      : [`prettier --write --log-level warn ${quote(files)}`, `eslint --fix ${quote(files)}`],
  "*.{json,css,md,yml,yaml}": (files) =>
    files.length > MAX_FILES
      ? "prettier --write --log-level warn ."
      : `prettier --write --log-level warn ${quote(files)}`,
};

export default config;
