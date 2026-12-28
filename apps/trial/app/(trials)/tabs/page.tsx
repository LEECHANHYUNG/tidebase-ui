import {
  BottomTabs,
  BottomTabsItem,
  Field,
  Tabs,
  TabsList,
  TabsPanel,
  TabsTab,
  TextField,
} from "@tidebase-ui/react";
import { List, PanelTop, SquareCheck } from "lucide-react";
import type { Viewport } from "next";
import Link from "next/link";

/** Draws the page under the home bar of an iPhone too, so that the space for it shows. */
export const viewport: Viewport = { viewportFit: "cover" };

const views = { month: "월별", year: "연도별", category: "분류별" };
const months = Array.from({ length: 12 }, (_, index) => `${index + 1}`);

/** Stays a server component, also with links as tabs. */
export default async function Page({ searchParams }: PageProps<"/tabs">) {
  const { theme, view: wanted } = await searchParams;
  const view = typeof wanted === "string" && wanted in views ? wanted : "month";
  const isDark = theme === "dark";
  const addressOf = (view: string) => `/tabs?view=${view}${isDark ? "&theme=dark" : ""}`;
  return (
    <div className="tabs-trial" data-theme={isDark ? "dark" : undefined}>
      <main className="form">
        <h1>탭 시험</h1>
        <Link href={isDark ? "/tabs" : "/tabs?theme=dark"}>테마 바꾸기</Link>
        <Tabs value={view}>
          <TabsList aria-label="보는 방법">
            {Object.entries(views).map(([value, name]) => (
              <TabsTab
                key={value}
                value={value}
                render={<Link href={addressOf(value)} scroll={false} />}
              >
                {name}
              </TabsTab>
            ))}
          </TabsList>
          {Object.entries(views).map(([value, name]) => (
            <TabsPanel key={value} value={value}>{`${name} 지출`}</TabsPanel>
          ))}
        </Tabs>
        <Tabs defaultValue="9">
          <TabsList aria-label="달">
            {months.map((month) => (
              <TabsTab key={month} value={month}>{`${month}월`}</TabsTab>
            ))}
          </TabsList>
          {months.map((month) => (
            <TabsPanel key={month} value={month}>{`${month}월에 쓴 돈`}</TabsPanel>
          ))}
        </Tabs>
        <Tabs defaultValue="shop" activation="manual" orientation="vertical">
          <TabsList aria-label="적을 것">
            <TabsTab value="shop">가게</TabsTab>
            <TabsTab value="tag">꼬리표</TabsTab>
            <TabsTab value="photo" disabled>
              사진
            </TabsTab>
          </TabsList>
          <TabsPanel value="shop" keepMounted>
            <TextField aria-label="가게 이름" />
          </TabsPanel>
          <TabsPanel value="tag" keepMounted>
            <TextField aria-label="꼬리표 이름" />
          </TabsPanel>
        </Tabs>
        {months.map((month) => (
          <p key={month}>{`${month}월의 내역`}</p>
        ))}
        <Field label="메모" description="화면 키보드가 올라오면 아래쪽 탭에 가리는지 본다.">
          <TextField />
        </Field>
        <p>페이지의 끝</p>
      </main>
      <BottomTabs aria-label="주요 화면">
        <BottomTabsItem icon={<List />} render={<Link href="/list" />}>
          목록
        </BottomTabsItem>
        <BottomTabsItem icon={<PanelTop />} current render={<Link href="/tabs" />}>
          탭
        </BottomTabsItem>
        <BottomTabsItem icon={<SquareCheck />} render={<Link href="/choice" />}>
          고르기
        </BottomTabsItem>
      </BottomTabs>
    </div>
  );
}
