import { Tabs, TabsList, TabsPanel, TabsTab } from "@tidebase-ui/react";

export default function Basic() {
  return (
    <div style={{ width: "100%", maxWidth: 360 }}>
      <Tabs defaultValue="month">
        <TabsList aria-label="보는 방법">
          <TabsTab value="month">월별</TabsTab>
          <TabsTab value="year">연도별</TabsTab>
          <TabsTab value="category">분류별</TabsTab>
        </TabsList>
        <TabsPanel value="month">12월에 1,184,300원을 썼어요.</TabsPanel>
        <TabsPanel value="year">올해 13,920,500원을 썼어요.</TabsPanel>
        <TabsPanel value="category">식비에 가장 많이 썼어요.</TabsPanel>
      </Tabs>
    </div>
  );
}
