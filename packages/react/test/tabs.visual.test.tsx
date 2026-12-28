import { Tabs, TabsList, TabsPanel, TabsTab } from "@tidebase-ui/react";
import { expect } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import { Card } from "./fixture.tsx";
import { TAB } from "./keys.ts";
import { picture } from "./picture.tsx";

const states = (
  <Card>
    {(["horizontal", "vertical"] as const).map((orientation) => (
      <Tabs key={orientation} defaultValue="month" orientation={orientation}>
        <TabsList aria-label={orientation}>
          <TabsTab value="month">월별</TabsTab>
          <TabsTab value="year">연도별 Year</TabsTab>
          <TabsTab value="link" render={<a href="#link" />}>
            링크
          </TabsTab>
          <TabsTab value="week" disabled>
            주별
          </TabsTab>
        </TabsList>
        <TabsPanel value="month">12월에 쓴 돈</TabsPanel>
      </Tabs>
    ))}
  </Card>
);

picture("looks", states);

picture("focus", states, async () => {
  await userEvent.keyboard(TAB);
  expect(page.getByRole("tab").first().element().matches(":focus-visible")).toBe(true);
});

picture("pressed", states, async () => {
  await commands.holdMouse('[aria-label="horizontal"] > [role=tab]:nth-child(2)', true);
  expect(page.getByRole("tab").nth(1).element().matches(":active")).toBe(true);
});

picture(
  "more than fit on a narrow screen",
  <Card width={288}>
    <Tabs defaultValue="7">
      <TabsList aria-label="Months">
        {Array.from({ length: 12 }, (_, index) => `${index + 1}`).map((month) => (
          <TabsTab key={month} value={month}>{`${month}월`}</TabsTab>
        ))}
      </TabsList>
      <TabsPanel value="7">7월에 쓴 돈</TabsPanel>
    </Tabs>
  </Card>,
  async () => {
    await expect.element(page.getByRole("tab", { name: "7월" })).toBeInViewport({ ratio: 1 });
  },
);
