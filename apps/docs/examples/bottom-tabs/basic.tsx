import { BottomTabs, BottomTabsItem } from "@tidebase-ui/react";
import { ChartNoAxesColumn, Menu, Plus } from "lucide-react";
import Link from "next/link";

export default function Basic() {
  return (
    <div style={{ width: "100%", maxWidth: 390 }}>
      <BottomTabs aria-label="주요 화면">
        <BottomTabsItem icon={<ChartNoAxesColumn />} render={<Link href="/card" />}>
          요약
        </BottomTabsItem>
        <BottomTabsItem icon={<Menu />} current render={<Link href="/bottom-tabs" />}>
          내역
        </BottomTabsItem>
        <BottomTabsItem icon={<Plus />} render={<Link href="/field" />}>
          추가
        </BottomTabsItem>
      </BottomTabs>
    </div>
  );
}
