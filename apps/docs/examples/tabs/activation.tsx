import { Tabs, TabsList, TabsPanel, TabsTab } from "@tidebase-ui/react";

export default function Activation() {
  return (
    <div style={{ width: "100%", maxWidth: 360 }}>
      <Tabs defaultValue="month" activation="manual">
        <TabsList aria-label="기간">
          <TabsTab value="month">이번 달</TabsTab>
          <TabsTab value="last">지난달</TabsTab>
          <TabsTab value="year">올해</TabsTab>
        </TabsList>
        <TabsPanel value="month">1,184,300원</TabsPanel>
        <TabsPanel value="last">1,216,300원</TabsPanel>
        <TabsPanel value="year">13,920,500원</TabsPanel>
      </Tabs>
    </div>
  );
}
