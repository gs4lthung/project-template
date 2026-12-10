import { BRAND } from "@app/core";
import type { Metadata } from "next";
import { TEXT } from "@/content/vi";
import { fontSans } from "@/lib/font";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(BRAND.url),
  title: { default: TEXT.meta.title, template: `%s | ${BRAND.name}` },
  description: TEXT.meta.description,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi" className={fontSans.variable}>
      <body className="flex min-h-svh flex-col">
        <main className="flex-1">{children}</main>
      </body>
    </html>
  );
}
