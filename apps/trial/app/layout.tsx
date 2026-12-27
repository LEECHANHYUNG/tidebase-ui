import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./trial.css";
import "@tidebase-ui/react/styles.css";

export const metadata: Metadata = { title: "tidebase 시험" };
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

// Render on every request, not once at build time.
export const dynamic = "force-dynamic";

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
