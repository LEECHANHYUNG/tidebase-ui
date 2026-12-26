import {
  koMessages,
  MessagesProvider,
  themeCookieName,
  themeScript,
  toTheme,
} from "@tidebase-ui/react";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "../(install)/globals.css";

export default async function Layout({ children }: { children: ReactNode }) {
  const theme = toTheme((await cookies()).get(themeCookieName)?.value);
  return (
    <html lang="ko" data-theme={theme}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <MessagesProvider messages={koMessages}>{children}</MessagesProvider>
      </body>
    </html>
  );
}
