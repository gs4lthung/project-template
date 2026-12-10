import { serializeJsonLd } from "@/lib/json-ld";

/** Dữ liệu có cấu trúc cho công cụ tìm kiếm. Chỗ duy nhất được chèn HTML thô (xem eslint.config.mjs). */
export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }} />;
}
