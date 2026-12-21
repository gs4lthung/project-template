import type { NextConfig } from "next";
import { securityHeaders } from "./lib/security-headers";

const nextConfig: NextConfig = {
  // Không quảng cáo framework đang dùng (docs/stack/security.md mục 5).
  poweredByHeader: false,
  headers() {
    const mode = process.env.NODE_ENV === "development" ? "development" : "production";
    return Promise.resolve([{ source: "/:path*", headers: securityHeaders({ mode }) }]);
  },
};

export default nextConfig;
