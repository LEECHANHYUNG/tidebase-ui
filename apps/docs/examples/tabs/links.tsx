"use client";

import { Tabs, TabsList, TabsPanel, TabsTab } from "@tidebase-ui/react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

export default function Links() {
  return (
    <Suspense>
      <Views />
    </Suspense>
  );
}

function Views() {
  const view = useSearchParams().get("view") === "year" ? "year" : "month";
  return (
    <div style={{ width: "100%", maxWidth: 360 }}>
      <Tabs value={view}>
        <TabsList aria-label="보는 방법">
          <TabsTab value="month" render={<Link href="?view=month" replace scroll={false} />}>
            월별
          </TabsTab>
          <TabsTab value="year" render={<Link href="?view=year" replace scroll={false} />}>
            연도별
          </TabsTab>
        </TabsList>
        <TabsPanel value="month">12월에 1,184,300원을 썼어요.</TabsPanel>
        <TabsPanel value="year">올해 13,920,500원을 썼어요.</TabsPanel>
      </Tabs>
    </div>
  );
}
