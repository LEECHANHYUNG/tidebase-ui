import { koMessages, MessagesProvider, themeScript } from "@tidebase-ui/react";
import type { ReactNode } from "react";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./globals.css";

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko" data-theme="system" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <MessagesProvider messages={koMessages}>{children}</MessagesProvider>
      </body>
    </html>
  );
}
