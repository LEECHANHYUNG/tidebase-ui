import { setTimeout as wait } from "node:timers/promises";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@tidebase-ui/react";
import Link from "next/link";

const views = { month: "월별", year: "연도별", category: "분류별" };

/** Tabs with addresses, whose content the server needs a second for. */
export async function SlowViews({
  path,
  searchParams,
}: {
  path: string;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { view: wanted } = await searchParams;
  const view = typeof wanted === "string" && wanted in views ? wanted : "month";
  return (
    <main className="form">
      <h1>느린 탭 시험</h1>
      <Tabs value={view}>
        <TabsList aria-label="보는 방법">
          {Object.entries(views).map(([value, name]) => (
            <TabsTab
              key={value}
              value={value}
              render={<Link href={`${path}?view=${value}`} replace scroll={false} />}
            >
              {name}
            </TabsTab>
          ))}
        </TabsList>
        <TabsPanel value={view}>
          <Slow name={views[view as keyof typeof views]} />
        </TabsPanel>
      </Tabs>
    </main>
  );
}

async function Slow({ name }: { name: string }) {
  await wait(1000);
  return `${name} 지출`;
}
