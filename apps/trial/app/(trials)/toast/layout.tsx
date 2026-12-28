import { Toast } from "@tidebase-ui/react/experimental";
import type { Viewport } from "next";
import type { ReactNode } from "react";
import { MainTabs, Themed } from "./frame";

/** Draws the page under the home bar of an iPhone too, so that the space for it shows. */
export const viewport: Viewport = { viewportFit: "cover" };

/** Stays from page to page, and a toast with it. Stays a server component. */
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <Themed>
      <main className="form">{children}</main>
      <MainTabs />
      <Toast label="알림" closeLabel="닫기" />
    </Themed>
  );
}
