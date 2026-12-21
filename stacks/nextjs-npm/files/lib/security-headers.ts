// Header bảo mật cho mọi trang (docs/stack/security.md mục 5), gắn trong next.config.ts.
//
// CSP tĩnh, không nonce: nonce phải khác từng request nên buộc mọi trang render động, mất prerender. Vì vậy script
// inline được phép, nhưng chỉ từ chính tên miền và các host khai báo trong `hosts`. Vẫn chặn: script lạ, plugin
// (object-src), đổi <base>, gửi form ra ngoài, gọi API tới host lạ, bị trang khác nhúng (frame-ancestors).

export type Mode = "development" | "production";

/** Directive cho phép thêm host ngoài. Thêm dịch vụ ngoài thì thêm host ở đây trong cùng PR. */
const DIRECTIVES = ["script-src", "style-src", "img-src", "font-src", "connect-src", "frame-src"] as const;
export type CspDirective = (typeof DIRECTIVES)[number];

export interface CspOptions {
  mode: Mode;
  hosts?: Partial<Record<CspDirective, readonly string[]>>;
}

const BASE_SOURCES: Record<CspDirective, readonly string[]> = {
  "script-src": ["'self'", "'unsafe-inline'"],
  "style-src": ["'self'", "'unsafe-inline'"],
  // data:/blob: cho ảnh placeholder mờ của next/image và ảnh tạo trên trình duyệt.
  "img-src": ["'self'", "data:", "blob:"],
  "font-src": ["'self'"],
  "connect-src": ["'self'"],
  "frame-src": ["'none'"],
};

export function buildCsp({ mode, hosts = {} }: CspOptions): string {
  const directives = DIRECTIVES.map((directive) => {
    const extra = hosts[directive] ?? [];
    // Có host ngoài thì 'none' không còn đúng: bỏ đi.
    const base = BASE_SOURCES[directive].filter((source) => !(source === "'none'" && extra.length > 0));
    // Dev server của Next cần eval cho hot reload.
    const devOnly = mode === "development" && directive === "script-src" ? ["'unsafe-eval'"] : [];
    return `${directive} ${[...base, ...devOnly, ...extra].join(" ")}`;
  });
  return [
    "default-src 'self'",
    ...directives,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
  ].join("; ");
}

const ONE_YEAR_SECONDS = 31_536_000;

export function securityHeaders(options: CspOptions): { key: string; value: string }[] {
  return [
    { key: "Content-Security-Policy", value: buildCsp(options) },
    { key: "Strict-Transport-Security", value: `max-age=${ONE_YEAR_SECONDS}; includeSubDomains` },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "X-Frame-Options", value: "SAMEORIGIN" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  ];
}
