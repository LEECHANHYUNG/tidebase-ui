import { Tabs, TabsList, TabsPanel, TabsTab } from "@tidebase-ui/react";

export default function Disabled() {
  return (
    <div style={{ width: "100%", maxWidth: 360 }}>
      <Tabs defaultValue="month">
        <TabsList aria-label="기간">
          <TabsTab value="month">월별</TabsTab>
          <TabsTab value="year" disabled>
            연도별
          </TabsTab>
        </TabsList>
        <TabsPanel value="month">연도별은 한 해가 지나면 볼 수 있어요.</TabsPanel>
      </Tabs>
    </div>
  );
}
