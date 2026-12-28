"use client";

import { BottomTabs, BottomTabsItem } from "@tidebase-ui/react";
import { Hourglass, List, MessageSquare } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";

export function Themed({ children }: { children: ReactNode }) {
  const isDark = useSearchParams().get("theme") === "dark";
  return (
    <div className="tabs-trial" data-theme={isDark ? "dark" : undefined}>
      {children}
    </div>
  );
}

/** `?tabs=no` leaves them out. */
export function MainTabs() {
  const path = usePathname();
  if (useSearchParams().get("tabs") === "no") return null;
  return (
    <BottomTabs aria-label="주요 화면">
      <BottomTabsItem
        icon={<MessageSquare />}
        current={path === "/toast"}
        render={<Link href="/toast" />}
      >
        알림
      </BottomTabsItem>
      <BottomTabsItem
        icon={<Hourglass />}
        current={path === "/toast/slow"}
        render={<Link href="/toast/slow" />}
      >
        느린 화면
      </BottomTabsItem>
      <BottomTabsItem icon={<List />} render={<Link href="/tabs" />}>
        다른 묶음
      </BottomTabsItem>
    </BottomTabs>
  );
}
