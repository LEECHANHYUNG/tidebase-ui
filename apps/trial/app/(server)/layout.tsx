import { themeCookieName, themeScript, toTheme } from "@tidebase-ui/react";
import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import "../theme.css";
import "@tidebase-ui/react/styles.css";

export const metadata: Metadata = { title: "tidebase 테마 시험: 서버" };
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

/** The server reads the cookie, so the HTML already has the right theme. */
export default async function Layout({ children }: { children: ReactNode }) {
  const theme = toTheme((await cookies()).get(themeCookieName)?.value);
  return (
    <html lang="ko" data-theme={theme}>
      <head>
        {/* Here only to save the theme again on every visit, before Safari deletes it. */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
