// TOÀN BỘ CHỮ HIỂN THỊ CỦA APP. Component không viết chữ thẳng (ESLint chặn), chỉ dùng TEXT.<nhóm>.<khóa>.
// - Nhóm theo màn hình/tính năng. Chữ có số hoặc tên thay đổi thì viết thành hàm.
// - Mỗi nhóm là một hằng số riêng: component client ("use client") import đúng nhóm mình dùng (HOME_TEXT…), không
//   import TEXT, để bundler bỏ các nhóm còn lại khỏi JS tải về trình duyệt (docs/stack/performance-standards.md).
import { BRAND } from "@app/core";

const META_TEXT = {
  title: BRAND.name,
  description: `${BRAND.name}: mô tả ngắn một câu về sản phẩm.`,
} as const;

export const HOME_TEXT = {
  heading: `Chào mừng đến ${BRAND.name}`,
  intro: "Dự án vừa dựng từ template. Đọc AGENTS.md trước khi bắt đầu.",
  samplePrice: (price: string) => `Giá mẫu: ${price}`,
} as const;

export const TEXT = {
  meta: META_TEXT,
  home: HOME_TEXT,
} as const;
