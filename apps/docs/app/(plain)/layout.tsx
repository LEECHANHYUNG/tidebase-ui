import { koMessages, MessagesProvider, themeScript } from "@tidebase-ui/react";
import type { ReactNode } from "react";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "@tidebase-ui/react/styles.css";

/** Has no CSS but that of tidebase. Do not add any: the articles are compared with it. */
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
