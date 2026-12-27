import { themeScript } from "@tidebase-ui/react";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "../theme.css";
import "@tidebase-ui/react/styles.css";

export const metadata: Metadata = { title: "tidebase 테마 시험: 정적" };
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

// The build fails if anything here needs a request.
export const dynamic = "error";

/**
 * Made once, for everyone. The script sets the theme before React starts, so `<html>` is
 * not what React expects: `suppressHydrationWarning` says that this is on purpose.
 */
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko" data-theme="system" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
