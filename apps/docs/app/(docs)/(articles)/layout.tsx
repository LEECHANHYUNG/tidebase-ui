import { DocsLayout } from "fumadocs-ui/layouts/docs";
import type { ReactNode } from "react";
import { sharedLayout } from "@/lib/shared-layout";
import { source } from "@/lib/source";

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <DocsLayout {...sharedLayout} tree={source.getPageTree()}>
      {children}
    </DocsLayout>
  );
}
