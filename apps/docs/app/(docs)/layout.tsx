import { koMessages, MessagesProvider, themeScript } from "@tidebase-ui/react";
import { RootProvider } from "fumadocs-ui/provider/next";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { korean } from "@/lib/korean";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./docs.css";

export const metadata: Metadata = {
  title: { default: "tidebase-ui", template: "%s | tidebase-ui" },
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko" data-theme="system" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <MessagesProvider messages={koMessages}>
          {/* tidebase holds the theme. Fumadocs would keep one of its own next to it. */}
          <RootProvider theme={{ enabled: false }} i18n={{ translations: korean }}>
            {children}
          </RootProvider>
        </MessagesProvider>
      </body>
    </html>
  );
}
