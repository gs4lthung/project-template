import { Be_Vietnam_Pro } from "next/font/google";

/**
 * Font tự host lúc build (next/font), không tải từ Google mỗi lần mở trang. Tối đa 3 độ đậm; dùng độ đậm nào thì
 * chỉ tải đúng độ đậm đó (docs/stack/performance-standards.md). Thư mục cache .vinext/fonts phải được commit.
 */
export const fontSans = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "600", "800"],
  display: "swap",
  variable: "--font-sans",
});
