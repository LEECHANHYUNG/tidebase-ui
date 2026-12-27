import { koMessages, MessagesProvider, themeScript } from "@tidebase-ui/react";
import { DocsLayout } from "fumadocs-ui/layouts/docs";
import { RootProvider } from "fumadocs-ui/provider/next";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ThemeSwitch } from "@/components/theme-switch";
import { korean } from "@/lib/korean";
import { source } from "@/lib/source";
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
            <DocsLayout
              tree={source.getPageTree()}
              nav={{ title: "tidebase-ui" }}
              githubUrl="https://github.com/LEECHANHYUNG/tidebase-ui"
              slots={{ themeSwitch: ThemeSwitch }}
            >
              {children}
            </DocsLayout>
          </RootProvider>
        </MessagesProvider>
      </body>
    </html>
  );
}
